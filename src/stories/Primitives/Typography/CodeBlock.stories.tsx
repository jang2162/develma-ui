import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Alert } from "../../../primitives/alert/Alert.tsx";
import { CodeBlock } from "../../../primitives/typography/CodeBlock.tsx";

const meta: Meta<typeof CodeBlock> = {
	component: CodeBlock,
	tags: ["autodocs"],
	parameters: { controls: { include: ["variant"] } },
	argTypes: { variant: { control: "select", options: ["box", "plain"] } },
};
export default meta;
type Story = StoryObj<typeof CodeBlock>;

const LONG = "https://example.com/a/very/long/path/without/any/space/that/does/not/fit/in/the/box";

export const Playground: Story = {
	args: { children: "pnpm install\npnpm build" },
	play: async ({ canvasElement }) => {
		const block = canvasElement.querySelector("pre")!;
		// 두 줄이 두 줄로 보인다: 21px × 2 + 여백과 테두리.
		await expect(block.getBoundingClientRect().height).toBeCloseTo(21 * 2 + 12 * 2 + 2, 0);
	},
};

/** 상자는 안에서 옆으로 밀리고, 작은 글은 꺾인다. 작은 글은 알림의 글자색을 따른다. */
export const LongLines: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 240 }}>
			<CodeBlock data-testid="box">{LONG}</CodeBlock>
			<Alert color="danger" icon={null}>
				<CodeBlock variant="plain" data-testid="plain">
					{LONG}
				</CodeBlock>
			</Alert>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const box = canvas.getByTestId("box");
		const plain = canvas.getByTestId("plain");
		await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
		await expect(box.getBoundingClientRect().width).toBe(240);
		await expect(plain.scrollWidth).toBeLessThanOrEqual(plain.clientWidth);
		await expect(getComputedStyle(plain).fontSize).toBe("12px");
		await expect(getComputedStyle(plain).color).toBe(getComputedStyle(plain.parentElement!).color);
		await expect(getComputedStyle(plain).backgroundColor).toBe("rgba(0, 0, 0, 0)");
	},
};
