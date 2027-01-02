import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, waitFor } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { settleMotion } from "../test-utils/motion.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 찾기 창의 `inputEnd` 에서 띄운 상자의 Escape. 한 번에 하나만, 위의 것부터 닫힌다. 찾던 글은 그대로다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const Subject = () => {
	const [isOpen, setOpen] = useState(true);
	return (
		<CommandPalette
			isOpen={isOpen}
			onOpenChange={setOpen}
			inputEnd={
				<>
					<Popover>
						<PopoverTrigger>
							<Button size="sm" label="필터" />
						</PopoverTrigger>
						<PopoverContent aria-label="필터 상자">
							<NativeSelect aria-label="채널">
								<option>모두</option>
							</NativeSelect>
							<Select aria-label="사람" placeholder="모두">
								<SelectItem id="a">하나</SelectItem>
							</Select>
							<DatePicker aria-label="날짜" />
							<TextInput aria-label="글" />
							<Button size="sm" label="초기화" />
						</PopoverContent>
					</Popover>
					<Menu trigger={<Button size="sm" label="정렬" />}>
						<MenuItem onAction={() => {}}>최신순</MenuItem>
					</Menu>
				</>
			}
		>
			<CommandItem id="a" onAction={() => {}}>
				문서 열기
			</CommandItem>
		</CommandPalette>
	);
};

const palette = () => screen.queryByRole("dialog", { name: "명령 팔레트" });
const box = () => screen.queryByRole("dialog", { name: "필터 상자" });

const start = async () => {
	const trusted = await trustedUserEvent();
	if (trusted === null) return null;
	const input = await screen.findByRole("textbox", { name: "명령 검색" });
	await settleMotion();
	await trusted.type(input, "문서");
	return { trusted, input };
};

/** 상자의 어디에 포커스가 있든 Escape 는 상자만 닫고, 포커스는 그 단추로 돌아온다. 한 번 더 누르면 찾기 창이 닫힌다. */
export const EscapeClosesOnlyThePopover: Story = {
	render: () => <Subject />,
	play: async () => {
		const started = await start();
		if (started === null) return;
		const { trusted, input } = started;
		const trigger = screen.getByRole("button", { name: "필터" });

		const places: (() => HTMLElement | null)[] = [
			() => null,
			() => screen.getByRole("combobox", { name: "채널" }),
			() => screen.getByRole("textbox", { name: "글" }),
			() => screen.getAllByRole("spinbutton")[0]!,
			() => screen.getByRole("button", { name: "초기화" }),
		];
		for (const place of places) {
			await trusted.click(trigger);
			await waitFor(() => expect(box()?.contains(document.activeElement)).toBe(true));
			await settleMotion();
			place()?.focus();
			await trusted.keyboard("{Escape}");
			await waitFor(() => expect(box(), String(place)).toBeNull());
			await expect(palette(), String(place)).not.toBeNull();
			await waitFor(() => expect(document.activeElement, String(place)).toBe(trigger));
			await expect(input).toHaveValue("문서");
		}
		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(palette()).toBeNull());
	},
};

/** 키보드로 열어도 같다. */
export const EscapeAfterKeyboard: Story = {
	render: () => <Subject />,
	play: async () => {
		const started = await start();
		if (started === null) return;
		const { trusted } = started;
		const trigger = screen.getByRole("button", { name: "필터" });
		trigger.focus();
		await trusted.keyboard("{Enter}");
		await waitFor(() => expect(box()?.contains(document.activeElement)).toBe(true));
		await settleMotion();
		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(box()).toBeNull());
		await expect(palette()).not.toBeNull();
		await waitFor(() => expect(document.activeElement).toBe(trigger));
	},
};

/** 상자 안에서 연 선택 목록, 상자, 찾기 창이 위에서부터 하나씩 닫힌다. */
export const EscapeOneAtATime: Story = {
	render: () => <Subject />,
	play: async () => {
		const started = await start();
		if (started === null) return;
		const { trusted } = started;
		await trusted.click(screen.getByRole("button", { name: "필터" }));
		await waitFor(() => expect(box()).not.toBeNull());
		await settleMotion();
		await trusted.click(screen.getByRole("button", { name: /사람/ }));
		await screen.findByRole("listbox");
		await settleMotion();

		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
		await expect(box()).not.toBeNull();
		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(box()).toBeNull());
		await expect(palette()).not.toBeNull();
		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(palette()).toBeNull());
	},
};

/** 빠르게 두 번 누르면 상자와 찾기 창이 차례로 닫힌다. 메뉴도 그렇다. */
export const EscapeTwiceQuickly: Story = {
	render: () => <Subject />,
	play: async () => {
		const started = await start();
		if (started === null) return;
		const { trusted } = started;
		await trusted.click(screen.getByRole("button", { name: "정렬" }));
		await screen.findByRole("menuitem", { name: "최신순" });
		await settleMotion();
		await trusted.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menuitem", { name: "최신순" })).toBeNull());
		await expect(palette()).not.toBeNull();

		await trusted.click(screen.getByRole("button", { name: "필터" }));
		await waitFor(() => expect(box()?.contains(document.activeElement)).toBe(true));
		await settleMotion();
		await trusted.keyboard("{Escape}{Escape}");
		await waitFor(() => expect(palette()).toBeNull());
		await expect(box()).toBeNull();
	},
};
