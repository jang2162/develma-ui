import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, waitFor, within } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { ContextMenuPopup } from "../../primitives/context-menu/ContextMenuPopup.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 메뉴나 창이 떠 있는 동안 iframe 안의 코드가 포커스를 가져가도 상자가 곧바로 되찾는다.
 *
 * iframe 은 다른 문서라 바깥에는 `focusin` 이 오지 않는다. react-aria 는 다음 그림에서야 알아채, 그 사이의 Escape 가 iframe 으로 간다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const FRAME = `<!doctype html><button>틀 안의 단추</button>`;

const Everything = () => {
	const [open, setOpen] = useState<string | null>(null);
	const on = (name: string) => ({
		isOpen: open === name,
		onOpenChange: (next: boolean) => setOpen(next ? name : null),
	});
	return (
		<div className="flex w-96 flex-wrap gap-2">
			<iframe title="다른 문서" srcDoc={FRAME} className="h-16 w-full" />
			<Menu trigger={<Button label="메뉴" />}>
				<MenuItem>하나</MenuItem>
				<MenuItem>둘</MenuItem>
			</Menu>
			<Button label="좌표 메뉴" onClick={() => setOpen("좌표 메뉴")} />
			<ContextMenuPopup at={open === "좌표 메뉴" ? { x: 200, y: 200 } : null} onClose={() => setOpen(null)}>
				<MenuItem>하나</MenuItem>
			</ContextMenuPopup>
			<Popover>
				<PopoverTrigger>
					<Button label="상자" />
				</PopoverTrigger>
				<PopoverContent aria-label="상자">
					<Button label="안" />
				</PopoverContent>
			</Popover>
			<Select aria-label="고르기" defaultSelectedKey="b">
				<SelectItem id="a">가</SelectItem>
				<SelectItem id="b">나</SelectItem>
			</Select>
			<DatePicker aria-label="날짜" />
			{["창", "서랍", "명령"].map((name) => (
				<Button key={name} label={name} onClick={() => setOpen(name)} />
			))}
			<Dialog title="창" {...on("창")}>
				글
			</Dialog>
			<Drawer title="서랍" {...on("서랍")}>
				글
			</Drawer>
			<CommandPalette shortcut={null} {...on("명령")}>
				<CommandItem id="x" onAction={() => {}}>
					하나
				</CommandItem>
			</CommandPalette>
		</div>
	);
};

const inFrame = async (title = "다른 문서") => {
	const frame = screen.getByTitle<HTMLIFrameElement>(title);
	await waitFor(() => expect(frame.contentDocument?.querySelector("button")).not.toBeNull());
	return frame.contentDocument!.querySelector("button")!;
};

const openers = (canvasElement: HTMLElement) => {
	const canvas = within(canvasElement);
	return [
		...["메뉴", "좌표 메뉴", "상자", "창", "서랍", "명령"].map((name) => canvas.getByRole("button", { name })),
		canvas.getByRole("button", { name: /고르기/ }),
		within(canvas.getByRole("group", { name: "날짜" })).getByRole("button"),
	];
};

const BOX = '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]';
const box = () => document.querySelector(BOX);
const isInBox = () => box()?.contains(document.activeElement) === true;
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

/**
 * 그림을 붙잡아 둔다. 그림을 기다려야만 되찾는 구현은 여기서 떨어진다. 돌려주는 것은 놓아 주는 함수다.
 *
 * 놓아 준 뒤에도 원래 번호로 취소할 수 있어야 한다. 못 하면 이미 닫힌 상자의 react-aria 가 깨어나 오류를 낸다.
 */
const holdFrames = () => {
	const { requestAnimationFrame: request, cancelAnimationFrame: cancel } = window;
	const held = new Map<number, FrameRequestCallback>();
	const released = new Map<number, number>();
	let count = 0;
	window.requestAnimationFrame = (run) => {
		held.set((count -= 1), run);
		return count;
	};
	window.cancelAnimationFrame = (id) => {
		if (!held.delete(id)) cancel.call(window, released.get(id) ?? id);
	};
	return () => {
		window.requestAnimationFrame = request;
		for (const [id, run] of held) released.set(id, request.call(window, run));
		held.clear();
		request.call(window, () => {
			window.cancelAnimationFrame = cancel;
		});
	};
};

/** 다음 그림을 기다리지 않고 되찾아, 바로 뒤의 Escape 가 상자를 닫는다. */
export const TakenBackAtOnce: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const thief = await inFrame();
		for (const opener of openers(canvasElement)) {
			const name = opener.textContent || "날짜";
			await user.click(opener);
			await waitFor(() => expect(isInBox(), name).toBe(true));
			const before = document.activeElement;
			const release = holdFrames();
			try {
				thief.focus();
				await nextTask();
				// 마우스로 연 메뉴는 메뉴 자신이 들고 있다가, 되찾을 때 첫 항목에 준다.
				await expect(before?.contains(document.activeElement), name).toBe(true);
				await user.keyboard("{Escape}");
			} finally {
				release();
			}
			await waitFor(() => expect(box(), name).toBeNull());
			await waitFor(() => expect(opener).toHaveFocus());
		}
	},
};

/** 포인터 없는 누름(보조 기술)으로 열면 목록이 포커스를 늦게 잡는다. 그 전에 뺏겨도 목록이 잡는다. */
export const TakenBeforeTheListHadIt: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const thief = await inFrame();
		for (const opener of openers(canvasElement)) {
			const name = opener.textContent || "날짜";
			opener.focus();
			opener.click();
			await Promise.resolve();
			thief.focus();
			await waitFor(() => expect(isInBox(), name).toBe(true));
			await user.keyboard("{Escape}");
			await waitFor(() => expect(box(), name).toBeNull());
			await waitFor(() => expect(opener).toHaveFocus());
		}
	},
};

/** 뺏기자마자 다시 가져가는 문서와 끝없이 다투지 않는다. 다투면 화면이 멈춘다. */
export const NeverFightsForever: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const thief = await inFrame();
		let taken = 0;
		// 스무 번을 넘으면 그만둔다. 구현이 틀렸을 때 시험까지 멈추면 까닭을 못 본다.
		const again = () => {
			if (++taken < 20) queueMicrotask(() => thief.focus());
		};
		await user.click(within(canvasElement).getByRole("button", { name: "메뉴" }));
		await waitFor(() => expect(isInBox()).toBe(true));
		thief.addEventListener("blur", again);
		const release = holdFrames();
		try {
			thief.focus();
			await nextTask();
			await expect(taken).toBeLessThan(5);
		} finally {
			thief.removeEventListener("blur", again);
			release();
		}
		await waitFor(() => expect(isInBox()).toBe(true));
		await user.keyboard("{Escape}");
		await waitFor(() => expect(box()).toBeNull());
	},
};

/** 창 안에 둔 iframe 과, 아무것도 안 떠 있을 때의 iframe 은 포커스를 가질 수 있다. */
export const OwnFrameKeepsIt: Story = {
	render: () => (
		<>
			<iframe title="다른 문서" srcDoc={FRAME} />
			<Dialog title="미리보기" trigger={<Button label="열기" />}>
				<iframe title="창 안의 문서" srcDoc={FRAME} />
			</Dialog>
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const outer = await inFrame();
		const settle = async () => {
			await nextTask();
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		};
		const opener = within(canvasElement).getByRole("button", { name: "열기" });
		await user.click(opener);
		const inner = await inFrame("창 안의 문서");
		inner.focus();
		await settle();
		await expect(document.activeElement).toBe(screen.getByTitle("창 안의 문서"));
		await user.click(screen.getByRole("button", { name: "닫기" }));
		await waitFor(() => expect(box()).toBeNull());
		await waitFor(() => expect(opener).toHaveFocus());
		outer.focus();
		await settle();
		await expect(document.activeElement).toBe(screen.getByTitle("다른 문서"));
	},
};
