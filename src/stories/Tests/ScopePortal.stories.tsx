import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fireEvent, screen, userEvent, waitFor, within } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { ContextMenu } from "../../primitives/context-menu/ContextMenu.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { HoverCard } from "../../primitives/hover-card/HoverCard.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { createToaster } from "../../primitives/toast/toaster.ts";
import { ToastRegion } from "../../primitives/toast/ToastRegion.tsx";
import { Tooltip } from "../../primitives/tooltip/Tooltip.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { UIScope, useDensity } from "../../UIScope.tsx";
import { engine } from "../test-utils/engine.ts";
import { hoverTrigger } from "../test-utils/pointerModality.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/** `body` 아래에 그려지는 부품도 연 자리의 크기와 색을 따르는가. */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const root = document.documentElement;
const variable = (element: Element, name: string) => getComputedStyle(element).getPropertyValue(name);
const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

const toaster = createToaster();

const Palette = () => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Button onClick={() => setOpen(true)}>명령</Button>
			<CommandPalette isOpen={isOpen} onOpenChange={setOpen} shortcut={null}>
				<CommandItem id="x" onAction={() => {}}>
					명령 내용
				</CommandItem>
			</CommandPalette>
		</>
	);
};

const probe = <span data-testid="floating">내용</span>;

/** 떠 있는 부품 전부. 이름 → 여는 법. */
const FLOATING: Record<string, { node: ReactNode; open: () => Promise<unknown>; find: () => Promise<Element> }> = {
	Menu: {
		node: (
			<Menu trigger={<Button>메뉴</Button>}>
				<MenuItem>항목</MenuItem>
			</Menu>
		),
		open: () => click("메뉴"),
		find: () => screen.findByRole("menu"),
	},
	Select: {
		node: (
			<Select aria-label="선택">
				<SelectItem id="a">항목</SelectItem>
			</Select>
		),
		open: () => userEvent.click(screen.getByRole("button", { name: /선택/ })),
		find: () => screen.findByRole("listbox"),
	},
	Combobox: {
		node: (
			<Combobox aria-label="콤보">
				<ComboboxItem id="a">항목</ComboboxItem>
			</Combobox>
		),
		open: async () => {
			await userEvent.click(screen.getByRole("combobox"));
			await userEvent.keyboard("{ArrowDown}");
		},
		find: () => screen.findByRole("listbox"),
	},
	DatePicker: {
		node: <DatePicker aria-label="날짜" />,
		open: () => userEvent.click(screen.getByRole("button")),
		find: () => screen.findByRole("application"),
	},
	Dialog: {
		node: <Dialog trigger={<Button>대화상자</Button>}>{probe}</Dialog>,
		open: () => click("대화상자"),
		find: () => screen.findByTestId("floating"),
	},
	Drawer: {
		node: <Drawer trigger={<Button>서랍</Button>}>{probe}</Drawer>,
		open: () => click("서랍"),
		find: () => screen.findByTestId("floating"),
	},
	Popover: {
		node: (
			<Popover>
				<PopoverTrigger>
					<Button>팝오버</Button>
				</PopoverTrigger>
				<PopoverContent aria-label="팝오버">{probe}</PopoverContent>
			</Popover>
		),
		open: () => click("팝오버"),
		find: () => screen.findByTestId("floating"),
	},
	Tooltip: {
		node: (
			<Tooltip content={probe} delay={0}>
				<Button>툴팁</Button>
			</Tooltip>
		),
		open: () => hoverTrigger(screen.getByRole("button", { name: "툴팁" })),
		find: () => screen.findByTestId("floating"),
	},
	HoverCard: {
		node: (
			<HoverCard content={probe} delay={0}>
				<Button>카드</Button>
			</HoverCard>
		),
		open: () => hoverTrigger(screen.getByRole("button", { name: "카드" }).parentElement!),
		find: () => screen.findByTestId("floating"),
	},
	ContextMenu: {
		node: (
			<ContextMenu items={<MenuItem>항목</MenuItem>}>
				<p>우클릭 자리</p>
			</ContextMenu>
		),
		open: async () => fireEvent.contextMenu(screen.getByText("우클릭 자리")),
		find: () => screen.findByRole("menu"),
	},
	CommandPalette: { node: <Palette />, open: () => click("명령"), find: () => screen.findByText("명령 내용") },
	Toast: {
		node: <ToastRegion queue={toaster.queue} />,
		open: async () => toaster({ title: "알림 내용" }),
		find: () => screen.findByText("알림 내용"),
	},
};

const story = (name: string): Story => ({
	render: () => (
		<UIScope density="compact" theme="dark" vars={{ "--ui-accent": "#123456" }}>
			<div data-testid="inside">{FLOATING[name]!.node}</div>
		</UIScope>
	),
	play: async ({ canvas }) => {
		const { open, find } = FLOATING[name]!;
		await open();
		const floating = await find();
		// 접지 — 정말 영역 밖에 그려졌는가.
		await expect(canvas.getByTestId("inside").contains(floating)).toBe(false);
		await expect({
			height: variable(floating, "--ui-h"),
			accent: variable(floating, "--ui-accent"),
			scheme: getComputedStyle(floating).colorScheme,
			font: getComputedStyle(floating).fontFamily.split(",")[0]!.replaceAll('"', ""),
		}).toEqual({ height: "28px", accent: "#123456", scheme: "dark", font: "UI Hangul" });
		if (name === "Toast") toaster.clear();
		else await userEvent.keyboard("{Escape}");
	},
});

export const InMenu = story("Menu");
export const InSelect = story("Select");
export const InCombobox = story("Combobox");
export const InDatePicker = story("DatePicker");
export const InDialog = story("Dialog");
export const InDrawer = story("Drawer");
export const InPopover = story("Popover");
export const InTooltip = story("Tooltip");
export const InHoverCard = story("HoverCard");
export const InContextMenu = story("ContextMenu");
export const InCommandPalette = story("CommandPalette");
export const InToast = story("Toast");

/** 크기만 정한 영역이 `<html>` 의 사용자 테마를 끊지 않는다. */
export const UserThemeSurvivesDensityScope: Story = {
	render: () => (
		<UIScope density="compact">
			<Menu trigger={<Button>메뉴</Button>}>
				<MenuItem>항목</MenuItem>
			</Menu>
		</UIScope>
	),
	play: async () => {
		root.style.setProperty("--ui-accent", "#654321");
		try {
			await click("메뉴");
			const menu = await screen.findByRole("menu");
			await expect([variable(menu, "--ui-accent"), variable(menu, "--ui-h")]).toEqual(["#654321", "28px"]);
			await userEvent.keyboard("{Escape}");
		} finally {
			root.style.removeProperty("--ui-accent");
		}
	},
};

/** 겹친 영역 — 안쪽이 안 정한 것은 바깥 것을 따르고, 모드를 새로 정하면 바깥 색은 끊긴다. */
export const NestedScopes: Story = {
	render: () => (
		<UIScope theme="dark" vars={{ "--ui-accent": "#123456" }}>
			<UIScope density="compact">
				<Dialog trigger={<Button>안쪽 크기</Button>}>{probe}</Dialog>
			</UIScope>
			<UIScope theme="light">
				<Dialog trigger={<Button>안쪽 모드</Button>}>{probe}</Dialog>
			</UIScope>
		</UIScope>
	),
	play: async () => {
		await click("안쪽 크기");
		let floating = await screen.findByTestId("floating");
		await expect([variable(floating, "--ui-accent"), variable(floating, "--ui-h")]).toEqual(["#123456", "28px"]);
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByTestId("floating")).toBeNull());
		await click("안쪽 모드");
		floating = await screen.findByTestId("floating");
		await expect(getComputedStyle(floating).colorScheme).toBe("light");
		await expect(variable(floating, "--ui-accent")).not.toBe("#123456");
		await userEvent.keyboard("{Escape}");
	},
};

const ProviderDemo = () => {
	const [isOn, setOn] = useState(false);
	return (
		<>
			<button type="button" onClick={() => setOn(!isOn)}>
				전환
			</button>
			{isOn ? (
				<UIProvider density="compact" theme="dark">
					<span>안</span>
				</UIProvider>
			) : null}
		</>
	);
};

export const ProviderRestoresRoot: Story = {
	render: () => <ProviderDemo />,
	play: async ({ canvas }) => {
		const attributes = () => [root.getAttribute("data-ui-density"), root.getAttribute("data-ui-theme")];
		await expect(attributes()).toEqual(["regular", "light"]);
		await userEvent.click(canvas.getByRole("button"));
		await expect(attributes()).toEqual(["compact", "dark"]);
		// 요소를 만들지 않는다.
		await expect(canvas.getByText("안").parentElement).toBe(canvas.getByRole("button").parentElement);
		await userEvent.click(canvas.getByRole("button"));
		await expect(attributes()).toEqual(["regular", "light"]);
	},
};

const DensityReadout = ({ name }: { name: string }) => {
	const { density, height, heightSm } = useDensity();
	return <p data-testid={name}>{`${density} ${height} ${heightSm}`}</p>;
};

export const UseDensity: Story = {
	render: () => (
		<>
			<DensityReadout name="root" />
			<UIScope density="compact">
				<DensityReadout name="scope" />
			</UIScope>
			<UIScope density="compact" lock>
				<DensityReadout name="locked" />
			</UIScope>
		</>
	),
	play: async ({ canvas }) => {
		const read = () => ["root", "scope", "locked"].map((name) => canvas.getByTestId(name).textContent);
		await expect(read()).toEqual(["regular 36 32", "compact 28 24", "compact 28 24"]);
		const before = root.dataset["uiDensity"];
		try {
			root.dataset["uiDensity"] = "comfortable";
			await waitFor(() => expect(read()[0]).toBe("comfortable 44 40"));
		} finally {
			root.dataset["uiDensity"] = before;
		}
		const commands = await browserCommands();
		if (commands === null || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			await waitFor(() => expect(read()).toEqual(["comfortable 44 40", "comfortable 44 40", "compact 28 24"]));
			// CSS 도 같은 답을 낸다.
			const heights = ["root", "scope", "locked"].map((name) => variable(canvas.getByTestId(name), "--ui-h"));
			await expect(heights).toEqual(["44px", "44px", "28px"]);
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};

export const NavigateRoutesLinks: Story = {
	render: function Render() {
		const [path, setPath] = useState("");
		return (
			<UIProvider navigate={setPath}>
				<Menu trigger={<Button>이동</Button>}>
					<MenuItem href="/next">다음</MenuItem>
				</Menu>
				<output>{path}</output>
			</UIProvider>
		);
	},
	play: async ({ canvasElement }) => {
		await click("이동");
		await userEvent.click(await screen.findByRole("menuitem", { name: "다음" }));
		await waitFor(() => expect(within(canvasElement).getByRole("status")).toHaveTextContent("/next"));
	},
};

/** 겹친 `UIScope` 가 변수 몇 개만 바꿔도 메뉴는 바깥 것까지 함께 받는다. 화면 안에서는 상속으로 이미 그렇다. */
export const NestedVarsMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<UIScope vars={{ "--ui-card": "#111111", "--ui-accent": "#aa0000" }}>
			<UIScope vars={{ "--ui-accent": "#00aa00" }}>
				<Dialog title="겹침" trigger={<Button label="겹친 창 열기" />}>
					본문
				</Dialog>
			</UIScope>
		</UIScope>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "겹친 창 열기" }));
		const style = getComputedStyle(await screen.findByRole("dialog", { name: "겹침" }));
		await expect(["card", "accent"].map((name) => style.getPropertyValue(`--ui-${name}`))).toEqual([
			"#111111",
			"#00aa00",
		]);
	},
};
