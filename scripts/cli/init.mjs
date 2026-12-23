// `develma-ui init` — 새 소비처를 온보딩한다.
//
// ───────── 자동화 경계 ─────────
//
// **되돌리기 쉬운 것은 자동, 위치를 추측해야 하는 것은 안내만.**
//
//   · **의존성 설치(자동)** — `pnpm add` 는 `package.json`·lockfile 만 바꾼다. 둘 다
//     `git diff` 로 즉시 드러나고 `git checkout` 한 줄로 되돌아간다. 사람이 손으로 쳐도
//     똑같이 일어나는 일이라 "남의 저장소에 낯선 파일이 생긴다"는 위험이 없다
//   · **CSS 진입점(안내만)** — 어떤 파일이 진입점인지 판단할 근거가 없다(어느 앱은
//     `packages/ui/src/theme.css`, 단일 앱이면 `src/index.css` 일 수도 있다). 잘못
//     추측해 쓰면 사람이 쓴 CSS 가 오염된다. `develma-ui-issue` 가 소비처 파일을 쓰지 않는
//     것과 같은 근거다
//   · **에이전트 지침 포인터(물어보고 자동)** — 예외다. 근거는 `pointer.mjs` 상단 —
//     **절차가 아니라 포인터**라 낡지 않고, 마커 블록이라 멱등하며, 거부 경로가 있다
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { applyCommand, planPointer, pointerBody, pointerState, writePointer } from "./pointer.mjs";
import { collect, findRoots, invocationFor, invocationPlanFor } from "./version-probe.mjs";

const PKG = "@develma/ui";

// `@develma/ui` 없이는 아무것도 안 돌아가는 것들. optional peer(storybook 툴체인 6종)는 뺀다 —
// 카탈로그를 안 쓰는 소비처가 약 80 MB 를 무는 것을 피한다.
const REQUIRED = ["react", "react-dom", "react-aria", "react-aria-components"];

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

const USAGE = `사용법: develma-ui init [옵션]

  이 프로젝트에 ${PKG} 를 붙인다. 필수 의존성을 맞추고, 나머지는 안내한다.

옵션
  -y, --yes          확인 없이 설치까지 진행한다
      --no-pointer   에이전트 지침(CLAUDE.md 등)에 포인터를 심지 않는다
  -h, --help         이 도움말

  기본은 **무엇을 할지 보여주고 멈춘다** — 읽고 나서 -y 로 다시 실행한다.`;

export const runInit = (argv) => {
	let yes = false;
	let pointer = true;

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "-h" || arg === "--help") {
			console.log(USAGE);
			process.exit(0);
		} else if (arg === "-y" || arg === "--yes") {
			yes = true;
		} else if (arg === "--no-pointer") {
			pointer = false;
		} else {
			die(`모르는 인자: ${arg}`, "", USAGE);
		}
	}

	const roots = findRoots();
	if (!roots) die("package.json 을 찾지 못했다 — 소비 프로젝트 디렉터리에서 실행할 것.");
	const { appRoot, wsRoot, isWorkspace } = roots;

	const appPkg = JSON.parse(readFileSync(join(appRoot, "package.json"), "utf8"));

	console.log(`소비처: ${appPkg.name ?? "(이름 없음)"} @ ${appRoot}`);
	console.log(`형태:   ${isWorkspace ? `pnpm 워크스페이스 (최상위 ${wsRoot})` : "단일 패키지"}`);
	console.log("");

	// ── 1. 무엇이 빠졌나 ──────────────────────────────────────────────
	//
	// 버전은 **워크스페이스 최상위 기준**이다. 하위 앱에만 있는 것은 다른 앱이 못 쓴다.
	const missing = [PKG, ...REQUIRED].filter((name) => collect(name, wsRoot).versions.length === 0);

	if (missing.length === 0) {
		console.log("필수 의존성은 이미 다 있다.");
	} else {
		console.log(`빠진 의존성 ${missing.length}개:`);
		for (const name of missing) console.log(`  - ${name}`);
		console.log("");
		console.log("설치할 명령:");
		console.log(`  pnpm add ${missing.join(" ")}`);
	}
	console.log("");

	// ── 2. 포인터를 어디에 심을 것인가 ────────────────────────────────
	//
	// 포인터는 **워크스페이스 최상위**에 심는다 — 에이전트가 읽는 지침은 저장소 루트에 있다.
	//
	// **어디에 쓸지는 `planPointer` 가 정한다.** 생성물·gitignore 대상에 쓰면 커밋되지 않고
	// 다음 재생성이 지운다(`pointer.mjs` "생성물에 쓰지 않는다"). ruler 소비처면 생성물이
	// 아니라 `.ruler/` 소스로 간다.
	const pointerRoot = isWorkspace ? wsRoot : appRoot;
	// **포인터에는 설치형을 적는다** — 그 블록은 소비처 저장소에 **남는** 것이라 "지금 도는
	// 형태"를 박아 두면 다음 릴리스에 낡는다. 아직 bin 이 없는 소비처(= `init` 을 `upgrade`
	// 보다 먼저 돌린 경우)를 위해서는 블록 안에 dlx 폴백이 함께 들어간다
	// (`pointer.mjs` §pointerBody) — 그 폴백은 버전과 무관해서 낡지 않는다.
	//
	// **두 줄 다 `invocationFor` 를 거친다.** 블록이 말하는 것은 "버전을 올릴 때"와
	// "`@develma/ui` 를 고쳐야 할 때" 둘인데, 워크스페이스 소비처에서 맨 `pnpm exec` 는 어느
	// 쪽이든 `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` 로 죽는다 — 하나만 거치면 나머지가
	// 조용히 안 도는 명령이 된다.
	const pointerCalls = {
		upgrade: `${invocationFor("develma-ui", roots)} upgrade`,
		issue: invocationFor("develma-ui-issue", roots),
	};
	const plan = pointer ? planPointer(pointerRoot) : { mode: "거부", targets: [], refused: [] };
	const docs = plan.targets.filter((path) => pointerState(path, pointerCalls) !== "최신");
	// 심을 자리가 실재하는가. 거짓이면 §안내로 떨어진다 — `--no-pointer` 도 이쪽이다.
	const planted = pointer && plan.mode !== "거부";

	if (pointer) {
		console.log("에이전트 지침 포인터:");
		for (const { path, why } of plan.refused) {
			console.log(`  건너뜀: ${relative(pointerRoot, path)} — ${why}`);
		}
		if (plan.mode === "ruler") {
			console.log(`  대상: ${relative(pointerRoot, plan.targets[0])}`);
			console.log(
				"        (이 저장소는 ruler 를 쓴다 — 생성물이 아니라 **소스**에 쓴다. 그래야 커밋되고 안 지워진다.)",
			);
		}
		if (!planted) {
			console.log("  쓸 수 있는 자리가 없다 — 아래 §안내로 떨어진다.");
		} else if (docs.length === 0) {
			console.log("  이미 최신이다 — 바뀌는 것이 없다.");
		} else {
			for (const path of docs) {
				console.log(`  ${relative(pointerRoot, path)} — ${pointerState(path, pointerCalls)}`);
			}
			console.log("");
			console.log("  심는 것은 **절차가 아니라 포인터 한 블록**이다 — 버전과 무관하므로 낡지 않는다.");
			console.log("  마커로 감싸므로 두 번 돌려도 중복되지 않고, 그 밖은 안 건드린다.");
		}
		console.log("");
	}

	// ── 3. 여기서 멈춘다 ──────────────────────────────────────────────
	if (!yes) {
		// **무엇을 쓸지도 보여준다.** 계약 1번은 "무엇을 **어디에** 쓸지 보여주고"인데, 전에는
		// 파일 이름만 찍고 본문은 지침 파일이 하나도 없을 때만 찍었다 — 절반만 지킨 것이다
		//. `--yes` 없이 도는 이 자리가 정확히 "보여주고 멈춘다"의 자리다.
		if (planted && docs.length > 0) {
			console.log("심을 블록(이것 전부, 이대로):");
			console.log("");
			for (const line of pointerBody(pointerCalls).split("\n")) console.log(`    ${line}`);
			console.log("");
		}
		printGuide({ pointerRoot, pointerCalls, roots, plan, pointer, planted });
		console.log("==== 아직 아무것도 안 했다 ====");
		console.log("");
		console.log("위 내용대로 진행하려면:");
		// **여기는 "지금 도는 형태"다.** 이 줄은 지금 다시 치라고 주는 것이므로, 아직 bin 이
		// 없는 소비처(설치 전 `dlx` 온보딩이 정확히 그 자리다)에 설치형을 찍으면 그 명령이
		// `Command "develma-ui" not found` 로 죽는다 — `upgrade` 의 마지막 줄과 같은 결함이다.
		console.log(`  ${invocationPlanFor("develma-ui", roots).command} init --yes`);
		console.log("");
		console.log("포인터를 원하지 않으면 --no-pointer 를 함께 준다.");
		process.exit(0);
	}

	// ── 4. 실행 ───────────────────────────────────────────────────────
	if (missing.length > 0) {
		console.log("==== 의존성을 설치한다 ====");
		const result = spawnSync("pnpm", ["add", ...missing], { cwd: appRoot, stdio: "inherit" });
		if (result.status !== 0) die("pnpm add 가 실패했다.");
		console.log("");
	}

	if (planted && docs.length > 0) {
		console.log("==== 포인터를 심는다 ====");
		for (const path of docs) {
			// ruler 소스는 우리가 **새로 만드는** 것이 목적이라 `create` 를 연다(`pointer.mjs`).
			const changed = writePointer(path, pointerCalls, { create: plan.mode === "ruler" });
			console.log(`  ${changed ? "갱신" : "변화 없음"}: ${relative(pointerRoot, path)}`);
		}
		console.log("");
	}

	printGuide({ pointerRoot, pointerCalls, roots, plan, pointer, planted });

	console.log("==== 다음 행동 ====");
	let n = 0;
	console.log(`${++n}. 위 CSS 진입점 줄을 이 앱의 진입 CSS 파일 맨 앞에 붙여넣는다.`);
	console.log(`${++n}. 다크를 쓰지 않는 앱이면 <html data-ui-theme="light"> 로 고정한다. 안 적으면 OS 설정을 따른다.`);
	// **심은 것만으로는 생성물에 안 나타난다.** ruler 소스를 고쳤으면 apply 를 돌려야
	// `CLAUDE.md`·`AGENTS.md` 에 반영된다 — 안 돌리면 이번에도 아무에게도 전달되지 않는다.
	if (plan.mode === "ruler" && docs.length > 0) {
		console.log(
			`${++n}. **\`${applyCommand(pointerRoot)}\` 를 돌린다** — .ruler/ 소스는 그래야 CLAUDE.md·AGENTS.md 에 반영된다.`,
		);
		console.log(`${++n}. ${relative(pointerRoot, plan.targets[0])} 를 커밋한다 (생성물은 커밋하지 않는다).`);
	}
	console.log(`${++n}. 빌드가 통과하는지 확인하고 커밋한다.`);
};

/**
 * 자동화하지 않는 것들의 안내.
 *
 * **`--yes` 여부와 무관하게 같은 내용을 낸다** — 사람이 읽는 출력과 에이전트가 읽는 것이
 * 같은 바이트열이어야 한다. 두 벌로 만들면 그 둘이 갈린다.
 */
const printGuide = ({ pointerRoot, pointerCalls, roots, plan, pointer, planted }) => {
	console.log("==== CSS 진입점 (직접 붙여넣는다) ====");
	console.log("");
	console.log("  이 앱이 실제로 쓰는 CSS 진입점의 **맨 앞**에 넣는다. Tailwind 를 쓰면 그보다도 먼저다:");
	console.log("");
	console.log('    @import "@develma/ui/styles.css";');
	console.log('    @import "./brand.css";         /* `develma-ui theme --accent …` 의 출력 */');
	console.log("");
	console.log("  어느 파일인지는 이 명령이 추측하지 않는다 — 틀리면 사람이 쓴 CSS 를 덮는다.");
	console.log("");

	if (roots.isWorkspace) {
		// 이번에 드러난 결함이다 — `pnpm exec` 는 워크스페이스 루트에서 재귀로
		// 돌고, `@develma/ui` 를 안 문 첫 프로젝트에서 죽는다. README 는 앱 하나짜리 소비처를
		// 전제로 쓰여 있어서 이 형태를 안 다뤘다.
		//
		// **이 블록의 주제는 `--filter` 형태 자체다** — 그래서 설치형을 그대로 싣는다. 다만
		// 아직 안 걸린 bin 은 **그렇다고 적는다**: `0.1.x` 소비처에서는 이 중
		// 실재하지 않는 것이 `Command … not found` 로 죽는다(실측). 이 목록을 그대로 복사한 사람이 그 자리에서 막히는 것이 이번에 고친 결함과
		// 같은 부류다.
		console.log("==== 워크스페이스에서 bin 부르기 ====");
		console.log("");
		console.log("  pnpm 은 bin 을 **그 패키지를 직접 의존하는 프로젝트**의 node_modules/.bin/ 에만 건다.");
		console.log("  워크스페이스 루트에서 `pnpm exec` 는 재귀로 돌아 첫 프로젝트에서 죽는다. 이 프로젝트에서는:");
		console.log("");
		for (const command of ["develma-ui", "develma-ui-issue", "develma-ui-storybook"]) {
			const bin = invocationPlanFor(command, roots);
			console.log(`    ${bin.installedForm}${bin.installed ? "" : "   ← 지금 이 판에는 없다"}`);
		}
		console.log("");
	}

	// **안 심는 모든 경우에 본문을 찍는다.** 계약 3번("거부하면 같은 문장을 찍어 주고 끝낸다 —
	// 아무것도 안 주고 마는 것과 다르다")이 실제로 지켜지는 자리다. 예전에는 이 블록이
	// `pointer &&` 로 막혀 있어서 **`--no-pointer` 가 한 글자도 안 찍었다**.
	// 이유는 셋으로 갈리지만 결론은 하나다 — 사람이 직접 넣을 수 있게 본문을 준다.
	if (!planted) {
		console.log("==== 에이전트 지침 포인터 (직접 넣는다) ====");
		console.log("");
		if (!pointer) {
			console.log("  --no-pointer 로 거부했다 — 아무것도 쓰지 않았다.");
		} else if (plan.refused.length > 0) {
			console.log("  쓸 수 있는 자리가 없다:");
			for (const { path, why } of plan.refused) {
				console.log(`    ${relative(pointerRoot, path)} — ${why}`);
			}
		} else {
			console.log(`  ${pointerRoot} 에 CLAUDE.md·AGENTS.md·GEMINI.md 가 없다 — 심을 곳이 없다.`);
		}
		console.log("");
		console.log("  이 프로젝트의 에이전트 지침에 아래를 직접 넣으면, 다음 세션이 버전을 올릴 때");
		console.log("  `package.json` 을 직접 고치지 않고 `@develma/ui` 를 고쳐야 할 때 이슈로 간다:");
		console.log("");
		for (const line of pointerBody(pointerCalls).split("\n")) console.log(`    ${line}`);
		console.log("");
	}

	// **여기는 "지금 치면 도는 것"만 싣는다.** 위 §워크스페이스 블록과 역할이 다르다 — 저기는
	// 형태를 설명하는 자리고 여기는 **가져다 쓰라고 주는 자리**다. 아직 안 걸린 bin 은 설치
	// 없이 도는 dlx 형태로 나간다.
	const usable = [
		["develma-ui", "upgrade", "버전을 올린다(변경 목록을 먼저 보여준다)"],
		["develma-ui-storybook", "", "이 프로젝트 테마로 카탈로그를 띄운다"],
		["develma-ui", "theme --accent '#…'", "강조색 하나에서 앱의 색 파일을 만든다"],
		["develma-ui-issue", "", "문제가 있거나 바꿔 달라고 할 때"],
	].map(([command, sub, why]) => [`${invocationPlanFor(command, roots).command}${sub ? ` ${sub}` : ""}`, why]);
	const width = Math.max(...usable.map(([call]) => call.length));

	console.log("==== 그 밖에 쓸 수 있는 것 ====");
	console.log("");
	for (const [call, why] of usable) console.log(`  ${call.padEnd(width)}  ${why}`);
	console.log("");
	console.log(`  설치·오버라이드 계약 전문: node_modules/${PKG}/README.md`);
	console.log("");
};
