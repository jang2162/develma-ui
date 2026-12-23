import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../..");

const run = (args: string[]) =>
	execFileSync("pnpm", args, { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/**
 * 배포할 것과 같은 tarball. 스모크 셋이 함께 쓴다.
 *
 * `DEVELMA_UI_TARBALL` 에 미리 만든 파일을 주면 빌드를 건너뛴다. 빌드가 `dist/` 를 지우고 다시 쓰므로
 * 스모크 셋을 **동시에** 돌리려면 이렇게 해야 한다.
 */
export const packTarball = (): string => {
	const given = process.env["DEVELMA_UI_TARBALL"];
	if (given !== undefined && given !== "") return resolve(given);
	run(["build"]);
	return run(["pack", "--pack-destination", tmpdir()]).trim().split("\n").at(-1)!;
};
