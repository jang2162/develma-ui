import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, screen, userEvent, waitFor } from "storybook/test";

import { EditableText, type EditableTextProps } from "../../components/editable-text/EditableText.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { settleMotion } from "../test-utils/motion.ts";

const Demo = (props: EditableTextProps) => {
	const [value, setValue] = useState(props.value);
	return (
		<EditableText
			{...props}
			value={value}
			onSave={(next) => {
				setValue(next);
				props.onSave(next);
			}}
		/>
	);
};

const meta: Meta<typeof EditableText> = {
	component: EditableText,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label", "editLabel", "size", "isDisabled"] } },
	argTypes: {
		label: { control: "text" },
		editLabel: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		isDisabled: { control: "boolean" },
	},
	args: { value: "회의록", label: "문서 이름", onSave: fn() },
	render: (args) => (
		<div>
			<Demo {...args} />
			<button type="button">다른 곳</button>
		</div>
	),
};
export default meta;
type Story = StoryObj<typeof EditableText>;

const edit = () => screen.getByRole("button", { name: "이름 바꾸기" });
const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "문서 이름" });

/** Enter 는 저장하고 포커스를 단추로 돌린다. 열면 글이 모두 골라져 있다. */
export const Playground: Story = {
	play: async ({ args }) => {
		await userEvent.click(edit());
		await expect(input()).toHaveFocus();
		await expect([input().selectionStart, input().selectionEnd]).toEqual([0, 3]);
		await userEvent.keyboard("  주간 회의  {Enter}");
		await expect(args.onSave).toHaveBeenCalledTimes(1);
		await expect(args.onSave).toHaveBeenCalledWith("주간 회의");
		await expect(screen.getByText("주간 회의")).toBeVisible();
		await expect(edit()).toHaveFocus();
	},
};

/** Esc 는 버리고, 비우거나 그대로 두면 저장하지 않는다. */
export const Cancel: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await userEvent.dblClick(screen.getByText("회의록"));
		await userEvent.keyboard("버릴 글{Escape}");
		await expect(edit()).toHaveFocus();
		await expect(args.onSave).not.toHaveBeenCalled();
		await userEvent.click(edit());
		await expect(input()).toHaveValue("회의록");
		await userEvent.keyboard("{Enter}");
		await userEvent.click(edit());
		await userEvent.clear(input());
		await userEvent.keyboard("{Enter}");
		await expect(screen.getByText("회의록")).toBeVisible();
		await expect(args.onSave).not.toHaveBeenCalled();
	},
};

/** 다른 곳을 누르면 저장하고, 포커스를 빼앗아 오지 않는다. */
export const SaveOnBlur: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await userEvent.click(edit());
		await userEvent.keyboard("새 이름");
		const other = screen.getByRole("button", { name: "다른 곳" });
		await userEvent.click(other);
		await expect(args.onSave).toHaveBeenCalledWith("새 이름");
		await expect(args.onSave).toHaveBeenCalledTimes(1);
		await expect(other).toHaveFocus();
	},
};

/** 한글을 조합하는 중의 Enter 는 글자를 확정할 뿐 저장하지 않는다. */
export const Composing: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await userEvent.click(edit());
		await fireEvent.change(input(), { target: { value: "한글" } });
		await fireEvent.keyDown(input(), { key: "Enter", isComposing: true });
		// Safari 는 조합을 끝낸 뒤에 같은 키를 229 로 보낸다.
		await fireEvent.keyDown(input(), { key: "Enter", keyCode: 229 });
		await expect(args.onSave).not.toHaveBeenCalled();
		await fireEvent.keyDown(input(), { key: "Enter", keyCode: 13 });
		await expect(args.onSave).toHaveBeenCalledWith("한글");
	},
};

/** 저장하면 안 되는 글이면 닫지 않고 까닭을 보인다. 고치면 까닭이 사라진다. */
export const Invalid: Story = {
	parameters: { controls: { disable: true } },
	args: { validate: (value) => (value.includes("/") ? "이름에 / 를 쓸 수 없습니다" : undefined) },
	play: async ({ args }) => {
		await userEvent.click(edit());
		await userEvent.keyboard("a/b{Enter}");
		await expect(screen.getByRole("alert")).toHaveTextContent("이름에 / 를 쓸 수 없습니다");
		await expect(input()).toHaveAttribute("aria-invalid", "true");
		await expect(input()).toHaveAccessibleDescription("이름에 / 를 쓸 수 없습니다");
		await expect(args.onSave).not.toHaveBeenCalled();
		await userEvent.keyboard("{Backspace}{Backspace}{Enter}");
		await expect(args.onSave).toHaveBeenCalledWith("a");
	},
};

const FromMenu = (props: EditableTextProps) => {
	const [isEditing, setEditing] = useState(false);
	return (
		<>
			<Button label="메뉴에서 열기" onClick={() => setEditing(true)} />
			<Demo {...props} hidesButton isEditing={isEditing} onEditingChange={setEditing} />
		</>
	);
};

/** 앱이 여는 꼴. 단추가 없으면 포커스는 글로 돌아온다. */
export const Controlled: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => <FromMenu {...args} />,
	play: async () => {
		await expect(screen.queryByRole("button", { name: "이름 바꾸기" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "메뉴에서 열기" }));
		await expect(input()).toHaveFocus();
		await userEvent.keyboard("새 이름{Enter}");
		await expect(screen.getByText("새 이름")).toHaveFocus();
	},
};

/** 대화상자 안에서 Esc 는 고치기만 그만둔다. */
export const InsideDialog: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<Dialog title="문서" defaultOpen>
			<Demo {...args} />
		</Dialog>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "이름 바꾸기" }));
		await expect(input()).toHaveFocus();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(edit()).toHaveFocus());
		// 닫히는 중이면 움직임이 끝난 뒤 사라진다. 다 멈춘 뒤에도 남아 있어야 한다.
		await settleMotion();
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
	},
};

/** 긴 이름은 줄이고, 막으면 두 번 눌러도 열리지 않는다. */
export const LongAndDisabled: Story = {
	parameters: { controls: { disable: true } },
	args: { value: "아주 길어서 한 줄에 다 들어가지 않는 문서 이름", isDisabled: true },
	decorators: [
		(Story) => (
			<div style={{ width: 160 }}>
				<Story />
			</div>
		),
	],
	play: async ({ args }) => {
		const text = screen.getByText(args.value);
		await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
		await expect(edit().getBoundingClientRect().right).toBeLessThanOrEqual(
			text.closest("div")?.getBoundingClientRect().right ?? 0,
		);
		await userEvent.dblClick(text);
		await expect(screen.queryByRole("textbox")).toBeNull();
	},
};
