// 저장소 밖 **pnpm 워크스페이스** 소비처 스모크 (판정 `W:*`).
//
// ───────── 왜 형태를 따로 재는가 ─────────
//
// `pnpm smoke` 의 소비처는 **단일 패키지**다. 그래서 워크스페이스에서만 나는 결함이
// 원리적으로 안 보인다 — 그 사각지대에서 실제로 하나가 나왔다:
//
//   pnpm 은 `bin` 을 **그 패키지를 직접 의존하는 프로젝트의 `node_modules/.bin/`** 에만
//   건다. 워크스페이스 앱은 래퍼 패키지만 `@develma/ui` 를 물어서 bin 이
//   거기에만 걸리고, 루트에서는 `pnpm exec develma-ui-issue` 가
//   `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` 로 죽는다(워크스페이스 루트의 `pnpm exec` 는
//   재귀로 돌고 `@develma/ui` 를 안 문 첫 프로젝트에서 실패한다). README 는 앱 하나짜리
//   소비처를 전제로 쓰여 있어 이 형태를 안 다뤘다.
//
// `smoke:launcher` 가 `J:dev` 와 `J:dev:workspace` 를 **합치지 않고 각각** 둔 것과 같은 이유다 —
// 두 형태가 둘 다 실재하면 각각 잰다.
//
// 픽스처는 워크스페이스 앱의 모양을 최소로 흉내낸다: 앱 하나 + `@develma/ui` 를 무는 래퍼 하나 +
// 그것을 안 무는 형제 하나(`pnpm exec` 재귀가 어디서 죽는지 재려면 이것이 있어야 한다).
//
// **빌드를 돌리지 않는다.** 그것은 `pnpm smoke` 가 이미 잰다. 여기서 재는 것은 오직
// **형태 때문에 갈리는 것** — bin 이 어디 걸리는가, CLI 가 그 형태를 알아보는가.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { startRegistry } from "./registry.ts";
import "./clean-git-env.ts";
import { packTarball } from "./tarball.ts";

const REPO = resolve(import.meta.dirname, "../..");
const results: { id: string; ok: boolean; detail: string }[] = [];

// ───────── 소비처 형태의 user config ─────────
//
// **이 판정은 개발자 머신의 전역 설정에 기대면 안 된다.** 실제로 그것 때문에 한 번 샜다
//: `W:upgrade`·`W:upgrade:설치` 가 **로컬 9/9 · CI 7/9** 였고,
// pre-push 가 이 스크립트를 돌리는데도 못 잡았다.
//
// 갈린 것은 `~/.npmrc` 하나다 —
//
//   · 소비처(그리고 CI)의 형태: `@scope:registry=…` 매핑은 **project `.npmrc`** 에 있고
//     `~/.npmrc` 에는 **토큰만** 있다. 사내 미러를 쓰는 소비처가 그 모양이다
//   · 개발자 머신: 편의상 `~/.npmrc` 에 매핑까지 들어 있다. 그러면 cwd 가 어디든 매핑이
//     보여서, **자리를 잘못 잡은 npm 호출이 통과해 버린다**
//
// 그래서 이 스크립트가 띄우는 모든 하위 프로세스에 **스코프 레지스트리 매핑을 뺀** user
// config 를 물린다. 지우는 것은 `@scope:registry=` 줄뿐이다 — 토큰·프록시·store 설정 등
// 나머지는 그대로 둔다(남의 머신의 무관한 설정을 깨지 않기 위해서다). CI 에서는 지울 것이
// 없어 무동작이고, 로컬에서는 CI 와 같은 조건이 된다.
//
// **판정 안에 담는 것이 맞다.** 이 요구는 "테스트 환경 설정"이 아니라 **소비처가 실제로
// 겪는 조건**이다. CI 쪽에서 `~/.npmrc` 에 매핑을 더해 초록으로 만들었다면
// 소비처에서 죽는 결함을 덮은 것이 된다 — 실제로 그 결함이 있었다(`upgrade.mjs` §레지스트리).
const userNpmrcPath = process.env.npm_config_userconfig ?? join(homedir(), ".npmrc");
const consumerShapedNpmrc = join(mkdtempSync(join(tmpdir(), "develma-ui-ws-npmrc-")), ".npmrc");
writeFileSync(
	consumerShapedNpmrc,
	(existsSync(userNpmrcPath) ? readFileSync(userNpmrcPath, "utf8") : "")
		.split("\n")
		.filter((line) => !/^\s*@[^\s:]+:registry\s*=/.test(line))
		.join("\n"),
);
//
// **같은 함정이 git 쪽에도 있다 — 전역 `core.excludesFile`.** `develma-ui init` 의 생성물 판정은
// `git check-ignore` 로 서는데(`pointer.mjs`) 그 명령은 전역 excludes 도 함께 본다. 개발자
// 머신에 `CLAUDE.md` 를 무시하는 전역 규칙이 있으면 이 픽스처의 결과가 CI 와 갈린다. 지금
// 이 저장소를 도는 머신에는 그 설정이 없어 **잠복 상태**지만, 원인이 위와 같은 부류이므로
// 함께 닫는다 — 전역·시스템 config 를 `/dev/null` 로 막아 픽스처를 밀폐한다(git 2.32+).
// 픽스처는 `git init` 과 `check-ignore` 만 쓰고 커밋하지 않으므로 `user.name` 이 필요 없다.
const CHILD_ENV = {
	...process.env,
	npm_config_userconfig: consumerShapedNpmrc,
	GIT_CONFIG_GLOBAL: "/dev/null",
	GIT_CONFIG_SYSTEM: "/dev/null",
};

const judge = (id: string, ok: boolean, detail: string) => {
	results.push({ id, ok, detail });
	console.log(`${ok ? "✅" : "❌"} ${id} — ${detail}`);
};

const run = (cmd: string, args: string[], cwd: string) =>
	execFileSync(cmd, args, { cwd, env: CHILD_ENV, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/** 실패해도 계속 진행해야 하므로 예외에서 출력을 꺼낸다(`run.ts` 의 `runAllowFail` 과 동일). */
const runAllowFail = (cmd: string, args: string[], cwd: string) => {
	try {
		return { code: 0, stdout: run(cmd, args, cwd), stderr: "" };
	} catch (e) {
		const err = e as Error & { status?: number; stdout?: string; stderr?: string };
		return { code: err.status ?? 1, stdout: err.stdout ?? "", stderr: err.stderr ?? err.message };
	}
};

/** 셸 한 줄을 그대로 태운다 — CLI 가 **찍은 문자열**을 사람이 복사해 치는 것과 같은 경로다. */
const runShell = (command: string, cwd: string) => runAllowFail("sh", ["-c", command], cwd);

/** `<표지 줄>` 다음의 첫 비어 있지 않은 줄. 안내한 명령을 출력에서 그대로 꺼낸다. */
const guidedAfter = (stdout: string, marker: string) => {
	const lines = stdout.split("\n");
	const at = lines.findIndex((line) => line.includes(marker));
	if (at === -1) return "";
	return (lines.slice(at + 1).find((line) => line.trim()) ?? "").trim();
};

/**
 * 런처가 **명령 자체를 못 찾았는가.**
 *
 * 종료코드만으로는 못 가른다 — bin 이 실재해도 그 명령이 `--help` 를 모르면 exit 1 이다
 * (실측). 우리가 재는 것은 "그 명령이 이 소비처에 있는가" 하나다.
 */
const notFound = (result: { stdout: string; stderr: string }) =>
	/Command "[^"]+" not found|ENOENT/.test(`${result.stdout}${result.stderr}`);

/**
 * 실패를 **지목하는** 한 줄.
 *
 * 그냥 첫 줄을 집으면 안 된다 — pnpm 은 이 실패에서 stderr 첫 줄로 리터럴 `undefined` 를
 * 찍는다(실측). 그러면 판정 메시지가 `안 돈다: undefined` 가 되어 무엇이 깨졌는지를 잃는다.
 * 원인 줄이 있으면 그것을 고르고, 없을 때만 첫 줄로 떨어진다.
 */
const firstLine = (result: { stdout: string; stderr: string }) => {
	const lines = `${result.stderr}\n${result.stdout}`
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line && line !== "undefined");
	return lines.find((line) => /not found|ERR_|Error|ENOENT/.test(line)) ?? lines[0] ?? "(출력 없음)";
};

const write = (path: string, contents: string) => {
	mkdirSync(resolve(path, ".."), { recursive: true });
	writeFileSync(path, contents);
};

/** 심긴 포인터 블록만 잘라 낸다 — 파일 전체를 보면 사람이 쓴 문단까지 판정에 섞인다. */
const blockOf = (source: string) => {
	const open = source.indexOf("<!-- develma-ui:포인터 -->");
	const close = source.indexOf("<!-- /develma-ui:포인터 -->");
	return open === -1 || close === -1 || close < open ? "" : source.slice(open, close);
};

/**
 * **`v0.4.1` 이 심던 블록 그대로다.** 이미 `pkg-ui init` 을 돌린 소비처의
 * 지침 파일에 지금 이것이 들어 있다 — 그들이 다시 돌리면 **이것이 새 블록으로 교체돼야**
 * 한다.
 *
 * 낡은 것을 "한 글자 바꾼 최신 블록"으로 흉내 내면 그 판정은 길이와 구조가 그대로인 교체만
 * 잰다. 실제로 교체돼야 하는 것은 **절이 하나 늘고 30 줄 가까이 길어진** 이번 판이라, 진짜
 * 낡은 판을 그대로 박아 둔다. `pnpm smoke:workspace` 가 이 상수를 지나가면 그 이동이 실증된다.
 */
const V041_POINTER = [
	"<!-- pkg-ui:포인터 -->",
	"",
	"## `@pkg/ui` 버전 올리기",
	"",
	"이 프로젝트는 `@pkg/ui`(별도 저장소로 배포되는 UI 컴포넌트 라이브러리)를 쓴다.",
	"",
	"**버전을 올릴 때 `package.json` 을 직접 고치지 않는다.** 아래를 쓴다:",
	"",
	"```bash",
	"pnpm --filter ui-wrapper exec pkg-ui upgrade",
	"```",
	"",
	"이 명령이 릴리스 사이의 변경 목록과 이동 절차를 **올리기 전에** 보여준다.",
	"`@pkg/ui` 는 API 가 안 바뀌어도 **화면이 바뀌는** 릴리스가 있어서, 버전만 올리고",
	"넘어가면 리뷰 없이 화면이 달라진다.",
	"",
	'그 명령이 `Command "pkg-ui" not found` 로 죽으면 이 저장소에 아직 그 bin 이 없는',
	"것이다(`pkg-ui` 는 `@pkg/ui` `0.4.0` 에서 생겼다). 그때는 설치 없이 도는 아래를 쓴다 —",
	"한 번 올리고 나면 위 형태가 선다:",
	"",
	"```bash",
	"pnpm --package=@pkg/ui dlx pkg-ui upgrade",
	"```",
	"",
	"> 이 블록은 `pkg-ui init` 이 관리한다. 절차 본문은 여기 없다 — 버전마다 다르므로",
	"> 명령이 그때 말한다. 이 블록 밖은 자유롭게 고쳐도 된다.",
	"",
	"<!-- /pkg-ui:포인터 -->",
].join("\n");

/**
 * 포인터 판정만 재는 **최소 소비처**. 필수 의존성을 **있는 것으로** 만들어 둔다 — 없으면
 * `--yes` 가 `pnpm add` 로 새어 나가 판정이 포인터가 아니라 네트워크 설치를 재게 되고,
 * 실패하면 안내 출력 전에 죽는다. `develma-ui` 는 위 워크스페이스 픽스처의 설치본을 그대로 부른다.
 */
const stubConsumer = (root: string, name: string) => {
	write(join(root, "package.json"), JSON.stringify({ name, private: true, type: "module" }, null, 2));
	for (const dep of ["@develma/ui", "react", "react-dom", "react-aria", "react-aria-components"]) {
		write(join(root, "node_modules", dep, "package.json"), JSON.stringify({ name: dep, version: "9.9.9" }));
	}
};

// ── 1. tarball ──────────────────────────────────────────────────────
const tarball = packTarball();
// `W:upgrade` 가 올라갈 옛 판과 목표 판. 최신은 방금 만든 tarball 이다.
const OLD = "0.1.0";
const TARGET = "0.3.0";
const registry = await startRegistry(tarball, [OLD, TARGET]);
const projectNpmrc = registry.mapping;

const dir = mkdtempSync(join(tmpdir(), "develma-ui-ws-smoke-"));
const keepDir = process.env.KEEP_SMOKE_DIR === "1";

let exitCode = 1;
try {
	exitCode = main();
} finally {
	registry.stop();
	if (keepDir) console.log(`\nKEEP_SMOKE_DIR=1 — ${dir} 를 지우지 않았다`);
	else rmSync(dir, { recursive: true, force: true });
	rmSync(resolve(consumerShapedNpmrc, ".."), { recursive: true, force: true });
}
process.exit(exitCode);

function main(): number {
	// ── 2. 워크스페이스 소비처를 세운다 ────────────────────────────────
	//
	// 워크스페이스 앱의 형태를 그대로 줄인 것이다 — 앱은 `@develma/ui` 를 **직접 안 물고** 래퍼를 문다.
	// 그래야 "bin 이 루트에 없다"가 재현된다.
	writeFileSync(join(dir, ".npmrc"), projectNpmrc);
	write(join(dir, "pnpm-workspace.yaml"), 'packages:\n  - "packages/*"\n');
	write(join(dir, "package.json"), JSON.stringify({ name: "ws-root", private: true, type: "module" }, null, 2));
	// 에이전트 지침 파일 — 포인터가 심길 자리다. `develma-ui init` 이 **없는 파일은 안 만든다**.
	//
	// **둘을 둔다.** `AGENT_DOCS` 는 "있는 것 **전부**에 심는다"가 계약인데 픽스처에 하나만
	// 있으면 그 계약이 안 재진다 — 실측으로 `AGENTS.md`·`GEMINI.md` 를 목록에서 빼도 6/6 이
	// 그대로 통과했다. 워크스페이스 앱은 둘 다 갖고 있다.
	write(join(dir, "CLAUDE.md"), "# ws-root\n\n사람이 쓴 문단. 이 줄은 보존돼야 한다.\n");
	write(join(dir, "AGENTS.md"), "# ws-root (codex)\n\n사람이 쓴 문단. 이 줄도 보존돼야 한다.\n");
	write(
		join(dir, "packages/ui-wrapper/package.json"),
		JSON.stringify(
			{
				name: "ui-wrapper",
				version: "0.0.0",
				private: true,
				type: "module",
				dependencies: { "@develma/ui": `file:${tarball}` },
			},
			null,
			2,
		),
	);
	write(
		join(dir, "packages/app/package.json"),
		JSON.stringify(
			{ name: "app", version: "0.0.0", private: true, type: "module", dependencies: { "ui-wrapper": "workspace:*" } },
			null,
			2,
		),
	);
	// `@develma/ui` 를 **안 무는** 형제. 루트 `pnpm exec` 의 재귀가 여기서 죽는 것을 재려면 필요하다.
	write(
		join(dir, "packages/codes/package.json"),
		JSON.stringify({ name: "codes", version: "0.0.0", private: true, type: "module" }, null, 2),
	);

	try {
		run("pnpm", ["install", "--no-frozen-lockfile", "--ignore-scripts"], dir);
		judge("W:install", true, "워크스페이스 설치 성공 (루트 + 래퍼 + 앱 + 형제)");
	} catch (e) {
		judge("W:install", false, `설치 실패 — ${(e as Error).message.slice(0, 400)}`);
		return summarize();
	}

	// ── W:bin — bin 이 **어디** 걸리는가 ───────────────────────────────
	//
	// 이것이 이번에 드러난 결함의 본체다. 셋을 한 번에 접지한다:
	//   (1) 래퍼의 `.bin/` 에는 있다  (2) 루트의 `.bin/` 에는 **없다**
	//   (3) 루트 `pnpm exec` 는 실제로 **실패한다**
	//
	// **(2)(3) 을 함께 재는 것이 중요하다.** (2)만 보면 "그래서 어쩌라고"이고, (3)만 보면
	// 왜 실패하는지가 안 남는다. 둘을 같이 재야 판정 메시지가 원인을 지목한다.
	const binAt = (root: string, name: string) => {
		try {
			return statSync(join(root, "node_modules/.bin", name)).isFile();
		} catch {
			return false;
		}
	};
	const wrapperHasBin = binAt(join(dir, "packages/ui-wrapper"), "develma-ui");
	const rootHasBin = binAt(dir, "develma-ui");
	const rootExec = runAllowFail("pnpm", ["exec", "develma-ui", "--help"], dir);

	judge(
		"W:bin",
		wrapperHasBin && !rootHasBin && rootExec.code !== 0,
		`래퍼 .bin=${wrapperHasBin} · 루트 .bin=${rootHasBin} · 루트 pnpm exec exit=${rootExec.code} — ` +
			(wrapperHasBin && !rootHasBin && rootExec.code !== 0
				? "pnpm 이 bin 을 직접 의존 프로젝트에만 건다는 사실이 그대로 재현된다"
				: "형태 가정이 깨졌다 — pnpm 의 bin 링크 동작이 바뀌었는지 확인할 것"),
	);

	// ── W:invocation — CLI 가 그 형태를 **알아보고 도는 명령을 낸다** ──
	//
	// 여기가 이 판정의 핵심이다. 위 `W:bin` 이 재는 것은 "문제가 실재한다"이고, 이것이
	// 재는 것은 "우리 CLI 가 그것을 풀어 준다"이다. `pnpm exec …` 를 그대로 안내하면
	// 그 소비처에서 **안 도는 명령**을 심는 것이 된다.
	const wrapperBin = join(dir, "packages/ui-wrapper/node_modules/.bin/develma-ui");
	const init = runAllowFail(wrapperBin, ["init"], dir);
	const sawWorkspace = init.stdout.includes("pnpm 워크스페이스");
	const sawFilter = init.stdout.includes("pnpm --filter ui-wrapper exec develma-ui upgrade");
	// 워크스페이스에서는 맨 `pnpm exec develma-ui` 형태가 **안 나와야** 한다 — 그것이 결함이다.
	const noPlainExec = !/(^|\n)\s*pnpm exec develma-ui\b/.test(init.stdout);

	judge(
		"W:invocation",
		init.code === 0 && sawWorkspace && sawFilter && noPlainExec,
		init.code === 0 && sawWorkspace && sawFilter && noPlainExec
			? "init 이 워크스페이스를 알아보고 `pnpm --filter ui-wrapper exec` 형태로 안내한다"
			: `exit=${init.code} 형태인식=${sawWorkspace} filter안내=${sawFilter} 맨exec없음=${noPlainExec} — ` +
					`${(init.stderr || init.stdout).split("\n")[0] || "(출력 없음)"}`,
	);

	// ── W:pointer — 포인터가 **멱등하게** 심기고 사람 글을 안 건드린다 ──
	//
	// 소비처 저장소에 쓰는 유일한 것이라 계약이 넷이다:
	//   (1) 마커 밖(사람이 쓴 문단)은 한 글자도 안 바뀐다
	//   (2) 두 번 돌려도 중복되지 않는다
	//   (3) 심는 호출형이 **그 소비처에서 실제로 도는 것**이다(맨 `pnpm exec` 가 아니다).
	//       **명령이 둘이므로 둘 다 본다** — 하나만 재면 나머지가 조용히 맨 `pnpm exec` 로
	//       돌아가도 통과한다
	//   (4) 블록이 **두 트리거를 다 말한다** — "버전을 올릴 때"와 "`@develma/ui` 를 고쳐야 할 때".
	//       뒤쪽은 `develma-ui-issue`가 소비처에 알려질 유일한 통로다
	const claudeMd = join(dir, "CLAUDE.md");
	const agentsMd = join(dir, "AGENTS.md");
	// **여기서 두 파일을 새로 쓴다.** 위 `W:invocation` 이 이미 `init` 을 한 번 돌렸으므로,
	// 그 상태를 그대로 이어받으면 "`--yes` 없이는 안 쓴다"가 재지지 않는다 — 앞의 실행이
	// 이미 심어 놨으면 이번 dry run 은 "최신"이라 아무것도 안 하고, 판정은 통과한다
	// (실측: 그 형태로 무단쓰기 변조가 이 항을 안 탔다). 판정은 앞선 판정에 기대지 않는다.
	write(claudeMd, "# ws-root\n\n사람이 쓴 문단. 이 줄은 보존돼야 한다.\n");
	write(agentsMd, "# ws-root (codex)\n\n사람이 쓴 문단. 이 줄도 보존돼야 한다.\n");
	const before = readFileSync(claudeMd, "utf8");

	// **"--yes 없이는 안 쓴다"를 이름 붙여 잰다.** 전에는 이 회귀가 `멱등=false` 로 나타나서
	// (1회후/2회후 바이트가 **같은데** 멱등 실패라 읽힌다) 되돌린 것을 안 가리켰다.
	const dry = runAllowFail(wrapperBin, ["init"], dir);
	const untouched = readFileSync(claudeMd, "utf8") === before;
	// 계약 1번: **무엇을** 어디에 쓸지 보여준다 — 파일 이름만이 아니라 블록 본문까지.
	const showedBlock = dry.stdout.includes("<!-- develma-ui:포인터 -->");

	const first = runAllowFail(wrapperBin, ["init", "--yes"], dir);
	const afterFirst = readFileSync(claudeMd, "utf8");
	const second = runAllowFail(wrapperBin, ["init", "--yes"], dir);
	const afterSecond = readFileSync(claudeMd, "utf8");

	const humanKept = afterSecond.includes("사람이 쓴 문단. 이 줄은 보존돼야 한다.");
	// 있는 것 **전부**에 심었는가 — `AGENTS.md` 쪽도 마커 하나 · 사람 글 보존.
	const agents = readFileSync(agentsMd, "utf8");
	const bothDocs =
		[...agents.matchAll(/<!-- develma-ui:포인터 -->/g)].length === 1 &&
		agents.includes("사람이 쓴 문단. 이 줄도 보존돼야 한다.");
	const markerCount = [...afterSecond.matchAll(/<!-- develma-ui:포인터 -->/g)].length;
	// **블록만 잘라서 본다.** 파일 전체를 보면 사람이 쓴 문단이나 다른 안내가 판정에 섞인다.
	const block = blockOf(afterSecond);
	const pointerFilter = block.includes("pnpm --filter ui-wrapper exec develma-ui upgrade");
	const pointerIssue = block.includes("pnpm --filter ui-wrapper exec develma-ui-issue");
	// 블록의 명령 줄은 코드펜스 안이라 **열 0 에서 시작한다.** 맨 `pnpm exec` 로 시작하는 줄이
	// 하나라도 있으면 그 소비처에서 안 도는 명령을 심은 것이다 — `pointerFilter`·`pointerIssue`
	// 만 보면 맞는 줄 **옆에** 틀린 줄이 있어도 통과한다.
	const noPlainExecInBlock = !/^pnpm exec develma-ui/m.test(block);
	// **블록은 설치형만 적어서는 안 된다.** 그 bin 이 아직 안 깔린 소비처에서는 설치형이 안 돈다 — 버전을 올리라고 심은 포인터가
	// 올리려는 바로 그 순간에 죽는 명령을 준다. 폴백이 그것을 닫는다.
	// 그 dlx 형태가 **실제로 도는지**는 아래 `W:재실행` 이 옛 소비처에서 태워 본다.
	const pointerFallback = block.includes("pnpm --package=@develma/ui dlx develma-ui upgrade");
	const pointerIssueFallback = block.includes("pnpm --package=@develma/ui dlx develma-ui-issue");
	// 이슈 절의 계약 셋 — **언제** 부르는가, **무엇이 올리는가**, **막히면 어디로 가는가**.
	// 호출형만 재면 명령 이름만 남기고 나머지를 지워도 통과하는데, 그러면 포인터가 하는 일
	// (= 소비처가 그 명령의 존재와 쓸 자리를 안다)이 사라진다.
	//
	// **순서가 계약의 일부다.** `gh` 는 **기본 경로**이고 웹 UI 가 폴백이다 — `issue.mjs`
	// 가 실제로 그렇게 동작한다(`I:issue:올리기` 가 세 갈래를 다 태운다). "`gh` 가 없어도
	// 된다"로 시작하면 소비처가 **폴백을 기본으로 읽고** 웹 UI 왕복을 매번 돈다.
	const pointerIssueWhen = block.includes("우회하거나 래퍼에 덧대기 전에");
	const pointerIssueSubmit = block.includes("develma-ui-issue --submit --title");
	const pointerIssueGh = block.includes("올리는 것은 `gh` 가 한다");
	const pointerIssueWeb = block.includes("웹 UI 에 붙여넣어도 된다");
	const idempotent = afterFirst === afterSecond && afterFirst !== before;

	// **낡은 포인터를 일부러 만든다.** 이것이 없으면 이 판정은 교체 분기를 **한 번도 안 탄다** —
	// `init` 이 "최신"인 파일을 걸러내므로 2회차에는 `writePointer` 가 아예 안 불린다(실측:
	// 교체 분기를 지워도 6/6 이 그대로 통과했다). 그때 **덧붙이면 마커가 둘이 되고** 소비처는
	// 모순된 두 안내를 갖는다.
	//
	// **낡은 것은 `v0.4.1` 이 실제로 심던 블록 그대로다**(`V041_POINTER`). 전에는 최신 블록의
	// 호출형 한 군데를 맨 `pnpm exec` 로 바꾼 것을 썼는데, 그것은 **길이도 구조도 그대로인**
	// 교체만 잰다. 지금 실제로 일어나야 하는 이동은 절이 하나 늘고 30 줄 가까이 길어지는
	// 것이고, 이미 심은 소비처가 전부 그 앞에 서 있다 — 재는 것은 그 이동이다.
	write(claudeMd, `# ws-root\n\n사람이 쓴 문단. 이 줄은 보존돼야 한다.\n\n${V041_POINTER}\n`);
	const third = runAllowFail(wrapperBin, ["init", "--yes"], dir);
	const afterStale = readFileSync(claudeMd, "utf8");
	const staleMarkers = [...afterStale.matchAll(/<!-- (?:develma|pkg)-ui:포인터 -->/g)].length;
	// **바이트로 같은지 본다.** 새 블록이 들어왔는지만 보면 낡은 절이 뒤에 남아 있어도 통과한다.
	const staleFixed = afterStale === afterSecond;

	judge(
		"W:pointer",
		dry.code === 0 &&
			untouched &&
			showedBlock &&
			first.code === 0 &&
			second.code === 0 &&
			third.code === 0 &&
			humanKept &&
			bothDocs &&
			markerCount === 1 &&
			pointerFilter &&
			pointerIssue &&
			noPlainExecInBlock &&
			pointerFallback &&
			pointerIssueFallback &&
			pointerIssueWhen &&
			pointerIssueSubmit &&
			pointerIssueGh &&
			pointerIssueWeb &&
			idempotent &&
			staleMarkers === 1 &&
			staleFixed,
		`--yes없이무변경=${untouched} 본문미리보기=${showedBlock} · 1회=${first.code} 2회=${second.code} ` +
			`사람글보존=${humanKept} 두문서=${bothDocs} 마커=${markerCount}개 ` +
			`호출형: upgrade=${pointerFilter} issue=${pointerIssue} 맨exec없음=${noPlainExecInBlock} · ` +
			`dlx폴백: upgrade=${pointerFallback} issue=${pointerIssueFallback} · ` +
			`이슈절: 언제=${pointerIssueWhen} 올리기=${pointerIssueSubmit} gh기본=${pointerIssueGh} ` +
			`웹UI폴백=${pointerIssueWeb} · 멱등=${idempotent} · ` +
			`낡은것(v0.4.1)교체: 마커=${staleMarkers}개 복구=${staleFixed}` +
			(untouched ? "" : " — --yes 없이 썼다") +
			(showedBlock ? "" : " — 무엇을 쓸지 안 보여줬다") +
			(pointerIssue ? "" : " — 고쳐 달라고 할 명령이 블록에 없다(소비처가 그 존재를 알 통로가 없다)") +
			(noPlainExecInBlock ? "" : " — 블록에 맨 `pnpm exec` 줄이 있다(이 소비처에서 안 돈다)") +
			(pointerFallback && pointerIssueFallback ? "" : " — bin 이 아직 없는 소비처가 쓸 형태가 블록에 없다") +
			(pointerIssueWhen ? "" : " — 이슈를 **언제** 올리는지가 블록에 없다(명령 이름만 남았다)") +
			(pointerIssueSubmit ? "" : " — 실제로 올리는 명령(--submit)이 블록에 없다(본문만 만들고 끝난다)") +
			(pointerIssueGh ? "" : " — 무엇이 이슈를 올리는지(gh)를 말하지 않는다") +
			(pointerIssueWeb ? "" : " — gh 가 없을 때 갈 곳이 없다(웹 UI 폴백이 빠졌다)") +
			(bothDocs ? "" : " — AGENTS.md 에 안 심겼거나 사람 글이 깨졌다") +
			(idempotent ? "" : ` — 1회후 ${afterFirst.length} B / 2회후 ${afterSecond.length} B`) +
			(staleMarkers === 1 ? "" : " — 낡은 블록을 교체하지 않고 덧붙였다") +
			(staleMarkers !== 1 || staleFixed
				? ""
				: ` — v0.4.1 블록이 새 것으로 안 바뀌었다(${afterStale.length} B / 기대 ${afterSecond.length} B)`),
	);

	// ── W:pointer:이슈 — 심은 이슈 명령이 **그 소비처에서 실제로 도는가** ──
	//
	// 위 `W:pointer` 가 재는 것은 "블록에 그 형태가 적혔다"까지다. **적힌 것과 도는 것은
	// 다른 사건이다** — 그 갈림에서 실제로 결함이 하나 나갔고(`W:재실행` 상단), 그때 배운
	// 것이 "안내한 줄은 문자열로 대조하지 말고 그대로 꺼내 태운다"였다. 같은 것을 여기서
	// 한다: **심긴 파일에서 그 줄을 꺼내** 이 워크스페이스에서 태운다.
	//
	// **부작용이 없어서 태울 수 있다.** `--submit` 이 없으면 `develma-ui-issue` 는 이슈를 올리지
	// 않고 `gh` 도 안 탄다 — 본문 파일 하나를 `node_modules/.cache/` 에 쓰고 exit 0 이다
	// (`issue.mjs` "두 걸음이다"). 그래서 뒤 판정들의 픽스처 상태를 안 건드린다.
	//
	// **셋을 잰다.** 하나라도 빠지면 판정이 공허해진다 —
	//   (1) 심긴 줄이 **돈다**
	//   (2) `gh` 없이 **본문이 실제로 만들어진다** — 블록이 그렇다고 적은 바로 그것이다.
	//       종료코드만 보면 아무것도 안 만들고 0 으로 끝나도 통과한다
	//   (3) 되돌린 형태(맨 `pnpm exec`)는 **여기서 죽는다** — 픽스처에 이빨이 있다는 증거다.
	//       이것이 없으면 pnpm 이 언젠가 bin 을 루트에도 걸기 시작했을 때 (1)이 조용히 공허해진다
	const planted = blockOf(readFileSync(claudeMd, "utf8"));
	// dlx 폴백 줄도 같은 꼴이라 정규식 하나로는 어느 것이 잡힐지가 순서에 달린다. 재는 것은
	// **설치형**이므로 그것을 이름으로 고른다.
	const issueCall =
		[...planted.matchAll(/^pnpm .*develma-ui-issue$/gm)].map((m) => m[0]).find((line) => !line.includes("dlx")) ?? "";
	const issueOut = issueCall ? runShell(issueCall, dir) : { code: 1, stdout: "", stderr: "" };
	const issueRuns = issueCall !== "" && issueOut.code === 0 && !notFound(issueOut);
	// 본문이 실제로 만들어졌는가. 환경 표는 `develma-ui-issue` 가 수집한 것만 들어가는 자리라
	// (`issue.mjs` §환경 표) 템플릿이 그대로 나온 것과 구별된다.
	const issueBody = join(dir, "node_modules/.cache/develma-ui-issue/issue.md");
	const issueBodyMade = existsSync(issueBody) && readFileSync(issueBody, "utf8").includes("| `@develma/ui` |");
	const issueReverted = runShell("pnpm exec develma-ui-issue", dir);
	const issueRevertedDies = issueReverted.code !== 0;

	judge(
		"W:pointer:이슈",
		issueRuns && issueBodyMade && issueRevertedDies,
		`심긴줄=[${issueCall || "(블록에 없다)"}]→${issueRuns} 본문생성=${issueBodyMade} · ` +
			`되돌린형태죽음=${issueRevertedDies}(exit=${issueReverted.code})` +
			(issueCall ? "" : " — 블록에서 이슈 호출형을 못 찾았다") +
			(!issueCall || issueRuns ? "" : ` — 심은 이슈 명령이 이 소비처에서 안 돈다: ${firstLine(issueOut)}`) +
			(!issueRuns || issueBodyMade ? "" : " — 돌긴 했는데 본문이 안 만들어졌다(gh 없이 쓸 수가 없다)") +
			(issueRevertedDies ? "" : " — 되돌린 형태가 이 픽스처에서 안 죽는다: 이 판정은 아무것도 재지 않았다"),
	);

	// ── W:no-pointer — 거부 경로가 안 쓰고 **같은 문장을 찍는다** ──────
	//
	// 계약은 둘이다: (1) 아무것도 안 쓴다 (2) **거부해도 같은 블록을 찍어 준다** —
	// "아무것도 안 주고 마는 것과 다르다"(`pointer.mjs` 계약 3번).
	//
	// **전에는 (1)만 쟀다.** 그 사이 (2)는 실제로 깨져 있었다 — `--no-pointer` 가 포인터에
	// 대해 한 글자도 안 찍었고(`init.mjs` 의 폴백이 `pointer &&` 로 막혀 도달 불가), 파일만
	// 보는 판정은 그것을 통과시켰다. **계약의 절반만 재는 판정이 진짜
	// 문제였다.**
	rmSync(claudeMd);
	write(claudeMd, "# ws-root\n\n포인터 없이 남아야 한다.\n");
	const refused = runAllowFail(wrapperBin, ["init", "--yes", "--no-pointer"], dir);
	const stillClean = !readFileSync(claudeMd, "utf8").includes("develma-ui:포인터");
	// 블록 **전체**를 찍는지 본다 — 여는 마커만 보면 "포인터" 라는 낱말만 찍어도 통과한다.
	const printedBlock =
		refused.stdout.includes("<!-- develma-ui:포인터 -->") &&
		refused.stdout.includes("<!-- /develma-ui:포인터 -->") &&
		refused.stdout.includes("pnpm --filter ui-wrapper exec develma-ui upgrade");
	const saidWhy = refused.stdout.includes("--no-pointer 로 거부했다");
	judge(
		"W:no-pointer",
		refused.code === 0 && stillClean && printedBlock && saidWhy,
		`exit=${refused.code} 파일무변경=${stillClean} 블록출력=${printedBlock} 이유명시=${saidWhy}` +
			(stillClean ? "" : " — --no-pointer 인데 썼다") +
			(printedBlock ? "" : " — 거부하고 아무것도 안 줬다(직접 넣을 수가 없다)"),
	);

	// ── W:pointer:생성물 — 심어도 안 남는 자리에 쓰지 않는가 ───────────
	//
	// **이 판정이 이 기능에서 가장 값어치가 크다.** 워크스페이스 앱의 루트
	// `CLAUDE.md`·`AGENTS.md` 는 ruler 생성물이자 gitignore 대상이라, 거기 심으면
	// 커밋되지 않고 다음 `ruler apply`(= 다음 `pnpm install`)가 통째로 지운다 — 그런데
	// `git status` 는 계속 깨끗해서 **아무도 못 알아챈다**.
	//
	// 위 `W:pointer` 픽스처는 git 저장소가 **아니라서** 이 결함이 원리적으로 안 보인다.
	// 그래서 여기서 git 저장소를 따로 세운다. 셋을 잰다:
	//   (1) gitignore 된 지침 파일에는 **안 쓰고**, 왜 안 썼는지 말하고, 블록을 찍어 준다
	//   (2) ruler 저장소면 생성물이 아니라 **소스**(`.ruler/90-develma-ui.md`)로 간다
	//   (3) 그 소스가 `ruler apply` 를 **살아남고** 생성물에 실제로 반영된다
	const gen = mkdtempSync(join(tmpdir(), "develma-ui-ws-gen-"));
	try {
		stubConsumer(gen, "gen-consumer");
		run("git", ["init", "-q"], gen);
		write(join(gen, ".gitignore"), "/CLAUDE.md\n/AGENTS.md\n");
		write(join(gen, "CLAUDE.md"), "# gen-consumer\n\n생성물이다. 건드리면 안 된다.\n");
		const genBefore = readFileSync(join(gen, "CLAUDE.md"), "utf8");

		const refuse = runAllowFail(wrapperBin, ["init", "--yes"], gen);
		const notWritten = readFileSync(join(gen, "CLAUDE.md"), "utf8") === genBefore;
		const saidIgnored = refuse.stdout.includes("git 이 무시한다");
		const gaveBlock = refuse.stdout.includes("<!-- /develma-ui:포인터 -->");

		// (2)(3) — 같은 저장소를 ruler 소비처로 만든다.
		write(join(gen, ".ruler/ruler.toml"), 'default_agents = ["claude", "codex"]\n');
		write(join(gen, ".ruler/00-policy.md"), "# 소비처 정책\n\n사람이 쓴 규칙.\n");
		const rulerRun = runAllowFail(wrapperBin, ["init", "--yes"], gen);
		const source = join(gen, ".ruler/90-develma-ui.md");
		const wroteSource = existsSync(source) && readFileSync(source, "utf8").includes("<!-- develma-ui:포인터 -->");
		const stillNotWritten = readFileSync(join(gen, "CLAUDE.md"), "utf8") === genBefore;
		const rulerRedirected = wroteSource && stillNotWritten;
		// 커밋 가능한가 — `check-ignore` 는 무시하면 0, 아니면 1 이다.
		const committable = runAllowFail("git", ["check-ignore", "-q", "--", ".ruler/90-develma-ui.md"], gen).code !== 0;
		const saidApply = rulerRun.stdout.includes("ruler apply");

		// (3) 실제로 `ruler apply` 를 돌려 **살아남는지** 본다. 소비처엔 ruler 가 없으므로
		// 이 저장소가 고정한 것을 쓴다 — 재는 대상은 "그 도구가 지우는가"이지 소비처의 설치가 아니다.
		const rulerBin = join(REPO, "node_modules/.bin/ruler");
		const applied = existsSync(rulerBin)
			? runAllowFail(rulerBin, ["apply"], gen)
			: { code: -1, stdout: "", stderr: "" };
		// **없는 파일을 읽어 던지지 않는다.** 던지면 잡은 죽지만 판정 메시지가 안 남아서
		// "무엇이 깨졌는지"를 잃는다 — 되돌린 것을 지목하는 것이 이 판정의 값어치다(실측:
		// 안전 판정을 지우는 변조에서 판정이 나오기 전에 ENOENT 로 죽었다).
		const read = (path: string) => {
			try {
				return readFileSync(path, "utf8");
			} catch {
				return "";
			}
		};
		const survived = applied.code === 0 && read(source).includes("<!-- develma-ui:포인터 -->");
		// 생존만으로는 부족하다 — 생성물에 **반영**돼야 에이전트가 읽는다.
		const generated = applied.code === 0 ? read(join(gen, "CLAUDE.md")) : "";
		const propagated = generated.includes("<!-- develma-ui:포인터 -->") && generated.includes("develma-ui upgrade");

		// (4) 옛 이름(`pkg-ui`)으로 심긴 소스가 있으면 그 자리에서 갈아 끼운다. 새 파일을 따로 만들면
		// ruler 가 둘 다 주입해, 없는 명령과 있는 명령을 함께 가리킨다. 워크스페이스 앱이 이 상태다.
		rmSync(source, { force: true });
		const legacySource = join(gen, ".ruler/90-pkg-ui.md");
		write(legacySource, `${V041_POINTER}\n`);
		const renamedRun = runAllowFail(wrapperBin, ["init", "--yes"], gen);
		const legacyReplaced =
			renamedRun.code === 0 &&
			!existsSync(source) &&
			read(legacySource).includes("<!-- develma-ui:포인터 -->") &&
			!read(legacySource).includes("<!-- pkg-ui:포인터 -->");

		// (5) 공용 지침(`guideline.json`)을 받는 저장소에서는 `ruler apply` 만으로 받은 지침이 빠진다. 그 저장소의 명령을 안내한다.
		rmSync(legacySource, { force: true });
		write(join(gen, "guideline.json"), '{ "version": 3, "form": "ruler" }\n');
		const guidelineRun = runAllowFail(wrapperBin, ["init", "--yes"], gen);
		const saidGuideline =
			guidelineRun.code === 0 &&
			read(source).includes("<!-- develma-ui:포인터 -->") &&
			guidelineRun.stdout.includes("pnpm exec guideline apply") &&
			!guidelineRun.stdout.includes("ruler apply");

		judge(
			"W:pointer:생성물",
			refuse.code === 0 &&
				notWritten &&
				saidIgnored &&
				gaveBlock &&
				wroteSource &&
				stillNotWritten &&
				committable &&
				saidApply &&
				survived &&
				propagated &&
				legacyReplaced &&
				saidGuideline,
			`exit=${refuse.code}/${rulerRun.code}/${applied.code} 생성물에안씀=${notWritten} 이유명시=${saidIgnored} 블록제공=${gaveBlock} · ` +
				`ruler소스에씀=${wroteSource} 생성물여전히무변경=${stillNotWritten} 커밋가능=${committable} ` +
				`apply안내=${saidApply} · apply후생존=${survived} 생성물반영=${propagated} · 옛이름소스교체=${legacyReplaced} 공용지침안내=${saidGuideline}` +
				(notWritten ? "" : " — gitignore 된 생성물에 썼다(커밋되지 않고 다음 재생성이 지운다)") +
				(rulerRedirected ? "" : " — ruler 저장소인데 소스(.ruler/90-develma-ui.md)로 안 갔다") +
				(!rulerRedirected || survived ? "" : " — ruler apply 가 포인터를 지웠다") +
				(!survived || propagated ? "" : " — 소스엔 있는데 생성물에 안 들어갔다(에이전트가 못 읽는다)"),
		);
	} finally {
		if (!keepDir) rmSync(gen, { recursive: true, force: true });
		else console.log(`KEEP_SMOKE_DIR=1 — ${gen} 를 지우지 않았다`);
	}

	// ── W:pointer:판단불가 — git 이 답을 못 하면 안 쓰는 쪽으로 떨어지는가 ──
	//
	// `check-ignore` 의 종료코드는 **셋**이다(0 무시함 · 1 무시 안 함 · 그 밖 답을 못 함).
	// 첫 판은 `status === 0` 만 봐서 셋째가 둘째로 뭉개졌고, 그래서 git 이 128 로 죽으면
	// (손상된 저장소 · dubious ownership · 바이너리 부재) **gitignore 된 손글씨 지침 파일에
	// 그대로 썼다**. 위 `W:pointer:생성물` 은 git 이 정상인 환경만 세우므로
	// 이 경로를 **한 번도 안 탄다** — 그래서 판정을 따로 둔다.
	//
	// **양쪽을 잰다.** "못 답하면 안 쓴다"만 재면 `planPointer` 를 "무조건 거부"로 되돌려도
	// 통과한다. 그래서 **저장소가 아닌 곳에서는 여전히 쓰는지**를 함께 단언한다 — 거기서는
	// 무시라는 개념이 없어 쓰는 것이 정답이고, 거부하면 git 을 안 쓰는 소비처에 영영 못 심는다.
	//
	// 손상은 **빈 `.git` 디렉터리**로 만든다 — 권한이 필요 없고 결정적이다. `.git` 이 아예
	// 없는 디렉터리도 똑같이 128 이라 **종료코드로는 둘을 못 가른다**(실측). 가르는 것은
	// `.git` 의 실재 여부이고, 이 판정이 재는 것이 정확히 그 갈림이다.
	const broken = mkdtempSync(join(tmpdir(), "develma-ui-ws-broken-"));
	const noRepo = mkdtempSync(join(tmpdir(), "develma-ui-ws-norepo-"));
	try {
		// (1) 저장소인데 git 이 못 답한다 → 안 쓴다.
		stubConsumer(broken, "broken-consumer");
		mkdirSync(join(broken, ".git"));
		write(join(broken, ".gitignore"), "/CLAUDE.md\n");
		write(join(broken, "CLAUDE.md"), "# broken-consumer\n\n사람이 쓴 문단. 건드리면 안 된다.\n");
		const brokenBefore = readFileSync(join(broken, "CLAUDE.md"), "utf8");
		const probe = runAllowFail("git", ["check-ignore", "-q", "--", "CLAUDE.md"], broken);
		const unanswerable = probe.code !== 0 && probe.code !== 1;

		const guarded = runAllowFail(wrapperBin, ["init", "--yes"], broken);
		const notWritten = readFileSync(join(broken, "CLAUDE.md"), "utf8") === brokenBefore;
		const saidUnknown = guarded.stdout.includes("git 이 답을 못 했다");
		// 거부해도 본문은 준다 — `pointer.mjs` 계약 3번.
		const gaveBlock = guarded.stdout.includes("<!-- /develma-ui:포인터 -->");

		// (2) **음성 대조** — `.git` 이 없으면 무시라는 개념이 없다. 여기서는 여전히 쓴다.
		//
		// **위 픽스처의 하위에 두면 안 된다.** `.git` 은 위로 훑어 찾으므로 `broken/` 안에
		// 두면 방금 만든 손상 `.git` 이 잡혀 음성 대조가 조용히 (1)과 같은 것을 재게 된다.
		stubConsumer(noRepo, "no-repo-consumer");
		write(join(noRepo, "CLAUDE.md"), "# no-repo-consumer\n\n사람이 쓴 문단.\n");
		const plain = runAllowFail(wrapperBin, ["init", "--yes"], noRepo);
		const stillWrites = readFileSync(join(noRepo, "CLAUDE.md"), "utf8").includes("<!-- develma-ui:포인터 -->");

		judge(
			"W:pointer:판단불가",
			unanswerable && guarded.code === 0 && notWritten && saidUnknown && gaveBlock && plain.code === 0 && stillWrites,
			`check-ignore=${probe.code}(0·1 아님=${unanswerable}) exit=${guarded.code}/${plain.code} · ` +
				`손상저장소에안씀=${notWritten} 이유명시=${saidUnknown} 블록제공=${gaveBlock} · ` +
				`저장소아니면여전히씀=${stillWrites}` +
				(notWritten ? "" : " — git 이 답을 못 했는데 썼다(fail-open — 커밋되지 않는 자리일 수 있다)") +
				(saidUnknown ? "" : " — 왜 건너뛰었는지 말하지 않았다") +
				(stillWrites ? "" : " — 저장소가 아닌 곳까지 거부한다(무조건 거부는 이 판정을 공허하게 만든다)") +
				(unanswerable ? "" : " — 픽스처가 128 을 못 만들었다: 이 판정은 아무것도 재지 않았다"),
		);
	} finally {
		if (!keepDir) {
			rmSync(broken, { recursive: true, force: true });
			rmSync(noRepo, { recursive: true, force: true });
		} else console.log(`KEEP_SMOKE_DIR=1 — ${broken} · ${noRepo} 를 지우지 않았다`);
	}

	// ── W:upgrade — 다중 구간을 **설치 전에** 보여주고 멈추는가 ────────
	//
	// **`0.1 → 0.3` 처럼 여러 칸 건너뛰는 것이 기본이다.** 워크스페이스 앱이 정확히 그
	// 상태였고, 그것을 올린 세션이 두 문서를 한 번도 안 열었다 — 이 명령이 생긴 이유다.
	//
	// 위 픽스처는 **지금 만든 tarball**(= 최신 버전)을 물고 있어 구간이 비어 있다. 그래서
	// 여기서 워크스페이스 앱의 모양을 그대로 다시 세운다: 워크스페이스 + 래퍼가 **레지스트리의
	// 옛 버전**을 문다. 도는 코드는 여전히 **지금 tarball 의 것**이다(설치된 옛 버전의 CLI 가
	// 아니라 우리가 만든 `develma-ui.mjs` 를 직접 부른다) — 안 그러면 옛 코드를 재게 된다.
	//
	// 레지스트리는 `registry.ts` 가 이 판정 안에서 띄운 것이다. 네트워크 형편으로 건너뛰는 일이 없다.
	const probe = runAllowFail("npm", ["view", `@develma/ui@${OLD}`, "version"], dir);

	if (probe.code !== 0) {
		judge("W:upgrade", false, `판정용 레지스트리에 못 붙었다 — ${firstLine(probe)}`);
	} else {
		const legacy = mkdtempSync(join(tmpdir(), "develma-ui-ws-legacy-"));
		try {
			writeFileSync(join(legacy, ".npmrc"), projectNpmrc);
			// `dangerouslyAllowAllBuilds` 는 실소비처 흉내다 — 없으면 `pnpm add` 가 의존을 **다 깐
			// 뒤에** `ERR_PNPM_IGNORED_BUILDS` 로 0 이 아닌 코드를 낸다(실측). 그러면 재는 것이
			// 우리 CLI 가 아니라 pnpm 의 빌드 승인 프롬프트가 된다.
			write(join(legacy, "pnpm-workspace.yaml"), 'packages:\n  - "packages/*"\ndangerouslyAllowAllBuilds: true\n');
			write(
				join(legacy, "package.json"),
				JSON.stringify({ name: "legacy-root", private: true, type: "module" }, null, 2),
			);
			write(
				join(legacy, "packages/ui-wrapper/package.json"),
				JSON.stringify(
					{
						name: "ui-wrapper",
						version: "0.0.0",
						private: true,
						type: "module",
						dependencies: { "@develma/ui": OLD },
					},
					null,
					2,
				),
			);
			run("pnpm", ["install", "--no-frozen-lockfile", "--ignore-scripts"], legacy);

			// **지금 tarball 의 CLI 를 부른다** — 설치된 0.1.0 의 것이 아니다(그쪽엔 없다).
			const cli = join(dir, "packages/ui-wrapper/node_modules/@develma/ui/scripts/cli/develma-ui.mjs");
			const upgrade = runAllowFail(process.execPath, [cli, "upgrade", "--to", TARGET], legacy);

			const sections = [...upgrade.stdout.matchAll(/^──── (\d+\.\d+\.\d+) ────$/gm)].map((m) => m[1]);
			const stopped = upgrade.stdout.includes("아직 올리지 않았다");
			// 설치 전에 멈춰야 한다 — 래퍼의 의존이 그대로 옛 버전이어야 한다.
			const manifest = JSON.parse(readFileSync(join(legacy, "packages/ui-wrapper/package.json"), "utf8"));
			const notInstalled = manifest.dependencies["@develma/ui"] === OLD;
			// 재실행 안내가 **있는가**까지만 여기서 본다. 전에는 이 자리가 `--filter` 형태를
			// 문자열로 단언했는데, **그 형태는 이 소비처에서 안 도는 것이었다**(`pkg-ui` bin 이
			// `0.4.0` 에서 생긴다) — 판정이 결함을 잠그고 있었다. **도는지**는 문자열이 아니라
			// 실행으로 재야 하고, 그것이 아래 `W:재실행` 이다.
			const rerun = guidedAfter(upgrade.stdout, "위 내용을 읽고 나서 아래로 실제로 올린다");

			judge(
				"W:upgrade",
				upgrade.code === 0 && sections.length === 2 && stopped && notInstalled && rerun !== "",
				upgrade.code === 0 && sections.length === 2 && stopped && notInstalled && rerun !== ""
					? `${OLD} → ${TARGET} 의 중간 절 ${sections.join(" · ")} 를 설치 전에 전부 보여주고 멈춘다`
					: `exit=${upgrade.code} 절=[${sections.join(",")}](2건이어야 한다) 멈춤=${stopped} ` +
							`미설치=${notInstalled} 재실행안내=${rerun || "(없음)"} — ` +
							`${(upgrade.stderr || upgrade.stdout).split("\n").slice(-3).join(" / ")}`,
			);

			// ── W:재실행 — 안내한 명령이 **그 소비처에서 실제로 도는가** ───────
			//
			// ───────── 이 판정이 없어서 결함이 그대로 나갔다 ─────────
			//
			// `upgrade` 의 **마지막 줄**이 재실행 명령으로 `pnpm --filter <래퍼> exec pkg-ui
			// upgrade --yes` 를 안내했다. **그 소비처에는 그 bin 이 없다** — `pkg-ui` 는
			// `0.4.0` 에서 생겼으므로 `0.3.x` 이하 소비처의 `.bin/` 에 없고, 저 명령은
			// `[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command "pkg-ui" not found` 로 죽는다.
			// **넘으려는 바로 그 한 칸을 못 넘는 명령을 준 것이다.** 본문의 dlx 안내는 맞았고
			// 이 한 줄만 틀려서 눈에 안 띄었다.
			//
			// 위 `W:upgrade` 는 그것을 **못 잡았다.** 안내 문구를 문자열로 대조했을 뿐이라,
			// 그 문자열이 실행 가능한지는 한 번도 안 물었다 — 오히려 틀린 형태를 단언하고
			// 있어서 판정이 결함을 **잠그고** 있었다.
			//
			// 그래서 여기서는 **찍힌 줄을 그대로 꺼내 실제로 태운다.** 문자열 대조가 아니다.
			//
			//   · `--help` 를 덧붙여 태운다. 우리가 재는 실패(`Command … not found`)는 **런처가
			//     명령을 찾는 단계**에서 나므로 인자와 무관하고, `--help` 는 `runUpgrade`·
			//     `runInit` 의 인자 루프에서 즉시 exit 0 이라 **부작용이 없다**(설치가 안 난다).
			//     그래서 뒤이은 `W:upgrade:설치` 의 픽스처 상태를 안 건드린다
			//   · 종료코드만 보지 않는다. bin 이 **있는데도** `--help` 를 모르는 명령은
			//     exit 1 이다 — 그것과 "명령을 못 찾았다"는 다른 사건이다
			//
			// **양쪽을 잰다.** 셋 중 하나라도 빠지면 판정이 공허해진다 —
			//
			//   (1) 옛 소비처(bin 없음): 안내한 줄이 **돈다**
			//   (2) 같은 자리에서 **되돌린 형태(`--filter`)는 죽는다** — 픽스처에 이빨이 있다는
			//       증거다. 이것이 없으면 pnpm 이 언젠가 bin 을 다른 데도 걸기 시작했을 때
			//       (1)이 조용히 공허해진다
			//   (3) 최신 소비처(bin 있음): 안내가 **dlx 가 아니고** 그것도 돈다. 이것이 없으면
			//       "무조건 dlx" 로 되돌려도 (1)(2)가 그대로 통과한다
			//
			// `init` 도 같이 잰다 — 같은 함정이 그 명령의 재실행 줄에도 있었다.
			const legacyUpgrade = runShell(`${rerun} --help`, legacy);
			const legacyUpgradeRuns = legacyUpgrade.code === 0 && !notFound(legacyUpgrade);

			const initOut = runAllowFail(process.execPath, [cli, "init"], legacy);
			const initRerun = guidedAfter(initOut.stdout, "위 내용대로 진행하려면");
			const legacyInit = initRerun ? runShell(`${initRerun} --help`, legacy) : { code: 1, stdout: "", stderr: "" };
			const legacyInitRuns = initRerun !== "" && legacyInit.code === 0 && !notFound(legacyInit);

			// (2) 음성 대조 — 고치기 전에 찍히던 그 형태.
			//
			// "죽었다" 만으로는 이빨이 아니다 — **bin 이 없어서** 죽어야 한다. pnpm 11 은 그 이유를
			// `Command "develma-ui" not found` 로 찍었지만 pnpm 12 는 `--filter … exec` 실패를 전부
			// `"pnpm recursive exec" failed in …` 한 줄로 뭉갠다 — 없는 bin 과 exit 1 로 끝난
			// 명령이 출력으로 안 갈린다. 그래서 문구가 없으면 원인을 직접 본다:
			// 래퍼의 `.bin/` 에 `develma-ui` 가 실제로 없는가.
			const reverted = runShell("pnpm --filter ui-wrapper exec develma-ui upgrade --help", legacy);
			const wrapperHasBin = existsSync(join(legacy, "packages/ui-wrapper/node_modules/.bin/develma-ui"));
			const revertedDies = reverted.code !== 0 && (notFound(reverted) || !wrapperHasBin);

			// (3) bin 이 실재하는 소비처. 위 `dir` 픽스처가 이번 tarball 을 물고 있다.
			// 목표가 더 낮아 되돌리는 방향이라 설치 없이 멈추고 재실행 줄을 낸다.
			const modernOut = runAllowFail(process.execPath, [cli, "upgrade", "--to", TARGET], dir);
			const modernRerun = guidedAfter(modernOut.stdout, "위 내용을 읽고 나서 아래로 실제로 올린다");
			const modernRun = modernRerun ? runShell(`${modernRerun} --help`, dir) : { code: 1, stdout: "", stderr: "" };
			const modernRuns = modernRerun !== "" && modernRun.code === 0 && !notFound(modernRun);
			const modernNotDlx = modernRerun !== "" && !modernRerun.includes("dlx");

			judge(
				"W:재실행",
				legacyUpgradeRuns && legacyInitRuns && revertedDies && modernRuns && modernNotDlx,
				`옛소비처: upgrade=[${rerun}]→${legacyUpgradeRuns} init=[${initRerun}]→${legacyInitRuns} · ` +
					`되돌린형태죽음=${revertedDies}(exit=${reverted.code}) · ` +
					`최신소비처: [${modernRerun}]→${modernRuns} dlx아님=${modernNotDlx}` +
					(legacyUpgradeRuns ? "" : ` — 안내한 upgrade 재실행이 안 돈다: ${firstLine(legacyUpgrade)}`) +
					(legacyInitRuns ? "" : ` — 안내한 init 재실행이 안 돈다: ${firstLine(legacyInit)}`) +
					(revertedDies ? "" : " — 되돌린 형태가 이 픽스처에서 안 죽는다: 이 판정은 아무것도 재지 않았다") +
					(modernRuns ? "" : ` — bin 이 있는 소비처에서 안내가 안 돈다: ${firstLine(modernRun)}`) +
					(modernNotDlx ? "" : " — bin 이 있는데도 dlx 를 안내한다(무조건 dlx 는 이 판정을 공허하게 만든다)"),
			);

			// ── W:upgrade:설치 — `--yes` 와 `--verify` 를 실제로 태운다 ────
			//
			// **이 둘은 지금까지 어떤 판정도 안 탔다**. 설치 경로 전체
			// (`dependentDir`·`checkFonts`·"다음 행동")와 `--verify` 가 무가드였고, 실제로
			// 그 안에 "아무것도 안 돌았는데 돌렸다고 적는" 결함이 있었다.
			//
			// 셋을 잰다. 전부 이 환경에서 **결정적**이다 —
			//   (1) 실제로 올라간다(래퍼 manifest 가 목표 버전이 된다)
			//   (2) `--verify` 는 돌릴 스크립트가 없으면 "검증되지 않았다"고 말하고,
			//       "다음 행동" 1번에 **"돌렸다"를 붙이지 않는다**(`verified` 가 아니라
			//       `verify` 를 보면 여기서 거짓말이 부활한다)
			//   (3) 이 구간의 마이그레이션 문서가 "다음 행동"까지 이어진다 — 문서를 받으면
			//       화면 확인 항목으로, 못 받으면 "본문을 못 가져왔다"로. **둘 중 하나는 반드시
			//       나와야 한다**: 못 가져온 것과 확인할 것이 없는 것은 다르다. 네트워크에 따라
			//       갈리므로 어느 쪽이든 통과하게 짰다
			const applyUp = runAllowFail(process.execPath, [cli, "upgrade", "--to", TARGET, "--yes", "--verify"], legacy);
			const after = JSON.parse(readFileSync(join(legacy, "packages/ui-wrapper/package.json"), "utf8"));
			const installed = after.dependencies["@develma/ui"] !== OLD;
			const saidUnverified = applyUp.stdout.includes("**검증되지 않았다**");
			const noFalseClaim = !applyUp.stdout.includes("(위에서 --verify 로 돌렸다)");
			const migrationCarried =
				applyUp.stdout.includes("**화면을 눈으로 확인한다**") ||
				applyUp.stdout.includes("**이동 절차 본문을 못 가져왔다");

			judge(
				"W:upgrade:설치",
				applyUp.code === 0 && installed && saidUnverified && noFalseClaim && migrationCarried,
				`exit=${applyUp.code} 설치됨=${installed} 미검증명시=${saidUnverified} 거짓주장없음=${noFalseClaim} ` +
					`이동절차이어짐=${migrationCarried}` +
					(noFalseClaim ? "" : " — 아무것도 안 돌았는데 --verify 로 돌렸다고 적었다") +
					(migrationCarried ? "" : " — 본문을 못 가져온 것이 '확인할 것 없음'과 구별되지 않는다"),
			);
		} finally {
			if (!keepDir) rmSync(legacy, { recursive: true, force: true });
			else console.log(`KEEP_SMOKE_DIR=1 — ${legacy} 를 지우지 않았다`);
		}
	}

	return summarize();
}

function summarize(): number {
	const failed = results.filter((r) => !r.ok);
	console.log(`\n${results.length - failed.length}/${results.length} 통과`);
	return failed.length ? 1 : 0;
}
