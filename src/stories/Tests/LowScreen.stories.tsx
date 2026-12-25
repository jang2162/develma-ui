import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, waitFor, within } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { ContextMenuPopup } from "../../primitives/context-menu/ContextMenuPopup.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { HoverCard } from "../../primitives/hover-card/HoverCard.tsx";
import { Menu, MenuItem, MenuSection } from "../../primitives/menu/Menu.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { settleMotion } from "../test-utils/motion.ts";
import { atViewport, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 화면이 낮으면 떠 있는 상자의 안이 스크롤된다. react-aria 는 상자에 최대 높이만 준다. 상자가 넘친 것을 그대로 내보내면 아래 항목이
 * 화면 밖으로 나가 닿을 수 없다.
 */
const meta: Meta = {
	tags: ["!autodocs"],
	parameters: { controls: { disable: true }, layout: "fullscreen" },
};
export default meta;
type Story = StoryObj;

const NAMES = Array.from({ length: 24 }, (_, index) => `항목 ${index + 1}`);
const LAST = NAMES.at(-1)!;

/** 휴대폰의 세로와 가로, 낮은 데스크톱 창 */
const SCREENS = [
	[402, 600],
	[740, 340],
	[1280, 420],
] as const;

const Page = () => {
	const [at, setAt] = useState<{ x: number; y: number } | null>(null);
	const [isPaletteOpen, setPaletteOpen] = useState(false);
	return (
		<div data-testid="page" style={{ height: 2400 }}>
			<div className="flex flex-wrap items-start gap-2 p-2">
				<Menu trigger={<Button label="메뉴" />} placement="bottom start">
					<MenuSection label="묶음">
						{NAMES.map((name) => (
							<MenuItem key={name}>{name}</MenuItem>
						))}
					</MenuSection>
				</Menu>
				<Button label="좌표 메뉴" onClick={() => setAt({ x: 60, y: 60 })} />
				<ContextMenuPopup at={at} onClose={() => setAt(null)}>
					{NAMES.map((name) => (
						<MenuItem key={name}>{name}</MenuItem>
					))}
				</ContextMenuPopup>
				<Select aria-label="고르기" placeholder="고르기">
					{NAMES.map((name) => (
						<SelectItem key={name} id={name}>
							{name}
						</SelectItem>
					))}
				</Select>
				<Combobox aria-label="찾기">
					{NAMES.map((name) => (
						<ComboboxItem key={name} id={name}>
							{name}
						</ComboboxItem>
					))}
				</Combobox>
				<Popover>
					<PopoverTrigger>
						<Button label="상자" />
					</PopoverTrigger>
					<PopoverContent aria-label="상자">
						{NAMES.map((name) => (
							<p key={name}>{name}</p>
						))}
						<Button label="상자의 끝" />
					</PopoverContent>
				</Popover>
				<HoverCard
					delay={0}
					content={
						<>
							{NAMES.map((name) => (
								<p key={name}>{name}</p>
							))}
							<Button label="카드의 끝" />
						</>
					}
				>
					<Button label="카드" />
				</HoverCard>
				<DatePicker aria-label="날짜" />
				<Button label="명령" onClick={() => setPaletteOpen(true)} />
				<CommandPalette isOpen={isPaletteOpen} onOpenChange={setPaletteOpen} shortcut={null}>
					{NAMES.map((name) => (
						<CommandItem key={name} id={name} onAction={() => {}}>
							{name}
						</CommandItem>
					))}
				</CommandPalette>
			</div>
		</div>
	);
};

/** 요소가 든 떠 있는 상자. react-aria 는 최대 높이를 인라인으로 적는다. */
const panelOf = (element: Element) => element.closest<HTMLElement>("[data-trigger], .ui\\:shadow-overlay")!;

const scrollerOf = (element: Element) => {
	let box: Element | null = element;
	while (box !== null && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
	return box as HTMLElement;
};

/** 상자가 화면 안에 있고, `last` 가 상자의 테두리 안쪽에 통째로 보인다. */
const isReachable = async (last: HTMLElement, name: string) => {
	const panel = panelOf(last);
	await expect(scrollerOf(last), `${name}: 스크롤되는 상자가 없다`).not.toBeNull();
	await waitFor(() => {
		const box = panel.getBoundingClientRect();
		expect(box.top, `${name}: 위`).toBeGreaterThanOrEqual(-0.1);
		expect(box.bottom, `${name}: 아래`).toBeLessThanOrEqual(window.innerHeight + 0.1);
		const row = last.getBoundingClientRect();
		const view = scrollerOf(last).getBoundingClientRect();
		// 안쪽에 그리는 포커스 링까지 보이려면 줄이 한 픽셀도 잘리지 않아야 한다. 스크롤은 정수라 1px 까지는 봐준다.
		expect(row.top, `${name}: 줄 위`).toBeGreaterThanOrEqual(view.top - 1);
		expect(row.bottom, `${name}: 줄 아래`).toBeLessThanOrEqual(view.bottom + 1);
		// 스크롤되는 곳이 상자의 둥근 모서리 밖으로 나가지 않는다.
		expect(view.top, `${name}: 안쪽 위`).toBeGreaterThanOrEqual(box.top);
		expect(view.bottom, `${name}: 안쪽 아래`).toBeLessThanOrEqual(box.bottom);
	});
	const scroller = scrollerOf(last);
	await expect(panel, name).toContainElement(scroller);
	await expect(scroller.scrollHeight, `${name}: 스크롤`).toBeGreaterThan(scroller.clientHeight);
	await expect(getComputedStyle(scroller).overscrollBehaviorY, name).toBe("contain");
	// 그림자는 상자의 것이다. 상자를 자르는 것이 바깥에 없다.
	await expect(getComputedStyle(panel).boxShadow, name).not.toBe("none");
	await expect(window.scrollY, `${name}: 바깥`).toBe(0);
};

const onEveryScreen = (run: (user: NonNullable<Awaited<ReturnType<typeof trustedUserEvent>>>) => Promise<void>) => {
	return async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		for (const [width, height] of SCREENS)
			await atViewport(width, height, async () => {
				window.scrollTo(0, 0);
				await run(user);
			});
	};
};

/** 항목이 있는 목록: 키보드로 끝까지 가면 마지막 항목이 보이고, 다시 처음으로 온다. */
export const LongLists: Story = {
	render: () => <Page />,
	play: async (context) => {
		const canvas = within(context.canvasElement);
		await onEveryScreen(async (user) => {
			for (const name of ["메뉴", "좌표 메뉴"]) {
				await user.click(canvas.getByRole("button", { name }));
				const last = await screen.findByRole("menuitem", { name: LAST });
				await settleMotion();
				await user.keyboard("{End}");
				await waitFor(() => expect(last).toHaveFocus());
				await isReachable(last, name);
				await user.keyboard("{Home}");
				await isReachable(screen.getByRole("menuitem", { name: NAMES[0]! }), name);
				await user.keyboard("{ArrowUp}");
				await isReachable(last, name);
				await user.keyboard("{Escape}");
				await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			}

			await user.click(canvas.getByRole("button", { name: /고르기/ }));
			const option = await screen.findByRole("option", { name: LAST });
			await settleMotion();
			await user.keyboard("{End}");
			await isReachable(option, "고르기");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

			await user.click(canvas.getByRole("combobox", { name: "찾기" }));
			await user.keyboard("{ArrowUp}");
			const found = await screen.findByRole("option", { name: LAST });
			await settleMotion();
			await isReachable(found, "찾기");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

			await user.click(canvas.getByRole("button", { name: "명령" }));
			const palette = within(await screen.findByRole("dialog"));
			await settleMotion();
			const command = palette.getByText(LAST).closest<HTMLElement>("[data-key]")!;
			await user.keyboard("{ArrowDown}{ArrowUp}");
			if (!command.hasAttribute("data-focused")) await user.keyboard("{ArrowUp}");
			await waitFor(() => expect(command).toHaveAttribute("data-focused"));
			await isReachable(command, "명령");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		})();
	},
};

/** 처음부터 마지막 항목에서 열리는 목록도 그 항목이 보인다. */
export const OpensAtTheEnd: Story = {
	render: () => (
		<div data-testid="page" className="flex items-start gap-2 p-2" style={{ height: 2400 }}>
			<Menu trigger={<Button label="메뉴" />}>
				{NAMES.map((name) => (
					<MenuItem key={name}>{name}</MenuItem>
				))}
			</Menu>
			<Select aria-label="고르기" defaultSelectedKey={LAST}>
				{NAMES.map((name) => (
					<SelectItem key={name} id={name}>
						{name}
					</SelectItem>
				))}
			</Select>
			<Combobox aria-label="찾기">
				{NAMES.map((name) => (
					<ComboboxItem key={name} id={name}>
						{name}
					</ComboboxItem>
				))}
			</Combobox>
		</div>
	),
	play: async (context) => {
		const canvas = within(context.canvasElement);
		const failures: string[] = [];
		await onEveryScreen(async (user) => {
			for (const [name, role, item] of [
				["찾기", "combobox", "option"],
				["메뉴", "button", "menuitem"],
				["고르기", "button", "option"],
			] as const) {
				const opener = canvas.getByRole(role, { name: new RegExp(name) });
				opener.focus();
				await user.keyboard(name === "고르기" ? "{Enter}" : "{ArrowUp}");
				const last = await screen.findByRole(item, { name: LAST });
				await settleMotion();
				await isReachable(last, name).catch((error: Error) =>
					failures.push(`${innerHeight} ${error.message.slice(0, 200)}`),
				);
				await user.keyboard("{Escape}");
				await waitFor(() => expect(last).not.toBeInTheDocument());
				await waitFor(() => expect(opener).toHaveFocus());
			}
		})();
		await expect(failures).toEqual([]);
	},
};

/** 앱의 글을 담는 상자: Tab 으로 끝의 단추에 가면 보인다. */
export const LongPanels: Story = {
	render: () => <Page />,
	play: async (context) => {
		const canvas = within(context.canvasElement);
		await onEveryScreen(async (user) => {
			await user.click(canvas.getByRole("button", { name: "상자" }));
			const end = await screen.findByRole("button", { name: "상자의 끝" });
			await settleMotion();
			end.focus();
			await isReachable(end, "상자");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

			await user.click(canvas.getByRole("button", { name: "카드", exact: true } as never));
			const cardEnd = await screen.findByRole("button", { name: "카드의 끝" });
			await settleMotion();
			await user.keyboard("{Tab}");
			await waitFor(() => expect(cardEnd).toHaveFocus());
			await isReachable(cardEnd, "카드");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(cardEnd).not.toBeInTheDocument());
			(document.activeElement as HTMLElement).blur();
		})();
	},
};

/** 달력은 가장 낮은 화면에서만 넘친다. 화살표로 간 날이 보인다. */
export const LowCalendar: Story = {
	render: () => <Page />,
	play: async (context) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await atViewport(740, 260, async () => {
			window.scrollTo(0, 0);
			const canvas = within(context.canvasElement);
			await user.click(within(canvas.getByRole("group", { name: "날짜" })).getByRole("button"));
			const grid = await screen.findByRole("grid");
			await settleMotion();
			const days = [...grid.querySelectorAll<HTMLElement>("td [role=button]:not([aria-disabled])")];
			await user.keyboard("{End}");
			await waitFor(() => expect(document.activeElement).toBe(days.at(-1)));
			await isReachable(days.at(-1)!, "날짜");
			await user.keyboard("{Home}");
			await waitFor(() => expect(document.activeElement).toBe(days[0]));
			await isReachable(days[0]!, "날짜");
		});
	},
};
