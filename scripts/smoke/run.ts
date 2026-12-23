import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
	chmodSync,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { buildVersion } from "../build-info.mjs";
import { packTarball } from "./tarball.ts";

const REPO = resolve(import.meta.dirname, "../..");
/** 픽스처 앱의 강조색. 패키지 기본값과 달라야 "앱의 색이 먹었다"가 증명된다. */
const ACCENT = "#00708c";
const ACCENT_RGB = "rgb(0, 112, 140)";

const results: { id: string; ok: boolean; detail: string }[] = [];

const judge = (id: string, ok: boolean, detail: string) => {
	results.push({ id, ok, detail });
	console.log(`${ok ? "✅" : "❌"} ${id} — ${detail}`);
};

const run = (cmd: string, args: string[], cwd: string) =>
	execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/** 실패를 **지목하는** 마지막 줄. 첫 줄은 대개 "본문을 썼다" 라 무엇이 깨졌는지를 안 담는다. */
const lastLine = (output: string) =>
	output
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean)
		.at(-1) ?? "(출력 없음)";

const summarize = () => {
	const failed = results.filter((r) => !r.ok);
	console.log(`\n${results.length - failed.length}/${results.length} 통과`);
	return failed.length ? 1 : 0;
};

// ── 1. 패키지를 tarball 로 만든다 ──────────────────────────────────
const tarball = packTarball();

// ── 2. 저장소 밖에 소비 프로젝트를 세운다 ──────────────────────────
const dir = mkdtempSync(join(tmpdir(), "develma-ui-smoke-"));

// **끝나면 반드시 지운다.** 정리 전 이 머신에 `develma-ui-smoke-*` 가
// 11개/2.4GB 쌓여 있었다(런당 ~220MB, pre-push 게이트라 push 마다 늘어남). 실패를
// 디버깅하려고 남기고 싶으면 `KEEP_SMOKE_DIR=1 pnpm smoke` 로 옵트인한다. 아래 `main()`
// 이 어느 경로로 끝나든(판정 A 실패로 조기 종료·예외·정상 종료) `finally` 가 항상 돈다 —
// `process.exit` 는 이 최상위 `try` **바깥**, `finally` 가 끝난 뒤 딱 한 번만 부른다.
// (`try` 안에서 `process.exit` 를 부르면 스택을 정리하지 않고 프로세스를 끝내
// `finally` 가 못 돈다 — 실측.)
const keepDir = process.env.KEEP_SMOKE_DIR === "1";

let exitCode = 1;
try {
	exitCode = await main();
} finally {
	if (keepDir) {
		console.log(`\nKEEP_SMOKE_DIR=1 — ${dir} 를 지우지 않았다`);
	} else {
		rmSync(dir, { recursive: true, force: true });
	}
}
process.exit(exitCode);

/** 임시 저장소에서 판 이름을 만들어 보고, 틀린 것만 돌려준다. */
function checkBuildVersion(): string[] {
	const repo = mkdtempSync(join(tmpdir(), "develma-ui-build-"));
	const git = (...args: string[]) =>
		execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
			cwd: repo,
			stdio: "ignore",
		});
	const failed: string[] = [];
	const expectVersion = (name: string, pattern: RegExp, env: Record<string, string> = {}) => {
		const version = buildVersion("1.2.0", { cwd: repo, env });
		if (!pattern.test(version)) failed.push(`${name}=${version}`);
	};
	try {
		expectVersion("저장소아님", /^1\.2\.0-dev$/);
		expectVersion("git이답못함", /^1\.2\.0$/, { GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "v1.2.0" });
		git("init", "-q");
		writeFileSync(join(repo, "a"), "1");
		git("add", "a");
		git("commit", "-qm", "a", "--no-verify");
		expectVersion("태그없음", /^1\.2\.0-dev\+[0-9a-f]{7}$/);
		expectVersion("CI의태그", /^1\.2\.0$/, { GITHUB_REF_TYPE: "tag", GITHUB_REF_NAME: "v1.2.0" });
		git("tag", "v1.1.0");
		expectVersion("다른태그", /^1\.2\.0-dev\+/);
		git("tag", "v1.2.0");
		expectVersion("태그", /^1\.2\.0$/);
		writeFileSync(join(repo, "a"), "2");
		expectVersion("고친채", /^1\.2\.0-dev\+[0-9a-f]{7}\.dirty$/);
	} finally {
		rmSync(repo, { recursive: true, force: true });
	}
	return failed;
}

async function main(): Promise<number> {
	cpSync(join(REPO, "scripts/smoke/fixture"), dir, { recursive: true });

	writeFileSync(
		join(dir, "package.json"),
		JSON.stringify(
			{
				name: "smoke-consumer",
				private: true,
				type: "module",
				scripts: { build: "vite build" },
				dependencies: {
					"@develma/ui": `file:${tarball}`,
					react: "^19.2.8",
					"react-dom": "^19.2.8",
				},
				devDependencies: {
					"@types/react": "^19.2.17",
					"@types/react-dom": "^19.2.3",
					"@vitejs/plugin-react": "^6.0.4",
					typescript: "^7.0.2",
					vite: "^8.1.5",
				},
			},
			null,
			2,
		),
	);

	// ── 판정 A: 설치와 빌드가 되는가 ───────────────────────────────────
	//
	// 앱의 색은 README 가 안내하는 그대로 만든다: `develma-ui theme … > brand.css`.
	try {
		run("pnpm", ["install", "--no-frozen-lockfile"], dir);
		writeFileSync(join(dir, "brand.css"), run("pnpm", ["exec", "develma-ui", "theme", "--accent", ACCENT], dir));
		run("pnpm", ["build"], dir);
		judge("A", true, "설치·빌드 성공");
	} catch (e) {
		judge("A", false, `설치 또는 빌드 실패 — ${(e as Error).message.slice(0, 400)}`);
		return summarize();
	}

	// A:public — 공개 npm 에 올라가는 묶음에 사내 주소와 사내 패키지가 없는가. 이동 안내에는 옛 이름이
	// 글로 남아 있어 주소와 경로만 본다. `@pkg/` 의존이 있으면 바깥 사람은 **남의** `@pkg/` 를 받을 수 있다.
	const shipped = join(dir, "node_modules/@develma/ui");
	const manifest = JSON.parse(readFileSync(join(shipped, "package.json"), "utf8")) as Record<string, object>;
	const privateDeps = ["dependencies", "peerDependencies", "optionalDependencies"].flatMap((field) =>
		Object.keys(manifest[field] ?? {}).filter((name) => name.startsWith("@pkg/")),
	);
	const shippedFiles = readdirSync(shipped, { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile() && !entry.parentPath.includes("/node_modules/@develma/ui/node_modules"))
		.map((entry) => join(entry.parentPath, entry.name));
	const leaking = shippedFiles.filter((path) => /gitlab\.|\/Users\//.test(readFileSync(path, "utf8")));
	judge(
		"A:public",
		shippedFiles.length > 100 && privateDeps.length === 0 && leaking.length === 0,
		`파일 ${shippedFiles.length}개 · 사내 의존 ${privateDeps.join(", ") || "없음"} · 사내 주소 ${leaking.map((path) => relative(shipped, path)).join(", ") || "없음"}`,
	);

	// ── 판정 F: 공개 타입이 저장소 밖에서 실제로 타입체크되는가 ──
	//
	// 판정 A(`vite build`)는 esbuild transform 만 돌려 **타입을 한 글자도 안 본다** —
	// `dist/index.d.ts` 가 깨져도 A~E 전부 green 일 수 있었다. `moduleResolution` 은
	// `bundler` 로 잡는다(`bundler`·`nodenext` 통과, `node10` 은 exports-only
	// 패키지라 원래 실패 — 정상이므로 여기서 재확인하지 않는다). `types-check.ts` 가
	// `BUTTON_COLOR`·`ButtonProps` 를 실제로 값 제약까지 쓴다 — 이름만 있는지가 아니라
	// 제약이 전파되는지를 본다(파일 상단 주석 참고).
	try {
		run("pnpm", ["exec", "tsc", "-p", "tsconfig.json", "--noEmit"], dir);
		judge("F", true, "tsc --noEmit 통과 — 공개 타입(export type)이 실제로 값 제약까지 전파된다");
	} catch (e) {
		// execFileSync 의 에러 `.message` 는 "Command failed: ..." 뿐이다 — 실제 tsc 진단은
		// `.stdout`/`.stderr` 에 있다(실측). 그것부터 보여준다.
		const err = e as Error & { stdout?: string; stderr?: string };
		const detail = [err.stdout, err.stderr].filter(Boolean).join("\n").trim() || err.message;
		judge("F", false, `tsc --noEmit 실패 —\n${detail.slice(0, 1200)}`);
	}

	// ── 판정 E: 번들에 안 쓰는 컴포넌트가 딸려오는가 ────────────────────
	const assets = join(dir, "dist/assets");
	const jsBytes = readdirSync(assets)
		.filter((f) => f.endsWith(".js"))
		.reduce((n, f) => n + readFileSync(join(assets, f)).byteLength, 0);
	const jsText = readdirSync(assets)
		.filter((f) => f.endsWith(".js"))
		.map((f) => readFileSync(join(assets, f), "utf8"))
		.join("");

	// **카나리아 이름만으로는 부족하다.** 소비처 번들은 esbuild 로
	// 미니파이되어 식별자가 망가진다 — 카나리아 3종을 일부러 유입시켜 재현한 결과
	// `CommandPalette` 0회, `ColorPicker` 0회, `DatePicker` 만 2회였다. `DatePicker` 가
	// 살아남는 건 react-aria-components 가 `"react-aria-DatePicker"` 문자열을 내부적으로
	// 갖고 있어서지 우리 코드가 유입됐다는 증거가 아니다. 그래서 이름 목록은 **보조** 신호로
	// 남기고, 실제 판정은 바이트 예산으로 한다 — 미니파이가 이름은 지워도 바이트 수는
	// 지우지 못한다.
	//
	// **이 판정이 못 잡는 것 (장부)**
	// - `CommandPalette`·`ColorPicker` 유입: 미니파이로 이름이 사라져 **0회 검출**이다.
	//   즉 이 둘에 대해서는 이 판정이 항상 초록이다 — `E:budget` 이 유일한 방어선이다.
	// - `DatePicker` 는 반대로 **유입되지 않아도 2회 잡힌다**(위 이유). 이름이 떴다고 곧바로
	//   유입은 아니므로, 판정하려면 `E:budget` 의 바이트 변화를 함께 봐야 한다.
	const leaked = ["CommandPalette", "DatePicker", "ColorPicker"].filter((n) => jsText.includes(n));
	judge(
		"E:canary",
		leaked.length === 0,
		leaked.length
			? `미사용 컴포넌트 흔적(보조 신호, 미니파이로 놓칠 수 있음): ${leaked.join(", ")}`
			: "카나리아 흔적 없음(보조 신호)",
	);

	// **바이트 예산 — 상한이 아니라 기준선 대비 증분이다.**
	//
	// 전에는 `<= 400KB` 상한이었다. 그 창이 너무 넓어 **컴포넌트 하나가 통째로 새도 초록**
	// 이었다 — 실측: 정상 274,513 B(268.0KB), `CommandPalette` 하나만 일부러
	// 유입시킨 빌드 379,264 B(370.3KB) < 400KB. 위 `E:canary` 는 미니파이 때문에
	// `CommandPalette` 를 0회 검출하므로(그 주석 참고) **두 판정 모두 놓치는 조합**이었다.
	//
	// 지금은 기준선을 상수로 못박고 **양방향 ±15%** 로 본다. 위쪽은 유입을 잡고, 아래쪽은
	// 픽스처가 조용히 축소되거나 트리셰이킹이 과해져 판정이 공허해지는 것을 잡는다.
	// 370.3KB 는 창(233,336~315,690 B) 밖이라 이제 걸린다.
	//
	// **기준선 갱신 절차** — 이 판정이 실패하면 아래 순서로 판단한다. 게이트가 자주 실패하는데
	// 갱신이 번거로우면 결국 무시된다.
	//   1. 실패 메시지의 `변화` 와 `카나리아` 줄을 본다. 카나리아 이름이 잡혔으면 유입이다.
	//   2. 이름이 없으면 `KEEP_SMOKE_DIR=1 pnpm smoke` 로 소비처를 남기고 `dist/assets/*.js`
	//      를 직접 열어 무엇이 늘었는지 확인한다. **컴포넌트 이름으로 grep 하지 마라 — 없다.**
	//      미니파이가 식별자를 전부 지운다(실측: `CommandPalette` 를 실제로 유입시킨 번들에서
	//      `CommandPalette`·`Command`·`Palette` 전부 0회). 남는 것은 **사용자에게 보이는
	//      문자열**이므로 그쪽으로 찾는다(같은 번들에서 `팔레트` 1회). 그것도 안 잡히면
	//      `pnpm build` 산출물을 소비처 없이 직접 열어 어느 청크가 커졌는지 본다.
	//   3. 정상 증가로 판정되면 **이 상수와 아래 주석의 실측값·날짜를 함께** 갱신하고,
	//      커밋 메시지에 무엇이 왜 늘었는지 적는다. 숫자만 올리지 않는다.
	const BASELINE_JS_BYTES = 274_513; // 실측 (Button·EmptyState·Field·TextInput·Icon)
	const TOLERANCE = 0.15;
	const minBytes = Math.round(BASELINE_JS_BYTES * (1 - TOLERANCE));
	const maxBytes = Math.round(BASELINE_JS_BYTES * (1 + TOLERANCE));
	const drift = (jsBytes - BASELINE_JS_BYTES) / BASELINE_JS_BYTES;
	judge(
		"E:budget",
		jsBytes >= minBytes && jsBytes <= maxBytes,
		`${jsBytes} B (${(jsBytes / 1024).toFixed(1)}KB) · 기준선 ${BASELINE_JS_BYTES} B · ` +
			`변화 ${drift >= 0 ? "+" : ""}${(drift * 100).toFixed(1)}% · 허용 창 ${minBytes}~${maxBytes} B (±${TOLERANCE * 100}%)` +
			`${leaked.length ? ` · 카나리아: ${leaked.join(", ")}` : " · 카나리아 없음"}`,
	);

	// ── 판정 I: `bin` 이 저장소 밖에서 실제로 도는가 ─────────────
	//
	// **이 판정이 없던 동안 `bin` 을 `.ts` 로 되돌리거나 `files` 에서 `scripts/cli` 를 빼도
	// 아무것도 실패하지 않았다**. 스모크는 이미
	// tarball 을 저장소 밖에 설치하므로 여기서 한 번 돌리면 그 구멍이 닫힌다. 런처가 두 번째
	// `bin` 이 되면서 같은 구멍이 하나 더 생기므로, 두 `bin` 을 함께 잰다.
	//
	// **런처는 툴체인 없이 잰다.** 끝까지 돌리려면 이 소비처에 Storybook 툴체인 약 80MB
	// (패키지 146개)를 설치해야 하는데 스모크는 pre-push 게이트다. 대신 런처의 **실패 경로**를
	// 재면 설치 없이도 (1) `bin` 이 tarball 에 실렸고 (2) 실제로 실행되며 (3) 사전 점검이
	// 살아 있음을 한 번에 접지한다. 실제로 카탈로그가 뜨는지는 CI 의 런처 종단 잡이 본다.
	const binDir = join(dir, "node_modules/.bin");

	// `statSync` 는 심링크를 따라간다 — `files` 에서 `scripts/cli` 가 빠지면 shim 은 생겨도
	// 대상이 없어 여기서 던진다(존재 검사만으로는 dangling 심링크를 통과시킨다).
	const binOk = (name: string) => {
		try {
			return statSync(join(binDir, name)).isFile();
		} catch {
			return false;
		}
	};
	const bins = ["develma-ui", "develma-ui-storybook", "develma-ui-issue"];
	const brokenBins = bins.filter((name) => !binOk(name));

	// **`bin` 대상만 보면 `files` 회귀를 못 잡는다.** npm/pnpm 의
	// packlist 는 `bin` 이 가리키는 파일을 `files` 와 **무관하게 강제로 포함**한다 — `files`
	// 에서 `scripts/cli` 를 통째로 빼도 두 shim 은 멀쩡히 살아 있었다. 실제로 사라지는 것은
	// **bin 이 아닌 형제 모듈**이고, 런처는 그것들을 import 한다. 그래서 여기서 함께 잰다 —
	// 안 그러면 실패가 `I:launcher:*` 의 raw Node 스택으로만 드러나 원인을 짚기 어렵다.
	// `.github/ISSUE_TEMPLATE/change-request.md` 가 여기 있는 이유: **`files` 에 그 폴더가
	// 있어야만** 실린다(`bin` 강제 포함의 보호를 못 받는다). 그 템플릿이 빠지면
	// `develma-ui-issue` 는 소비처에서 죽는데 저장소 안에서는 아무 증상이 없다 — `I:issue` 가
	// 실제 실행으로 다시 잡지만, 여기서 먼저 잡으면 원인이 파일 이름으로 바로 드러난다.
	const siblings = [
		"scripts/cli/story-groups.mjs",
		"scripts/cli/storybook-config.mjs",
		"scripts/cli/issue-contract.mjs",
		"scripts/cli/issue-gh.mjs",
		// `develma-ui`(우산)가 import 하는 것들. bin 강제 포함의 보호를 못 받는 형제 모듈이라
		// `files` 에서 `scripts/cli` 가 빠지면 이것들만 사라지고 shim 은 남는다.
		"scripts/cli/init.mjs",
		"scripts/cli/upgrade.mjs",
		"scripts/cli/version-probe.mjs",
		"scripts/cli/pointer.mjs",
		"scripts/cli/changelog.mjs",
		"scripts/cli/theme.mjs",
		"scripts/cli/css.mjs",
		// 카탈로그의 스토리가 import 한다.
		"scripts/color-math.mjs",
		".github/ISSUE_TEMPLATE/change-request.md",
	];
	const installedPkg = join(dir, "node_modules/@develma/ui");
	const missingSiblings = siblings.filter((rel) => {
		try {
			return !statSync(join(installedPkg, rel)).isFile();
		} catch {
			return true;
		}
	});

	judge(
		"I:bin",
		brokenBins.length === 0 && missingSiblings.length === 0,
		brokenBins.length || missingSiblings.length
			? `실행 파일 문제: ${brokenBins.join(", ") || "없음"} · tarball 에서 빠진 CLI 모듈: ${missingSiblings.join(", ") || "없음"} (files 목록을 볼 것)`
			: `bin ${bins.join(" · ")} · CLI 모듈 ${siblings.length}개 전부 실재한다`,
	);

	// 실패해도 계속 진행해야 하므로 `execFileSync` 의 예외에서 출력을 꺼낸다 —
	// `.message` 는 "Command failed" 뿐이고 실제 내용은 `.stdout`/`.stderr` 에 있다(판정 F 와 동일).
	//
	// `env` 를 여는 것은 `I:issue:올리기` 하나 때문이다 — 거기서 `gh` 를 **있게/없게/
	// 인증 안 되게** 갈아 끼우려면 PATH 를 그 호출에만 바꿔야 한다.
	//
	// **`spawnSync` 다 — `execFileSync` 는 성공했을 때 stderr 를 안 준다.** 한때 성공 경로가
	// `stderr: ""` 를 돌려줬는데, 이 CLI 들은 **성공해도 stderr 로 보고한다**(`develma-ui theme` 의 대비 알림). 그 자리를 재려면 성공 경로의 stderr 가 필요하다.
	// `spawnSync` 는 종료코드와 무관하게 셋을 다 주고 던지지 않는다 — 실행 자체가 실패한 경우
	// (`ENOENT` 등)만 `.error` 로 온다.
	const runAllowFail = (cmd: string, args: string[], env?: NodeJS.ProcessEnv) => {
		const r = spawnSync(cmd, args, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
		if (r.error) return { code: 1, stdout: "", stderr: r.error.message };
		return { code: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
	};

	// I:theme — 강조색에서 색 파일을 만들고, 기준에 못 미치면 **죽는가**.
	//
	// stdout 은 소비처가 `> brand.css` 로 받으므로 CSS 말고는 한 글자도 나가면 안 된다.
	const theme = (...args: string[]) => runAllowFail(join(binDir, "develma-ui"), ["theme", ...args]);
	const both = theme("--accent", ACCENT);
	const nearRed = theme("--accent", "#d63e45");
	const nearRedFixed = theme("--accent", "#d63e45", "--danger", "#ad115c");
	const darkOnly = theme("--mode", "dark", "--accent", "#2cc7a8", "--surface", "#0f172a");
	const wrong = theme("--accent", "red");
	const themeChecks = {
		두모드:
			both.code === 0 &&
			both.stdout.includes(`--ui-accent: ${ACCENT};`) &&
			both.stdout.includes("prefers-color-scheme"),
		stdout은CSS만: both.stdout.startsWith("@layer") && both.stdout.trimEnd().endsWith("}"),
		위험색요구: nearRed.code === 1 && nearRed.stderr.includes("--danger"),
		위험색주면통과: nearRedFixed.code === 0,
		한모드: darkOnly.code === 0 && darkOnly.stdout.includes("--ui-bg: #0f172a;") && !darkOnly.stdout.includes("@media"),
		잘못된색: wrong.code === 1 && wrong.stdout === "",
	};
	const themeFailed = Object.entries(themeChecks).filter(([, ok]) => !ok);
	judge(
		"I:theme",
		themeFailed.length === 0,
		themeFailed.length === 0
			? Object.keys(themeChecks).join(" · ")
			: `실패: ${themeFailed.map(([name]) => name).join(", ")} — ${lastLine(both.stderr)}`,
	);

	// 태그를 단 커밋에서 만든 것만 정식판이다. 나머지는 이름에서 갈린다(`scripts/build-info.mjs`).
	const buildVersionFailed = checkBuildVersion();

	// I:css — React 를 안 쓰는 앱에 CSS 를 넣고, 손댄 것을 잡는가.
	const develmaUi = join(binDir, "develma-ui");
	const cssOut = join(dir, "plain");
	const made = runAllowFail(develmaUi, [
		"css",
		`--out=${cssOut}`,
		"--mode=dark",
		"--accent=#2cc7a8",
		"--surface=#0f172a",
		"--with-theme-js",
		"--with-theme-watch",
	]);
	const madeFiles = existsSync(cssOut) ? readdirSync(cssOut).sort().join() : "";
	const tokens = existsSync(join(cssOut, "tokens.css")) ? readFileSync(join(cssOut, "tokens.css"), "utf8") : "";
	const fresh = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check"]);
	const componentsPath = join(cssOut, "components.css");
	const components = existsSync(componentsPath) ? readFileSync(componentsPath, "utf8") : "";
	writeFileSync(componentsPath, components.replaceAll("\n", "\r\n"));
	const crlf = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check", "--accent", "#2cc7a8"]);
	writeFileSync(componentsPath, components.replace("inline-flex", "inline-block"));
	const touched = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check"]);
	writeFileSync(componentsPath, components.replace(/@develma\/ui \S+/, "@develma/ui 9.9.9"));
	const otherBuild = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check"]);
	writeFileSync(componentsPath, components);
	const licensePath = join(cssOut, "develma-ui-LICENSE.txt");
	const license = existsSync(licensePath) ? readFileSync(licensePath, "utf8") : "";
	rmSync(licensePath, { force: true });
	const noLicense = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check"]);
	writeFileSync(licensePath, license);
	const fewer = runAllowFail(develmaUi, [
		"css",
		`--out=${cssOut}`,
		"--mode=dark",
		"--accent=#2cc7a8",
		"--surface=#0f172a",
		"--with-theme-watch",
	]);
	const leftover = runAllowFail(develmaUi, ["css", "--out", cssOut, "--check"]);
	const { version: built } = JSON.parse(readFileSync(join(installedPkg, "dist/build.json"), "utf8")) as {
		version: string;
	};
	const bad = runAllowFail(develmaUi, ["css", "--out", join(dir, "bad"), "--accent", "#d63e45"]);
	const cssChecks = {
		만듦:
			made.code === 0 &&
			madeFiles ===
				"components.css,develma-ui-LICENSE.txt,develma-ui-THIRD_PARTY.md,theme-watch.js,theme.js,tokens.css",
		고지:
			license === readFileSync(join(installedPkg, "LICENSE"), "utf8") &&
			noLicense.stderr.includes("develma-ui-LICENSE.txt: 없다"),
		남은파일: fewer.code === 0 && leftover.code === 1 && leftover.stderr.startsWith("theme.js: 지금 인자로는"),
		판: tokens.includes(`@develma/ui ${built}\n`) && buildVersionFailed.length === 0,
		판만다르면통과: otherBuild.code === 0,
		머리: /^\/\*!\n \* @develma\/ui \S+\n \* 인자: --mode dark .*\n \* sha256: [0-9a-f]{64}/.test(tokens),
		한모드: tokens.includes("--ui-bg: #0f172a;") && !tokens.includes("prefers-color-scheme"),
		그대로면통과: fresh.code === 0,
		줄끝만다르면통과: crlf.code === 0,
		고치면실패: touched.code === 1 && touched.stderr.includes("components.css: 만든 뒤에 손으로 고쳤다"),
		못쓸색은안씀: bad.code === 1 && !existsSync(join(dir, "bad")),
		바깥주소없음: components !== "" && !/url\(|@import/.test(components),
	};
	const cssFailed = Object.entries(cssChecks).filter(([, ok]) => !ok);
	judge(
		"I:css",
		cssFailed.length === 0,
		cssFailed.length === 0
			? Object.keys(cssChecks).join(" · ")
			: `실패: ${cssFailed.map(([name]) => name).join(", ")} — ${lastLine(made.stderr)}`,
	);

	// I:launcher:theme — 테마를 안 주면 **뜨지 않아야** 한다.
	//
	// 기본 테마로 폴백하면 런처는 언제나 초록으로 뜨고 소비처는 "오버라이드가 먹었다"고
	// 믿는다 — 검증 도구가 검증을 안 하는 상태다. 그래서 폴백 없음을 판정으로 잠근다.
	//
	// **`exit ≠ 0` 만 보면 공허하다** — 파일이 아예 없어도 Node 가 비0으로 죽는다. 우리가 쓴
	// 안내 문구까지 확인해야 "런처가 실제로 실행돼 그 분기에 도달했다"가 증명된다.
	const noTheme = runAllowFail(join(binDir, "develma-ui-storybook"), []);
	judge(
		"I:launcher:theme",
		noTheme.code !== 0 && noTheme.stderr.includes("develmaUi") && noTheme.stderr.includes("테마 CSS 진입점"),
		`exit=${noTheme.code} 안내문구=${noTheme.stderr.includes("develmaUi")} — ${noTheme.stderr.split("\n")[0] || "(출력 없음)"}`,
	);

	// I:launcher:toolchain — 툴체인이 없으면 **무엇을 설치할지 이름을 대고** 죽어야 한다.
	// 이 소비처에는 Storybook 툴체인이 하나도 없으므로 그 경로가 그대로 재현된다.
	const noToolchain = runAllowFail(join(binDir, "develma-ui-storybook"), ["./index.css"]);
	judge(
		"I:launcher:toolchain",
		noToolchain.code !== 0 &&
			noToolchain.stderr.includes("pnpm add -D") &&
			noToolchain.stderr.includes("@storybook/react-vite"),
		`exit=${noToolchain.code} 설치안내=${noToolchain.stderr.includes("pnpm add -D")} — ` +
			`${
				noToolchain.stderr
					.split("\n")
					.find((l) => l.includes("pnpm add -D"))
					?.trim() ?? "(안내 없음)"
			}`,
	);

	// I:issue — 이슈 CLI 가 **저장소 밖에서 tarball 의 템플릿을 읽어** 사실 표를 채우는가.
	//
	// 세 가지를 한 번에 접지한다. (1) `bin` 이 실렸고 실제로 돈다 (2) **`files` 의 `.github`
	// 가 실려** 템플릿을 찾는다 (3) 버전 수집이 저장소 밖에서 동작한다. 실행하지 않고
	// 파일 존재만 보면 (2)(3) 이 안 잡힌다 — `--template` 이 로컬 저장소만 보는 제약 때문에
	// 템플릿을 tarball 로 나르기로 한 것이므로, 그 경로가 실제로 도는지가 이 설계의 전제다.
	//
	// **`gh` 가 없어도 이 경로는 돌아야 한다.** 기본 모드는 본문을 만들기만 하고 올리지
	// 않으므로 네트워크도 인증도 안 탄다. 그것이 "안내만 하고 아무것도 안 주지 않는다"는
	// 설계의 핵심이고, 여기서 그 성질을 잠근다.
	const issueOut = join(dir, "issue-body.md");
	const issue = runAllowFail(join(binDir, "develma-ui-issue"), ["--output", issueOut]);
	const issueBody = existsSync(issueOut) ? readFileSync(issueOut, "utf8") : "";
	// 수집된 값이 실제로 꽂혔는지 본다 — 마커만 지워지고 빈 표가 남는 것을 막는다.
	const issueFilled = issueBody.includes("`@develma/ui`") && issueBody.includes("develma-ui-issue` 가 수집했다");
	const issueNoMarker = !issueBody.includes("develma-ui-issue:환경");
	// 이슈는 공개된다. 이 컴퓨터의 경로와 앱의 이름이 본문에 실리면 안 된다.
	const appName = (JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name: string }).name;
	const issuePrivate = !issueBody.includes(dir) && !issueBody.includes(tmpdir()) && !issueBody.includes(appName);
	judge(
		"I:issue",
		issue.code === 0 && issueFilled && issueNoMarker && issuePrivate,
		issue.code === 0 && issueFilled && issueNoMarker && issuePrivate
			? `본문 ${issueBody.length} B · 템플릿을 tarball 에서 읽고 환경 표를 채웠다`
			: `exit=${issue.code} 본문=${issueBody.length} B 표채움=${issueFilled} 마커제거=${issueNoMarker} 이름과경로없음=${issuePrivate} — ` +
					`${(issue.stderr || issue.stdout).split("\n")[0] || "(출력 없음)"}`,
	);

	// I:issue:올리기 — **`gh` 가 기본 경로이고 웹 UI 가 폴백**인가.
	//
	// ───────── 지금까지 절반만 쟀다 ─────────
	//
	// 위 `I:issue` 가 재는 것은 본문을 만드는 첫 걸음뿐이고, `--submit` 갈림은 **어떤 판정도
	// 안 탔다.** 그런데 소비처가 실제로 하는 일은 그 갈림 뒤에 있다 — 이슈를 올리는 것이다.
	// 소비처 포인터(`pointer.mjs`)가 그 순서를 문장으로 적는 이상, 그 문장이 참인지는 여기서
	// 재야 한다. 문장과 동작이 갈리면 포인터가 틀린 것을 퍼뜨린다.
	//
	// 세 갈래를 전부 태운다 —
	//   (1) **기본** — `gh` 가 있고 인증돼 있으면 이슈를 만들고 exit 0
	//   (2) **폴백** — `gh` 가 없으면 exit 1 + 설치 안내 + 웹 UI, **본문은 남는다**
	//   (3) **폴백** — 인증이 안 됐으면 exit 1 + `gh auth login` 안내 + 웹 UI
	//
	// **shim 으로 태운다.** 진짜 `gh` 를 쓰면 (1)이 **이슈를 실제로 만든다.** shim 은 그 대신 **무엇이
	// 불렸는지를 기록**하므로, "exit 0 이더라"보다 오히려 강하게 잰다: 라벨 둘과 대상 저장소가 실제로 실렸는지까지 본다.
	const shimDir = join(dir, "gh-shim");
	const shimLog = join(dir, "gh-create.log");
	mkdirSync(shimDir, { recursive: true });
	writeFileSync(
		join(shimDir, "gh"),
		[
			"#!/bin/sh",
			'case "$1 $3" in',
			'  "--version "*) echo "gh 0.0.0 (smoke shim)"; exit 0 ;;',
			'  "auth "*) if [ "$SHIM_AUTHED" = "1" ]; then exit 0; fi',
			'        echo "not logged in" >&2; exit 1 ;;',
			`  "api GET") echo '{"full_name":"jang2162/develma-ui"}'; exit 0 ;;`,
			'  "api POST") { printf "%s %s\\n" "$GH_HOST" "$*"; cat; } > "$SHIM_LOG"',
			`         echo '{"html_url":"https://github.com/jang2162/develma-ui/issues/0"}'; exit 0 ;;`,
			'  *) echo "shim: 여기까지 오면 안 된다: $*" >&2; exit 90 ;;',
			"esac",
		].join("\n"),
	);
	chmodSync(join(shimDir, "gh"), 0o755);

	// **판단 칸을 채워야 갈림을 탄다.** 안 채우면 `--submit` 이 그 앞의 "빈 채로 못 올린다"
	// 가드에서 죽어 `gh` 갈래를 한 번도 안 밟는다.
	writeFileSync(
		issueOut,
		issueBody.replace(/^\| 기대 \|\s*\|$/m, "| 기대 | 스모크가 채웠다 |").replace(/^1\.\s*$/m, "1. 스모크가 채웠다"),
	);
	const submitArgs = ["--output", issueOut, "--submit", "--title", "스모크 — 올라가지 않는다"];
	const withShim = (authed: boolean) => ({
		...process.env,
		// 호출자의 환경이 대상을 돌리지 못해야 한다.
		GH_HOST: "elsewhere.example",
		GH_REPO: "someone/else",
		PATH: `${shimDir}:${process.env.PATH}`,
		SHIM_LOG: shimLog,
		...(authed ? { SHIM_AUTHED: "1" } : {}),
	});
	const webHint = "웹 UI 로도 올릴 수 있다";

	// (1) 기본 — 있고 인증됨.
	const submitted = runAllowFail(join(binDir, "develma-ui-issue"), submitArgs, withShim(true));
	const createArgs = existsSync(shimLog) ? readFileSync(shimLog, "utf8") : "";
	const createdViaGh =
		submitted.code === 0 &&
		submitted.stdout.includes("/issues/0") &&
		createArgs.startsWith("github.com api -X POST repos/jang2162/develma-ui/issues ") &&
		createArgs.includes("종류::결함") &&
		createArgs.includes("상태::분류대기");

	// (2) 폴백 — 인증 안 됨. `gh` 는 있으므로 안내가 **설치가 아니라 로그인**이어야 한다.
	rmSync(shimLog, { force: true });
	const unauthed = runAllowFail(join(binDir, "develma-ui-issue"), submitArgs, withShim(false));
	const unauthedOut = `${unauthed.stderr}${unauthed.stdout}`;
	const unauthedFallback =
		unauthed.code === 1 &&
		unauthedOut.includes("gh auth login") &&
		unauthedOut.includes(webHint) &&
		!existsSync(shimLog);

	// (3) 폴백 — 아예 없음.
	//
	// **PATH 를 node 디렉터리 하나로 줄이면 안 된다**(실측). pnpm 이 `.bin/` 에
	// 거는 것은 심볼릭 링크가 아니라 **셸 래퍼**이고 그 안에서 `dirname`·`sed`·`uname` 을
	// 부른다 — 그것들이 사라지면 래퍼가 basedir 을 빈 문자열로 잡아 엉뚱한 경로를 실행하고,
	// 판정은 `gh 가 없다` 대신 모듈 못 찾음으로 exit 1 이 된다. **같은 exit 1 이라 조용히
	// 틀린 것을 잰다.**
	//
	// 그래서 PATH 에서 **`gh` 를 가진 디렉터리만** 걷어낸다. 나머지는 그대로라 래퍼가 돌고,
	// 머신에 gh 가 어디 깔려 있든(brew·/usr/local·asdf) 결과가 같다.
	const ghFreePath = (process.env.PATH ?? "")
		.split(":")
		.filter((entry) => entry && !existsSync(join(entry, "gh")))
		.join(":");
	const noGh = runAllowFail(join(binDir, "develma-ui-issue"), submitArgs, { ...process.env, PATH: ghFreePath });
	const noGhOut = `${noGh.stderr}${noGh.stdout}`;
	const noGhFallback =
		noGh.code === 1 && noGhOut.includes("gh 가 없다") && noGhOut.includes(webHint) && !existsSync(shimLog);
	// **본문은 세 갈래 어디서도 살아남는다** — 폴백이 성립하는 근거가 정확히 그것이다.
	const draftKept = existsSync(issueOut) && readFileSync(issueOut, "utf8").includes("스모크가 채웠다");

	judge(
		"I:issue:올리기",
		createdViaGh && unauthedFallback && noGhFallback && draftKept,
		`기본(gh 있음·인증됨)=${createdViaGh}(exit=${submitted.code}) · ` +
			`폴백(미인증)=${unauthedFallback}(exit=${unauthed.code}) 폴백(없음)=${noGhFallback}(exit=${noGh.code}) · ` +
			`본문보존=${draftKept}` +
			(createdViaGh
				? ""
				: ` — gh 가 있고 인증됐는데 이슈를 안 만들었다: ${lastLine(submitted.stderr || submitted.stdout)}`) +
			(unauthedFallback
				? ""
				: ` — 미인증일 때 로그인 안내나 웹 UI 폴백이 없다(또는 그대로 올리려 들었다): ${lastLine(unauthedOut)}`) +
			(noGhFallback ? "" : ` — gh 가 없을 때 설치 안내나 웹 UI 폴백이 없다: ${lastLine(noGhOut)}`) +
			(draftKept ? "" : " — 폴백이 가리키는 본문 파일이 남지 않았다(붙여넣을 것이 없다)"),
	);

	// I:lifecycle — `develma-ui` 우산이 저장소 밖에서 돌고, **단일 패키지 형태의 호출형**을 낸다.
	//
	// 여기서 재는 것은 **단일 패키지 소비처**다. 워크스페이스 형태는 원리적으로 다르게
	// 동작하므로(pnpm 이 bin 을 직접 의존 프로젝트에만 건다) 합치지 않고 `pnpm smoke:workspace`
	// 가 따로 잰다 — `J:dev`/`J:dev:workspace` 를 가른 것과 같은 이유다.
	//
	// `init` 은 `--yes` 없이 부른다: 아무것도 설치·기록하지 않고 계획만 낸다. 그 성질 자체가
	// 판정 대상이다 — 조용히 쓰면 안 된다는 것이 이 명령의 계약이다.
	const lifecycle = runAllowFail(join(binDir, "develma-ui"), ["init"]);
	const lifecycleGuide =
		lifecycle.stdout.includes('@import "@develma/ui/styles.css"') && lifecycle.stdout.includes("단일 패키지");
	// 단일 패키지에서는 `--filter` 가 **나오면 안 된다** — 그 소비처에서 안 도는 명령이다.
	const lifecyclePlain =
		lifecycle.stdout.includes("pnpm exec develma-ui upgrade") && !lifecycle.stdout.includes("--filter");
	judge(
		"I:lifecycle",
		lifecycle.code === 0 && lifecycleGuide && lifecyclePlain,
		lifecycle.code === 0 && lifecycleGuide && lifecyclePlain
			? "develma-ui init 이 계획만 내고(설치 없음) 단일 패키지 호출형을 안내한다"
			: `exit=${lifecycle.code} 안내=${lifecycleGuide} 호출형=${lifecyclePlain} — ` +
					`${(lifecycle.stderr || lifecycle.stdout).split("\n")[0] || "(출력 없음)"}`,
	);

	// ── 브라우저 판정 B·C·D ───────────────────────────────────────────
	// preview 는 **블로킹하지 않는 spawn** 으로 띄우고 반드시 죽인다.
	// execFileSync 로 부르면 서버가 안 끝나므로 여기서 영원히 멈춘다.
	//
	// **`--host 127.0.0.1` 을 명시한다.** `vite preview` 는 기본적으로
	// `127.0.0.1`(IPv4)에만 바인딩하는데, 아래 `fetch`/`page.goto` 가 쓰던 `localhost` 는
	// Linux(CI 컨테이너, `node:26` 이미지)에서 `::1`(IPv6)로 먼저 해석될 수 있다 — 그러면
	// 서버는 떠 있는데 연결이 계속 거부되어 30초를 다 쓰고 타임아웃한다(macOS 에서는
	// `localhost` 가 IPv4 로 먼저 풀려 재현되지 않았다). 호스트를 양쪽 다 `127.0.0.1` 로
	// 고정해 해석 순서에 의존하지 않게 한다.
	const PORT = 4183;
	const HOST = "127.0.0.1";
	const preview = spawn("pnpm", ["exec", "vite", "preview", "--port", String(PORT), "--strictPort", "--host", HOST], {
		cwd: dir,
		stdio: ["ignore", "pipe", "pipe"],
		detached: true,
	});

	// **stdout·stderr 를 버퍼에 모은다.** 이전에는 `stdio: "ignore"` 라
	// 프리뷰가 조기 크래시했는지, 느려서 못 떴는지, 다른 포트에 붙었는지 구분할 방법이
	// 없었다 — 30초 기다렸다가 "안 떴다"만 말했다. 지금은 항상 모아 두고, 실패하는
	// 모든 경로(조기 종료·타임아웃)에서 그대로 찍는다.
	let previewOutput = "";
	const collectOutput = (chunk: Buffer) => {
		previewOutput += chunk.toString();
	};
	preview.stdout?.on("data", collectOutput);
	preview.stderr?.on("data", collectOutput);

	const stopPreview = () => {
		try {
			process.kill(-preview.pid!, "SIGTERM");
		} catch {
			/* 이미 죽었다 */
		}
	};
	process.on("exit", stopPreview);

	// 포트가 열릴 때까지 기다린다 (고정 sleep 은 느리거나 모자라거나 둘 중 하나다).
	// 자식이 먼저 죽으면(포트 충돌·크래시 등) 30초를 기다리지 않고 즉시 실패한다 —
	// `exit`/`error` 이벤트를 폴링과 경쟁시켜 먼저 일어난 쪽으로 판정한다.
	const waitForServer = () =>
		new Promise<void>((resolveWait, rejectWait) => {
			let settled = false;

			const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
				if (settled) return;
				settled = true;
				rejectWait(
					new Error(
						`vite preview 가 조기 종료했다 (code=${code}, signal=${signal})\n--- 모아둔 출력 ---\n${previewOutput || "(출력 없음)"}`,
					),
				);
			};
			const onError = (err: Error) => {
				if (settled) return;
				settled = true;
				rejectWait(
					new Error(
						`vite preview 를 실행하지 못했다 — ${err.message}\n--- 모아둔 출력 ---\n${previewOutput || "(출력 없음)"}`,
					),
				);
			};
			preview.once("exit", onExit);
			preview.once("error", onError);

			void (async () => {
				for (let i = 0; i < 60; i++) {
					if (settled) return;
					try {
						await fetch(`http://${HOST}:${PORT}`);
						if (settled) return;
						settled = true;
						preview.off("exit", onExit);
						preview.off("error", onError);
						resolveWait();
						return;
					} catch {
						await new Promise((r) => setTimeout(r, 500));
					}
				}
				if (settled) return;
				settled = true;
				preview.off("exit", onExit);
				preview.off("error", onError);
				rejectWait(
					new Error(`vite preview 가 30초 안에 뜨지 않았다\n--- 모아둔 출력 ---\n${previewOutput || "(출력 없음)"}`),
				);
			})();
		});
	await waitForServer();

	const browser = await chromium.launch();
	const page = await browser.newPage();
	await page.goto(`http://${HOST}:${PORT}`);
	await page.waitForSelector("[data-probe=primitive]");

	// B — `styles.css` 만으로 토큰이 실재하는가. 이 소비처에는 Tailwind 가 없다.
	const tailwindInstalled = existsSync(join(dir, "node_modules/tailwindcss"));
	const root = await page.evaluate(() => {
		const style = getComputedStyle(document.documentElement);
		return {
			accent: style.getPropertyValue("--ui-accent").trim(),
			height: style.getPropertyValue("--ui-h").trim(),
		};
	});
	judge(
		"B",
		root.height === "36px" && !tailwindInstalled,
		`--ui-h=${root.height} · 소비처의 tailwindcss=${tailwindInstalled ? "있음(판정이 공허해진다)" : "없음"}`,
	);

	// G — 앱의 색이 부품까지 닿는가. 변수 값만 보면 부품이 그것을 쓰는지는 모른다.
	const consumed = await page.evaluate(
		() => getComputedStyle(document.querySelector("[data-probe=brand] > *")!).backgroundColor,
	);
	judge(
		"G:theme",
		root.accent === ACCENT && consumed === ACCENT_RGB,
		`--ui-accent=${root.accent} · Button 바탕=${consumed} (기대 ${ACCENT_RGB})`,
	);

	// G:names — 앱의 같은 뜻 다른 이름(`--color-primary` 등)과 서로 안 바뀌는가.
	// 픽스처 `index.css` 가 세 이름을 일부러 엉뚱한 색으로 정하고, 자기 요소를 그것으로 칠한다.
	const appColors = await page.evaluate(() => {
		const app = getComputedStyle(document.querySelector("[data-probe=app-tokens]")!);
		return [app.backgroundColor, app.color, app.borderTopColor];
	});
	judge(
		"G:names",
		appColors.join("|") === "rgb(255, 0, 0)|rgb(0, 255, 0)|rgb(0, 0, 255)" && consumed === ACCENT_RGB,
		`앱 요소=${appColors.join(" ")} · 부품=${consumed}`,
	);

	// H — provider 로 준 컴포넌트 기본값이 먹는가
	//
	// **`> *` 한 단계다, `> * > *` 가 아니다.** `UIConfigProvider` 는 `<Context value={...}>` 만
	// 감싸는 투명 컴포넌트라 DOM 노드를 만들지 않는다 — `[data-probe=default]` 의 첫 DOM 자식이
	// 이미 `Button` 이 낸 `<button>` 자체다. 두 단계로 내려가면 `<button>` 안의 라벨 `<span>`
	// (line-height 만 재는 22px대 값)을 재게 되어 "provider 의 size 기본값이 실제 버튼 높이에
	// 반영되는가"라는 판정 취지와 다른 것을 측정한다(실측: 두 단계 selector 로는 lg 임에도
	// 22.3906px 가 나왔다 — 버튼 높이가 아니라 span 의 line-height 다). 다른 probe(`primitive`·
	// `component`)도 전부 `> *` 한 단계만 쓴다 — 여기만 다를 이유가 없다.
	// **`primitiveHeight` 도 함께 잰다.** `[data-probe=primitive]`
	// 는 provider 없이 순수 `<Button>` 만 렌더한다(픽스처 참고) — Button 의 **리터럴**
	// 기본값(`size` prop 미지정 시 "md", `h-9` = 36px)을 그대로 보여준다. `EXPECTED_DEFAULT_HEIGHT`
	// 와의 `===` 비교만으로는, 누가 그 리터럴 기본값 자체를 "lg" 로 바꿔버리면(provider 가
	// 전혀 안 먹어도) `primitive`·`default` 둘 다 40px 가 되어 우연히 통과한다 — 저장소 안
	// 가드(`Button.stories.tsx` 등)가 잡긴 하지만, 스모크의 존재 이유가 "그 안 가드를 지나
	// 밖으로 새는 것"이므로 여기서도 독립적으로 접지한다.
	const defaults = await page.evaluate(() => {
		const el = document.querySelector("[data-probe=default] > *") as HTMLElement | null;
		const primitiveEl = document.querySelector("[data-probe=primitive] > *") as HTMLElement | null;
		if (!el || !primitiveEl) return null;
		const cs = getComputedStyle(el);
		return { height: cs.height, font: cs.fontSize, primitiveHeight: getComputedStyle(primitiveEl).height };
	});
	// **`!== "auto"` 가 아니라 실측값과 `===` 로 고정한다.** `!== "auto"` 는 요소가 아무 크기
	// 규칙 없이 렌더돼도(=provider 기본값이 전혀 안 먹어도) 브라우저 기본 높이가 "auto" 가
	// 아니면 무조건 통과하는 vacuous 판정이다(`C:form` 이 정확히 이 실수로 vacuous 해졌던
	// 전례). `<UIConfigProvider defaults={{ Button: { size: "sm" } }}>` 아래 `<Button>` 의
	// 실제 렌더 높이는 기본 크기의 `sm` 인 32px 이다. 다른 값이 나오면 provider 기본값이 안 먹었거나 selector 가
	// 다시 어긋난 것이다. **`primitiveHeight` 와 `!==` 로도 접지한다** — 리터럴 기본값이
	// "sm" 으로 바뀌어 provider 없이도 32px 가 나오는 경우를 이 부등식이 잡는다(리터럴
	// 기본값은 "md" = 36px 다).
	const EXPECTED_DEFAULT_HEIGHT = "32px";
	judge(
		"H:default",
		!!defaults && defaults.height === EXPECTED_DEFAULT_HEIGHT && defaults.height !== defaults.primitiveHeight,
		defaults
			? `height=${defaults.height} (기대 ${EXPECTED_DEFAULT_HEIGHT}) primitive height=${defaults.primitiveHeight} font=${defaults.font}`
			: "요소 없음",
	);

	// C — 계층별 유틸리티가 생성됐는가 (계산값으로 잰다. 클래스 존재로는 못 잡는다)
	//
	// **이름 있는 지역 함수를 두지 않는다.** tsx(esbuild)가 `const read = (probe) => {...}` 같은
	// 이름 붙은 지역 함수를 트랜스파일하면서 `__name(...)` 헬퍼 호출을 끼워 넣는데, 이 헬퍼는
	// Node 쪽 모듈 스코프에만 존재한다. `page.evaluate` 는 콜백을 문자열로 직렬화해 브라우저에서
	// 다시 실행하므로, 그 문자열 안의 `__name` 호출이 브라우저에는 없는 참조가 되어
	// `ReferenceError: __name is not defined` 로 스모크 전체가 죽는다(실측 — B·E 통과 뒤 여기서
	// 처음 크래시했다). `.map` 에 넘기는 **이름 없는** 인자는 이 래핑을 받지 않으므로 우회한다.
	//
	// **form 계층은 padding 이 아니라 rowGap 으로 잰다.** `Field` 의 루트는
	// `<div className="flex flex-col gap-1">` 라 간격을 `gap` 으로 준다(설계상 정상) — padding
	// 은 이 컴포넌트에서 애초에 항상 0px 이므로 padding 프록시로는 유틸리티 생성 여부를 절대
	// 구분할 수 없다(실측: `@source` 를 고쳐도 이 실패는 없어지지 않음). primitive·component
	// 는 여전히 padding 을 쓴다 — 그 레이어의 프로브(Button·EmptyState)는 실제로 padding 을 쓴다.
	//
	// **`!== "0px"` 가 아니라 실측 기대값과 `===` 로 비교한다.** `rowGap`
	// 의 UA/미스타일 기본값은 `"0px"` 가 아니라 **`"normal"`** 이다 — 유틸리티가 하나도 안 생겨도
	// `!== "0px"` 는 `"normal" !== "0px"` 로 무조건 참이 되어 `C:form` 이 vacuous 하게 통과했다
	// (클래스를 떼어 "유틸리티 0개" 상태를 만들어도 이 판정만 초록이었다). 계층별
	// 기대값은 소스에서 온다: `Button` 의 `--ui-px-button` 16px, `EmptyState` 의 24px, `Field` 의 gap 4px.
	const LAYER_EXPECT = { primitive: "16px", component: "24px", form: "4px" } as const;
	const layers = await page.evaluate(() => {
		const entries = (["primitive", "component", "form"] as const).map((probe) => {
			// 래퍼가 아니라 **컴포넌트가 낸 요소**를 잰다
			const el = document.querySelector(`[data-probe=${probe}] > *`) as HTMLElement | null;
			if (!el) return [probe, null] as const;
			const cs = getComputedStyle(el);
			return [probe, { padding: cs.paddingLeft, rowGap: cs.rowGap, font: cs.fontSize, family: cs.fontFamily }] as const;
		});
		return Object.fromEntries(entries) as Record<
			(typeof entries)[number][0],
			{ padding: string; rowGap: string; font: string; family: string } | null
		>;
	});
	const LAYER_METRIC = { primitive: "padding", component: "padding", form: "rowGap" } as const;
	for (const [name, v] of Object.entries(layers)) {
		const metric = LAYER_METRIC[name as keyof typeof LAYER_METRIC];
		const value = v?.[metric];
		const expected = LAYER_EXPECT[name as keyof typeof LAYER_EXPECT];
		judge(
			`C:${name}`,
			!!v && value === expected,
			v ? `${metric}=${value} (기대 ${expected}) font=${v.font}` : "요소 없음",
		);
	}

	// K:plain — 순수 CSS 견본이 스크립트 없이, `default-src 'self'` 에서 그려지는가.
	//
	// 견본은 문서에 싣는 것과 같은 HTML 이다. 인라인 스타일이나 `data:` 그림이 섞이면 여기서 막힌다.
	cpSync(cssOut, join(dir, "dist/plain"), { recursive: true });
	const { RECIPES } = (await import(pathToFileURL(join(installedPkg, "dist/css/recipes.js")).href)) as {
		RECIPES: { name: string; sample: string }[];
	};
	writeFileSync(
		join(dir, "dist/plain.html"),
		`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'self'"><title>견본</title><link rel="stylesheet" href="/plain/tokens.css"><link rel="stylesheet" href="/plain/components.css"></head><body class="ui-root">${RECIPES.map(({ sample }) => `<div>${sample}</div>`).join("")}</body></html>`,
	);
	const plain = await browser.newPage();
	const plainErrors: string[] = [];
	plain.on("console", (message) => {
		if (message.type() === "error") plainErrors.push(message.text());
	});
	await plain.goto(`http://${HOST}:${PORT}/plain.html`);
	const plainLook = await plain.evaluate(() => {
		const button = getComputedStyle(document.querySelector(".ui-button--primary")!);
		return {
			background: button.backgroundColor,
			height: button.height,
			check: getComputedStyle(document.querySelector(".ui-checkbox > input")!, "::before").clipPath.slice(0, 7),
			body: getComputedStyle(document.body).backgroundColor,
			// 앱이 `element.hidden = true` 로 숨긴 것은 숨어 있어야 한다. 앱의 reset 이 가려 주지 않는 여기서 잰다.
			shownWhenHidden: [...document.querySelectorAll("body > div *:not(svg *)")].filter((element) => {
				element.setAttribute("hidden", "");
				return getComputedStyle(element).display !== "none";
			}).length,
		};
	});
	// 고대비 모드에서 막대의 길이가 보이는가. 막대는 스크립트로 못 읽으므로 그림이 달라지는지 본다.
	await plain.reload();
	await plain.emulateMedia({ forcedColors: "active" });
	const bar = plain.locator("progress").first();
	const before = await bar.screenshot();
	await bar.evaluate((element) => ((element as HTMLProgressElement).value = 5));
	const meterVisible = !before.equals(await bar.screenshot());
	const plainExpected = {
		background: "rgb(44, 199, 168)",
		height: "36px",
		check: "polygon",
		body: "rgb(15, 23, 42)",
		shownWhenHidden: 0,
	};
	judge(
		"K:plain",
		plainErrors.length === 0 && meterVisible && JSON.stringify(plainLook) === JSON.stringify(plainExpected),
		`콘솔 오류 ${plainErrors.length}건${plainErrors[0] ? ` (${plainErrors[0].slice(0, 160)})` : ""} · 고대비 막대 ${meterVisible ? "보임" : "안 보임"} · ${JSON.stringify(plainLook)}`,
	);

	// D:family — README 의 안내대로 `--ui-font` 를 덮으면 부품이 그 글꼴로 그려지는가. 안 덮으면 시스템 글꼴이다.
	const fontOf = () =>
		page.evaluate(() => getComputedStyle(document.querySelector("[data-probe=primitive] > *")!).fontFamily);
	const systemFont = await fontOf();
	await page.addStyleTag({ content: ':root { --ui-font: "앱 글꼴", serif; }' });
	const appFont = await fontOf();
	judge(
		"D:family",
		systemFont.startsWith("system-ui") && /^"?앱 글꼴"?, serif$/.test(appFont),
		`기본=${systemFont.slice(0, 20)} · 덮은 뒤=${appFont}`,
	);

	// K:csp — 엄격한 CSP(`default-src 'self'`)에서 콘솔 오류가 없는가.
	//
	// react-aria 가 터치용 `<style>` 을 넣으려다 막힌다. HTML 에 같은 id 의 `<meta>` 를 두면 넣지 않는다.
	// 그 표식을 뺀 화면도 함께 재서, 이 판정이 실제로 오류를 보는지 확인한다.
	const cspErrors = async (keepMarker: boolean) => {
		const strict = await browser.newPage();
		const errors: string[] = [];
		strict.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});
		await strict.route(`http://${HOST}:${PORT}/`, async (route) => {
			const response = await route.fetch();
			const html = await response.text();
			await route.fulfill({
				response,
				body: keepMarker ? html : html.replace(/<meta id="react-aria-pressable-style"[^>]*>/, ""),
				headers: { ...response.headers(), "content-security-policy": "default-src 'self'" },
			});
		});
		await strict.goto(`http://${HOST}:${PORT}/`);
		await strict.waitForSelector("[data-probe=primitive]");
		// `pan-x pan-y pinch-zoom` 을 브라우저는 `manipulation` 으로 읽어 준다.
		const touchAction = await strict.evaluate(
			() => getComputedStyle(document.querySelector("[data-react-aria-pressable]")!).touchAction,
		);
		await strict.close();
		return { errors, touchAction };
	};
	const strict = await cspErrors(true);
	const control = await cspErrors(false);
	judge(
		"K:csp",
		strict.errors.length === 0 && strict.touchAction === "manipulation" && control.errors.length > 0,
		`콘솔 오류 ${strict.errors.length}건 · touch-action=${strict.touchAction} · 표식을 빼면 ${control.errors.length}건` +
			(strict.errors.length ? `\n   ${[...new Set(strict.errors)].slice(0, 3).join("\n   ")}` : ""),
	);

	await browser.close();
	stopPreview();
	return summarize();
}
