import type { ThemeVars } from "./createTheme.ts";
import { densityDeclarations } from "./density.ts";

/** 모든 배포 CSS 의 첫 줄. 앱이 먼저 부르면 이 순서가 앱 전체의 순서가 된다.
 * `properties` 는 Tailwind 가 옛 브라우저용 초기값을 넣는 레이어다. 맨 앞이 아니면 그 초기값이 부품을 이긴다. */
const LAYER_ORDER = `@layer properties, theme, base, legacy, ui, components, utilities;
@layer ui.tokens, ui.theme, ui.reset, ui.components, ui.utilities, ui.join;`;

const FONT_DECLARATIONS: [string, string][] = [
	[
		"--ui-font",
		'system-ui, -apple-system, "Apple SD Gothic Neo", "Segoe UI", "Malgun Gothic", "Noto Sans KR", sans-serif',
	],
	["--ui-font-mono", 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'],
];

type Declarations = readonly (readonly [string, string])[];

const indent = (text: string) => text.replace(/^(?=.)/gm, "\t");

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
		[rule([":root"], FONT_DECLARATIONS), themeRules(modes), ...density].join("\n\n"),
	)}`;
};

export { LAYER_ORDER, renderThemeCss, renderTokensCss };
