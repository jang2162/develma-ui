import "../../styles/tokens.css";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import tokensCss from "../../styles/tokens.css?raw";
import { createTheme, DEFAULT_ACCENT, deriveDarkAccent } from "../../theme/createTheme.ts";
import { renderThemeCss, renderTokensCss } from "../../theme/css.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/** 라이트와 다크를 고르는 세 길(OS, 고정, 사용자 선택)이 CSS 만으로 맞게 풀리는지 잰다. */
const meta: Meta = {
	render: () => (
		<div>
			<div data-testid="plain" />
			{(["light", "dark", "system"] as const).map((theme) => (
				<div key={theme} data-ui-theme={theme} data-testid={theme}>
					<div data-ui-theme="light" data-testid={`${theme}-light`} />
					<div data-ui-theme="dark" data-testid={`${theme}-dark`} />
				</div>
			))}
		</div>
	),
};
export default meta;
type Story = StoryObj;

const LIGHT = createTheme({ mode: "light", accent: DEFAULT_ACCENT }).vars;
const DARK = createTheme({ mode: "dark", accent: deriveDarkAccent(DEFAULT_ACCENT) }).vars;

const modeOf = (element: Element): string => {
	const style = getComputedStyle(element);
	const bg = style.getPropertyValue("--ui-bg");
	const mode = bg === LIGHT["--ui-bg"] ? "light" : bg === DARK["--ui-bg"] ? "dark" : `?${bg}`;
	return `${mode}/${style.colorScheme}`;
};

export const FollowsEveryRoute: Story = {
	play: async ({ canvas }) => {
		const commands = await browserCommands();
		if (commands === null) return;
		const root = document.documentElement;
		const before = root.dataset["uiTheme"];
		const at = (id: string) => modeOf(canvas.getByTestId(id));
		try {
			for (const os of ["light", "dark"] as const) {
				await commands.emulateColorScheme(os);
				delete root.dataset["uiTheme"];
				await expect({ os, plain: at("plain"), light: at("light"), dark: at("dark"), system: at("system") }).toEqual({
					os,
					plain: `${os}/${os}`,
					light: "light/light",
					dark: "dark/dark",
					system: `${os}/${os}`,
				});
				await expect([at("dark-light"), at("light-dark"), at("system-light"), at("system-dark")]).toEqual([
					"light/light",
					"dark/dark",
					"light/light",
					"dark/dark",
				]);
				for (const fixed of ["light", "dark"] as const) {
					root.dataset["uiTheme"] = fixed;
					await expect({ os, fixed, plain: at("plain") }).toEqual({ os, fixed, plain: `${fixed}/${fixed}` });
				}
				root.dataset["uiTheme"] = "system";
				await expect({ os, plain: at("plain") }).toEqual({ os, plain: `${os}/${os}` });
			}
		} finally {
			if (before === undefined) delete root.dataset["uiTheme"];
			else root.dataset["uiTheme"] = before;
			await commands.emulateColorScheme(null);
		}
	},
};

/** 한 모드만 쓰는 앱은 OS 가 라이트여도 그 모드다. */
export const SingleModeIsFixed: Story = {
	play: async () => {
		const css = renderThemeCss({ dark: DARK });
		await expect(css).toContain(":root");
		await expect(css).not.toContain("prefers-color-scheme");
		await expect(css).not.toContain("color-scheme: light");
	},
};

const squash = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "");

export const TokensAreFresh: Story = {
	play: async () => {
		// 다르면 `pnpm gen:tokens` 를 돌린다.
		await expect(squash(tokensCss)).toBe(squash(renderTokensCss({ light: LIGHT, dark: DARK })));
	},
};

/** 앱의 Tailwind 에서 쓰는 이름(`@develma/ui/tailwind.css`). `ui-dark:` 는 모드를 정하는 세 길을 다 받는다. */
export const TailwindBridge: Story = {
	render: () => (
		<div>
			<p data-testid="card" className="bg-ui-card text-ui-muted rounded-ui-lg">
				다리
			</p>
			<i data-testid="plain" className="ui-dark:opacity-50" />
			{(["light", "dark", "system"] as const).map((theme) => (
				<div key={theme} data-ui-theme={theme}>
					<i data-testid={theme} className="ui-dark:opacity-50" />
					<div data-ui-theme="light">
						<i data-testid={`${theme}-light`} className="ui-dark:opacity-50" />
					</div>
					<div data-ui-theme="dark">
						<i data-testid={`${theme}-dark`} className="ui-dark:opacity-50" />
					</div>
				</div>
			))}
		</div>
	),
	play: async ({ canvas }) => {
		const card = getComputedStyle(canvas.getByTestId("card"));
		await expect([card.backgroundColor, card.color, card.borderTopLeftRadius]).toEqual([
			uiColor("card"),
			uiColor("muted"),
			"8px",
		]);
		const commands = await browserCommands();
		if (commands === null) return;
		const root = document.documentElement;
		const before = root.dataset["uiTheme"];
		const isDark = (id: string) => getComputedStyle(canvas.getByTestId(id)).opacity === "0.5";
		try {
			delete root.dataset["uiTheme"];
			for (const os of ["light", "dark"] as const) {
				await commands.emulateColorScheme(os);
				const osDark = os === "dark";
				const expected = {
					plain: osDark,
					light: false,
					dark: true,
					system: osDark,
					"light-light": false,
					"light-dark": true,
					"dark-light": false,
					"dark-dark": true,
					"system-light": false,
					"system-dark": true,
				};
				await expect({ os, ...Object.fromEntries(Object.keys(expected).map((id) => [id, isDark(id)])) }).toEqual({
					os,
					...expected,
				});
			}
		} finally {
			root.dataset["uiTheme"] = before;
			await commands.emulateColorScheme(null);
		}
	},
};
