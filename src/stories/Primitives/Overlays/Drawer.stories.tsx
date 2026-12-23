import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { Drawer } from "../../../primitives/modal/Drawer.tsx";
import { settleMotion } from "../../test-utils/motion.ts";

const meta: Meta<typeof Drawer> = {
	component: Drawer,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: ["title", "placement", "size", "showCloseButton", "isDismissable"],
		},
	},

	argTypes: {
		title: { control: "text" },
		placement: { control: "select", options: ["start", "end", "top", "bottom"] },
		size: { control: "select", options: ["sm", "md", "lg"] },
		showCloseButton: { control: "boolean" },
		isDismissable: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Drawer>;

export const Playground: Story = {
	args: { title: "메뉴" },

	render: (args) => (
		<Drawer {...args} trigger={<Button label="열기" />}>
			드로어 본문입니다.
		</Drawer>
	),

	play: async () => {
		await expect(screen.queryByRole("dialog")).toBeNull();

		const trigger = screen.getByRole("button", { name: "열기" });
		await userEvent.click(trigger);

		const drawer = await screen.findByRole("dialog", { name: "메뉴" });
		await expect(drawer).toBeInTheDocument();

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await waitFor(() => expect(trigger).toHaveFocus());
	},
};

export const Placements: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			{(["start", "end", "top", "bottom"] as const).map((p) => (
				<Drawer key={p} title={`placement: ${p}`} placement={p} trigger={<Button label={p} sizing="compact" />}>
					{p} 드로어입니다.
				</Drawer>
			))}
		</div>
	),

	play: async () => {
		await expect(screen.getAllByRole("button")).toHaveLength(4);

		// start 드로어는 왼쪽 가장자리에 붙는다. 테두리가 있는 바깥 상자로 잰다
		await userEvent.click(screen.getByRole("button", { name: "start" }));
		const startDrawer = await screen.findByRole("dialog", { name: "placement: start" });
		await settleMotion();
		await expect(startDrawer.parentElement!.getBoundingClientRect().left).toBe(0);
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// end 드로어는 오른쪽 가장자리에 붙는다
		await userEvent.click(screen.getByRole("button", { name: "end" }));
		const endDrawer = await screen.findByRole("dialog", { name: "placement: end" });
		await settleMotion();
		await expect(endDrawer.parentElement!.getBoundingClientRect().right).toBe(window.innerWidth);
	},
};
