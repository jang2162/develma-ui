import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/** 떠 있는 툴팁과 한글 조합이 Escape 를 어떻게 하는지. */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const onKey = fn<(key: string) => void>();

const DialogWithTooltip = () => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Button label="열기" onClick={() => setOpen(true)} />
			<Dialog title="창" isOpen={isOpen} onOpenChange={setOpen}>
				<IconButton label="도구" icon={<StoryIcon name="settings" />} />
			</Dialog>
		</>
	);
};

export const TooltipLetsDialogClose: Story = {
	render: () => <DialogWithTooltip />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog");
		const tool = within(dialog).getByRole("button", { name: "도구" });
		for (let step = 0; step < 4 && document.activeElement !== tool; step += 1) await user.keyboard("{Tab}");
		await expect(tool).toHaveFocus();
		await waitFor(() => expect(screen.getByRole("tooltip")).toBeVisible(), { timeout: 5_000 });
		await user.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog"), "한 번에 닫히지 않았다").toBeNull(), { timeout: 5_000 });
	},
};

/** 창이 없는 화면에서도 툴팁은 닫히고, 앱의 단축키가 같은 키를 받는다. */
export const TooltipLetsAppHear: Story = {
	render: () => (
		<div role="presentation" onKeyDown={(event) => onKey(event.key)}>
			<IconButton label="도구" icon={<StoryIcon name="settings" />} />
		</div>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		onKey.mockClear();
		for (let step = 0; step < 4 && document.activeElement?.tagName !== "BUTTON"; step += 1)
			await user.keyboard("{Tab}");
		await waitFor(() => expect(screen.getByRole("tooltip")).toBeVisible(), { timeout: 5_000 });
		onKey.mockClear();
		await user.keyboard("{Escape}");
		await expect(onKey.mock.calls).toEqual([["Escape"]]);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
	},
};

const press = (target: Element, init: KeyboardEventInit & { keyCode?: number }) =>
	target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init }));

/** Safari 는 조합이 끝났다고 먼저 알리고 그 키를 보낸다. 남는 표시는 `keyCode` 229 다. */
export const ComposingEscapeKeepsBox: Story = {
	render: () => (
		<>
			<Dialog title="창" trigger={<Button label="창 열기" />}>
				<TextInput aria-label="이름" onKeyDown={(event) => onKey(event.key)} />
			</Dialog>
			<Popover>
				<PopoverTrigger>
					<Button label="상자 열기" />
				</PopoverTrigger>
				<PopoverContent aria-label="상자">
					<TextInput aria-label="이름" onKeyDown={(event) => onKey(event.key)} />
				</PopoverContent>
			</Popover>
		</>
	),
	play: async () => {
		for (const name of ["창 열기", "상자 열기"]) {
			screen.getByRole("button", { name }).click();
			const input = within(await screen.findByRole("dialog")).getByRole("textbox", { name: "이름" });
			input.focus();
			for (const composing of [{ keyCode: 229 }, { isComposing: true }]) {
				onKey.mockClear();
				press(input, composing);
				await expect(onKey.mock.calls, "앱의 처리기가 못 받았다").toEqual([["Escape"]]);
				// 닫히는 움직임이 끝날 때까지 기다린다. 도는 동안은 아직 보인다.
				await new Promise((resolve) => setTimeout(resolve, 500));
				await waitFor(() => expect(screen.getByRole("dialog"), `${name}: 조합을 취소하는 키에 닫혔다`).toBeVisible());
			}
			press(input, { keyCode: 27 });
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		}
	},
};
