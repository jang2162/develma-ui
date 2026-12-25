import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Button } from "../../primitives/Button.tsx";
import { type ContextMenuPoint, contextMenuPoint } from "../../primitives/context-menu/contextMenuPoint.ts";
import { ContextMenuPopup } from "../../primitives/context-menu/ContextMenuPopup.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 마우스로 연 메뉴는 아무 항목도 칠하지 않는다. 메뉴 자신이 포커스를 받고, 화살표를 누르면 첫 항목으로 간다.
 *
 * react-aria 의 메뉴는 단추에 `preventFocusOnPress` 를 문맥으로 건다. 단추가 그 값을 `false` 로 덮으면 누른 뒤의 포커스가 단추로 갔다가
 * 메뉴 안으로 되돌아오며 첫 항목에 앉는다. 0.9.0 과 0.10.0 이 그랬다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const saved = fn();

const Subject = ({ preventFocusOnPress }: { preventFocusOnPress?: boolean }) => (
	<>
		<TextInput aria-label="메모" onBlur={(event) => saved(event.target.value)} />
		<Menu trigger={<Button label="더 보기" preventFocusOnPress={preventFocusOnPress} />}>
			<MenuItem>이름 바꾸기</MenuItem>
			<MenuItem>지우기</MenuItem>
		</Menu>
		<Menu trigger={<IconButton label="아이콘 메뉴" icon={<SystemIcon name="info" />} />}>
			<MenuItem>이름 바꾸기</MenuItem>
		</Menu>
	</>
);

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

const expectMenuItself = async (name: string) => {
	const user = await trustedUserEvent();
	if (!user) return;
	await user.click(screen.getByRole("button", { name }));
	const menu = await screen.findByRole("menu");
	await waitFor(() => expect(menu).toHaveFocus());
	await settle();
	expect(menu).toHaveFocus();
	await user.keyboard("{ArrowDown}");
	await waitFor(() => expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus());
	await user.keyboard("{Escape}");
	await waitFor(() => expect(screen.getByRole("button", { name })).toHaveFocus());
};

export const MenuItselfIsFocused: Story = {
	render: () => <Subject />,
	play: () => expectMenuItself("더 보기"),
};

export const FromAnIconButton: Story = {
	render: () => <Subject />,
	play: () => expectMenuItself("아이콘 메뉴"),
};

/** 앱이 단추에 `preventFocusOnPress` 를 직접 준 것도 같다. */
export const WithThePropItself: Story = {
	render: () => <Subject preventFocusOnPress />,
	play: () => expectMenuItself("더 보기"),
};

/** 치던 칸을 떠나며 저장하는 화면에서 메뉴를 열어도 글이 저장된다. */
export const FieldStillBlurs: Story = {
	render: () => <Subject />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		saved.mockClear();
		await user.click(screen.getByRole("textbox", { name: "메모" }));
		await user.keyboard("abc");
		await user.click(screen.getByRole("button", { name: "더 보기" }));
		await screen.findByRole("menu");
		await waitFor(() => expect(saved.mock.calls).toEqual([["abc"]]));
	},
};

const RowMenu = () => {
	const [at, setAt] = useState<ContextMenuPoint | null>(null);
	const open = (event: React.MouseEvent | React.KeyboardEvent) => setAt(contextMenuPoint(event));
	return (
		<>
			<button type="button" onContextMenu={open} onKeyDown={open}>
				줄
			</button>
			<ContextMenuPopup at={at} onClose={() => setAt(null)} label="줄 메뉴">
				<MenuItem>이름 바꾸기</MenuItem>
				<MenuItem>지우기</MenuItem>
			</ContextMenuPopup>
		</>
	);
};

const row = () => screen.getByRole("button", { name: "줄", hidden: true });
const firstItem = () => screen.getByRole("menuitem", { name: "이름 바꾸기" });

/** 좌표에 연 메뉴도 같다. 마우스로 열면 칠하지 않고, 키보드로 열면 첫 항목에 선다. */
export const AtAPoint: Story = {
	render: () => <RowMenu />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(row(), { button: "right" });
		const menu = await screen.findByRole("menu");
		await waitFor(() => expect(menu).toHaveFocus());
		await settle();
		await expect(menu).toHaveFocus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(firstItem()).toHaveFocus());
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

		row().focus();
		await user.keyboard("{Shift>}{F10}{/Shift}");
		await waitFor(() => expect(firstItem()).toHaveFocus());
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** 낭독기의 누름 뒤에 열려도 상자가 아니라 첫 항목에 선다. */
export const AtAPointByScreenReader: Story = {
	render: () => <RowMenu />,
	play: async () => {
		row().focus();
		row().click();
		const { left, top } = row().getBoundingClientRect();
		row().dispatchEvent(
			new MouseEvent("contextmenu", {
				bubbles: true,
				cancelable: true,
				button: 2,
				clientX: left + 4,
				clientY: top + 4,
			}),
		);
		await screen.findByRole("menu");
		await waitFor(() => expect(firstItem()).toHaveFocus());
		await settle();
		await expect(firstItem()).toHaveFocus();
	},
};
