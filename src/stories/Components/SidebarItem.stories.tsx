import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav } from "../../components/sidebar/SidebarNav.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { engine } from "../test-utils/engine.ts";
import { settleMotion } from "../test-utils/motion.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/** 줄 끝의 표시(`end`)와 줄 메뉴(`menu`). 나머지는 `Components/Sidebar` 에 있다. */
const meta: Meta<typeof SidebarItem> = {
	component: SidebarItem,
	tags: ["autodocs"],
	parameters: { controls: { disable: true } },
};
export default meta;
type Story = StoryObj;

const press = fn();
const pick = fn();

const RowMenu = ({ name }: { name: string }) => (
	<Menu
		trigger={
			<IconButton
				size="sm"
				color="neutral"
				buttonStyle="plain"
				label={`${name} 메뉴`}
				icon={<SystemIcon name="more" />}
			/>
		}
	>
		<MenuItem onAction={pick}>이름 바꾸기</MenuItem>
	</Menu>
);

const Rows = ({ isCollapsed = false }: { isCollapsed?: boolean }) => (
	<Sidebar isCollapsed={isCollapsed} className="h-72">
		<SidebarNav>
			<SidebarItem onPress={press} icon={<SystemIcon name="user" />} end={<Badge count={4} label="답할 것 4개" />}>
				홈
			</SidebarItem>
			<SidebarItem
				onPress={press}
				icon={<SystemIcon name="file" />}
				end={<Badge color="warn">답 필요</Badge>}
				menu={<RowMenu name="배송" />}
			>
				배송
			</SidebarItem>
			<SidebarItem
				onPress={press}
				isActive
				icon={<SystemIcon name="file" />}
				end={<Badge count={12} label="읽지 않은 글 12개" />}
				menu={<RowMenu name="긴 것" />}
			>
				도서관 납품 일정 조율과 계약서 검토
			</SidebarItem>
			<SidebarItem onPress={press} icon={<SystemIcon name="file" />} menu={<RowMenu name="공지" />}>
				공지
			</SidebarItem>
		</SidebarNav>
	</Sidebar>
);

const boxOf = (element: Element) => element.getBoundingClientRect();
const opacityOf = (button: HTMLElement) => {
	let opacity = 1;
	for (let at: HTMLElement | null = button; at !== null && at.tagName !== "LI"; at = at.parentElement)
		opacity *= Number(getComputedStyle(at).opacity);
	return opacity;
};

export const EndAndMenu: Story = {
	render: () => <Rows />,
	play: async ({ canvasElement }) => {
		press.mockClear();
		pick.mockClear();
		const canvas = within(canvasElement);
		// 표시는 이름에 이어 읽힌다. 메뉴는 줄의 이름에 섞이지 않는다.
		const row = canvas.getByRole("button", { name: "배송 답 필요" });
		const menu = canvas.getByRole("button", { name: "배송 메뉴" });
		await expect(row.contains(menu)).toBe(false);
		await expect(row.closest("li")).toBe(menu.closest("li"));

		// 메뉴를 눌러도 줄이 눌리지 않는다.
		await userEvent.click(menu);
		await userEvent.click(await screen.findByRole("menuitem", { name: "이름 바꾸기" }));
		await expect(pick).toHaveBeenCalledOnce();
		await expect(press).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** 줄의 바탕은 끝까지 칠하고, 표시는 메뉴가 설 자리를 비켜 선다. 긴 이름은 표시를 밀지 않고 줄인다. */
export const Geometry: Story = {
	render: () => <Rows />,
	play: async ({ canvasElement }) => {
		await settleMotion();
		for (const row of canvasElement.querySelectorAll("li")) {
			const [control, menuBox] = [...row.children] as HTMLElement[];
			await expect(boxOf(control!).width).toBe(boxOf(row).width);
			const end = control!.lastElementChild!;
			if (menuBox === undefined) {
				await expect(boxOf(row).right - boxOf(end).right).toBe(12);
				continue;
			}
			const button = menuBox.querySelector("button")!;
			await expect(boxOf(end).right).toBeLessThanOrEqual(boxOf(button).left);
			await expect(boxOf(button).right).toBeLessThanOrEqual(boxOf(row).right);
			await expect(boxOf(button).top + boxOf(button).height / 2).toBeCloseTo(boxOf(row).top + boxOf(row).height / 2, 0);
		}
		const long = within(canvasElement).getByText(/도서관 납품/);
		await expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
		await expect(canvasElement.querySelector("nav")!.scrollWidth).toBe(canvasElement.querySelector("nav")!.clientWidth);
	},
};

/** 마우스를 올리거나 키보드로 가야 메뉴 단추가 보인다. 열어 둔 동안은 남는다. 그동안 표시는 움직이지 않는다. */
export const MenuShowsWhenNeeded: Story = {
	render: () => (
		<>
			<Rows />
			<button type="button">바깥</button>
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (user === null) return;
		const canvas = within(canvasElement);
		const row = canvas.getByRole("button", { name: "배송 답 필요" });
		const menu = canvas.getByRole("button", { name: "배송 메뉴" });
		const other = canvas.getByRole("button", { name: "공지 메뉴" });
		const outside = canvas.getByRole("button", { name: "바깥" });
		const end = within(row).getByText("답 필요");
		const before = boxOf(end).left;
		const plain = getComputedStyle(row).backgroundImage;

		await user.hover(outside);
		await expect([opacityOf(menu), opacityOf(other)]).toEqual([0, 0]);
		await user.hover(row);
		await waitFor(() => expect([opacityOf(menu), opacityOf(other)]).toEqual([1, 0]));
		await expect(boxOf(end).left).toBe(before);

		await waitFor(() => expect(getComputedStyle(row).backgroundImage).not.toBe(plain));
		// 단추 위로 가도 줄은 올린 모양 그대로다. 꺼지면 줄이 깜빡인다.
		await user.hover(menu);
		const hovered = getComputedStyle(row).backgroundImage;
		await expect(hovered).not.toBe(plain);

		await user.click(menu);
		await screen.findByRole("menu");
		await settleMotion();
		await expect(opacityOf(menu)).toBe(1);
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await user.hover(outside);

		// Tab 은 줄 다음에 그 줄의 메뉴로 간다.
		row.focus();
		await user.keyboard("{Tab}");
		// WebKit 의 Tab 은 단추를 건너뛴다.
		if (engine() !== "webkit") {
			await expect(menu).toHaveFocus();
			await waitFor(() => expect(opacityOf(menu)).toBe(1));
		}
	},
};

/** 터치 기기에는 올리는 것이 없다. 늘 보이고, 손가락으로 누를 만큼 크다. */
export const MenuOnTouch: Story = {
	render: () => <Rows />,
	play: async ({ canvasElement }) => {
		const commands = await browserCommands();
		// 터치 흉내는 CDP 라 Chromium 에만 있다.
		if (commands === null || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			const menus = within(canvasElement).getAllByRole("button", { name: /메뉴$/ });
			await expect(menus).toHaveLength(3);
			for (const menu of menus) {
				await waitFor(() => expect(opacityOf(menu)).toBe(1));
				await expect([menu.offsetWidth, menu.offsetHeight]).toEqual([40, 40]);
			}
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};

/** 접으면 아이콘만 남는다. 표시는 낭독기에만 남아 이름이 그대로다. */
export const Rail: Story = {
	render: () => <Rows isCollapsed />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "배송 답 필요" })).toBeVisible();
		await expect(canvas.queryByRole("button", { name: /메뉴$/ })).toBeNull();
		await settleMotion();
		for (const row of canvas.getAllByRole("button"))
			await expect([boxOf(row).width, boxOf(row).height]).toEqual([36, 36]);
	},
};

const root = createRef<HTMLLIElement>();
const keyDown = fn();
const pointerDown = fn();
const mouseDown = fn();

/** 끌어 옮기는 도구는 바깥 줄에 `ref` 와 속성과 이벤트를 단다. */
export const RootProps: Story = {
	render: function Render() {
		const [isOver, setOver] = useState(false);
		return (
			<Sidebar className="h-40">
				<SidebarNav>
					<SidebarItem
						href="#a"
						menu={<RowMenu name="가" />}
						rootProps={{
							ref: root,
							"data-over": isOver || undefined,
							className: "data-over:opacity-50",
							style: { transform: "translateY(3px)" },
							onKeyDown: keyDown,
							onPointerDown: pointerDown,
							onMouseDown: (event) => {
								mouseDown(event.target);
								setOver(true);
							},
						}}
					>
						가
					</SidebarItem>
				</SidebarNav>
			</Sidebar>
		);
	},
	play: async ({ canvasElement }) => {
		for (const spy of [keyDown, pointerDown, mouseDown]) spy.mockClear();
		const link = within(canvasElement).getByRole("link", { name: "가" });
		const row = link.closest("li")!;
		await expect(root.current).toBe(row);
		await expect(getComputedStyle(row).transform).toBe("matrix(1, 0, 0, 1, 0, 3)");
		// 키보드로 드는 도구는 줄의 링크에서 누른 Space 를 바깥 줄에서 듣는다.
		link.focus();
		await userEvent.keyboard(" ");
		await expect(keyDown).toHaveBeenCalled();
		// 메뉴를 누른 것은 끌기가 아니다.
		await userEvent.click(within(canvasElement).getByRole("button", { name: "가 메뉴" }));
		await userEvent.keyboard("{Escape}");
		await expect([pointerDown.mock.calls.length, mouseDown.mock.calls.length]).toEqual([0, 0]);
		await userEvent.pointer({ keys: "[MouseLeft>]", target: link });
		await expect(pointerDown).toHaveBeenCalledOnce();
		await expect(mouseDown).toHaveBeenCalledExactlyOnceWith(link);
		await waitFor(() => expect(getComputedStyle(row).opacity).toBe("0.5"));
		await userEvent.pointer({ keys: "[/MouseLeft]", target: link });
		// 부품의 배치는 앱의 클래스와 함께 남는다.
		await expect(getComputedStyle(row).position).toBe("relative");
		await expect(getComputedStyle(link).color).toBe(uiColor("fg"));
	},
};
