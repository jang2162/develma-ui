import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, type KeyboardEvent, type MouseEvent, useRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { EditableText } from "../../../components/editable-text/EditableText.tsx";
import { ContextMenu } from "../../../primitives/context-menu/ContextMenu.tsx";
import { contextMenuPoint, type ContextMenuPoint } from "../../../primitives/context-menu/contextMenuPoint.ts";
import { ContextMenuPopup } from "../../../primitives/context-menu/ContextMenuPopup.tsx";
import { MenuItem, MenuSeparator } from "../../../primitives/menu/Menu.tsx";
import { settleMotion } from "../../test-utils/motion.ts";
import { trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

const meta: Meta<typeof ContextMenuPopup> = {
	component: ContextMenuPopup,

	tags: ["autodocs"],

	parameters: { controls: { include: ["label", "placement", "offset"] } },

	argTypes: {
		label: { control: "text" },
		placement: { control: "select", options: ["bottom start", "bottom end", "top start", "top end"] },
		offset: { control: "number" },
	},
};

export default meta;

type Story = StoryObj<typeof ContextMenuPopup>;

const removed = fn();

const Files = (args: Partial<ComponentProps<typeof ContextMenuPopup>>) => {
	const title = useRef<HTMLHeadingElement>(null);
	const [names, setNames] = useState(["회의록", "할 일", "읽을 것"]);
	const [renaming, setRenaming] = useState<string>();
	const [menu, setMenu] = useState<{ at: ContextMenuPoint; name: string } | null>(null);

	const open = (name: string) => (event: MouseEvent | KeyboardEvent) => {
		const at = contextMenuPoint(event);
		if (at) setMenu({ at, name });
	};

	return (
		<>
			<h2 ref={title} tabIndex={-1}>
				문서
			</h2>
			<ul className="w-60">
				{names.map((name) => (
					<li
						key={name}
						// 목록의 줄은 앱의 것이라 포커스도 앱이 정한다.
						// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
						tabIndex={0}
						aria-label={`${name} 줄`}
						className="px-2 py-1"
						onContextMenu={open(name)}
						onKeyDown={open(name)}
					>
						<EditableText
							value={name}
							label="이름"
							hidesButton
							isEditing={renaming === name}
							onEditingChange={(isEditing) => setRenaming(isEditing ? name : undefined)}
							onSave={(next) => setNames(names.map((each) => (each === name ? next : each)))}
						/>
					</li>
				))}
			</ul>
			<ContextMenuPopup
				{...args}
				at={menu?.at ?? null}
				onClose={() => setMenu(null)}
				label={menu?.name}
				fallbackFocusRef={title}
			>
				<MenuItem onAction={() => setRenaming(menu?.name)}>이름 바꾸기</MenuItem>
				<MenuSeparator />
				<MenuItem
					color="danger"
					onAction={() => {
						removed(menu?.name);
						setNames(names.filter((each) => each !== menu?.name));
					}}
				>
					삭제
				</MenuItem>
			</ContextMenuPopup>
		</>
	);
};

/** 메뉴가 떠 있는 동안 줄은 낭독기에서 가려져 있다. */
const row = (name: string) => screen.getByRole("listitem", { name: `${name} 줄`, hidden: true });

const rightClickAt = (element: Element, clientX: number, clientY: number) =>
	userEvent.pointer([{ target: element, coords: { clientX, clientY } }, { keys: "[MouseRight]" }]);

const closed = () => waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

/** 줄마다 감싸지 않고 메뉴 하나를 누른 자리에 연다. 메뉴의 이름은 누른 줄이다. */
export const Playground: Story = {
	render: (args) => <Files {...args} />,
	play: async () => {
		removed.mockClear();
		await rightClickAt(row("할 일"), 140, 60);
		const menu = await screen.findByRole("menu", { name: "할 일" });
		const panel = menu.parentElement!;
		await waitFor(() => expect([panel.style.left, panel.style.top]).toEqual(["140px", "61px"]));

		await userEvent.click(screen.getByRole("menuitem", { name: "삭제" }));
		await closed();
		await expect(removed).toHaveBeenCalledExactlyOnceWith("할 일");

		// 다른 줄에서 다시 열면 그 줄의 메뉴다.
		await rightClickAt(row("회의록"), 90, 30);
		await expect(await screen.findByRole("menu", { name: "회의록" })).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
		await closed();
	},
};

/** 키보드로는 줄의 자리에 열리고, 닫으면 그 줄로 포커스가 돌아온다. 다른 키는 메뉴를 열지 않는다. */
export const FromKeyboard: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		const target = row("할 일");
		target.focus();
		await userEvent.keyboard("{F10}a");
		await expect(screen.queryByRole("menu")).toBeNull();

		for (const keys of ["{Shift>}{F10}{/Shift}", "{ContextMenu}"]) {
			await userEvent.keyboard(keys);
			const menu = await screen.findByRole("menu", { name: "할 일" });
			await waitFor(() => expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus());
			const [panel, box] = [menu.parentElement!.getBoundingClientRect(), target.getBoundingClientRect()];
			await expect(panel.top).toBeGreaterThan(box.top);
			await expect(panel.top).toBeLessThanOrEqual(box.bottom);
			await userEvent.keyboard("{Escape}");
			await closed();
			await waitFor(() => expect(target).toHaveFocus());
		}
	},
};

/** 메뉴의 항목이 입력창을 열면 포커스는 연 줄이 아니라 그 입력창에 남는다. */
export const ActionMovesFocus: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		for (const how of ["키보드", "마우스"]) {
			const target = row("할 일");
			target.focus();
			if (how === "키보드") await userEvent.keyboard("{ContextMenu}");
			else await rightClickAt(target, 60, 60);
			await screen.findByRole("menu");
			if (how === "키보드") await userEvent.keyboard("{Enter}");
			else await userEvent.click(screen.getByRole("menuitem", { name: "이름 바꾸기" }));
			await closed();
			const input = await screen.findByRole("textbox", { name: "이름" });
			await waitFor(() => expect(input, how).toHaveFocus());
			// 되돌리는 일이 뒤늦게 와서 빼앗지 않는다.
			await new Promise((resolve) => setTimeout(resolve, 100));
			await expect(input, how).toHaveFocus();
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
		}
	},
};

/** 메뉴가 있는 영역 안의 줄에서 열면 줄의 메뉴만 열린다. */
export const InsideContextMenu: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<ContextMenu label="바탕" items={<MenuItem>새로 만들기</MenuItem>}>
			<div className="p-4">
				<Files />
			</div>
		</ContextMenu>
	),
	play: async () => {
		await rightClickAt(row("할 일"), 80, 70);
		await expect(await screen.findByRole("menu", { name: "할 일" })).toBeInTheDocument();
		await expect(screen.getAllByRole("menu", { hidden: true })).toHaveLength(1);
		await userEvent.keyboard("{Escape}");
		await closed();
	},
};

/** 열린 채 다른 줄을 오른쪽으로 누르면 그 줄의 메뉴로 바뀐다. 메뉴 안을 눌러도, 빈 곳을 눌러도 브라우저의 메뉴는 뜨지 않는다. */
export const RightClickElsewhere: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;

		const browserMenus: string[] = [];
		const watch = (event: Event) => {
			// 닫은 뒤 우리가 다시 보내는 것은 합성이라 브라우저의 메뉴를 띄우지 않는다.
			if (event.isTrusted && !event.defaultPrevented) browserMenus.push((event.target as Element).tagName);
		};
		window.addEventListener("contextmenu", watch);
		try {
			await user.click(row("할 일"), { button: "right" });
			const menu = await screen.findByRole("menu", { name: "할 일" });
			await user.click(menu, { button: "right", position: { x: 2, y: 2 } });
			await expect(menu).toBeInTheDocument();

			const next = row("회의록").getBoundingClientRect();
			await user.click(document.body, {
				button: "right",
				position: { x: next.left + 20, y: next.top + 10 },
				force: true,
			});
			const moved = await screen.findByRole("menu", { name: "회의록" });
			await expect(menu).not.toBeInTheDocument();
			await waitFor(() => expect(moved).toHaveFocus());
			// 앞 메뉴의 포커스 되돌리기가 뒤늦게 와서 빼앗지 않는다.
			await settleMotion();
			await new Promise((resolve) => setTimeout(resolve, 100));
			await expect(moved.contains(document.activeElement)).toBe(true);

			// 닫으면 처음 줄이 아니라 지금 메뉴의 줄로 돌아온다.
			await userEvent.keyboard("{Escape}");
			await closed();
			await waitFor(() => expect(row("회의록").contains(document.activeElement)).toBe(true));

			await user.click(row("회의록"), { button: "right" });
			await screen.findByRole("menu", { name: "회의록" });
			const { right, bottom } = screen.getByRole("menu").getBoundingClientRect();
			await user.click(document.body, { button: "right", position: { x: right + 60, y: bottom + 60 }, force: true });
			await closed();
			await settleMotion();
			await expect(screen.queryByRole("menu")).toBeNull();
			await expect(browserMenus).toEqual([]);
		} finally {
			window.removeEventListener("contextmenu", watch);
		}
	},
};

/** 메뉴로 그 줄을 지우면 돌아갈 자리가 없다. `fallbackFocusRef` 로 간다. */
export const OpenerDisappears: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		row("할 일").focus();
		await userEvent.keyboard("{ContextMenu}");
		await screen.findByRole("menu", { name: "할 일" });
		await userEvent.click(screen.getByRole("menuitem", { name: "삭제" }));
		await closed();
		await expect(screen.queryByRole("listitem", { name: "할 일 줄" })).toBeNull();
		await waitFor(() => expect(screen.getByRole("heading", { name: "문서" })).toHaveFocus());
	},
};

/** 옮기거나 키운(`transform`) 상자 안에 두어도 누른 자리에 열린다. */
export const InsideTransform: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ transform: "translate(60px, 40px)" }}>
			<Files />
		</div>
	),
	play: async () => {
		await rightClickAt(row("할 일"), 150, 120);
		const panel = (await screen.findByRole("menu")).parentElement!;
		await waitFor(() => {
			const { left, top } = panel.getBoundingClientRect();
			expect([left, top]).toEqual([150, 121]);
		});
		await userEvent.keyboard("{Escape}");
		await closed();
	},
};

const Tree = () => {
	const [at, setAt] = useState<ContextMenuPoint | null>(null);
	return (
		<>
			<div
				role="listbox"
				aria-label="긴 목록"
				aria-activedescendant="tree-row"
				tabIndex={0}
				style={{ height: 3000 }}
				onKeyDown={(event) => {
					const row = event.altKey ? null : document.querySelector("#tree-row");
					const point = contextMenuPoint(event, row);
					if (point) setAt(point);
				}}
			>
				<div id="tree-row" role="option" aria-selected style={{ marginTop: 100, height: 30 }}>
					고른 줄
				</div>
			</div>
			<ContextMenuPopup at={at} onClose={() => setAt(null)} label="고른 줄">
				<MenuItem>열기</MenuItem>
			</ContextMenuPopup>
		</>
	);
};

/** 포커스는 목록에 있고 고른 줄이 따로 있으면 그 줄에 연다. 줄을 안 주고 긴 목록에서 열어도 화면 밖으로 나가지 않는다. */
export const ActiveDescendant: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Tree />,
	play: async () => {
		const list = screen.getByRole("listbox");
		list.focus({ preventScroll: true });
		await userEvent.keyboard("{ContextMenu}");
		const menu = await screen.findByRole("menu");
		const line = screen.getByRole("option", { hidden: true }).getBoundingClientRect();
		const { top } = menu.parentElement!.getBoundingClientRect();
		await expect(top).toBeGreaterThan(line.top);
		await expect(top).toBeLessThanOrEqual(line.bottom);
		await userEvent.keyboard("{Escape}");
		await closed();

		await waitFor(() => expect(list).toHaveFocus());
		await userEvent.keyboard("{Alt>}{ContextMenu}{/Alt}");
		const far = (await screen.findByRole("menu")).parentElement!;
		await waitFor(() => expect(far.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight));
		await userEvent.keyboard("{Escape}");
		await closed();
	},
};

/** Tab 은 메뉴를 닫고 연 줄로 돌아간다. */
export const TabLeaves: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		row("할 일").focus();
		await userEvent.keyboard("{Shift>}{F10}{/Shift}");
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus());
		await userEvent.keyboard("{Tab}");
		await closed();
		await waitFor(() => expect(row("할 일")).toHaveFocus());
	},
};

/** 느린 기계에서는 연 줄로 포커스가 늦게 돌아온다. 줄이 있으면 `fallbackFocusRef` 로 보내지 않고 기다린다. */
export const LateReturnIsNotLost: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Files />,
	play: async () => {
		const target = row("할 일");
		target.focus();
		await userEvent.keyboard("{Shift>}{F10}{/Shift}");
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus());

		const focused: string[] = [];
		const onFocusIn = (event: FocusEvent) => focused.push((event.target as Element).tagName);
		document.addEventListener("focusin", onFocusIn);
		target.focus = (options) => void setTimeout(() => HTMLElement.prototype.focus.call(target, options), 150);
		try {
			await userEvent.keyboard("{Escape}");
			await closed();
			await waitFor(() => expect(target).toHaveFocus());
		} finally {
			document.removeEventListener("focusin", onFocusIn);
			Reflect.deleteProperty(target, "focus");
		}
		await expect(focused).not.toContain("H2");
	},
};
