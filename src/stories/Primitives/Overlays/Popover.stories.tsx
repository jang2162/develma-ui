import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../../primitives/popover/Popover.tsx";
import { settleMotion } from "../../test-utils/motion.ts";

const meta: Meta<typeof Popover> = {
	component: Popover,

	tags: ["autodocs"],
};

export default meta;

type Story = StoryObj<typeof Popover>;

export const Default: Story = {
	render: (args) => (
		<Popover {...args}>
			<PopoverTrigger>
				<Button label="열기" />
			</PopoverTrigger>
			<PopoverContent aria-label="예시 팝오버">
				<div>팝오버 내용</div>
			</PopoverContent>
		</Popover>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 초기: 닫힘
		await expect(screen.queryByRole("dialog")).toBeNull();

		// 트리거 클릭 → 열림
		await userEvent.click(canvas.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog");
		await expect(dialog).toBeInTheDocument();
		await expect(within(dialog).getByText("팝오버 내용")).toBeInTheDocument();

		// Esc → 닫힘
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

export const Placements: Story = {
	render: () => (
		<div className="flex gap-4 p-20">
			{(["top", "bottom", "start", "end"] as const).map((p) => (
				<Popover key={p}>
					<PopoverTrigger>
						<Button label={p} sizing="compact" />
					</PopoverTrigger>
					<PopoverContent placement={p} aria-label={`${p} 팝오버`}>
						<div>placement: {p}</div>
					</PopoverContent>
				</Popover>
			))}
		</div>
	),
};

/** `bottom start` 는 단추의 왼쪽 끝, `bottom end` 는 오른쪽 끝에 맞춘다. */
export const Alignment: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex justify-center gap-4">
			{(["bottom start", "bottom end"] as const).map((placement) => (
				<Popover key={placement}>
					<PopoverTrigger>
						<Button label={placement} />
					</PopoverTrigger>
					<PopoverContent placement={placement} aria-label={`${placement} 내용`}>
						<div style={{ width: 240 }}>내용</div>
					</PopoverContent>
				</Popover>
			))}
		</div>
	),
	play: async () => {
		for (const [placement, side] of [
			["bottom start", "left"],
			["bottom end", "right"],
		] as const) {
			const trigger = screen.getByRole("button", { name: placement });
			await userEvent.click(trigger);
			const panel = (await screen.findByRole("dialog", { name: `${placement} 내용` })).parentElement!;
			await settleMotion();
			await expect(panel.getBoundingClientRect()[side]).toBeCloseTo(trigger.getBoundingClientRect()[side], 0);
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		}
	},
};
