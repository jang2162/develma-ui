import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useState } from "react";
import {
	Button as AriaButton,
	Dialog as AriaDialog,
	DialogTrigger,
	Modal as AriaModal,
	ModalOverlay as AriaModalOverlay,
} from "react-aria-components";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { ContextMenuPopup } from "../../primitives/context-menu/ContextMenuPopup.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 메뉴와 창이 떠 있는 동안 바깥을 `inert` 가 아니라 `aria-hidden` 으로 가린다. `inert` 는 그 아래 모든 요소의 스타일을 다시 계산하게 한다.
 *
 * `inert` 가 맡던 것(누르기, 포커스, 낭독기)이 그대로인지, 닫으면 흔적이 없는지 함께 잰다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const outsidePressed = fn();

/** `aria-hidden` 이 원래 있던 앱의 요소. 닫은 뒤에도 남아야 한다. */
const useHiddenSibling = () =>
	useState(() => {
		const element = document.createElement("div");
		element.dataset.testid = "hidden-sibling";
		element.setAttribute("aria-hidden", "true");
		return element;
	})[0];

const Everything = () => {
	const [open, setOpen] = useState<string | null>(null);
	const on = (name: string) => ({
		isOpen: open === name,
		onOpenChange: (next: boolean) => setOpen(next ? name : null),
	});
	return (
		<div data-testid="app" className="flex w-96 flex-wrap gap-2">
			<Button label="바깥" onClick={outsidePressed} />
			<Menu trigger={<Button label="메뉴" />}>
				<MenuItem>하나</MenuItem>
			</Menu>
			<Button label="좌표 메뉴" onClick={() => setOpen("좌표 메뉴")} />
			<ContextMenuPopup at={open === "좌표 메뉴" ? { x: 200, y: 200 } : null} onClose={() => setOpen(null)}>
				<MenuItem>하나</MenuItem>
			</ContextMenuPopup>
			<Popover>
				<PopoverTrigger>
					<Button label="상자" />
				</PopoverTrigger>
				<PopoverContent aria-label="상자">글</PopoverContent>
			</Popover>
			<Select aria-label="고르기" defaultSelectedKey="a">
				<SelectItem id="a">가</SelectItem>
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

const app = () => screen.getByTestId("app");
/** 앱이 든, `body` 의 직계 자식 */
const root = () => {
	let element = app() as HTMLElement;
	while (element.parentElement !== document.body) element = element.parentElement!;
	return element;
};
const isClean = () => {
	expect(root()).not.toHaveAttribute("aria-hidden");
	expect(document.querySelector("body > [inert]")).toBeNull();
	expect([...document.body.children].filter((element) => Object.hasOwn(element, "inert"))).toHaveLength(0);
};

/** 모든 상자가 바깥에 `inert` 를 안 걸고, 닫으면 흔적이 없다. */
export const EveryOverlay: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const canvas = within(canvasElement);
		const openers = [
			...["메뉴", "좌표 메뉴", "상자", "창", "서랍", "명령"].map((name) => canvas.getByRole("button", { name })),
			canvas.getByRole("button", { name: /고르기/ }),
			within(canvas.getByRole("group", { name: "날짜" })).getByRole("button"),
		];
		for (const opener of openers) {
			const name = opener.textContent || "날짜";
			await user.click(opener);
			await waitFor(() => expect(root(), name).toHaveAttribute("aria-hidden", "true"));
			await expect(root().hasAttribute("inert"), name).toBe(false);
			await user.keyboard("{Escape}");
			await waitFor(isClean);
			await waitFor(() => expect(opener).toHaveFocus());
		}
	},
};

/** 바깥을 누르면 닫히기만 하고, 코드로 바깥에 포커스를 줘도 상자 안에 남는다. */
export const OutsideStaysBlocked: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const canvas = within(canvasElement);
		const outside = canvas.getByRole("button", { name: "바깥" });
		const { left, top } = outside.getBoundingClientRect();
		await user.click(canvas.getByRole("button", { name: "창" }));
		const dialog = await screen.findByRole("dialog");
		await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
		outside.focus();
		await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
		await user.keyboard("{Tab}{Tab}{Tab}");
		await expect(dialog).toContainElement(document.activeElement as HTMLElement);
		await user.keyboard("{Escape}");
		await waitFor(isClean);

		await user.click(canvas.getByRole("button", { name: "메뉴" }));
		await screen.findByRole("menu");
		await user.click(document.documentElement, { position: { x: left + 5, y: top + 5 } });
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await waitFor(isClean);
		await expect(outsidePressed).not.toHaveBeenCalled();
		await user.click(outside);
		await expect(outsidePressed).toHaveBeenCalledTimes(1);
	},
};

const RowInDialog = () => {
	const [rows, setRows] = useState(["가", "나"]);
	return (
		<Dialog title="목록" trigger={<Button label="목록 열기" />}>
			{rows.map((row) => (
				<Menu key={row} trigger={<Button label={`${row} 메뉴`} />}>
					<MenuItem onAction={() => setRows(rows.filter((each) => each !== row))}>지우기</MenuItem>
				</Menu>
			))}
		</Dialog>
	);
};

/** 창 안에서 메뉴로 그 메뉴의 줄을 지운다. react-aria 는 사라진 단추 대신 창을 연 바깥의 단추로 포커스를 보낸다. */
export const FocusNeverGoesBehind: Story = {
	render: () => <RowInDialog />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const opener = screen.getByRole("button", { name: "목록 열기" });
		await user.click(opener);
		const dialog = await screen.findByRole("dialog");
		await user.click(within(dialog).getByRole("button", { name: "가 메뉴" }));
		await user.click(await screen.findByRole("menuitem", { name: "지우기" }));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await new Promise((resolve) => setTimeout(resolve, 200));
		await expect(opener).not.toHaveFocus();
		await user.keyboard("{Escape}");
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
		await waitFor(() => expect(opener).toHaveFocus());
	},
};

const Nested = () => {
	const sibling = useHiddenSibling();
	return (
		<StrictMode>
			<div data-testid="app" ref={() => (document.body.append(sibling), () => sibling.remove())}>
				<Dialog title="창" trigger={<Button label="창" />}>
					<Menu trigger={<Button label="안의 메뉴" />}>
						<MenuItem>하나</MenuItem>
					</Menu>
				</Dialog>
				{/* 앱이 react-aria 로 직접 만든 창은 `inert` 를 건다. 그 위에 우리 메뉴를 띄워도 풀 때 어긋나면 안 된다. */}
				<DialogTrigger>
					<AriaButton>앱의 창</AriaButton>
					<AriaModalOverlay>
						<AriaModal>
							<AriaDialog aria-label="앱의 창">
								<Menu trigger={<Button label="안의 메뉴" />}>
									<MenuItem>하나</MenuItem>
								</Menu>
								<TextInput aria-label="칸" />
							</AriaDialog>
						</AriaModal>
					</AriaModalOverlay>
				</DialogTrigger>
			</div>
		</StrictMode>
	);
};

/** 창 위의 메뉴, 앱이 직접 만든 창 위의 메뉴. 앱이 `aria-hidden` 을 준 요소는 그대로다. */
export const NestedAndForeign: Story = {
	render: () => <Nested />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const sibling = screen.getByTestId("hidden-sibling");
		for (const [name, isOurs] of [
			["창", true],
			["앱의 창", false],
		] as const) {
			await user.click(screen.getByRole("button", { name }));
			const dialog = await screen.findByRole("dialog", { name });
			await waitFor(() => expect(root().inert).toBe(true));
			await expect(root().hasAttribute("inert")).toBe(!isOurs);
			await user.click(within(dialog).getByRole("button", { name: "안의 메뉴" }));
			await screen.findByRole("menu");
			await expect(root().inert).toBe(true);
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			await expect(root().inert).toBe(true);
			await waitFor(() => expect(within(dialog).getByRole("button", { name: "안의 메뉴" })).toHaveFocus());
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
			await waitFor(isClean);
			await expect(sibling).toHaveAttribute("aria-hidden", "true");
		}
	},
};
