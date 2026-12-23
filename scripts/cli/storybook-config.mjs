// 소비처 런처(`develma-ui-storybook`)가 **생성**하는 Storybook 설정의 원본.
//
// ## 왜 tarball 에 `.storybook/` 을 넣지 않고 생성하나
//
// 이유는 크기(10.9 KB)가 아니라 **모듈 해석 위치**다. 설정이
// `node_modules/@develma/ui/.storybook/` 안에 있으면 `addons: ["@storybook/addon-docs"]` 와
// `import "@tailwindcss/vite"` 가 **`@develma/ui` 기준**으로 해석돼야 하고, pnpm 의 엄격한
// 레이아웃에서 그러려면 이 패키지가 툴체인을 스스로 `dependencies` 로 선언해야 한다 —
// 그 순간 스토리북을 안 쓰는 소비처까지 **+79.4 MB · +146 패키지**를 문다(실측).
// 생성물을 소비처 루트 아래에 두면 소비처의 `node_modules` 가 그대로 잡히므로
// 툴체인을 optional peerDependency 로 열 수 있다.
//
// 부수 효과로 저장소용/소비처용 설정이 물리적으로 갈려, 한 파일이 두 모드를 겸하며
// `process.env` 분기를 다는 형태를 피한다.
//
// ## 생성물이 typecheck 를 받지 않는다는 것
//
// 아래 템플릿은 문자열이다. 그래서 판정으로 덮는다 — `pnpm smoke` 의 `I:launcher`
// (툴체인 없이 실행)와 CI 의 런처 종단 잡(`J:build`·`J:no-tests`·`J:order`·`J:theme`·
// `J:story-utility`·`J:dev`·`J:dev:workspace`)이 실제 소비처에서 이 생성물을 돌려 본다.
//
// **`--build` 만 재는 판정으로는 부족하다.** dev 에만 있는 단계(의존성 사전 번들·파일 서빙
// 허용 범위)가 있고, 실제로 그 두 곳이 동시에 깨진 채 `J:build` 를 포함한 판정 25건이 전부
// 초록이었다. 그래서 `J:dev` 가 dev 서버를 띄워 캔버스를 직접 연다.
//
// **소비처 형태도 부족했다.** 파일 서빙 허용 범위는 소비처가 **워크스페이스일 때만** 갈리는데
// 판정의 소비처가 단일 패키지뿐이라, 고친 줄 알았던 것이 그대로 남아 있었다 —
// `J:dev:workspace` 가 그 형태를 잰다.

/**
 * manager/preview chrome 테마 토큰. `.storybook/themes.ts` 와 **이 파일이 유일한 출처**다 —
 * 생성물에는 `JSON.stringify` 로 값째 박히므로 import 경로가 필요 없다.
 */
export const MANAGER_THEME = {
	light: {
		base: "light",
		appBg: "#F6F9FC",
		appContentBg: "#FFFFFF",
		appPreviewBg: "#FFFFFF",
		appBorderColor: "hsla(203, 50%, 30%, 0.15)",
		textColor: "#2E3438",
		textInverseColor: "#FFFFFF",
		textMutedColor: "#5C6870",
		barTextColor: "#73828C",
		barBg: "#FFFFFF",
		buttonBg: "#F6F9FC",
		buttonBorder: "#D9E8F2",
		booleanBg: "#ECF4F9",
		booleanSelectedBg: "#FFFFFF",
		inputBg: "#FFFFFF",
		inputBorder: "hsla(203, 50%, 30%, 0.15)",
		inputTextColor: "#2E3438",
	},
	dark: {
		base: "dark",
		appBg: "#222425",
		appContentBg: "#1B1C1D",
		appPreviewBg: "#1B1C1D",
		appBorderColor: "rgba(255,255,255,.1)",
		textColor: "#C9CDCF",
		textInverseColor: "#222425",
		textMutedColor: "#798186",
		barTextColor: "#73828C",
		barBg: "#292C2E",
		buttonBg: "#222425",
		buttonBorder: "rgba(255,255,255,.1)",
		booleanBg: "#222425",
		booleanSelectedBg: "#2E3438",
		inputBg: "#1B1C1D",
		inputBorder: "rgba(255,255,255,.1)",
		inputTextColor: "#FFFFFF",
	},
};

/** 소비처가 반드시 직접 설치해야 하는 것들. 사전 점검과 안내 문구가 같은 목록을 쓴다. */
export const REQUIRED_TOOLCHAIN = [
	"storybook",
	"@storybook/react-vite",
	"@storybook/addon-docs",
	"@storybook/addon-links",
	"@storybook/addon-themes",
	"@tailwindcss/vite",
	"tailwindcss",
];

/**
 * `vitest/browser` · `@vitest/browser/context` 를 대신할 빈 모듈.
 *
 * **없으면 빌드가 죽는다.** `src/stories/test-utils/vitestBrowser.ts` 가 이 둘을 동적
 * import 하는데, Vite/Rolldown 은 정적 문자열이면 실행하지 않아도 **해석은 시도**한다.
 * 소비처에는 vitest 가 없으므로 `Primitives/Navigation/Anchor` 를 타고 전체 빌드가 죽는다
 * (실측: `Rolldown failed to resolve import "vitest/browser"`).
 *
 * 런타임에는 절대 평가되지 않는다 — `isVitestBrowser()` 가 러너 밖에서 `false` 라
 * 동적 import 에 도달하지 않는다. 오직 **해석되기 위해서만** 존재한다.
 */
export const stubSource = () => `// develma-ui-storybook 생성물 — 손으로 고치지 마라.
export const commands = {};
export const userEvent = {};
export default {};
`;

/**
 * Vite 가 `server.fs.allow` 를 비교하는 형태(POSIX 구분자)로 맞춘다.
 *
 * Vite 는 자기가 받은 `allow` 를 `normalizePath` 로 정규화하지만, 우리는 그 단계를 지나
 * `configResolved` 에서 밀어 넣으므로 정규화를 받지 못한다. Windows 에서만 갈리는 문제라
 * 눈에 띄지 않는다 — `path.join` 이 만든 `\\` 가 그대로 남아 어떤 경로와도 안 맞는다.
 */
const toPosixPath = (value) => value.split("\\").join("/");

/**
 * `main.mjs`.
 *
 * 가드 그룹(`Tests/`)은 **글로브에서** 뺀다. `storySort` 로 숨기는 것으로는 안 된다 — 숨겨도
 * 모듈은 번들에 들어가고, `Tests/StoryTitleShape` 가 tarball 에 없는
 * `.storybook/story-groups.ts` 를 참조하던 시절엔 그대로 빌드가 죽었다. 지금은 그 import 를
 * 고쳤지만 같은 파일이 `import.meta.glob("/src/stories/**")` 로 **Vite 루트 절대 경로**를
 * 쓰므로, 소비처에서는 0개가 잡혀 가드가 조용히 공허해진다. 저장소 안에서는 계속 보인다.
 *
 * 그룹 이름은 리터럴로 적지 않고 `src/stories/story-groups.ts` 의 `GUARD_GROUP` 에서 받는다 —
 * `J:no-tests` 도 같은 출처를 쓴다. **이 글로브는 첫 세그먼트만 제외한다**(picomatch 의
 * `!(...)` 는 세그먼트 단위다). `Primitives/Tests/X` 같은 하위 배치는 `StoryTitleShape` 가
 * 금지하고, 그래도 새면 `J:no-tests` 가 깊이와 무관하게 잡는다.
 *
 * ## `config.root` 를 반드시 소비처 루트로 되돌린다 (dev 회귀)
 *
 * Storybook 은 Vite 의 `root` 를 **설정 디렉터리의 부모**로 잡는다. 우리 설정은
 * `<소비처>/node_modules/.cache/develma-ui-storybook/` 에 생성되므로 그대로 두면 root 가
 * `<소비처>/node_modules/.cache` 가 된다. 그러면 **dev 에서만** 이렇게 깨진다(실측):
 *
 * - `@storybook/builder-vite` 는 `optimizeDeps.entries` 를 스토리 파일의 `importPath`
 *   (= 소비처 루트 기준 `./node_modules/.pnpm/…` 상대 경로)로 채운다. Vite 는 그것을
 *   `cwd: config.root` 로 glob 하므로 root 가 어긋나면 **0개**가 잡힌다(실측: 크롤 엔트리가
 *   82개 → preview annotation 7개만 남았다).
 * - 그러면 스캐너가 스토리를 한 줄도 크롤하지 못해 `react-aria` 가 사전 번들되지 않고,
 *   그 CJS 의존(`use-sync-external-store/shim`)이 날것으로 전달되어
 *   `does not provide an export named 'useSyncExternalStore'` 로 **preview 전체가 죽는다**
 *   (캔버스가 빈 채로 뜬다. 에러는 브라우저 콘솔에만 있다).
 * - `--build` 는 사전 번들 단계가 없어 **멀쩡하다** — 그래서 `J:build` 만으로는 못 잡는다.
 *   `J:dev` 가 이 경로를 잰다.
 *
 * ## `server.fs.allow` 는 주지 않는다 — 주는 순간 기본값을 잃는다
 *
 * Vite 는 `allow: raw?.fs?.allow ?? [searchForWorkspaceRoot(root)]` 로 해석한다(실측:
 * Vite 8.2.1 `dist/node/chunks/node.js`). **값을 주는 순간 기본 허용 범위가 통째로 대체된다.**
 *
 * 이 자리는 두 번 틀렸다.
 *
 * 1. 처음엔 `[STORIES_DIR]` 하나만 줬다 — 소비처의 글꼴 패키지 woff2 가 `403` 이었다.
 * 2. 그래서 필요한 뿌리를 **이름으로 나열**하는 것으로 고쳤다(소비처 루트·패키지 루트·스토어
 *    루트). 그래도 여전히 **덮어쓰기**라, 열거하지 않은 것은 계속 막힌다 — 워크스페이스
 *    소비처에서 **형제 패키지가 가진 자산**이 정확히 그것이다. 워크스페이스 앱이 그 형태다
 *    (pnpm 워크스페이스이고, 앱은 형제 패키지의 CSS 를 진입점으로 쓴다).
 *    실측: 형제 패키지의 4 KB 초과 자산이 `/@fs/…` 로 나가 `403` 이었다.
 *
 * 그래서 **값을 주지 않는다.** Vite 가 자기 기본값(`searchForWorkspaceRoot(root)`)을 계산하게
 * 두고, 해석이 끝난 뒤 `configResolved` 에서 우리 뿌리 셋을 **더한다.** 열거가 아니라 확장이라
 * 같은 실수가 다시 나지 않는다.
 *
 * - 기본값이 워크스페이스 루트를 열어 주므로 형제 패키지가 통째로 잡힌다.
 * - 우리 셋은 그래도 필요하다 — 패키지 실체·스토어는 워크스페이스 루트 **밖**일 수 있다
 *   (전역 스토어를 쓰거나 소비처가 워크스페이스가 아닐 때).
 * - 넓어지는 범위는 그 소비처가 `vite dev` 를 그냥 돌렸을 때와 **같다.** 새로 여는 것이 아니다.
 *
 * `configResolved` 시점의 `resolved.server.fs.allow` 는 Vite 가 정규화해 만든 배열이고,
 * 요청마다 `config.server.fs.allow` 를 다시 읽으므로(`isFileLoadingAllowed`) 여기에 밀어 넣으면
 * 그대로 반영된다. 우리가 미는 값은 Vite 의 정규화(`normalizePath`)를 안 거치므로 생성 시점에
 * POSIX 구분자로 맞춰 둔다.
 */
export const mainSource = ({ storiesDir, stubFile, consumerRoot, packageRoot, storeRoot, guardGroup, storyGroups }) =>
	`// develma-ui-storybook 생성물 — 손으로 고치지 마라.
import tailwindcss from "@tailwindcss/vite";

const STORIES_DIR = ${JSON.stringify(storiesDir)};
const STUB = ${JSON.stringify(stubFile)};
const COMPONENTS_CSS = ${JSON.stringify(`${toPosixPath(packageRoot)}/dist/components.css`)};
const CONSUMER_ROOT = ${JSON.stringify(consumerRoot)};
const FS_ROOTS = ${JSON.stringify([consumerRoot, packageRoot, storeRoot].map(toPosixPath))};

export default {
	stories: [
		{ directory: STORIES_DIR, files: ${JSON.stringify(`!(${guardGroup})/**/*.mdx`)} },
		{ directory: STORIES_DIR, files: ${JSON.stringify(`!(${guardGroup})/**/*.stories.@(js|jsx|mjs|ts|tsx)`)} },
	],
	// Storybook 11 은 사이드바 순서를 여기서만 읽는다. 10 은 이 키를 모르고 지나가며
	// preview.mjs 의 \`storySort\` 를 읽는다 — 그래서 둘 다 찍는다(previewSource 주석).
	storySorts: [{ order: ${JSON.stringify(storyGroups)} }],
	addons: ["@storybook/addon-themes", "@storybook/addon-links", "@storybook/addon-docs"],
	framework: { name: "@storybook/react-vite", options: {} },
	viteFinal: (config) => {
		// Storybook 이 설정 디렉터리의 부모로 잡아 둔 root 를 소비처 루트로 되돌린다.
		// 이것이 없으면 dev 의 의존성 사전 번들이 통째로 비어 캔버스가 빈 채로 뜬다(위 주석).
		config.root = CONSUMER_ROOT;

		config.server ??= {};
		config.server.allowedHosts = true;
		// \`server.fs.allow\` 는 **여기서 주지 않는다** — 주는 순간 Vite 기본값이 사라진다(위 주석).
		// 아래 \`develma-ui-storybook:fs-allow\` 플러그인이 해석 후에 더한다.

		config.resolve ??= {};
		config.resolve.alias = [
			...(Array.isArray(config.resolve.alias) ? config.resolve.alias : []),
			{ find: /^vitest\\/browser$/, replacement: STUB },
			{ find: /^@vitest\\/browser\\/context$/, replacement: STUB },
			// 저장소는 이 이름을 즉석에서 만들고(scripts/css/vite-plugin.mjs) 소비처는 배포 파일을 쓴다.
			{ find: "virtual:ui-components.css", replacement: COMPONENTS_CSS },
		];

		config.plugins = [
			...(config.plugins ?? []),
			// 소비처가 자기 vite.config 에서 이미 Tailwind 를 물고 있어도 안전하다 —
			// 두 경우의 출력 CSS 가 바이트 동일함을 실측했다(Tailwind 4.3.3 / Vite 8.2).
			tailwindcss(),
			{
				// 덮어쓰지 않고 **더한다.** Vite 가 기본값을 계산한 뒤에 끼어드는 것이 요점이다.
				name: "develma-ui-storybook:fs-allow",
				configResolved(resolved) {
					for (const root of FS_ROOTS) {
						if (!resolved.server.fs.allow.includes(root)) resolved.server.fs.allow.push(root);
					}
				},
			},
		];

		return config;
	},
};
`;

/**
 * `preview.mjs`.
 *
 * ## 사이드바 순서는 두 군데에 찍는다 — Storybook 10 과 11 이 다른 곳을 읽는다
 *
 * Storybook 11 은 preview 의 `parameters.options.storySort` 를 **더 읽지 않고** main 의
 * `storySorts` 만 본다. 툴체인은 소비처가 까는 optional peer(`>=10.5.10`)이고 CLI 가 찍는
 * `pnpm add -D …` 안내에는 버전이 없으므로, 오늘 새로 까는 소비처는 11 을 받는다. preview
 * 한 곳에만 찍던 때는 그 소비처의 사이드바가 **에러 없이 알파벳순으로** 무너졌다(실측:
 * 픽스처를 11.0.7 로 올리자 `J:order` 만 `Foundations → Components → Primitives` 로 실패했다).
 * 그래서 main 의 `storySorts`(11)와 여기 `storySort`(10)를 **함께** 찍는다. 각 판은 자기가
 * 모르는 쪽을 지나친다. 10 을 지원 범위에서 빼는 날 이 파일의 `storySort` 를 지운다.
 *
 * **`storySort.order` 는 반드시 이 파일 안에 배열 리터럴로 있어야 한다.** Storybook 10 이
 * preview 를 **소스에서 정적 파싱**하기 때문이다(`getStorySortParameter`). 공유 모듈로 빼고
 * `export { default } from "..."` 로 재export 하면 파서가 값을 못 찾고 **정렬이 조용히
 * 알파벳순으로 떨어진다** — 실측: `Foundations → Primitives → Components` 가
 * `Foundations → Components → Primitives` 가 됐다. 에러도 경고도 없다.
 * 중복으로 보여도 되돌리지 마라. `Tests/StoryGroupsExtraction` 이 값의 출처를 잠근다.
 *
 * JSX 를 쓰지 않고 `createElement` 로 쓴다 — 생성물 확장자를 `.mjs` 로 고정해 두면
 * Storybook 설정 파일 확장자 지원 범위에 기대지 않아도 된다.
 */
export const previewSource = ({
	storyGroups,
	theme,
	storiesCss,
}) => `// develma-ui-storybook 생성물 — 손으로 고치지 마라.
import "./entry.css";
// 스토리가 쓰는 클래스. 소비처의 CSS 와 섞지 않고 따로 컴파일한다 — 소비처에 Tailwind 가 없을 수 있다.
import ${JSON.stringify(storiesCss)};
import { DocsContainer } from "@storybook/addon-docs/blocks";
import { withThemeByDataAttribute } from "@storybook/addon-themes";
import { createElement, useEffect, useState } from "react";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";
import { create } from "storybook/theming";

const lightTheme = create(${JSON.stringify(theme.light)});
const darkTheme = create(${JSON.stringify(theme.dark)});

const readInitialTheme = (context) => (context?.store?.userGlobals?.get?.()?.theme === "dark" ? "dark" : "light");

// Docs 패널은 기본 DocsContainer 만으로는 manager 테마를 따라가지 않는다(theme prop
// 변화에만 반응). preview iframe 채널의 GLOBALS_UPDATED 를 직접 구독한다 —
// 저장소 .storybook/preview.tsx 와 같은 이유·같은 구조다.
const ThemedDocsContainer = (props) => {
	const [themeName, setThemeName] = useState(() => readInitialTheme(props.context));

	useEffect(() => {
		const channel = addons.getChannel();
		const handler = ({ globals }) => {
			if (globals?.theme === "dark" || globals?.theme === "light") setThemeName(globals.theme);
		};
		channel.on(GLOBALS_UPDATED, handler);
		return () => channel.off(GLOBALS_UPDATED, handler);
	}, []);

	useEffect(() => {
		document.documentElement.dataset.uiTheme = themeName;
	}, [themeName]);

	return createElement(DocsContainer, { ...props, theme: themeName === "dark" ? darkTheme : lightTheme });
};

export default {
	globalTypes: {
		density: {
			description: "크기 3단계",
			toolbar: {
				title: "크기",
				icon: "ruler",
				items: [
					{ value: "compact", title: "촘촘" },
					{ value: "regular", title: "기본" },
					{ value: "comfortable", title: "넉넉" },
				],
				dynamicTitle: true,
			},
		},
	},
	parameters: {
		controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
		options: {
			// 이 배열은 리터럴이어야 한다 — Storybook 이 이 파일을 정적 파싱한다.
			// 값의 출처는 @develma/ui 의 src/stories/story-groups.ts 이고, 런처가 그것을 찍는다.
			storySort: { order: ${JSON.stringify(storyGroups)} },
		},
		docs: { codePanel: true, container: ThemedDocsContainer },
	},
	decorators: [
		withThemeByDataAttribute({
			themes: { light: "light", dark: "dark" },
			defaultTheme: "light",
			attributeName: "data-ui-theme",
		}),
		(Story, context) => {
			useEffect(() => {
				const channel = addons.getChannel();
				const root = document.documentElement;
				// 크기를 고르지 않았으면 소비처 HTML 의 값을 건드리지 않는다.
				const sync = (globals) => {
					if (globals?.theme !== undefined) root.dataset.uiTheme = globals.theme === "dark" ? "dark" : "light";
					if (globals?.density !== undefined) root.dataset.uiDensity = globals.density;
				};
				sync(context.globals);
				const handler = ({ globals }) => sync(globals);
				channel.on(GLOBALS_UPDATED, handler);
				return () => channel.off(GLOBALS_UPDATED, handler);
			}, []);
			return Story();
		},
	],
};
`;

/** `manager.mjs` — manager UI 테마를 preview 의 globals.theme 에 맞춘다. */
export const managerSource = ({ theme }) => `// develma-ui-storybook 생성물 — 손으로 고치지 마라.
import { SET_GLOBALS, UPDATE_GLOBALS } from "storybook/internal/core-events";
import { addons } from "storybook/manager-api";
import { create } from "storybook/theming";

const lightTheme = create(${JSON.stringify(theme.light)});
const darkTheme = create(${JSON.stringify(theme.dark)});

addons.register("develma-ui-manager-theme-sync", () => {
	const channel = addons.getChannel();
	const handler = ({ globals }) => {
		if (globals.theme !== undefined) addons.setConfig({ theme: globals.theme === "dark" ? darkTheme : lightTheme });
	};
	channel.on(SET_GLOBALS, handler);
	channel.on(UPDATE_GLOBALS, handler);
});
`;

/**
 * `entry.css`.
 *
 * **소비처의 테마 CSS 진입점을 통째로 가져온다.** 소비처가 실제로 쓰는 파이프라인을 그대로 통과시키는 것이
 * "테마가 먹었는지"를 재는 유일한 정직한 방법이다. 그 파일이 `@develma/ui/styles.css` 를 부르는 앱의 진입점이라는
 * 것이 전제다. 스토리의 클래스는 `stories.css` 가 따로 낸다(`previewSource`).
 *
 * 경로는 **생성 디렉터리 기준 상대 경로**다. Vite 는 CSS 의 선행 `/` 를 파일시스템 절대
 * 경로가 아니라 프로젝트 루트 기준으로 해석하므로 절대 경로를 그대로 쓸 수 없다.
 */
export const entryCssSource = ({ themeImport }) => `/* develma-ui-storybook 생성물 — 손으로 고치지 마라. */
@import ${JSON.stringify(themeImport)};

.sbdocs.sbdocs-content {
	max-width: 1440px;
}

/* 캔버스 배경과 글자색은 테마 토글을 따라간다. */
body.sb-show-main,
.docs-story {
	background-color: var(--ui-bg);
	color: var(--ui-fg);
}
`;
