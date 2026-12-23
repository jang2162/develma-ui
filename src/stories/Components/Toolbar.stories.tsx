import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent } from "storybook/test";

import { Toolbar, ToolbarGroup } from "../../components/toolbar/Toolbar.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Divider } from "../../primitives/Divider.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Spacer } from "../../primitives/layout/Spacer.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const meta: Meta<typeof Toolbar> = {
	component: Toolbar,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label", "size", "orientation"] } },
	argTypes: {
		label: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		orientation: { control: "select", options: ["horizontal", "vertical"] },
	},
	args: { label: "문서 도구", size: "sm" },
	render: (args) => (
		<Toolbar {...args}>
			<ToolbarGroup label="글자 모양">
				<Button color="neutral" label="굵게" />
				<Button color="neutral" label="기울임" />
			</ToolbarGroup>
			<Divider orientation="vertical" />
			<TextInput aria-label="찾기" defaultValue="가나다" />
			<Spacer />
			<Button label="저장" />
		</Toolbar>
	),
};
export default meta;
type Story = StoryObj<typeof Toolbar>;

const button = (name: string) => screen.getByRole("button", { name });

/** 화살표로 옮긴다. Tab 은 도구 막대를 나가고, 돌아오면 있던 자리다. */
export const Playground: Story = {
	play: async () => {
		await expect(screen.getByRole("toolbar", { name: "문서 도구" })).toBeVisible();
		await expect(screen.getByRole("group", { name: "글자 모양" })).toBeVisible();
		await userEvent.tab();
		await expect(button("굵게")).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}");
		await expect(button("기울임")).toHaveFocus();
		await userEvent.keyboard("{ArrowLeft}");
		await expect(button("굵게")).toHaveFocus();
		await expect(button("굵게").getBoundingClientRect().height).toBe(32);
	},
};

/** 입력창 안에서는 화살표가 글자 사이를 움직이고, Tab 이 다음 도구로 간다. */
export const ArrowsInsideInput: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "찾기" });
		input.focus();
		input.setSelectionRange(3, 3);
		await user.keyboard("{ArrowLeft}{ArrowLeft}");
		await expect(input).toHaveFocus();
		await expect(input.selectionStart).toBe(1);
		await user.tab();
		await expect(button("저장")).toHaveFocus();
	},
};

/** 좁으면 묶음째 줄을 바꾸고 넘치지 않는다. */
export const Narrow: Story = {
	parameters: { controls: { disable: true } },
	decorators: [
		(Story) => (
			<div style={{ width: 200 }}>
				<Story />
			</div>
		),
	],
	play: async () => {
		const toolbar = screen.getByRole("toolbar");
		await expect(toolbar.scrollWidth).toBe(toolbar.clientWidth);
		await expect(button("굵게").getBoundingClientRect().top).toBe(button("기울임").getBoundingClientRect().top);
		await expect(button("저장").getBoundingClientRect().top).toBeGreaterThan(
			button("굵게").getBoundingClientRect().top,
		);
	},
};

/** 세로 도구 막대는 위아래 화살표로 옮긴다. */
export const Vertical: Story = {
	parameters: { controls: { disable: true } },
	args: { orientation: "vertical" },
	render: (args) => (
		<Toolbar {...args}>
			<Button color="neutral" label="고르기" />
			<Divider />
			<Button color="neutral" label="그리기" />
		</Toolbar>
	),
	play: async () => {
		await expect(screen.getByRole("toolbar")).toHaveAttribute("aria-orientation", "vertical");
		button("고르기").focus();
		await userEvent.keyboard("{ArrowDown}");
		await expect(button("그리기")).toHaveFocus();
	},
};
