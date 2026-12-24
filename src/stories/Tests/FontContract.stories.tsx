import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

/** 기본 글꼴은 시스템 글꼴이다. 웹폰트는 `--ui-font` 를 덮는 앱만 받는다. */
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
		await expect(getComputedStyle(root).fontFamily).toMatch(/^system-ui/);
		await expect(getComputedStyle(root.querySelector("code")!).fontFamily).toMatch(/^ui-monospace/);
	},
};
