import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { ContextMenu } from "../../primitives/context-menu/ContextMenu.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";

/** `onAfterClose` 는 상자가 사라지고 포커스가 돌아간 뒤에 한 번 불린다. 거기서 옮긴 포커스는 되돌아가지 않는다. */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const seen = fn<(name: string, hasBox: boolean, focus: string | null | undefined) => void>();
const BOX = '[role="menu"], [role="dialog"]';

const Boxes = () => {
	const target = useRef<HTMLInputElement>(null);
	const [isGone, setGone] = useState(false);
	const after = (name: string) => () => {
		seen(name, document.querySelector(BOX) !== null, document.activeElement?.textContent);
		target.current?.focus();
	};
	return (
		<StrictMode>
			<TextInput ref={target} aria-label="받는 칸" />
			<Menu trigger={<Button label="메뉴" />} onAfterClose={after("메뉴")}>
				<MenuItem>고르기</MenuItem>
			</Menu>
			<Popover>
				<PopoverTrigger>
					<Button label="상자" />
				</PopoverTrigger>
				<PopoverContent aria-label="상자 안" onAfterClose={after("상자")}>
					<Button label="안쪽" />
				</PopoverContent>
			</Popover>
			<Dialog title="창 안" trigger={<Button label="창" />} onAfterClose={after("창")}>
				내용
			</Dialog>
			<Drawer title="서랍 안" trigger={<Button label="서랍" />} onAfterClose={after("서랍")}>
				내용
			</Drawer>
			<ContextMenu items={<MenuItem>고르기</MenuItem>} onAfterClose={after("영역")}>
				영역
			</ContextMenu>
			{isGone ? null : (
				<Dialog title="치울 창" trigger={<Button label="치울 창 열기" />} onAfterClose={() => seen("치움", false, "")}>
					<Button label="치우기" onClick={() => setGone(true)} />
				</Dialog>
			)}
		</StrictMode>
	);
};

const isBoxGone = () => expect(document.querySelector(BOX)).toBeNull();

export const FocusStaysWhereSent: Story = {
	render: () => <Boxes />,
	play: async () => {
		for (const name of ["메뉴", "상자", "창", "서랍", "영역"]) {
			seen.mockClear();
			const opener = name === "영역" ? screen.getByText("영역") : screen.getByRole("button", { name });
			if (name === "영역") {
				opener.focus();
				await userEvent.pointer({ target: opener, keys: "[MouseRight]" });
			} else await userEvent.click(opener);
			await waitFor(() => expect(document.querySelector(BOX)?.contains(document.activeElement)).toBe(true));
			await expect(seen, `${name}: 열리는 동안 불렸다`).not.toHaveBeenCalled();
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(seen).toHaveBeenCalled());
			await expect(seen.mock.calls, name).toEqual([[name, false, name]]);
			// 늦게 되돌리는 것이 있으면 여기서 드러난다.
			await new Promise((resolve) => setTimeout(resolve, 150));
			await expect(screen.getByRole("textbox", { name: "받는 칸" }), name).toHaveFocus();
			isBoxGone();
		}
	},
};

export const CalledWhenRemoved: Story = {
	render: () => <Boxes />,
	play: async () => {
		seen.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "치울 창 열기" }));
		await userEvent.click(await screen.findByRole("button", { name: "치우기" }));
		await waitFor(() => expect(seen.mock.calls).toEqual([["치움", false, ""]]));
	},
};
