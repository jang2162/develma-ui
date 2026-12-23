// 스모크 안에서만 사는 npm 레지스트리. `@develma/ui` 하나만 준다.
//
// `upgrade` 는 레지스트리에서 옛 판과 목표 판을 받아 와야 재어진다. 실제 레지스트리를 쓰면
// 판정이 네트워크와 인증, 그리고 **그 이름이 그곳에 이미 배포됐는지**에 묶인다. 이 이름은 아직
// 어디에도 없다. 그래서 방금 만든 tarball 의 판 번호만 바꿔 여러 판을 만들어 준다.
//
// 픽스처의 project `.npmrc` 에 `mapping` 한 줄을 더해 쓴다. 소비처가 스코프를 레지스트리에 잇는
// 바로 그 자리라, npm 이 `.npmrc` 를 위로 훑지 않는 성질도 그대로 재어진다.
//
// 스모크가 `execFileSync` 로 도는 동안에도 답해야 하므로 **따로 뜬 프로세스**다.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { PROJECT_URL } from "../cli/issue-contract.mjs";

const NAME = "@develma/ui";

type Manifest = { version: string; bin?: Record<string, string> } & Record<string, unknown>;

/**
 * 지어낸 판에 넣는 CHANGELOG. 진짜 파일에 옛 절이 몇 개 있는지에 판정이 기대지 않게 한다. 가운데 `0.2.0` 은
 * 설치하지 않는 판이다. `upgrade` 가 건너뛴 판의 절까지 보여 주는지 재려고 있다.
 */
const CHANGELOG = ["0.3.0", "0.2.0", "0.1.0"]
	.map(
		(version, index, all) =>
			`## ${version}\n\n### 화면이 바뀐다\n\n- ${version} 에서 바뀐 것` +
			(all[index + 1] === undefined
				? "\n"
				: `\n\n이동 절차: <${PROJECT_URL}/blob/main/docs/manual/migration/${all[index + 1]!.slice(0, 3)}-to-${version.slice(0, 3)}.md>\n`),
	)
	.join("\n");

/** `versions` 의 옛 판에는 bin 이 없고 CHANGELOG 는 위의 것이다. 최신 판은 tarball 그대로다. */
export const startRegistry = async (tarball: string, versions: string[]) => {
	const root = mkdtempSync(join(tmpdir(), "develma-ui-registry-"));
	const unpacked = join(root, "src");
	mkdirSync(unpacked);
	execFileSync("tar", ["-xzf", tarball, "-C", unpacked]);
	const manifestPath = join(unpacked, "package/package.json");
	const current = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;

	const packed: Record<string, Manifest> = {};
	const changelogPath = join(unpacked, "package/CHANGELOG.md");
	const changelog = readFileSync(changelogPath, "utf8");
	for (const version of [...versions, current.version]) {
		const manifest: Manifest = { ...current, version };
		if (version !== current.version) delete manifest.bin;
		writeFileSync(changelogPath, version === current.version ? changelog : `# CHANGELOG\n\n${CHANGELOG}`);
		writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
		execFileSync("tar", ["-czf", join(root, `${version}.tgz`), "-C", unpacked, "package"]);
		packed[version] = manifest;
	}
	writeFileSync(join(root, "index.json"), JSON.stringify({ latest: current.version, packed }));

	const child = spawn(process.execPath, [import.meta.filename, root], { stdio: ["ignore", "pipe", "inherit"] });
	const port = await new Promise<string>((resolve, reject) => {
		child.stdout.once("data", (chunk: Buffer) => resolve(chunk.toString().trim()));
		child.once("exit", (code) => reject(new Error(`레지스트리가 뜨지 못했다 (exit ${code})`)));
	});

	return {
		mapping: `@develma:registry=http://127.0.0.1:${port}/\n`,
		stop: () => {
			child.removeAllListeners("exit");
			child.kill();
			rmSync(root, { recursive: true, force: true });
		},
	};
};

const serve = (root: string) => {
	const { latest, packed } = JSON.parse(readFileSync(join(root, "index.json"), "utf8")) as {
		latest: string;
		packed: Record<string, Manifest>;
	};
	const server = createServer((request, response) => {
		const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
		const base = `http://${request.headers.host}`;
		const file = /^\/-\/(\d+\.\d+\.\d+)\.tgz$/.exec(path)?.[1];
		if (file !== undefined && packed[file] !== undefined) {
			response.end(readFileSync(join(root, `${file}.tgz`)));
			return;
		}
		if (path !== `/${NAME}`) {
			response.writeHead(404).end("{}");
			return;
		}
		const entries = Object.entries(packed).map(([version, manifest]) => {
			const bytes = readFileSync(join(root, `${version}.tgz`));
			const dist = {
				tarball: `${base}/-/${version}.tgz`,
				integrity: `sha512-${createHash("sha512").update(bytes).digest("base64")}`,
				shasum: createHash("sha1").update(bytes).digest("hex"),
			};
			return [version, { ...manifest, _id: `${NAME}@${version}`, dist }] as const;
		});
		// 갓 나온 판을 거르는 pnpm 의 기다림(`minimumReleaseAge`)에 걸리지 않게 옛 날짜를 준다.
		const time = Object.fromEntries(Object.keys(packed).map((version) => [version, "2026-01-01T00:00:00.000Z"]));
		response.setHeader("content-type", "application/json");
		response.end(JSON.stringify({ name: NAME, "dist-tags": { latest }, versions: Object.fromEntries(entries), time }));
	});
	server.listen(0, "127.0.0.1", () => {
		const address = server.address();
		if (address !== null && typeof address === "object") console.log(address.port);
	});
	// 스모크가 도중에 죽어도 남지 않는다.
	const parent = process.ppid;
	setInterval(() => process.ppid !== parent && process.exit(0), 2000);
};

if (process.argv[1] === import.meta.filename) serve(process.argv[2]!);
