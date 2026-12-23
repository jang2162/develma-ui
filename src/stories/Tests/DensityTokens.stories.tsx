import "../../styles/tokens.css";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { DENSITIES, type Density, DENSITY_TOKENS } from "../../theme/density.ts";
import { engine } from "../test-utils/engine.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * 크기 3단계가 **거는 자리마다** 맞는 값으로 풀리는지 잰다 — 앱 전체, 화면 일부, 터치 기기, 잠근 자리.
 * 값은 `docs/guides/design-system.md` 의 표이고, 여기 다시 적은 것은 표를 잘못 고쳤을 때 함께 바뀌지 않게 하기 위해서다.
 */
const meta: Meta = {
	render: () => (
		<div>
			{DENSITIES.map((density) => (
				<div key={density} data-ui-density={density} data-testid={density}>
					{density}
					<span data-ui-density="regular" data-testid={`${density}-regular`} />
				</div>
			))}
			<div data-ui-density="compact" data-ui-density-lock="" data-testid="locked">
				<span data-testid="locked-child" />
			</div>
			<div data-testid="plain" />
		</div>
	),
};
export default meta;
type Story = StoryObj;

const EXPECTED: Record<Density, Partial<Record<keyof typeof DENSITY_TOKENS, string>>> = {
	compact: { h: "28px", "h-sm": "24px", text: "13px", "text-sub": "12px", radius: "5px" },
	regular: { h: "36px", "h-sm": "32px", text: "14px", "text-sub": "12px", radius: "6px" },
	comfortable: { h: "44px", "h-sm": "40px", text: "16px", "text-sub": "14px", radius: "8px" },
};

const read = (element: Element) => {
	const style = getComputedStyle(element);
	return Object.fromEntries(
		Object.keys(EXPECTED.regular).map((token) => [token, style.getPropertyValue(`--ui-${token}`)]),
	);
};

export const EachLevel: Story = {
	play: async ({ canvas }) => {
		for (const density of DENSITIES) {
			await expect(read(canvas.getByTestId(density))).toEqual(EXPECTED[density]);
			// 안쪽에서 다시 정하면 안쪽이 이긴다.
			await expect(read(canvas.getByTestId(`${density}-regular`))).toEqual(EXPECTED.regular);
		}
		await expect(read(canvas.getByTestId("plain"))).toEqual(EXPECTED.regular);
	},
};

export const WholeApp: Story = {
	play: async ({ canvas }) => {
		const root = document.documentElement;
		root.dataset["uiDensity"] = "compact";
		try {
			await expect(read(canvas.getByTestId("plain"))).toEqual(EXPECTED.compact);
			await expect(read(canvas.getByTestId("comfortable"))).toEqual(EXPECTED.comfortable);
		} finally {
			delete root.dataset["uiDensity"];
		}
	},
};

export const TouchDevice: Story = {
	play: async ({ canvas }) => {
		const commands = await browserCommands();
		// 터치 흉내는 CDP 라 Chromium 에만 있다.
		if (commands === null || engine() !== "chromium") return;
		const root = document.documentElement;
		await commands.emulateTouchDevice(true);
		try {
			await expect(matchMedia("(pointer: coarse)").matches).toBe(true);
			for (const id of ["plain", "compact", "regular"])
				await expect(read(canvas.getByTestId(id))).toEqual(EXPECTED.comfortable);
			// 잠근 자리와 그 자식은 그대로다.
			await expect(read(canvas.getByTestId("locked"))).toEqual(EXPECTED.compact);
			await expect(read(canvas.getByTestId("locked-child"))).toEqual(EXPECTED.compact);

			root.dataset["uiDensity"] = "compact";
			await expect(read(canvas.getByTestId("plain"))).toEqual(EXPECTED.comfortable);
			root.dataset["uiDensityLock"] = "";
			await expect(read(canvas.getByTestId("plain"))).toEqual(EXPECTED.compact);
		} finally {
			delete root.dataset["uiDensity"];
			delete root.dataset["uiDensityLock"];
			await commands.emulateTouchDevice(false);
		}
		await expect(matchMedia("(pointer: coarse)").matches).toBe(false);
	},
};
