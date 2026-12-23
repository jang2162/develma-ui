import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * `preventFocusOnPress` 를 준 단추는 누를 때 입력의 포커스를 빼앗지 않고, 이어지는 blur 도 삼키지 않는다.
 *
 * 저장 단추가 `blur()` 로 치던 값을 굳히는 화면이 있다. react-aria 는 누른 뒤 다음 그림까지 blur 를 없애서, 빠르게 누르면 그 값이
 * 저장에서 빠졌다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const saved = fn();
const blurred = fn();

const Editor = () => {
	const [value, setValue] = useState("처음");
	const committed = useRef("처음");
	return (
		<>
			<TextInput
				aria-label="이름"
				value={value}
				onChange={(event) => setValue(event.target.value)}
				onBlur={() => {
					blurred();
					committed.current = value;
				}}
			/>
			<Button
				label="저장"
				preventFocusOnPress
				onClick={() => {
					(document.activeElement as HTMLElement).blur();
					saved(committed.current);
				}}
			/>
			<Button label="굵게" preventFocusOnPress onClick={() => saved("굵게")} />
		</>
	);
};

export const BlurAfterPress: Story = {
	render: () => <Editor />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		saved.mockClear();
		blurred.mockClear();
		const field = screen.getByRole<HTMLInputElement>("textbox", { name: "이름" });
		await user.click(field);
		await user.keyboard("새 이름");
		const typed = field.value;
		await user.click(screen.getByRole("button", { name: "저장" }));
		await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith(typed));
		expect(blurred).toHaveBeenCalledTimes(1);
	},
};

export const KeepsFocus: Story = {
	render: () => <Editor />,
	play: async () => {
		const user = await trustedUserEvent();
		const commands = await browserCommands();
		if (!user || !commands) return;
		saved.mockClear();
		blurred.mockClear();
		const field = screen.getByRole<HTMLInputElement>("textbox", { name: "이름" });
		await user.click(field);
		const bold = screen.getByRole("button", { name: "굵게" });
		await user.hover(bold);
		await commands.setRealPointerDown(true);
		try {
			await waitFor(() => expect(bold).toHaveAttribute("data-pressed", "true"));
			expect(field).toHaveFocus();
		} finally {
			await commands.setRealPointerDown(false);
		}
		await waitFor(() => expect(saved).toHaveBeenCalledExactlyOnceWith("굵게"));
		expect(field).toHaveFocus();
		expect(blurred).not.toHaveBeenCalled();
	},
};

/** 누름과 뗌이 한 그림 안에 오고 포커스도 옮겨 가지 않은 경우. 부하가 걸린 기계와 앱의 시험에서 나온다. */
export const BlurWithinOneFrame: Story = {
	render: () => <Editor />,
	play: async () => {
		saved.mockClear();
		blurred.mockClear();
		const field = screen.getByRole<HTMLInputElement>("textbox", { name: "이름" });
		field.focus();
		const button = screen.getByRole("button", { name: "저장" });
		const mouse = { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: "mouse", detail: 1 };
		const size = { width: 1, height: 1, pressure: 0.5 };
		button.dispatchEvent(new PointerEvent("pointerdown", { ...mouse, ...size, buttons: 1 }));
		button.dispatchEvent(new MouseEvent("mousedown", { ...mouse, buttons: 1 }));
		button.dispatchEvent(new PointerEvent("pointerup", { ...mouse, ...size }));
		button.dispatchEvent(new MouseEvent("mouseup", mouse));
		button.dispatchEvent(new MouseEvent("click", mouse));
		await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
		expect(blurred).toHaveBeenCalledTimes(1);
	},
};
