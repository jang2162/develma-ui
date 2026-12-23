/**
 * 공개 API 표면 게이트 — **표면이 언제 바뀌었는지**를 재는 유일한 자리다.
 *
 * 두 가지를 한 번에 대조하고, 어긋나면 갱신 명령을 찍고 exit 1 한다.
 *
 * | 무엇                      | 스냅샷                             | 도구                                |
 * | ------------------------- | ---------------------------------- | ----------------------------------- |
 * | `.d.ts` 타입 표면         | `etc/develma-ui.api.md`                | `@microsoft/api-extractor`          |
 * | `package.json` 계약 4필드 | `etc/develma-ui.package-contract.json` | 이 파일 아래쪽 (`sortDeep` + 대조)  |
 *
 * `--write` 를 주면 둘 다 갱신한다(`pnpm api:report`). 안 주면 검사만 한다(`pnpm api:check`).
 * **둘 다 `dist/` 를 읽으므로 `pnpm build` 가 선행 조건이고, 그 전제를 스스로 확인한다** —
 * `dist` 가 소스보다 낡았으면 대조하지 않고 즉시 죽는다(아래 "0. `dist` 신선도").
 *
 * ## 왜 스토리(`src/stories/Tests/`)가 아닌가 — 실측으로 탈락했다
 *
 * 브라우저 모드 스토리에서 `import.meta.glob("dist/**\/*.d.ts")` 는 **읽히기는 한다**(145개).
 * 그러나 CI 의 `test` 잡은 `pnpm build` 를 돌리지 않고 `dist` 는 gitignore 라, 그 잡에서는
 * glob 이 **0개**를 잡는다. 비어 있음 단언이 있으면 CI 에서 항상 빨갛고, 없으면 **조용히
 * 공허해진다**. 로컬에서도
 * `dist/` 는 마지막 빌드가 남긴 것이라 옛 표면과 비교하게 된다.
 *
 * ## 이 게이트가 잡는 것 (뮤테이션 실측)
 *
 * 배럴 export 제거 · 공개 Props 타입 넓힘 · prop 추가 · union 멤버 추가 · 반환 타입 변경 ·
 * 제네릭 제약 변경 · `exports`/`files`/`bin`/`peerDependencies` 변경.
 *
 * JSDoc 문구만 고치거나 내부 구조분해 파라미터를 개명하는 것은 **일부러 안 잡는다** —
 * api-extractor 가 파라미터를 `(input: XProps)` 로 정규화하므로 거짓 양성이 안 난다.
 *
 * ## 이 게이트가 못 잡는 것 (장부)
 *
 * - **배럴에서 이름을 얻을 수 없는 내부 타입 안의 변경.** `ae-forgotten-export` 경고가
 *   그 목록의 단일 출처다 — **경고가 늘면 사각지대가 는 것이다.** 예: `IconDomProps` 의
 *   prop 을 넓혀도 리포트가 안 움직인다(실측). 남은 것의 목록은 리포트 안의 그 경고다.
 * - **`.d.ts` 를 안 거치는 계약** — 시멘틱 토큰 이름, CLI 인자·종료코드, CSS 진입점.
 *   `docs/guides/versioning.md` 표의 대상이지만 이 게이트의 대상이 아니다.
 * - **표면이 바뀐 것이 major 인지 minor 인지.** 그 판정은 사람이 `docs/guides/versioning.md` 로
 *   한다. 이 게이트는 "바뀌었다"까지만 말한다.
 *
 * ## TypeScript 를 올릴 때 반드시 함께 확인한다 (완화책 없는 취약성)
 *
 * api-extractor 는 **자기가 번들한 TypeScript** 로 분석한다(7.58 까지 5.9.3, 7.61 부터 6.0.3 —
 * 실행 로그의 "Analysis will use the bundled TypeScript version" 줄이 판을 찍는다). 저장소의
 * `typescript@7` 은 네이티브라 JS 컴파일러 API 가 없고, `--typescript-compiler-folder` 로
 * `@typescript/typescript6` 를 가리키면 거부한다(실측: "not a TypeScript compiler package").
 * **즉 분석 컴파일러를 우리가 고를 수 없다.**
 *
 * `dist/**\/*.d.ts` 는 `vite-plugin-dts`(→ `@typescript/typescript6`)가 낸 것이므로, 그쪽
 * 툴체인을 올리다 그 번들 판이 못 읽는 문법이 나오면 **이 게이트가 통째로 죽는다.** 지금은
 * 컴파일 에러 0건으로 통과한다.
 *
 * 받아들인 이유는 **그때 요란하게 죽기 때문**이다(조용히 통과하지 않는다). 깨졌을 때의
 * 대안은 `@typescript/typescript6` 의 컴파일러 API 로 배럴 export 를 직접 열거하는 손수
 * 스냅샷인데, **거짓 양성(구조분해 파라미터 개명)과 누락(제네릭 제약 변경) 중 하나를
 * 반드시 안는다** — 근거는 위 설계 문서 §2.2 의 뮤테이션 표다.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "..");
const DIST = resolve(REPO, "dist");
const WRITE = process.argv.includes("--write");
const CONTRACT_PATH = resolve(REPO, "etc/develma-ui.package-contract.json");
const HINT = "→ 갱신: `pnpm build && pnpm api:report` 로 스냅샷을 다시 만들고 diff 를 리뷰해 커밋한다.";

if (!existsSync(resolve(DIST, "index.d.ts"))) {
	console.error("dist/index.d.ts 가 없다 — 이 게이트는 빌드 산출물을 읽는다. 먼저 `pnpm build` 를 돌릴 것.");
	process.exit(1);
}

// ── 0. `dist` 신선도 ─────────────────────────────────────────────────
//
// **존재만 보면 낡은 산출물을 재고 통과한다.** 리뷰 중 실제로 걸렸다 — 소스를 고쳤는데
// `tsc` 가 죽어 빌드가 실패했고, 그 뒤 `pnpm api:check` 를 단독으로 돌리자 **직전 빌드의
// `dist` 를 대조해 EXIT 0** 이 나왔다. 스냅샷 게이트가 낡은 것을 재면 그 순간 공허해진다.
//
// 두 실사용 호출처(pre-push `api-surface` 잡 · CI `build` 잡)는 `pnpm build && …` 로 묶여
// 있어 안전하지만, 게이트가 **자기 전제를 스스로 확인하지 않는 것**이 결함이다.
//
// 비교 대상은 `dist/**/*.d.ts` 가 **실제로 나온 소스**뿐이다 — `dist` 의 경로에서 `src` 의
// 짝을 되찾아 그것들만 본다. `src/stories/**` 를 통째로 훑지 않는 이유가 이것이다:
// 스토리는 `tsconfig.build.json` 의 `exclude` 라 표면에 못 닿는데, 훑으면 스토리 한 줄만
// 고쳐도 "빌드하라"가 떠서 **거짓 양성**이 된다.
//
// 새 파일 추가는 짝이 없어 안 보이지만, 그것이 표면에 닿으려면 `src/index.ts` 를 함께
// 고쳐야 하고 그쪽은 짝이 있다.
const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
		e.isDirectory() ? walk(resolve(dir, e.name)) : [resolve(dir, e.name)],
	);

const distMtime = statSync(resolve(DIST, "index.d.ts")).mtimeMs;
let stale = null;

for (const dts of walk(DIST).filter((f) => f.endsWith(".d.ts"))) {
	const base = resolve(REPO, "src", relative(DIST, dts).replace(/\.d\.ts$/, ""));
	const src = [".ts", ".tsx"].map((ext) => base + ext).find(existsSync);
	if (!src) continue;

	const mtime = statSync(src).mtimeMs;
	if (mtime > distMtime && (!stale || mtime > stale.mtime)) stale = { src, mtime };
}

if (stale) {
	console.error(
		`dist 가 낡았다 — ${relative(REPO, stale.src)} 가 dist/index.d.ts 보다 나중에 바뀌었다.\n` +
			"이 게이트는 빌드 산출물을 읽으므로 낡은 dist 를 재면 결과가 무의미하다.\n" +
			"→ 먼저 `pnpm build` 를 돌릴 것.",
	);
	process.exit(1);
}

let failed = false;

// api-extractor 는 `reportFolder` 를 **만들지 않는다** — 없으면 "Please make sure the
// target folder exists" 로 죽는다(실측). 두 스냅샷이 같은 디렉터리를 쓰므로 여기서 한 번
// 만든다.
mkdirSync(dirname(CONTRACT_PATH), { recursive: true });

// ── 1. `.d.ts` 타입 표면 ────────────────────────────────────────────
//
// `--local` 은 리포트를 temp 에서 etc 로 **복사**하고, 없으면 만든다. 그것을 뺀 호출은
// 기존 리포트와 대조해 다르면 exit 1 한다 — 그게 검사 모드다.
//
// **검사 모드에는 `--print-api-report-diff` 를 반드시 붙인다.** 없으면 "You have changed
// the API signature" 한 줄뿐이라 **무엇이** 바뀌었는지 사람이 파일을 열어야 안다. 붙이면
// 바뀐 선언을 unified diff 로 찍는다(실측: `- disabledMode?: DISABLED_MODE` /
// `+ disabledMode?: string`). 게이트는 지목까지 해야 쓸모가 있다.
try {
	execFileSync("pnpm", ["exec", "api-extractor", "run", ...(WRITE ? ["--local"] : ["--print-api-report-diff"])], {
		cwd: REPO,
		stdio: "inherit",
	});
} catch {
	// api-extractor 가 이미 무엇이 다른지 찍었다. 여기서는 갱신 방법만 덧붙인다.
	console.error(`\n.d.ts 표면이 etc/develma-ui.api.md 와 다르다.\n${HINT}`);
	failed = true;
}

// ── 2. `package.json` 계약 4필드 ────────────────────────────────────
//
// `docs/guides/versioning.md` 의 "무엇이 공개 API 인가" 표가 이 넷을 공개 API 로 규정하는데,
// **바뀐 것을 재는 게이트가 하나도 없었다.** 스모크는 동작을 재지 선언을 안 본다 —
// 특히 `peerDependencies` 하한 상향은 소비처 설치를 깨는 major 급 변경인데
// 스모크 소비처가 자기 버전 목록을 직접 쓰므로(`scripts/smoke/run.ts`) **무증상이다.**
//
// `version` 은 일부러 뺀다 — 릴리스마다 바뀌므로 넣으면 매번 스냅샷이 흔들려
// "표면이 바뀌었다"는 신호가 묻힌다.
const sortDeep = (value) => {
	if (Array.isArray(value)) return value.map(sortDeep);
	if (value && typeof value === "object") {
		return Object.fromEntries(
			Object.keys(value)
				.toSorted()
				.map((k) => [k, sortDeep(value[k])]),
		);
	}
	return value;
};

const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
const contract =
	JSON.stringify(
		sortDeep({
			name: pkg.name,
			bin: pkg.bin,
			exports: pkg.exports,
			files: pkg.files,
			peerDependencies: pkg.peerDependencies,
			peerDependenciesMeta: pkg.peerDependenciesMeta,
		}),
		null,
		"\t",
	) + "\n";

// **생성기가 oxfmt 를 직접 부른다.** 안 그러면 lefthook pre-commit 의 `fmt` 잡이 커밋할 때
// 짧은 배열(`files`)을 한 줄로 접어(1,268 B → 1,257 B) 다음 `api:check` 가 실패한다 —
// 실제 훅을 돌려 재현했다. `src/tw.tokens.ts` 가 겪고 있는 것과 같은 부류이고, 그쪽 장부가
// 적어 둔 "생성기가 oxfmt 를 직접 부르면 닫힌다"를 여기서는 처음부터 그렇게 한다.
//
// 검사 모드도 같은 파이프라인을 타야 한다 — `temp/` 에 쓰고 포맷한 뒤 커밋된 것과 비교한다.
// (`etc/develma-ui.api.md` 는 반대로 `.prettierignore` 로 뺀다. api-extractor 가 자기 형식으로
//  다시 쓰고 그 형식으로 대조하므로, oxfmt 를 태우면 양방향 충돌이 난다.)
const writeFormatted = (path, content) => {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content);
	execFileSync("pnpm", ["exec", "oxfmt", path], { cwd: REPO, stdio: "ignore" });
	return readFileSync(path, "utf8");
};

if (WRITE) {
	writeFormatted(CONTRACT_PATH, contract);
	console.log(`package.json 계약 스냅샷을 갱신했다 — ${CONTRACT_PATH.slice(REPO.length + 1)}`);
} else if (!existsSync(CONTRACT_PATH)) {
	console.error(`\npackage.json 계약 스냅샷이 없다 — ${CONTRACT_PATH.slice(REPO.length + 1)}\n${HINT}`);
	failed = true;
} else if (
	readFileSync(CONTRACT_PATH, "utf8") !== writeFormatted(resolve(REPO, "temp/package-contract.json"), contract)
) {
	// api-extractor 의 `--print-api-report-diff` 와 같은 이유로 **무엇이** 달라졌는지 찍는다.
	// 한 줄짜리 "다르다"는 사람이 파일을 열게 만들고, 그러면 게이트가 무시되기 시작한다.
	const before = readFileSync(CONTRACT_PATH, "utf8").split("\n");
	const after = readFileSync(resolve(REPO, "temp/package-contract.json"), "utf8").split("\n");
	const removed = before.filter((l) => !after.includes(l) && l.trim());
	const added = after.filter((l) => !before.includes(l) && l.trim());

	console.error(
		"\npackage.json 의 공개 계약(exports · files · bin · peerDependencies)이 스냅샷과 다르다.\n" +
			[...removed.map((l) => `- ${l.trim()}`), ...added.map((l) => `+ ${l.trim()}`)].join("\n") +
			"\n등급 판정은 `docs/guides/versioning.md` 의 표로 한다 — 경로·CLI 제거와 peer 하한 상향은 major 다.\n" +
			HINT,
	);
	failed = true;
} else {
	console.log("package.json 계약 스냅샷 일치 — exports · files · bin · peerDependencies");
}

process.exit(failed ? 1 : 0);
