import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import bootSource from "../../theme/boot.ts?raw";
import { applyTheme, setThemePreference } from "../../theme/preference.ts";
import { readColor, watchMode } from "../../theme/watch.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/** 사용자가 고른 모드를 저장하고, 첫 그림 전에 되살리고, 바뀐 것을 알리는 일. */
const meta: Meta = { parameters: { controls: { disable: true } }, render: () => <div data-testid="probe" /> };
export default meta;
type Story = StoryObj;

const root = document.documentElement;
const KEY = "ui-theme-test";

/** `<html>` 의 모드를 되돌린다. */
const restoring = async (run: () => Promise<void>) => {
	const before = root.getAttribute("data-ui-theme");
	try {
		await run();
	} finally {
		localStorage.removeItem(KEY);
		if (before === null) root.removeAttribute("data-ui-theme");
		else root.setAttribute("data-ui-theme", before);
	}
};

/** `theme-boot.js` 처럼 문서에 끼운 스크립트로 한 번 돌린다. */
const boot = (key: string) => {
	const script = document.createElement("script");
	script.dataset["key"] = key;
	script.textContent = bootSource.replace("export {};", "");
	document.head.append(script);
	script.remove();
};

export const BootReadsOnlyLightAndDark: Story = {
	play: async () => {
		await restoring(async () => {
			for (const [saved, expected] of [
				["light", "light"],
				["dark", "dark"],
				["system", null],
				["blue", null],
				[null, null],
			] as const) {
				root.removeAttribute("data-ui-theme");
				if (saved === null) localStorage.removeItem(KEY);
				else localStorage.setItem(KEY, saved);
				boot(KEY);
				await expect({ saved, theme: root.getAttribute("data-ui-theme") }).toEqual({ saved, theme: expected });
			}
		});
	},
};

export const BlockedStorageIsSurvived: Story = {
	play: async () => {
		await restoring(async () => {
			const getItem = Object.getOwnPropertyDescriptor(Storage.prototype, "getItem")!;
			const setItem = Object.getOwnPropertyDescriptor(Storage.prototype, "setItem")!;
			const blocked = () => {
				throw new DOMException("blocked", "SecurityError");
			};
			Object.defineProperty(Storage.prototype, "getItem", { ...getItem, value: blocked });
			Object.defineProperty(Storage.prototype, "setItem", { ...setItem, value: blocked });
			try {
				root.setAttribute("data-ui-theme", "light");
				boot(KEY);
				await expect(root.getAttribute("data-ui-theme")).toBe("light");
				setThemePreference("dark", KEY);
				await expect(root.getAttribute("data-ui-theme")).toBe("dark");
			} finally {
				Object.defineProperty(Storage.prototype, "getItem", getItem);
				Object.defineProperty(Storage.prototype, "setItem", setItem);
			}
		});
	},
};

export const PreferenceRoundTrip: Story = {
	play: async () => {
		await restoring(async () => {
			setThemePreference("dark", KEY);
			await expect(localStorage.getItem(KEY)).toBe("dark");
			root.removeAttribute("data-ui-theme");
			boot(KEY);
			await expect(root.getAttribute("data-ui-theme")).toBe("dark");
		});
	},
};

export const WatchModeFollowsEverything: Story = {
	play: async ({ canvas }) => {
		const commands = await browserCommands();
		await restoring(async () => {
			root.setAttribute("data-ui-theme", "light");
			const seen = fn();
			const stop = watchMode(seen);
			await expect(seen.mock.calls).toEqual([["light"]]);
			root.setAttribute("data-ui-theme", "dark");
			await waitFor(() => expect(seen.mock.calls).toEqual([["light"], ["dark"]]));

			// 화면 일부만 다크인 자리도 따라간다.
			const probe = canvas.getByTestId("probe");
			root.setAttribute("data-ui-theme", "light");
			const inner = fn();
			const stopInner = watchMode(inner, probe);
			probe.setAttribute("data-ui-theme", "dark");
			await waitFor(() => expect(inner.mock.calls).toEqual([["light"], ["dark"]]));
			stopInner();

			if (commands !== null) {
				await waitFor(() => expect(seen).toHaveBeenLastCalledWith("light"));
				root.setAttribute("data-ui-theme", "system");
				try {
					await commands.emulateColorScheme("dark");
					await waitFor(() => expect(seen).toHaveBeenLastCalledWith("dark"));
				} finally {
					await commands.emulateColorScheme(null);
				}
			}
			stop();
			const count = seen.mock.calls.length;
			root.setAttribute("data-ui-theme", "light");
			await new Promise((resolve) => setTimeout(resolve, 20));
			await expect(seen.mock.calls.length).toBe(count);
		});
	},
};

export const ApplyThemeSetsVariables: Story = {
	play: async ({ canvas }) => {
		const probe = canvas.getByTestId("probe");
		applyTheme(probe, { "--ui-accent": "#123456" });
		await expect(getComputedStyle(probe).getPropertyValue("--ui-accent")).toBe("#123456");
	},
};

/** 차트가 못 읽는 색 표기를 `rgb()` 로 바꿔 준다. 이름이 틀리면 글자색을 대신 주지 않고 알린다. */
export const ColorsAreReadAsRgb: Story = {
	render: () => (
		<div
			data-testid="probe"
			className="text-[rgb(1,2,3)] [--app-bad:okklch(1_2_3)] [--app-hex:#2f5fd0] [--app-length:12px] [--app-mix:color-mix(in_oklab,red,blue)]"
		>
			<div data-testid="turned" style={{ "--app-turned": "oklch(from var(--app-hex) l c calc(h + 150))" } as object} />
			<div data-testid="faint" style={{ "--app-faint": "oklch(0.5 0.1 200 / 50%)" } as object} />
		</div>
	),
	play: async ({ canvas }) => {
		const probe = canvas.getByTestId("probe");
		await expect(readColor("--app-hex", probe)).toBe("rgb(47, 95, 208)");
		for (const [name, id] of [
			["--app-mix", "probe"],
			["--app-turned", "turned"],
		] as const)
			await expect(readColor(name, canvas.getByTestId(id)), name).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
		await expect(readColor("--app-turned", canvas.getByTestId("turned"))).not.toBe("rgb(47, 95, 208)");
		await expect(readColor("--app-faint", canvas.getByTestId("faint"))).toMatch(/^rgba\(\d+, \d+, \d+, 0\.5/);
		await expect(() => readColor("--app-typo", probe)).toThrow("--app-typo");
		for (const name of ["--app-bad", "--app-length"] as const)
			await expect(() => readColor(name, probe), name).toThrow(name);
		await expect(probe.children).toHaveLength(2);

		// 그림자 뿌리를 가진 요소의 자식은 그려지지 않아 색이 안 나온다.
		const host = document.createElement("div");
		host.attachShadow({ mode: "open" });
		probe.append(host);
		await expect(readColor("--app-hex", host)).toBe("rgb(47, 95, 208)");
		host.remove();

		// 모드를 따라간다.
		await restoring(async () => {
			setThemePreference("light", KEY);
			const light = readColor("--ui-bg");
			setThemePreference("dark", KEY);
			await expect(readColor("--ui-bg")).not.toBe(light);
		});
	},
};
