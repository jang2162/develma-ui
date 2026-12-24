import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { engine } from "../test-utils/engine.ts";

/** 기본 글꼴은 시스템 글꼴이다. 맨 앞의 것도 맥의 시스템 글꼴을 가리킬 뿐이다. 웹폰트는 `--ui-font` 를 덮는 앱만 받는다. */
const meta = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="ui-root">
			본문 <code style={{ fontFamily: "var(--ui-font-mono)" }}>code</code>
		</div>
	),
} satisfies Meta;
export default meta;

export const SystemFontByDefault: StoryObj = {
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector(".ui-root")!;
		await expect(getComputedStyle(root).fontFamily.replaceAll('"', "")).toMatch(/^UI Hangul, system-ui/);
		await expect(getComputedStyle(root.querySelector("code")!).fontFamily).toMatch(/^ui-monospace/);
	},
};

/**
 * 맨 앞에 둔 한글 글꼴이 폭을 안 정한 입력칸을 넓히지 않는다. 빈칸을 맡은 글꼴이 기본 폭을 정하는데, Safari 와 Firefox 에서 30% 넘게
 * 넓어져 앱의 폼이 밀렸다. 그 글꼴은 맥의 Chromium 에서만 켜진다.
 */
export const InputWidthIsKept: StoryObj = {
	render: () => (
		<>
			<input aria-label="기본" style={{ font: "14px var(--ui-font)" }} />
			<input aria-label="시스템" style={{ font: '14px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif' }} />
		</>
	),
	play: async ({ canvas }) => {
		await document.fonts.ready;
		const [ours, system] = ["기본", "시스템"].map((name) => canvas.getByLabelText<HTMLInputElement>(name).offsetWidth);
		if (engine() === "chromium") await expect(Math.abs(ours! / system! - 1)).toBeLessThan(0.08);
		else await expect(ours).toBe(system);
	},
};
