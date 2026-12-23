import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { DENSITIES } from "../../theme/density.ts";
import { UIScope } from "../../UIScope.tsx";
import { boxOf } from "../test-utils/densityRows.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { TRANSPARENT, uiColor } from "../test-utils/uiColor.ts";

/** 메뉴, 선택 목록, 자동 완성, 명령 팔레트의 항목이 같은 모양인가(메뉴와 선택 목록의 항목). */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const Palette = () => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Button onClick={() => setOpen(true)}>명령</Button>
			<CommandPalette isOpen={isOpen} onOpenChange={setOpen} shortcut={null}>
				<CommandItem id="a" onAction={() => {}}>
					항목
				</CommandItem>
				<CommandItem id="b" onAction={() => {}} isDisabled>
					막힘
				</CommandItem>
			</CommandPalette>
		</>
	);
};

const CONSUMERS: { name: string; role: string; node: ReactNode; open: () => Promise<unknown> }[] = [
	{
		name: "Select",
		role: "option",
		node: (
			<Select aria-label="선택">
				<SelectItem id="a">항목</SelectItem>
				<SelectItem id="b" isDisabled>
					막힘
				</SelectItem>
			</Select>
		),
		open: () => userEvent.click(screen.getByRole("button", { name: /선택/ })),
	},
	{
		name: "Menu",
		role: "menuitem",
		node: (
			<Menu trigger={<Button>메뉴</Button>}>
				<MenuItem>항목</MenuItem>
				<MenuItem isDisabled>막힘</MenuItem>
			</Menu>
		),
		open: () => userEvent.click(screen.getByRole("button", { name: "메뉴" })),
	},
	{
		name: "Combobox",
		role: "option",
		node: (
			<Combobox aria-label="콤보">
				<ComboboxItem id="a">항목</ComboboxItem>
				<ComboboxItem id="b" isDisabled>
					막힘
				</ComboboxItem>
			</Combobox>
		),
		open: async () => {
			const input = screen.getByRole("combobox", { name: "콤보" });
			await userEvent.click(input);
			await waitFor(() => expect(input).toHaveFocus());
			await userEvent.keyboard("{ArrowDown}");
		},
	},
	{
		name: "CommandPalette",
		role: "menuitem",
		node: <Palette />,
		open: () => userEvent.click(screen.getByRole("button", { name: "명령" })),
	},
];

const sharedLook = (index: 0 | 1 | 2): Story => {
	const density = DENSITIES[index]!;
	return {
		render: () => (
			<UIScope density={density} className="flex flex-col items-start gap-2">
				{CONSUMERS.map(({ name, node }) => (
					<div key={name}>{node}</div>
				))}
			</UIScope>
		),
		play: async () => {
			for (const { name, role, open } of CONSUMERS) {
				await open();
				const item = await screen.findByRole(role, { name: "항목" });
				const off = screen.getByRole(role, { name: "막힘" });
				// 대화상자는 커지며 나타난다. 다 커진 뒤에 잰다.
				await settleTransitions(document.body, { subtree: true });
				// 높이/글자/왼쪽 여백/모서리. 바깥 테두리가 없다.
				await expect([name, boxOf(item)]).toEqual([
					name,
					["24px/13px/8px/3px", "32px/14px/12px/4px", "40px/16px/16px/6px"][index],
				]);
				await expect([name, getComputedStyle(off).color, getComputedStyle(off).opacity]).toEqual([
					name,
					uiColor("disabled-fg"),
					"1",
				]);
				// 올린 항목은 바탕을 갈지 않고 위에 겹친다.
				await userEvent.hover(item);
				const style = getComputedStyle(item);
				await expect([name, style.backgroundColor, style.backgroundImage !== "none"]).toEqual([
					name,
					TRANSPARENT,
					true,
				]);
				await userEvent.keyboard("{Escape}");
				await waitFor(() => expect(screen.queryByRole(role)).toBeNull());
			}
		},
	};
};

export const Compact = sharedLook(0);
export const Regular = sharedLook(1);
export const Comfortable = sharedLook(2);
