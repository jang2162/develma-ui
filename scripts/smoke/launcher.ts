// 런처 종단 판정 — 소비처에서 `develma-ui-storybook` 이 **실제로 카탈로그를 만들어 내는가**.
//
// ## 왜 `pnpm smoke` 와 분리했나
//
// 이 판정을 돌리려면 소비처에 Storybook 툴체인을 깔아야 한다 — 실측 **+79.4 MB · 패키지
// 146개**다. `pnpm smoke` 는 pre-push 훅이라 그 비용을 매 push 에 물릴 수 없다.
// pre-push 는 싼 것만 본다(`I:bin`·`I:theme`·`I:launcher:*` — 툴체인 **없이** 실행해
// 실패 경로를 잰다). 여기 있는 것은 CI 전용이고, 그것이 이 저장소의 기존 철학과 같다 —
// lefthook 은 로컬 편의고 강제 지점은 CI 다.
//
// ## 무엇을 잰다
//
// | 판정              | 무엇을                                                          |
// | ----------------- | --------------------------------------------------------------- |
// | `J:build`         | 생성된 설정으로 `storybook build` 가 성공하는가                 |
// | `J:no-tests`      | 소비처 사이드바에 가드 그룹(`Tests`)이 **0건**인가 (D4)         |
// | `J:order`         | 그룹 정렬이 `STORY_GROUPS` 순서인가 (정적 파싱 회귀를 잡는다)   |
// | `J:theme`         | **앱의 색**이 산출 CSS 에 반영됐는가                            |
// | `J:story-utility` | 스토리에만 있는 Tailwind 유틸리티가 생성됐는가 (`@source` 회귀) |
// | `J:dev`           | **dev 서버**에서 스토리가 실제로 렌더되는가 (아래)              |
// | `J:dev:workspace` | 〃 — 소비처가 **pnpm 워크스페이스**일 때 (아래)                  |
//
// ## `J:dev` 가 왜 따로 있나 — 판정 25건이 전부 초록인데 대표 기능이 죽어 있었다
//
// 최초 구현에서는 `--build` 만 쟀다(`J:build`). 그런데 **런처의 기본 명령은 dev 서버**이고
// (`develma-ui-storybook` 을 인자 없이 치면 그것이 뜬다), 그 경로가 소비처에서 **캔버스가 빈 채로**
// 떴다 — `optimizeDeps` 가 dev 에만 있는 단계라 `--build` 는 멀쩡했기 때문에 `J:build` 는
// 초록이었고, `I:launcher:*` 는 툴체인 없는 **실패 경로**만 재므로 역시 초록이었다.
// 커버리지 구멍이 정확히 "사용자가 가장 먼저 치는 명령" 위에 있었다.
//
// 그래서 `J:dev` 는 **렌더가 됐다**만으로 만족하지 않는다. 빈 화면이어도 `#storybook-root` 에
// 래퍼 몇 바이트는 남을 수 있고, 모듈 하나가 죽어도 페이지는 200 으로 뜬다. 그래서 셋을 함께 본다.
//   1. 콘솔 에러 **0건** + 4xx/5xx 응답 **0건** — 이번 결함이 정확히 이 형태였다(콘솔의
//      `does not provide an export named 'useSyncExternalStore'`, 폰트 `403`).
//   2. 실제 컴포넌트가 렌더됐는가 — `#storybook-root` 안의 `button` 을 직접 찾는다.
//   3. 그 버튼의 **계산된 배경색**이 앱의 강조색인가 — 라이트/다크 두 축.
//      렌더와 테마 파이프라인을 한 번에 접지한다. 다크 축은 `data-ui-theme` 까지 함께 잰다.
//
// ## `J:dev:workspace` 가 왜 **따로** 있나 — 소비처 형태가 둘이고, 결함 계열이 갈린다
//
// `J:dev` 의 소비처는 단일 패키지다. 그런데 이 패키지의 워크스페이스 앱은 **pnpm 워크스페이스**이고
// (앱은 한 패키지, 테마는 형제 패키지가 준다), 그 배치에서만
// 나는 결함 계열이 있다. `server.fs.allow` 가 그것이다 — 값을 주면 Vite 기본값
// (`searchForWorkspaceRoot`)이 **대체**되므로, 열거하지 않은 형제 패키지의 자산이 `403` 이 된다.
// 단일 패키지 소비처에서는 워크스페이스 루트 == 소비처 루트라 이 결함이 **원리적으로 안 보인다.**
//
// **기존 픽스처를 워크스페이스로 바꾸지 않고 판정을 더한 이유**는 두 형태가 둘 다 실재하기
// 때문이다. `README` 가 안내하는 최소 형태는 단일 패키지이고 워크스페이스 앱은 워크스페이스다 —
// 하나로 합치면 나머지 하나가 무검증으로 남는다. 비용은 두 배가 아니다: 같은 잡 안에서 같은 pnpm
// 스토어를 쓰므로 두 번째 설치는 대부분 하드링크고, 늘어나는 것은 dev 서버 기동 한 번뿐이다
// (실측은 이 파일을 더한 커밋 메시지에 적었다).
//
// 워크스페이스 픽스처는 **형제 패키지가 가진 자산**을 일부러 물린다(`brand.svg`). 그것이 이
// 판정의 유일한 구분 지점이라 크기를 Vite 의 `assetsInlineLimit`(4 KB) 위로 만든다 — 그 아래면
// data URI 로 인라인되어 HTTP 요청 자체가 없고, 판정이 **조용히 공허해진다**(실측: 110 B 짜리
// 프로브는 `403` 을 못 냈고 11 KB 로 키우자 즉시 냈다). 그래서 "실제로 200 으로 서빙됐는가" 를
// 함께 단언한다.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { chromium } from "playwright";

import { extractGuardGroup, extractStoryGroups } from "../cli/story-groups.mjs";
import "./clean-git-env.ts";
import { packTarball } from "./tarball.ts";

const REPO = resolve(import.meta.dirname, "../..");
const results: { id: string; ok: boolean; detail: string }[] = [];

// `pnpm smoke` 의 미리보기(4183)·Storybook 기본(6006)과 겹치지 않는 고정 포트.
// 런처에 `--exact-port` 를 함께 넘기므로 충돌하면 조용히 다른 포트로 옮겨가지 않고 즉시 죽는다
// — 엉뚱한 서버를 재는 오검출이 생기지 않는다.
const DEV_PORT = 6199;
const WS_DEV_PORT = 6200;

// 소비처 앱의 강조색(`develma-ui theme` 에 주는 값). 두 dev 판정이 같은 기대값을 쓴다.
const BRAND = { light: "rgb(0, 112, 140)", dark: "rgb(208, 138, 10)" };
const THEME_ARGS = ["exec", "develma-ui", "theme", "--accent", "#00708c", "--accent-dark", "#d08a0a"];

const judge = (id: string, ok: boolean, detail: string) => {
	results.push({ id, ok, detail });
	console.log(`${ok ? "✅" : "❌"} ${id} — ${detail}`);
};

const run = (cmd: string, args: string[], cwd: string) =>
	execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const summarize = () => {
	const failed = results.filter((r) => !r.ok);
	console.log(`\n${results.length - failed.length}/${results.length} 통과`);
	return failed.length ? 1 : 0;
};

const tarball = packTarball();

const dir = mkdtempSync(join(tmpdir(), "develma-ui-launcher-"));
const wsDir = mkdtempSync(join(tmpdir(), "develma-ui-launcher-ws-"));
/**
 * 임시 앱의 Storybook 판. 저장소가 쓰는 판 하나로 못박는다. 일부만 `^` 로 적으면 새 판이 나온 날 판이 섞여 빌드가 죽는다. 다른 판에서
 * 보려면 `SMOKE_STORYBOOK=11.1.0 pnpm smoke:launcher` 로 돌린다.
 */
const STORYBOOK: string =
	process.env.SMOKE_STORYBOOK ??
	JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")).devDependencies["@storybook/react-vite"].replace(
		"^",
		"",
	);

const keepDir = process.env.KEEP_SMOKE_DIR === "1";

let exitCode = 1;
try {
	exitCode = await main();
} finally {
	if (keepDir) console.log(`\nKEEP_SMOKE_DIR=1 — ${dir} · ${wsDir} 를 지우지 않았다`);
	else for (const d of [dir, wsDir]) rmSync(d, { recursive: true, force: true });
}
process.exit(exitCode);

async function main(): Promise<number> {
	// 소비처 픽스처를 그대로 쓴다 — `index.css` 가 곧 "소비처의 테마 CSS 진입점"이다
	// (`@develma/ui/styles.css` + `develma-ui theme` 이 만든 `brand.css`). 런처에 넘기는
	// 입력이 문서화된 사용법과 어긋나지 않도록 실제 픽스처를 재사용한다.
	cpSync(join(REPO, "scripts/smoke/fixture"), dir, { recursive: true });

	writeFileSync(
		join(dir, "package.json"),
		JSON.stringify(
			{
				name: "launcher-consumer",
				private: true,
				type: "module",
				// 런처가 인자 없이도 돌아야 한다 — `package.json` 필드 경로를 여기서 함께 잰다.
				develmaUi: { theme: "./index.css" },
				dependencies: {
					"@develma/ui": `file:${tarball}`,
					react: "^19.2.8",
					"react-dom": "^19.2.8",
				},
				// 이것이 소비처가 손으로 추가해야 하는 목록이다(CLI 가 찍어 주는 것과 같아야 한다).
				devDependencies: {
					"@storybook/addon-docs": STORYBOOK,
					"@storybook/addon-links": STORYBOOK,
					"@storybook/addon-themes": STORYBOOK,
					"@storybook/react-vite": STORYBOOK,
					"@tailwindcss/vite": "^4.3.3",
					storybook: STORYBOOK,
					tailwindcss: "^4.3.3",
				},
			},
			null,
			2,
		),
	);

	// ── J:build ────────────────────────────────────────────────────────
	try {
		run("pnpm", ["install", "--no-frozen-lockfile", "--ignore-scripts"], dir);
		writeFileSync(join(dir, "brand.css"), run("pnpm", THEME_ARGS, dir));
		// 인자를 주지 않는다 — `develmaUi.theme` 경로가 실제로 읽히는지가 함께 걸린다.
		run("pnpm", ["exec", "develma-ui-storybook", "--build", "--output", "catalog"], dir);
		judge("J:build", true, "생성 설정으로 storybook build 성공");
	} catch (e) {
		const err = e as Error & { stdout?: string; stderr?: string };
		const detail = [err.stdout, err.stderr].filter(Boolean).join("\n").trim() || err.message;
		judge("J:build", false, `런처 빌드 실패 —\n${detail.slice(-3000)}`);
		return summarize();
	}

	const index = JSON.parse(readFileSync(join(dir, "catalog/index.json"), "utf8")) as {
		entries: Record<string, { title: string; type: string }>;
	};
	const entries = Object.values(index.entries);

	const storyGroupsSource = readFileSync(join(REPO, "src/stories/story-groups.ts"), "utf8");

	// ── J:no-tests ─────────────────────────────────────────────────────
	//
	// **기준선을 함께 접지한다.** 엔트리가 0개여도 "가드 0건"은 참이 되어 공허해진다.
	//
	// **깊이를 보지 않는다.** 예전에는 `title === "Tests" || startsWith("Tests/")`
	// 로 **첫 세그먼트**만 봤는데, 런처 글로브도 첫 세그먼트만 제외하므로 둘의 사각지대가
	// 정확히 겹쳤다 — `Primitives/Tests/LeakProbe` 는 소비처로 새어 나가는데(819 → 820) 이
	// 판정이 초록이었다(실측). 이제 세그먼트 어디에 있든 잡는다. 이름은 리터럴이 아니라
	// `story-groups.ts` 의 `GUARD_GROUP` 에서 받는다 — 글로브가 쓰는 값과 같은 출처다.
	const guardGroup = extractGuardGroup(storyGroupsSource);
	const guardEntries = entries.filter((e) => e.title.split("/").includes(guardGroup));
	judge(
		"J:no-tests",
		entries.length > 100 && guardEntries.length === 0,
		`전체 ${entries.length}개 · ${guardGroup} 세그먼트를 가진 엔트리 ${guardEntries.length}개 (기대 0)` +
			`${guardEntries.length ? ` — 예: ${[...new Set(guardEntries.map((e) => e.title))].slice(0, 3).join(", ")}` : ""}`,
	);

	// ── J:order ────────────────────────────────────────────────────────
	//
	// Storybook 11 은 생성 main 의 `storySorts` 를, 10 은 생성 preview 의 `storySort.order` 리터럴을
	// 읽는다. 픽스처는 소비처가 오늘 받는 판(11)을 깐다 — preview 에만 찍던 생성기가 여기서 걸렸다.
	// 재export 로 되돌리면 알파벳순으로 떨어지고 여기서 걸린다(실측으로 확인한 회귀다).
	const declared = extractStoryGroups(storyGroupsSource);
	const seen: string[] = [];
	for (const e of entries) {
		const group = e.title.split("/")[0];
		if (!seen.includes(group)) seen.push(group);
	}
	const expectedOrder = declared.filter((g) => seen.includes(g));
	judge(
		"J:order",
		seen.length > 1 && JSON.stringify(seen) === JSON.stringify(expectedOrder),
		`실제 ${seen.join(" → ")} / 기대 ${expectedOrder.join(" → ")}`,
	);

	// ── J:theme ────────────────────────────────────────────────────────
	//
	// 산출 CSS 에 **앱의 색과 패키지 기본색이 둘 다** 있어야 한다. 기본색이 없으면 엉뚱한 파일을 읽은 것이다.
	const assets = join(dir, "catalog/assets");
	const css = readdirSync(assets)
		.filter((f) => f.endsWith(".css"))
		.map((f) => readFileSync(join(assets, f), "utf8"))
		.join("");
	const accents = new Set([...css.matchAll(/--ui-accent:\s*([^;}]+)/g)].map((m) => m[1].trim()));
	judge(
		"J:theme",
		accents.has("#00708c") && accents.has("#4f52d6"),
		`--ui-accent 값 ${[...accents].join(" | ") || "(없음)"} (기대: 앱 #00708c 와 기본 #4f52d6 둘 다)`,
	);

	// ── J:story-utility ────────────────────────────────────────────────
	//
	// `@source` 가 node_modules 안 스토리를 스캔하는가. 프로브는 **`dist` 에 없는** 클래스여야
	// 한다 — 아니면 컴포넌트 코드에서 이미 생성돼 `@source` 와 무관하게 통과한다. 그래서
	// "dist 에 없음"을 먼저 단언한다. 프로브가 언젠가 컴포넌트에 쓰이면 그 단언이 먼저
	// 실패하므로, 그때 다른 클래스로 갈아 끼우면 된다(조용히 공허해지지 않는다).
	const distDir = join(dir, "node_modules/@develma/ui/dist");
	const distText = collectText(distDir);
	const probes = ["gap-x-10", "place-items-center"];
	const leakedProbes = probes.filter((p) => distText.includes(p));
	const missingProbes = probes.filter((p) => !css.includes(`.${cssEscape(p)}`));
	judge(
		"J:story-utility",
		leakedProbes.length === 0 && missingProbes.length === 0,
		leakedProbes.length
			? `프로브가 dist 에도 있다(판정이 공허해진다): ${leakedProbes.join(", ")} — 다른 클래스로 교체할 것`
			: missingProbes.length
				? `스토리 전용 유틸리티가 생성되지 않았다: ${missingProbes.join(", ")} — @source 회귀`
				: `${probes.join(" · ")} 전부 생성됨(전부 dist 밖)`,
	);

	// ── J:dev ──────────────────────────────────────────────────────────
	await judgeDevServer("J:dev", dir, DEV_PORT, async ({ measure, consoleErrors, badResponses }) => {
		const light = await measure("light");
		const dark = await measure("dark");

		const themeOk = light.background === BRAND.light && dark.background === BRAND.dark;

		return {
			ok: themeOk && consoleErrors.length === 0 && badResponses.length === 0 && dark.theme === "dark",
			detail:
				`Button background 라이트=${light.background}(기대 ${BRAND.light}) 다크=${dark.background}(기대 ${BRAND.dark}, data-ui-theme=${dark.theme})` +
				` · 콘솔 에러 ${consoleErrors.length}건 · 4xx/5xx ${badResponses.length}건`,
		};
	});

	// ── J:dev:workspace ────────────────────────────────────────────────
	await judgeDevWorkspace();

	return summarize();
}

/**
 * `J:dev:workspace` — 소비처가 pnpm 워크스페이스이고 **테마를 형제 패키지가 줄 때**도 되는가.
 *
 * 형태는 워크스페이스 앱을 본뜬다: 앱(`apps/app`)이 자기 CSS 진입점을 갖고, 그 진입점이 형제 패키지
 * (`packages/theme`)의 CSS 를 물고, 그 형제 CSS 가 **자기 패키지 안의 자산**을 참조한다.
 * 마지막 고리가 이 판정의 구분 지점이다 — 그 자산만 소비처 루트·패키지 루트·스토어 루트
 * 어디에도 없어서, `server.fs.allow` 가 Vite 기본값을 덮어쓰던 시절 `403` 이 났다.
 */
async function judgeDevWorkspace(): Promise<void> {
	writeWorkspaceConsumer();

	const app = join(wsDir, "apps/app");

	try {
		run("pnpm", ["install", "--no-frozen-lockfile", "--ignore-scripts"], wsDir);
		const themeDir = join(wsDir, "packages/theme");
		writeFileSync(join(themeDir, "brand.css"), run("pnpm", THEME_ARGS, themeDir));
	} catch (e) {
		const err = e as Error & { stdout?: string; stderr?: string };
		judge("J:dev:workspace", false, `워크스페이스 소비처 설치 실패 —\n${(err.stderr || err.message).slice(0, 1200)}`);
		return;
	}

	await judgeDevServer(
		"J:dev:workspace",
		app,
		WS_DEV_PORT,
		async ({ measure, consoleErrors, badResponses, served }) => {
			const light = await measure("light");
			const dark = await measure("dark");

			// 형제 패키지 자산이 **실제로 200 으로 서빙됐는지**를 함께 본다. 이것이 없으면 Vite 가
			// 인라인해 버린 경우(4 KB 미만 등) 요청 자체가 사라져 판정이 조용히 공허해진다.
			const brandServed = served.some((url) => url.includes("brand") && url.endsWith(".svg"));
			const themeOk = light.background === BRAND.light && dark.background === BRAND.dark;

			// `brandServed` 가 false 인 이유는 둘이고 뜻이 정반대다 — 막혔거나(이 판정이 잡아야 할
			// 회귀), 인라인돼 요청 자체가 없었거나(판정이 공허해진 것). 4xx 유무로 갈라 적는다.
			const brandNote = brandServed
				? ""
				: badResponses.length
					? "(막혔다)"
					: "(요청 자체가 없다 — 인라인됐다면 크기를 키울 것)";

			return {
				ok: themeOk && brandServed && consoleErrors.length === 0 && badResponses.length === 0,
				detail:
					`형제 패키지 자산 200 서빙=${brandServed}${brandNote}` +
					` · Button background 라이트=${light.background}(기대 ${BRAND.light}) 다크=${dark.background}(기대 ${BRAND.dark})` +
					` · 콘솔 에러 ${consoleErrors.length}건 · 4xx/5xx ${badResponses.length}건`,
			};
		},
	);
}

/**
 * 워크스페이스 소비처를 만든다. 파일이 적고 형태가 판정의 전부라 픽스처 디렉터리로 빼지 않고
 * 여기서 쓴다 — 특히 `brand.svg` 는 **크기가 곧 의미**라 커밋된 바이너리보다 생성이 정직하다.
 */
function writeWorkspaceConsumer(): void {
	const write = (rel: string, contents: string) => {
		const path = join(wsDir, rel);
		mkdirSync(join(path, ".."), { recursive: true });
		writeFileSync(path, contents);
	};

	write("pnpm-workspace.yaml", 'packages:\n  - "apps/*"\n  - "packages/*"\n');
	write("package.json", JSON.stringify({ name: "ws-root", private: true, type: "module" }, null, 2));

	// ── 형제 패키지 — 워크스페이스 앱의 테마 패키지 자리. 테마를 앱에 넘겨준다.
	write(
		"packages/theme/package.json",
		JSON.stringify(
			{
				name: "@probe/theme",
				version: "0.0.0",
				private: true,
				type: "module",
				exports: { "./theme.css": "./theme.css" },
				dependencies: { "@develma/ui": `file:${tarball}` },
			},
			null,
			2,
		),
	);
	write(
		"packages/theme/theme.css",
		'@import "@develma/ui/styles.css";\n@import "./brand.css";\n\n' +
			"/* 이 패키지 안의 자산 — 소비처 루트·패키지 루트·스토어 루트 어디에도 없다. */\n" +
			'body {\n\tbackground-image: url("./brand.svg");\n}\n',
	);
	// Vite 의 `assetsInlineLimit`(4 KB) 위여야 data URI 가 아니라 요청으로 나간다(위 헤더 주석).
	write(
		"packages/theme/brand.svg",
		'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">' +
			Array.from(
				{ length: 220 },
				(_, i) => `<rect x="${i % 64}" y="${i >> 6}" width="1" height="1" fill="#eeeeee"/>`,
			).join("") +
			"</svg>\n",
	);

	// ── 앱 — 워크스페이스 앱의 앱 패키지 자리. 진입점은 자기 것이고 형제 것을 물어 온다.
	write(
		"apps/app/package.json",
		JSON.stringify(
			{
				name: "@probe/app",
				private: true,
				type: "module",
				develmaUi: { theme: "./index.css" },
				dependencies: {
					"@probe/theme": "workspace:*",
					"@develma/ui": `file:${tarball}`,
					react: "^19.2.8",
					"react-dom": "^19.2.8",
				},
				devDependencies: {
					"@storybook/addon-docs": STORYBOOK,
					"@storybook/addon-links": STORYBOOK,
					"@storybook/addon-themes": STORYBOOK,
					"@storybook/react-vite": STORYBOOK,
					"@tailwindcss/vite": "^4.3.3",
					storybook: STORYBOOK,
					tailwindcss: "^4.3.3",
					vite: "^8.2.0",
				},
			},
			null,
			2,
		),
	);
	write("apps/app/index.css", '@import "@probe/theme/theme.css";\n@import "tailwindcss";\n');
	write(
		"apps/app/vite.config.ts",
		'import tailwindcss from "@tailwindcss/vite";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [tailwindcss()] });\n',
	);
}

/**
 * 런처를 **기본 명령**(dev 서버)으로 띄우고 브라우저로 캔버스를 열어 `check` 로 판정한다.
 * `J:dev` 와 `J:dev:workspace` 가 같은 절차를 쓴다 — 소비처 형태만 다르다.
 *
 * 인자 없이 띄운다(`develmaUi.theme` 경로가 dev 경로에서도 읽히는지 함께 걸린다).
 * `--exact-port` 로 포트를 못 잡으면 즉시 죽게 해서, 다른 서버를 재는 오검출을 막는다.
 */
async function judgeDevServer(
	id: string,
	cwd: string,
	port: number,
	check: (ctx: {
		measure: (theme: "light" | "dark") => Promise<{ theme: string | undefined; background: string }>;
		consoleErrors: string[];
		badResponses: string[];
		served: string[];
	}) => Promise<{ ok: boolean; detail: string }>,
): Promise<void> {
	// `detached` 로 프로세스 그룹을 만든다 — 런처는 자기 자식으로 storybook 을 또 띄우므로
	// 런처 PID 만 죽이면 dev 서버가 고아로 남아 다음 실행의 포트를 막는다.
	const child = spawn("pnpm", ["exec", "develma-ui-storybook", "-p", String(port), "--exact-port", "--ci"], {
		cwd,
		detached: true,
		stdio: ["ignore", "pipe", "pipe"],
	});

	let devLog = "";
	child.stdout.on("data", (c: Buffer) => (devLog += c.toString()));
	child.stderr.on("data", (c: Buffer) => (devLog += c.toString()));

	// 살아 있는지는 자식 프로세스가 직접 들고 있는 값으로 본다 — 별도 플래그를 두면 그 갱신이
	// 콜백 안에만 있어 실제 상태와 갈릴 수 있다.
	const alive = () => child.exitCode === null && child.signalCode === null;

	const killDevServer = () => {
		try {
			if (child.pid !== undefined && alive()) process.kill(-child.pid, "SIGTERM");
		} catch {
			/* 이미 죽었다 */
		}
	};

	try {
		// 서버가 뜰 때까지 기다린다. 자식이 먼저 죽으면 기다릴 이유가 없으므로 즉시 빠진다.
		const deadline = Date.now() + 240_000;
		let up = false;

		while (Date.now() < deadline && alive()) {
			try {
				const res = await fetch(`http://localhost:${port}/iframe.html`);
				if (res.ok) {
					up = true;
					break;
				}
			} catch {
				/* 아직 안 떴다 */
			}
			await new Promise((r) => setTimeout(r, 1000));
		}

		if (!up) {
			judge(id, false, `dev 서버가 뜨지 않았다 (exitCode=${child.exitCode}) —\n${devLog.slice(-1200)}`);
			return;
		}

		const browser = await chromium.launch();
		const consoleErrors: string[] = [];
		const badResponses: string[] = [];
		const served: string[] = [];

		try {
			const page = await browser.newPage();

			page.on("console", (m) => {
				if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200));
			});
			page.on("pageerror", (e) => consoleErrors.push(String(e).slice(0, 200)));
			page.on("response", (r) => {
				if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url().slice(-70)}`);
				else served.push(r.url());
			});

			const measure = async (theme: "light" | "dark") => {
				await page.goto(
					`http://localhost:${port}/iframe.html?id=primitives-actions-button--default&viewMode=story&globals=theme:${theme}`,
					{ waitUntil: "networkidle" },
				);
				// 빈 캔버스와 렌더된 캔버스를 가르는 지점이다 — 래퍼가 아니라 **컴포넌트**를 찾는다.
				await page.waitForSelector("#storybook-root button", { timeout: 60_000 });
				return page.evaluate(() => {
					const button = document.querySelector("#storybook-root button")!;
					return {
						theme: document.documentElement.dataset.uiTheme,
						background: getComputedStyle(button).backgroundColor,
					};
				});
			};

			const { ok, detail } = await check({ measure, consoleErrors, badResponses, served });

			judge(
				id,
				ok,
				detail +
					`${consoleErrors.length ? `\n   콘솔: ${[...new Set(consoleErrors)].slice(0, 3).join("\n   ")}` : ""}` +
					`${badResponses.length ? `\n   응답: ${[...new Set(badResponses)].slice(0, 3).join("\n   ")}` : ""}`,
			);
		} catch (e) {
			// `waitForSelector` 타임아웃이 곧 "캔버스가 비었다"는 뜻이다 — 그 사실과 콘솔을 함께 낸다.
			// 콘솔 줄이 없으면 렌더가 늦은 것이고, 있으면 그 줄이 곧 원인이다.
			judge(
				id,
				false,
				`dev 캔버스에서 컴포넌트를 찾지 못했다 — ${String(e).slice(0, 200)}` +
					`\n   콘솔 에러 ${consoleErrors.length}건: ${[...new Set(consoleErrors)].slice(0, 3).join("\n   ") || "(없음)"}` +
					`\n   4xx/5xx ${badResponses.length}건: ${[...new Set(badResponses)].slice(0, 3).join("\n   ") || "(없음)"}`,
			);
		} finally {
			await browser.close();
		}
	} finally {
		killDevServer();
	}
}

/** 디렉터리 아래 텍스트 파일을 전부 이어 붙인다. */
function collectText(root: string): string {
	let out = "";

	for (const entry of readdirSync(root, { withFileTypes: true })) {
		const path = join(root, entry.name);
		if (entry.isDirectory()) out += collectText(path);
		else if (/\.(js|css|d\.ts)$/.test(entry.name)) out += readFileSync(path, "utf8");
	}

	return out;
}

/** Tailwind 가 낸 선택자에서 `:` 등은 이스케이프돼 있다. */
function cssEscape(className: string): string {
	return className.replace(/[:/[\]().]/g, (c) => `\\${c}`);
}
