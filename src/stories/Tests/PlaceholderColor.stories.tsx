import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { TextInput } from "../../primitives/input/TextInput.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

/**
 * 부품의 자리글은 보조 글자색이고, 부품이 아닌 앱의 입력은 앱이 정한 그대로다. 색을 변수로 물려 `::placeholder` 하나가 읽으므로
 * (`ui.css` 의 `ui.reset`) 변수가 없는 입력까지 물들이지 않아야 한다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const lookOf = (element: Element) => {
	const { color, opacity } = getComputedStyle(element, "::placeholder");
	return { color, opacity };
};

export const OnlyOurInputs: Story = {
	render: () => (
		<>
			<style>{"@layer legacy { input::placeholder { color: rgb(1, 2, 3); opacity: 0.5; } }"}</style>
			<TextInput aria-label="부품" placeholder="자리글" />
			<input aria-label="앱" placeholder="자리글" />
		</>
	),
	play: async ({ canvas }) => {
		expect(lookOf(canvas.getByRole("textbox", { name: "부품" }))).toEqual({ color: uiColor("muted"), opacity: "1" });
		expect(lookOf(canvas.getByRole("textbox", { name: "앱" }))).toEqual({ color: "rgb(1, 2, 3)", opacity: "0.5" });
	},
};
