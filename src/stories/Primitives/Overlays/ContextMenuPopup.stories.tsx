import type { Meta, StoryObj } from "@storybook/react-vite";
import { type KeyboardEvent, type MouseEvent, useState } from "react";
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

const Files = (args: Partial<React.ComponentProps<typeof ContextMenuPopup>>) => {
	const [names, setNames] = useState(["회의록", "할 일", "읽을 것"]);
	const [renaming, setRenaming] = useState<string>();
	const [menu, setMenu] = useState<{ at: ContextMenuPoint; name: string } | null>(null);

	const open = (name: string) => (event: MouseEvent | KeyboardEvent) => {
		const at = contextMenuPoint(event);
		if (at) setMenu({ at, name });
	};

	return (
		<>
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
			<ContextMenuPopup {...args} at={menu?.at ?? null} onClose={() => setMenu(null)} label={menu?.name}>
				<MenuItem onAction={() => setRenaming(menu?.name)}>이름 바꾸기</MenuItem>
				<MenuSeparator />
				<MenuItem color="danger" onAction={() => removed(menu?.name)}>
					삭제
				</MenuItem>
			</ContextMenuPopup>
		</>
	);
};

const row = (name: string) => screen.getByRole("listitem", { name: `${name} 줄` });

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
			await waitFor(() => expect(screen.getByRole("menuitem", { name: "이름 바꾸기" })).toHaveFocus());

			const { right, bottom } = moved.getBoundingClientRect();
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
