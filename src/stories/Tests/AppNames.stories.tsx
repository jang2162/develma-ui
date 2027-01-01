import { CalendarDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { expect } from "storybook/test";

import * as ui from "../../index.ts";
import { settleMotion } from "../test-utils/motion.ts";

/**
 * 앱이 준 `aria-label` 이 화면에 닿는다. 안 닿는 부품은 까닭과 함께 `NOT_NAMED` 에 적는다. 까닭은 사람이 적은 것이고 재지 않는다.
 *
 * JSX 는 하이픈이 든 속성을 타입으로 검사하지 않는다. 부품이 버려도 앱의 `tsc` 는 말이 없고, 이름 없는 폼이나 목록이 그대로 나간다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const NAME = "앱이 준 이름";
const named = { "aria-label": NAME };
const nothing = () => {};

const CASES: Record<string, () => ReactNode> = {
	Alert: () => <ui.Alert {...named}>가</ui.Alert>,
	Anchor: () => (
		<ui.Anchor {...named}>
			<ui.AnchorItem id="a">가</ui.AnchorItem>
		</ui.Anchor>
	),
	AppHeader: () => <ui.AppHeader {...named}>가</ui.AppHeader>,
	ApprovalRequest: () => <ui.ApprovalRequest title="가" {...named} />,
	AspectRatio: () => (
		<ui.AspectRatio ratio="1 / 1" {...named}>
			가
		</ui.AspectRatio>
	),
	Banner: () => <ui.Banner {...named}>가</ui.Banner>,
	Box: () => <ui.Box {...named}>가</ui.Box>,
	Breadcrumb: () => (
		<ui.Breadcrumb {...named}>
			<ui.BreadcrumbItem href="#a">가</ui.BreadcrumbItem>
		</ui.Breadcrumb>
	),
	Button: () => <ui.Button label="가" {...named} />,
	Card: () => <ui.Card {...named}>가</ui.Card>,
	Checkbox: () => <ui.Checkbox {...named} />,
	CheckboxGroup: () => (
		<ui.CheckboxGroup {...named}>
			<ui.Checkbox value="a">가</ui.Checkbox>
		</ui.CheckboxGroup>
	),
	Chip: () => (
		<ui.Chip onPress={nothing} {...named}>
			가
		</ui.Chip>
	),
	ChoiceGroup: () => (
		<ui.ChoiceGroup {...named}>
			<ui.Choice value="a">가</ui.Choice>
		</ui.ChoiceGroup>
	),
	CodeBlock: () => <ui.CodeBlock {...named}>가</ui.CodeBlock>,
	ColorPicker: () => <ui.ColorPicker {...named} />,
	Combobox: () => (
		<ui.Combobox {...named}>
			<ui.ComboboxItem id="a">가</ui.ComboboxItem>
		</ui.Combobox>
	),
	CommandPalette: () => (
		<ui.CommandPalette isOpen onOpenChange={nothing} shortcut={null} {...named}>
			<ui.CommandItem onAction={nothing}>가</ui.CommandItem>
		</ui.CommandPalette>
	),
	ControlGroup: () => (
		<ui.ControlGroup {...named}>
			<ui.Button label="가" />
		</ui.ControlGroup>
	),
	CopyButton: () => <ui.CopyButton value="a" {...named} />,
	CopyField: () => <ui.CopyField value="a" {...named} />,
	DatePicker: () => <ui.DatePicker defaultValue={new CalendarDate(2026, 1, 1)} {...named} />,
	DescriptionList: () => (
		<ui.DescriptionList {...named}>
			<ui.DescriptionItem term="가">나</ui.DescriptionItem>
		</ui.DescriptionList>
	),
	Dialog: () => (
		<ui.Dialog isOpen onOpenChange={nothing} {...named}>
			가
		</ui.Dialog>
	),
	DiffView: () => <ui.DiffView rows={[{ kind: "added", text: "a" }]} {...named} />,
	Drawer: () => (
		<ui.Drawer isOpen onOpenChange={nothing} {...named}>
			가
		</ui.Drawer>
	),
	Form: () => <ui.Form {...named}>가</ui.Form>,
	Grid: () => <ui.Grid {...named}>가</ui.Grid>,
	Heading: () => (
		<ui.Heading level={2} {...named}>
			가
		</ui.Heading>
	),
	Link: () => (
		<ui.Link href="#a" {...named}>
			가
		</ui.Link>
	),
	List: () => (
		<ui.List {...named}>
			<ui.ListItem title="가" />
		</ui.List>
	),
	ListItem: () => (
		<ui.List>
			<ui.ListItem title="가" onClick={nothing} {...named} />
		</ui.List>
	),
	Meter: () => <ui.Meter value={3} {...named} />,
	NativeSelect: () => (
		<ui.NativeSelect {...named}>
			<option>가</option>
		</ui.NativeSelect>
	),
	NavBar: () => (
		<ui.NavBar {...named}>
			<ui.NavBarItem href="#a">가</ui.NavBarItem>
		</ui.NavBar>
	),
	NumberInput: () => <ui.NumberInput {...named} />,
	PageHeader: () => <ui.PageHeader title="가" {...named} />,
	Pagination: () => <ui.Pagination page={1} count={3} onChange={nothing} {...named} />,
	PasswordInput: () => <ui.PasswordInput {...named} />,
	PinInput: () => <ui.PinInput length={2} {...named} />,
	PopoverContent: () => (
		<ui.Popover defaultOpen>
			<ui.PopoverTrigger>
				<ui.Button label="가" />
			</ui.PopoverTrigger>
			<ui.PopoverContent {...named}>나</ui.PopoverContent>
		</ui.Popover>
	),
	Progress: () => <ui.Progress value={3} {...named} />,
	RadioGroup: () => (
		<ui.RadioGroup {...named}>
			<ui.Radio value="a">가</ui.Radio>
		</ui.RadioGroup>
	),
	Result: () => <ui.Result status="success" title="가" {...named} />,
	SearchInput: () => <ui.SearchInput {...named} />,
	SegmentedControl: () => (
		<ui.SegmentedControl {...named}>
			<ui.Segment value="a">가</ui.Segment>
		</ui.SegmentedControl>
	),
	Select: () => (
		<ui.Select {...named}>
			<ui.SelectItem id="a">가</ui.SelectItem>
		</ui.Select>
	),
	ShortcutInput: () => <ui.ShortcutInput value="Ctrl+," onChange={nothing} {...named} />,
	Sidebar: () => <ui.Sidebar {...named}>가</ui.Sidebar>,
	SidebarNav: () => (
		<ui.Sidebar>
			<ui.SidebarNav {...named}>
				<ui.SidebarItem href="#a">가</ui.SidebarItem>
			</ui.SidebarNav>
		</ui.Sidebar>
	),
	Skeleton: () => <ui.Skeleton {...named} />,
	Slider: () => <ui.Slider {...named} />,
	Stack: () => <ui.Stack {...named}>가</ui.Stack>,
	Stat: () => <ui.Stat label="가" value="1" {...named} />,
	Steps: () => (
		<ui.Steps current={0} {...named}>
			<ui.Step>가</ui.Step>
		</ui.Steps>
	),
	Switch: () => <ui.Switch {...named} />,
	Table: () => (
		<ui.Table {...named}>
			<ui.TableHeader>
				<ui.Column isRowHeader>가</ui.Column>
			</ui.TableHeader>
			<ui.TableBody>
				<ui.Row id="a">
					<ui.Cell>나</ui.Cell>
				</ui.Row>
			</ui.TableBody>
		</ui.Table>
	),
	TabList: () => (
		<ui.Tabs>
			<ui.TabList {...named}>
				<ui.Tab id="a">가</ui.Tab>
			</ui.TabList>
		</ui.Tabs>
	),
	TagInput: () => <ui.TagInput defaultValue={["가"]} {...named} />,
	Text: () => <ui.Text {...named}>가</ui.Text>,
	TextInput: () => <ui.TextInput {...named} />,
	Textarea: () => <ui.Textarea {...named} />,
	TimeInput: () => <ui.TimeInput {...named} />,
	Timeline: () => (
		<ui.Timeline {...named}>
			<ui.TimelineItem title="가" />
		</ui.Timeline>
	),
	Tree: () => (
		<ui.Tree {...named}>
			<ui.TreeItem id="a" title="가" />
		</ui.Tree>
	),
};

/** `aria-label` 을 받지 않는 부품과 까닭 */
const NOT_NAMED: [reason: string, parts: string[]][] = [
	["보이는 글이 곧 이름이라 다른 이름을 막는다", ["FAB", "ToggleButton"]],
	[
		"`label` 이나 `title` 로 받는다",
		[
			"AccordionItem",
			"Avatar",
			"AvatarGroup",
			"BadgeWrapper",
			"ConfirmDialog",
			"ContextMenuPopup",
			"DocTabList",
			"EditableText",
			"EmptyState",
			"Field",
			"FileUpload",
			"IconButton",
			"ReorderList",
			"ResizeHandle",
			"SettingsGroup",
			"SettingsRow",
			"SidebarGroup",
			"SidebarSection",
			"Spinner",
			"SplitButton",
			"StatusBar",
			"SystemIcon",
			"Icon",
			"ToastRegion",
			"Toolbar",
			"ToolbarGroup",
			"TreeExpandButton",
			"VirtualList",
			"ModalShell",
		],
	],
	[
		"역할이 없는 묶음이라 이름이 읽히지 않는다",
		["Accordion", "CardBody", "CardFooter", "CardHeader", "Container", "ControlGroupAddon", "Divider", "InputBox"],
	],
	[
		"글이나 그림이 곧 이름이다",
		[
			"AnchorItem",
			"Badge",
			"BreadcrumbItem",
			"CardMedia",
			"Cell",
			"Choice",
			"Code",
			"Column",
			"ComboboxItem",
			"CommandItem",
			"DescriptionItem",
			"Kbd",
			"MenuItem",
			"NavBarItem",
			"Radio",
			"RelativeTime",
			"Row",
			"Segment",
			"SelectItem",
			"SidebarItem",
			"StatusBarButton",
			"StatusBarItem",
			"StatusDot",
			"Step",
			"Tab",
			"TabPanel",
			"TimelineItem",
			"TreeItem",
		],
	],
	[
		"다른 부품에 붙거나 그것을 담기만 한다",
		[
			"CommandSection",
			"ContextMenu",
			"FileTrigger",
			"HoverCard",
			"Menu",
			"MenuSection",
			"MenuSeparator",
			"Popover",
			"PopoverTrigger",
			"SidebarFooter",
			"SidebarHeader",
			"Spacer",
			"TableBody",
			"TableHeader",
			"Tabs",
			"Tooltip",
			"UIConfigProvider",
			"UIProvider",
			"UIScope",
		],
	],
];

let show: (name: string) => void;

const One = () => {
	const [name, setName] = useState("");
	show = setName;
	return <div key={name}>{CASES[name]?.()}</div>;
};

export const NameReachesTheScreen: Story = {
	render: () => <One />,
	play: async () => {
		const lost: string[] = [];
		for (const name of Object.keys(CASES)) {
			flushSync(() => show(name));
			await settleMotion();
			if (document.querySelector(`[aria-label*="${NAME}"]`) === null) lost.push(name);
		}
		flushSync(() => show(""));
		await expect(lost).toEqual([]);
	},
};

/** 새 부품이 이 목록에서 빠지지 않는다. */
export const EveryPartIsListed: Story = {
	render: () => <p>이름만 대조한다.</p>,
	play: async () => {
		const known = new Set([...Object.keys(CASES), ...NOT_NAMED.flatMap(([, parts]) => parts)]);
		const parts = Object.keys(ui).filter(
			(name) => /^[A-Z]/.test(name) && !/^[A-Z_0-9]{4,}$/.test(name) && !name.endsWith("Context"),
		);
		await expect(parts.filter((name) => !known.has(name))).toEqual([]);
		await expect([...known].filter((name) => !parts.includes(name))).toEqual([]);
	},
};

/** 폼 하나에 준 이름과 id 는 `<form>` 의 것이다. 폼의 일(보내기 막기, 검사)은 그대로다. */
export const FormTakesItsName: Story = {
	render: () => (
		<>
			<h2 id="comment-title">댓글 쓰기</h2>
			<ui.Form id="comment" aria-labelledby="comment-title" data-kind="comment">
				<ui.TextInput aria-label="댓글" />
			</ui.Form>
			<ui.Form aria-label="검색">
				<ui.TextInput aria-label="검색어" />
			</ui.Form>
		</>
	),
	play: async ({ canvas }) => {
		const form = canvas.getByRole("form", { name: "댓글 쓰기" });
		await expect(form).toHaveAttribute("id", "comment");
		await expect(form).toHaveAttribute("data-kind", "comment");
		await expect(canvas.getByRole("form", { name: "검색" }).tagName).toBe("FORM");
	},
};
