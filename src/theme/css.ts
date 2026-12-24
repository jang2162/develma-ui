import type { ThemeVars } from "./createTheme.ts";
import { densityDeclarations } from "./density.ts";

/** 모든 배포 CSS 의 첫 줄. 앱이 먼저 부르면 이 순서가 앱 전체의 순서가 된다.
 * `properties` 는 Tailwind 가 옛 브라우저용 초기값을 넣는 레이어다. 맨 앞이 아니면 그 초기값이 부품을 이긴다. */
const LAYER_ORDER = `@layer properties, theme, base, legacy, ui, components, utilities;
@layer ui.tokens, ui.theme, ui.reset, ui.components, ui.utilities;`;

const indent = (text: string) => text.replace(/^(?=.)/gm, "\t");

/**
 * 맥의 한글과 빈칸을 SF 를 거치지 않고 바로 잡는다. 내려받는 것은 없고(`local`), 그 글꼴이 없는 곳에서는 없는 것과 같다.
 *
 * `system-ui` 로 시작하는 글꼴 목록은 macOS 의 Chromium 에서 한글이 섞인 글을 그리는 값이 들쭉날쭉하다. 편집 칸에 100자를 칠 때 보통
 * 두세 배, 이따금 백 배까지 간다. 목록에서 빼거나 뒤로 보내면 빠르지만 영문이 SF 가 아니게 된다. Chromium 은 `-apple-system` 을 모른다.
 * 빈칸을 함께 잡아야 빨라진다. 낱말마다 글꼴이 바뀌지 않는다.
 *
 * **Chromium 에서만 켠다**(`app-region` 은 Chromium 만 안다). 빈칸을 맡은 글꼴이 화면의 기준 글꼴이 되어, 폭을 안 정한 입력칸의 기본 폭이
 * 그것으로 정해진다. Safari 와 Firefox 는 30% 넘게 넓어지고, 거기서는 느리지도 않다. Chromium 은 162px 이 154px 이 된다.
 * 잠금: `Tests/FontContract`.
 */
const HANGUL_FACES = `@supports (-webkit-app-region: drag) {\n${indent(
	[
		[400, "Regular"],
		[500, "Medium"],
		[600, "SemiBold"],
		[700, "Bold"],
	]
		.map(
			([weight, name]) =>
				`@font-face {\n\tfont-family: "UI Hangul";\n\tfont-weight: ${weight};\n\tsrc: local("AppleSDGothicNeo-${name}");\n\tunicode-range: U+20, U+1100-11FF, U+3130-318F, U+A960-A97F, U+AC00-D7FF;\n}`,
		)
		.join("\n\n"),
)}\n}`;

const FONT_DECLARATIONS: [string, string][] = [
	[
		"--ui-font",
		'"UI Hangul", system-ui, -apple-system, "Apple SD Gothic Neo", "Segoe UI", "Malgun Gothic", "Noto Sans KR", sans-serif',
	],
	["--ui-font-mono", 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'],
];

type Declarations = readonly (readonly [string, string])[];

const rule = (selectors: readonly string[], declarations: Declarations) =>
	`${selectors.join(",\n")} {\n${declarations.map(([name, value]) => `\t${name}: ${value};`).join("\n")}\n}`;

const colors = (mode: "light" | "dark", vars: ThemeVars): Declarations => [
	["color-scheme", mode],
	...Object.entries(vars),
];

/**
 * 색 규칙. 두 모드를 주면 `data-ui-theme` 과 OS 설정을 따르고, 하나만 주면 그 모드로 고정한다.
 */
const themeRules = ({ light, dark }: { light?: ThemeVars; dark?: ThemeVars }): string => {
	if (light !== undefined && dark !== undefined) {
		return [
			rule([":root", '[data-ui-theme="light"]', '[data-ui-theme="system"]'], colors("light", light)),
			`@media (prefers-color-scheme: dark) {\n${indent(
				rule([":root:not([data-ui-theme])", '[data-ui-theme="system"]'], colors("dark", dark)),
			)}\n}`,
			rule(['[data-ui-theme="dark"]'], colors("dark", dark)),
		].join("\n\n");
	}
	if (light !== undefined) return rule([":root", "[data-ui-theme]"], colors("light", light));
	if (dark !== undefined) return rule([":root", "[data-ui-theme]"], colors("dark", dark));
	throw new Error("light 와 dark 중 하나는 있어야 합니다.");
};

const layer = (name: string, body: string) => `@layer ${name} {\n${indent(body)}\n}\n`;

/** 앱의 색만. `styles.css` 나 `tokens.css` 뒤에 둔다. */
const renderThemeCss = (modes: { light?: ThemeVars; dark?: ThemeVars }): string =>
	`${LAYER_ORDER}\n\n${layer("ui.theme", themeRules(modes))}`;

/** 색, 크기, 글꼴 전부. */
const renderTokensCss = (modes: { light?: ThemeVars; dark?: ThemeVars }): string => {
	const density = [
		rule([":root", '[data-ui-density="regular"]'], densityDeclarations("regular")),
		rule(['[data-ui-density="compact"]'], densityDeclarations("compact")),
		rule(['[data-ui-density="comfortable"]'], densityDeclarations("comfortable")),
		// 터치가 주된 입력이면 넉넉으로. 원하지 않는 자리는 같은 요소에 `data-ui-density-lock` 을 단다.
		`@media (pointer: coarse) {\n${indent(
			rule(
				[":root:not([data-ui-density-lock])", "[data-ui-density]:not([data-ui-density-lock])"],
				densityDeclarations("comfortable"),
			),
		)}\n}`,
	];
	return `${LAYER_ORDER}\n\n${layer(
		"ui.tokens",
		[HANGUL_FACES, rule([":root"], FONT_DECLARATIONS), themeRules(modes), ...density].join("\n\n"),
	)}`;
};

export { LAYER_ORDER, renderThemeCss, renderTokensCss };
