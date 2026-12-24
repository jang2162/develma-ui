import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog, type DialogProps } from "../../primitives/modal/Dialog.tsx";

/**
 * 창 안에서 포커스를 쥔 것이 꺼지거나 사라지면 포커스가 잠깐 `body` 로 떨어진다. react-aria 는 다음 그림에서야 되돌리는데, 그
 * 사이에 누른 Escape 는 창 밖에서 난 키라 창에 닿지 않는다. 그때도 창이 닫혀야 한다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const onOpenChange = fn<(isOpen: boolean) => void>();

const Subject = ({ children, ...props }: Partial<DialogProps> & { children?: ReactNode }) => {
	const [isOpen, setOpen] = useState(true);
	return (
		<Dialog
			title="바깥 창"
			{...props}
			isOpen={isOpen}
			onOpenChange={(next) => {
				onOpenChange(next);
				setOpen(next);
			}}
		>
			<Button label="보내기" />
			{children}
		</Dialog>
	);
};

/** 포커스를 떨어뜨리고, 되돌아오기 전에 Escape 를 누른다. */
const escapeWithoutFocus = async (init: KeyboardEventInit = {}) => {
	await waitFor(() => expect(document.activeElement).not.toBe(document.body));
	onOpenChange.mockClear();
	(document.activeElement as HTMLElement).blur();
	expect(document.activeElement).toBe(document.body);
	const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init });
	document.body.dispatchEvent(event);
	return event;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

export const Closes: Story = {
	render: () => <Subject />,
	play: async () => {
		const event = await escapeWithoutFocus();
		expect(onOpenChange.mock.calls).toEqual([[false]]);
		// 앱이 창 밖에서 받는 Escape 가 같은 키로 한 번 더 일하지 않는다.
		expect(event.defaultPrevented).toBe(true);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/** 조합을 취소하는 Escape, 앱이 이미 쓴 Escape, 닫지 못하게 한 창은 그대로 둔다. */
export const StaysOpen: Story = {
	render: () => <Subject />,
	play: async () => {
		await escapeWithoutFocus({ isComposing: true });
		const claim = (event: KeyboardEvent) => event.preventDefault();
		document.addEventListener("keydown", claim, { capture: true, once: true });
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
	},
};

export const Refused: Story = {
	render: () => <Subject onRequestClose={() => false} />,
	play: async () => {
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

export const KeyboardDisabled: Story = {
	render: () => <Subject isKeyboardDismissDisabled />,
	play: async () => {
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

const onInnerChange = fn<(isOpen: boolean) => void>();

/** 겹친 창에서는 맨 위의 것만 닫힌다. */
export const OnlyTheTopOne: Story = {
	render: () => (
		<Subject>
			<Dialog title="안쪽 창" trigger={<Button label="하나 더" />} onOpenChange={onInnerChange}>
				<Button label="안쪽 단추" />
			</Dialog>
		</Subject>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "하나 더" }));
		await screen.findByRole("dialog", { name: "안쪽 창" });
		onInnerChange.mockClear();
		await escapeWithoutFocus();
		await settle();
		expect(onInnerChange.mock.calls).toEqual([[false]]);
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

/** 창 안에서 연 메뉴가 위에 있으면 그 Escape 는 메뉴의 것이다. */
export const MenuOnTop: Story = {
	render: () => (
		<Subject>
			<Menu trigger={<Button label="더 보기" />}>
				<MenuItem>지우기</MenuItem>
			</Menu>
		</Subject>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "더 보기" }));
		await screen.findByRole("menuitem", { name: "지우기" });
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};
