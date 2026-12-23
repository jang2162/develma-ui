import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Divider } from "../../../primitives/Divider.tsx";

const meta: Meta<typeof Divider> = {
	component: Divider,

	tags: ["autodocs"],

	argTypes: {
		orientation: { control: "select", options: ["horizontal", "vertical"] },
	},
};

export default meta;

type Story = StoryObj<typeof Divider>;

export const Playground: Story = {
	args: { orientation: "horizontal" },

	render: (args) => (
		<div className="flex h-24 w-64 items-center justify-center">
			<Divider {...args} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const sep = canvas.getByRole("separator");
		await expect(Math.round(parseFloat(getComputedStyle(sep).height))).toBe(1);
	},
};

export const Vertical: Story = {
	render: () => (
		<div className="flex h-16 items-stretch">
			<span>왼쪽</span>
			<Divider orientation="vertical" data-testid="divider-vertical" className="mx-3" />
			<span>오른쪽</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const sep = canvas.getByTestId("divider-vertical");
		await expect(sep).toHaveAttribute("aria-orientation", "vertical");
	},
};

export const Showcase: Story = {
	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<span>섹션 A</span>
			<Divider />
			<span>섹션 B</span>
		</div>
	),
};
