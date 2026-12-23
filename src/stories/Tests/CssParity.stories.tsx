import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, waitFor } from "storybook/test";

import classDocs from "../../../docs/manual/css-classes.md?raw";
import { AppHeader } from "../../components/app-header/AppHeader.tsx";
import { DescriptionItem } from "../../components/description-list/DescriptionItem.tsx";
import { DescriptionList } from "../../components/description-list/DescriptionList.tsx";
import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { SettingsGroup } from "../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav, SidebarSection } from "../../components/sidebar/SidebarNav.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Field } from "../../form/Field.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Chip } from "../../primitives/badge/Chip.tsx";
import { Banner } from "../../primitives/banner/Banner.tsx";
import { Breadcrumb, BreadcrumbItem } from "../../primitives/breadcrumb/Breadcrumb.tsx";
import { DANGER_CONFIRM } from "../../primitives/button.styles.ts";
import { Button, type ButtonProps } from "../../primitives/Button.tsx";
import { Card, CardBody, CardFooter, CardHeader } from "../../primitives/card/Card.tsx";
import { Icon } from "../../primitives/Icon.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Meter } from "../../primitives/meter/Meter.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { createToaster } from "../../primitives/toast/toaster.ts";
import { ToastRegion } from "../../primitives/toast/ToastRegion.tsx";
import { Code } from "../../primitives/typography/Code.tsx";
import { CodeBlock } from "../../primitives/typography/CodeBlock.tsx";
import { Heading } from "../../primitives/typography/Heading.tsx";
import { Kbd } from "../../primitives/typography/Kbd.tsx";
import { Link } from "../../primitives/typography/Link.tsx";
import { renderClassDocs } from "../test-utils/classDocs.ts";
import { contrastRatio, toPaintedSrgb } from "../test-utils/colorMetrics.ts";
import { classNames, CSS_NAMES, CssSample, RECIPES } from "../test-utils/CssSamples.tsx";
import { plainValue } from "../test-utils/engine.ts";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 순수 CSS 판(`.ui-*`)과 React 판이 같은 모양인가.
 *
 * 둘을 나란히 그려 **계산된 스타일 전부**를 견준다. 다른 것이 있으면 여기 적힌 이유가 있어야 한다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

/** 앱의 옛 CSS 를 흉내 낸 것. */
const LEGACY_LAYER = `@layer legacy {
	button, input, select, textarea { font: 700 21px serif; background: red; border: 3px dashed lime; border-radius: 17px;
		padding: 9px 31px; margin: 5px; text-transform: uppercase; min-height: 52px; }
	h1, h2, p, label, legend { margin: 13px; font: 900 33px serif; }
	ul, ol, dl, dd { margin: 13px; padding: 41px; }
	ul, ol { list-style: square; }
	table, th, td { border: 3px solid red; padding: 19px; background: red; }
	a { color: blue; text-decoration: underline; }
}`;

/** 견줄 요소 하나: CSS 판의 선택자, React 판의 선택자, 달라도 되는 속성. */
type Pair = [css: string, react: string, except?: readonly string[]];

type Case = { name: string; css: string; react: ReactNode; pairs: Pair[] };

/** 어느 부품에서나 다른 속성과 그 이유. 여기 없는 차이는 실패다. */
const EVERYWHERE = new Set([
	// 상자의 크기에서 따라 나온다.
	"perspective-origin",
	"transform-origin",
	// react-aria 가 누름을 재려고 단다. 브라우저가 누름을 처리하는 네이티브 요소에는 필요 없다.
	"touch-action",
	// 태그마다 브라우저 기본값이 다르다(`button` 과 `div`, `input` 과 `span`). 우리 모양에는 영향이 없다.
	"unicode-bidi",
	"appearance",
	// 부모가 flex 인지에 따라 같은 `auto` 가 다르게 적힌다.
	"min-width",
	"min-height",
	"min-inline-size",
	"min-block-size",
	// Firefox 가 태그마다 달리 주는 것. `vertical-align` 은 따로 견준다.
	"text-rendering",
	"break-inside",
	"alignment-baseline",
]);

/** 왼쪽에서 읽는 글이라 둘은 같다. `li` 안의 `start` 를 Firefox 와 WebKit 은 `left` 로 적는다. */
const sameText = (name: string, value: string) => (name === "text-align" && value === "left" ? "start" : value);

const readStyle = (element: Element, pseudo?: "::before" | "::after") => {
	const style = getComputedStyle(element, pseudo);
	if (pseudo !== undefined && style.content === "none") return {};
	return Object.fromEntries(
		[...style]
			.filter((name) => !EVERYWHERE.has(name) && !name.startsWith("--"))
			.map((name) => [`${pseudo ?? ""} ${name}`.trim(), sameText(name, plainValue(style.getPropertyValue(name)))]),
	);
};

const readAll = (element: Element) => ({
	...readStyle(element),
	...readStyle(element, "::before"),
	...readStyle(element, "::after"),
});

/**
 * 두 값이 같은가. **글자 폭으로 정해지는 너비만** 1px 미만의 차이를 봐준다. Linux 의 Firefox 는 글자를 픽셀에 맞춰 놓아서,
 * 같은 글자라도 한 요소에 든 것과 `<span>` 에 든 것의 폭이 0.25–0.5px 갈린다. 높이와 나머지는 똑같아야 한다.
 */
const sameValue = (name: string, left: string | undefined, right: string | undefined) => {
	if (left === right) return true;
	if (name !== "width" && name !== "inline-size") return false;
	return Math.abs(Number.parseFloat(left ?? "") - Number.parseFloat(right ?? "")) < 1;
};

const differences = (css: Element, react: Element, except: readonly string[] = []) => {
	const left = readAll(css);
	const right = readAll(react);
	return [...new Set([...Object.keys(left), ...Object.keys(right)])]
		.filter((name) => !sameValue(name, left[name], right[name]) && !except.includes(name))
		.map((name) => `${name}: css=${left[name]} react=${right[name]}`);
};

const SIZE = ["width", "inline-size", "height", "block-size"] as const;
const WIDTH = ["width", "inline-size"] as const;

/**
 * React 판은 껍데기와 입력이 따로고 CSS 판은 입력 하나다. 겉에서 보이는 높이, 색, 테두리, 글자만 같으면 된다.
 * 안쪽 여백은 `InputElementPadding` 이 따로 잰다.
 */
const ONE_ELEMENT_INPUT = [
	...WIDTH,
	"display",
	"position",
	"top",
	"right",
	"bottom",
	"left",
	"cursor",
	"max-width",
	"max-inline-size",
	"resize",
	"inset-block-start",
	"inset-block-end",
	"inset-inline-start",
	"inset-inline-end",
	"align-items",
	"overflow-x",
	"overflow-y",
	"overflow-block",
	"overflow-inline",
	"overflow-clip-margin",
	"padding-left",
	"padding-right",
	"padding-top",
	"padding-bottom",
	"padding-inline-start",
	"padding-inline-end",
	"padding-block-start",
	"padding-block-end",
	"white-space-collapse",
	"overflow-wrap",
	"-webkit-rtl-ordering",
	"user-select",
	"-webkit-user-select",
];

/** `button` 은 글을 가운데에 두지만 react-aria 의 탭은 `div` 다. 칸이 글에 딱 맞아 보이는 것은 같다. 세로에서는 목록 폭이 다르다. */
const TAB_TAG = ["text-align", ...WIDTH];

const BUTTONS: Case[] = [
	["", {}],
	["ui-button--primary", { color: "primary" }],
	["ui-button--danger", { color: "danger" }],
].flatMap(([color, colorProps]) =>
	[
		["", {}],
		["ui-button--outline", { buttonStyle: "outline" }],
		["ui-button--plain", { buttonStyle: "plain" }],
	].flatMap(([look, lookProps]) =>
		[
			["", {}],
			["ui-button--sm", { size: "sm" }],
		].flatMap(([size, sizeProps]) =>
			[false, true].map((disabled): Case => {
				const props = {
					color: "neutral",
					...(colorProps as object),
					...(lookProps as object),
					...(sizeProps as object),
				} as ButtonProps;
				const className = ["ui-button", color, look, size].filter(Boolean).join(" ");
				return {
					name: `button ${className} ${disabled ? "막힘" : ""}`,
					css: `<button class="${className}" ${disabled ? "disabled" : ""}>저장</button>`,
					react: <Button {...props} disabled={disabled} label="저장" />,
					pairs: [["button", "button"]],
				};
			}),
		),
	),
);

const TONES = ["default", "primary", "danger", "warn", "success", "info"] as const;

const BADGES: Case[] = TONES.flatMap((color) =>
	(["soft", "outline"] as const).map((variant): Case => {
		const tone = color === "default" ? "" : `ui-badge--${color}`;
		return {
			name: `badge ${color} ${variant}`,
			css: `<span class="ui-badge ${tone} ${variant === "outline" ? "ui-badge--outline" : ""}">완료</span>`,
			react: (
				<Badge color={color} variant={variant}>
					완료
				</Badge>
			),
			pairs: [["span", "span"]],
		};
	}),
);

const CHIPS: Case[] = TONES.flatMap((color): Case[] => {
	const tone = color === "default" ? "" : `ui-chip--${color}`;
	return [
		...[false, true].flatMap((isSelected) =>
			[false, true].map((isDisabled): Case => ({
				name: `chip ${color} ${isSelected ? "고름" : ""} ${isDisabled ? "막힘" : ""}`,
				css: `<button class="ui-chip ${tone}" aria-pressed="${isSelected}" ${isDisabled ? "disabled" : ""}>태그</button>`,
				react: (
					<Chip color={color} isSelected={isSelected} isDisabled={isDisabled} onPress={() => {}}>
						태그
					</Chip>
				),
				pairs: [["button", "button"]],
			})),
		),
		{
			name: `chip ${color} 지우기`,
			css: `<span class="ui-chip ui-chip--outline ${tone}">태그<button class="ui-chip__remove" aria-label="제거"></button></span>`,
			react: (
				<Chip color={color} variant="outline" onRemove={() => {}}>
					태그
				</Chip>
			),
			pairs: [
				[".ui-chip", "[data-case-side=react] > span"],
				[".ui-chip__remove", "button"],
			],
		},
	];
});

const BOX_STATES = [
	["꺼짐", "", {}],
	["켜짐", "checked", { defaultSelected: true }],
	["막힘", "disabled", { isDisabled: true }],
	["켜진 채 막힘", "checked disabled", { defaultSelected: true, isDisabled: true }],
	["오류", 'aria-invalid="true"', { isInvalid: true }],
] as const;

// 네이티브 입력은 눌리는 요소가 자기 자신이라 커서를 부모에게서 받는 방식이 다르다.
const BOXES: Case[] = BOX_STATES.flatMap(([state, attributes, props]): Case[] => [
	{
		name: `checkbox ${state}`,
		css: `<label class="ui-checkbox"><input type="checkbox" ${attributes}> 글</label>`,
		react: <Checkbox {...props}>글</Checkbox>,
		pairs: [
			["label", "label", SIZE],
			["input", "label > span[class*='clip-path']"],
		],
	},
	{
		name: `switch ${state}`,
		css: `<label class="ui-switch"><input type="checkbox" role="switch" ${attributes}> 글</label>`,
		react: <Switch {...props}>글</Switch>,
		pairs: [["input", "label > span[class*='switch-w']"]],
	},
	...(state === "오류"
		? []
		: [
				{
					name: `radio ${state}`,
					css: `<label class="ui-radio"><input type="radio" ${attributes}> 글</label>`,
					react: (
						<RadioGroup aria-label="r" defaultValue={"defaultSelected" in props ? "a" : undefined}>
							<Radio value="a" isDisabled={"isDisabled" in props}>
								글
							</Radio>
						</RadioGroup>
					),
					pairs: [["input", "label > span[class*='_ui-dot']"]] as Pair[],
				},
			]),
]);

const STATUS = ["default", "danger", "warn", "success", "info"] as const;

const NOTICES: Case[] = STATUS.flatMap((color): Case[] =>
	(
		[
			["alert", Alert],
			["banner", Banner],
		] as const
	).map(([name, Component]) => ({
		name: `${name} ${color}`,
		css: `<div class="ui-${name} ${color === "default" ? "" : `ui-${name}--${color}`}"><div class="ui-${name}__body"><div class="ui-${name}__title">제목</div>본문</div></div>`,
		react: (
			<Component color={color} icon={null} title="제목">
				본문
			</Component>
		),
		pairs: [[`.ui-${name}`, "[data-case-side=react] > div"]],
	})),
);

const REST: Case[] = [
	{
		name: "icon button",
		css: `<button class="ui-button ui-button--icon" aria-label="찾기"></button>`,
		react: <IconButton label="찾기" icon={null} tooltip={false} />,
		pairs: [["button", "button"]],
	},
	{
		name: "link",
		css: `<a class="ui-link" href="#a">글</a>`,
		react: <Link href="#a">글</Link>,
		pairs: [["a", "a"]],
	},
	{
		name: "select",
		css: `<select class="ui-select"><option>하나</option></select>`,
		react: (
			<NativeSelect>
				<option>하나</option>
			</NativeSelect>
		),
		pairs: [["select", "select"]],
	},
	{
		name: "select 오류",
		css: `<select class="ui-select ui-select--sm" aria-invalid="true"><option>하나</option></select>`,
		react: (
			<NativeSelect size="sm" isInvalid>
				<option>하나</option>
			</NativeSelect>
		),
		pairs: [["select", "select"]],
	},
	{
		name: "field",
		css: `<div class="ui-field"><label class="ui-field__label">이름</label><span class="ui-field__error">오류</span><span class="ui-field__description">설명</span></div>`,
		react: (
			<Field label="이름" isInvalid errorMessage="오류" description="설명">
				{null}
			</Field>
		),
		pairs: [
			[".ui-field", "[data-case-side=react] > div"],
			[".ui-field__label", "label"],
			[".ui-field__error", "span:nth-of-type(1)"],
			[".ui-field__description", "span:nth-of-type(2)"],
		],
	},
	{
		name: "segmented",
		css: `<div class="ui-segmented"><button aria-pressed="true">가</button><button aria-pressed="false">나</button><button aria-pressed="false" disabled>다</button></div>`,
		react: (
			<SegmentedControl aria-label="s" defaultValue="a">
				<Segment value="a">가</Segment>
				<Segment value="b">나</Segment>
				<Segment value="c" isDisabled>
					다
				</Segment>
			</SegmentedControl>
		),
		pairs: [
			[".ui-segmented", "[role=radiogroup]"],
			["button:nth-child(1)", "button:nth-child(1)"],
			["button:nth-child(2)", "button:nth-child(2)"],
			["button:nth-child(3)", "button:nth-child(3)"],
		],
	},
	...(["horizontal", "vertical"] as const).flatMap((orientation) =>
		(["underline", "pill"] as const).map((variant): Case => ({
			name: `tabs ${orientation} ${variant}`,
			css: `<div class="ui-tabs ${orientation === "vertical" ? "ui-tabs--vertical" : ""} ${variant === "pill" ? "ui-tabs--pill" : ""}"><button aria-selected="true">가</button><button aria-selected="false">나</button><button aria-selected="false" disabled>다</button></div>`,
			react: (
				<Tabs orientation={orientation}>
					<TabList aria-label="t" variant={variant}>
						<Tab id="a">가</Tab>
						<Tab id="b">나</Tab>
						<Tab id="c" isDisabled>
							다
						</Tab>
					</TabList>
					<TabPanel id="a">{null}</TabPanel>
				</Tabs>
			),
			pairs: [
				[".ui-tabs", "[role=tablist]", SIZE],
				["button:nth-child(1)", "[role=tab]:nth-of-type(1)", TAB_TAG],
				["button:nth-child(2)", "[role=tab]:nth-of-type(2)", TAB_TAG],
				["button:nth-child(3)", "[role=tab]:nth-of-type(3)", TAB_TAG],
			],
		})),
	),
	{
		name: "nav",
		css: `<nav class="ui-nav" style="width:239px"><a class="ui-nav__item" href="#a" aria-current="page">가</a><a class="ui-nav__item" href="#b">나</a></nav>`,
		react: (
			<Sidebar>
				<SidebarNav>
					<SidebarItem href="#a" isActive>
						가
					</SidebarItem>
					<SidebarItem href="#b">나</SidebarItem>
				</SidebarNav>
			</Sidebar>
		),
		pairs: [
			["a:nth-child(1)", "li:nth-child(1) > a", ["list-style-type"]],
			["a:nth-child(2)", "li:nth-child(2) > a", ["list-style-type"]],
		],
	},
	{
		name: "breadcrumb",
		css: `<nav class="ui-breadcrumb"><ol><li><a href="#a">가</a></li><li><span aria-current="page">나</span></li></ol></nav>`,
		react: (
			<Breadcrumb>
				<BreadcrumbItem href="#a">가</BreadcrumbItem>
				<BreadcrumbItem>나</BreadcrumbItem>
			</Breadcrumb>
		),
		pairs: [
			["ol", "ol"],
			["a", "a"],
			["[aria-current]", "[aria-current]"],
		],
	},
	{
		name: "pagination",
		css: `<nav class="ui-pagination"><ul><li><button class="ui-pagination__page" aria-current="page">1</button></li><li><button class="ui-pagination__page">2</button></li></ul></nav>`,
		react: <Pagination count={2} page={1} onChange={() => {}} />,
		pairs: [
			["li:nth-child(1) button", "li:nth-child(2) button"],
			["li:nth-child(2) button", "li:nth-child(3) button"],
		],
	},
	{
		name: "card",
		css: `<div class="ui-card"><div class="ui-card__header">제목</div><div class="ui-card__body">본문</div><div class="ui-card__footer">끝</div></div>`,
		react: (
			<Card>
				<CardHeader>제목</CardHeader>
				<CardBody>본문</CardBody>
				<CardFooter>끝</CardFooter>
			</Card>
		),
		pairs: [
			[".ui-card", "[data-case-side=react] > div"],
			[".ui-card__header", "[data-card-slot]:nth-child(1)"],
			[".ui-card__body", "[data-card-slot]:nth-child(2)"],
			[".ui-card__footer", "[data-card-slot]:nth-child(3)"],
		],
	},
	{
		name: "card link",
		css: `<a class="ui-card ui-card--filled" href="#a">본문</a>`,
		react: (
			<Card href="#a" variant="filled">
				본문
			</Card>
		),
		pairs: [["a", "a"]],
	},
	{
		name: "table",
		css: `<div class="ui-table"><table><thead><tr><th>이름</th><th class="ui-table__num">수</th></tr></thead><tbody><tr><td>가</td><td class="ui-table__num">1</td></tr><tr><td>나</td><td class="ui-table__num">2</td></tr></tbody></table></div>`,
		react: (
			<Table aria-label="t">
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column align="end">수</Column>
				</TableHeader>
				<TableBody>
					<Row>
						<Cell>가</Cell>
						<Cell align="end">1</Cell>
					</Row>
					<Row>
						<Cell>나</Cell>
						<Cell align="end">2</Cell>
					</Row>
				</TableBody>
			</Table>
		),
		pairs: [
			[".ui-table", "[data-case-side=react] > div"],
			["table", "table"],
			["th:nth-child(1)", "th:nth-child(1)"],
			["th:nth-child(2)", "th:nth-child(2)"],
			["tbody tr:nth-child(1) td:nth-child(1)", "tbody tr:nth-child(1) td:nth-child(1)"],
			["tbody tr:nth-child(1) td:nth-child(2)", "tbody tr:nth-child(1) td:nth-child(2)"],
			["tbody tr:nth-child(2) td:nth-child(1)", "tbody tr:nth-child(2) td:nth-child(1)"],
			["tbody tr:nth-child(1)", "tbody tr:nth-child(1)"],
		],
	},
	{
		name: "table 고른 줄",
		css: `<div class="ui-table"><table><tbody><tr aria-selected="true"><td>가</td></tr></tbody></table></div>`,
		react: (
			<Table aria-label="t2" selectionMode="single" defaultSelectedKeys={["a"]}>
				<TableHeader>
					<Column isRowHeader>이름</Column>
				</TableHeader>
				<TableBody>
					<Row id="a">
						<Cell>가</Cell>
					</Row>
				</TableBody>
			</Table>
		),
		// 고를 수 있는 줄에서 react-aria 가 커서와 글자 선택을 바꾼다.
		pairs: [["tbody tr", "tbody tr", [...SIZE, "cursor", "user-select", "-webkit-user-select"]]],
	},
	{
		name: "list",
		css: `<ul class="ui-list"><li><a class="ui-list__item" href="#a" aria-current="page"><span class="ui-list__text"><span class="ui-list__title">가</span></span></a></li><li><a class="ui-list__item" href="#b"><span class="ui-list__text"><span class="ui-list__title">나</span><span class="ui-list__description">설명</span></span></a></li></ul>`,
		react: (
			<List>
				<ListItem href="#a" title="가" isCurrent />
				<ListItem href="#b" title="나">
					설명
				</ListItem>
			</List>
		),
		pairs: [
			["ul", "ul"],
			["li", "li"],
			["li:nth-child(1) a", "li:nth-child(1) a"],
			["li:nth-child(2) a", "li:nth-child(2) a"],
			[".ui-list__text", "a > span"],
			[".ui-list__title", "a > span > span"],
			[".ui-list__description", "a > span > span:nth-child(2)"],
		],
	},
	{
		name: "description list",
		css: `<dl class="ui-description-list ui-description-list--divided"><div><dt>가</dt><dd>나</dd></div><div><dt>다</dt><dd>라</dd></div></dl>`,
		react: (
			<DescriptionList divider>
				<DescriptionItem term="가">나</DescriptionItem>
				<DescriptionItem term="다">라</DescriptionItem>
			</DescriptionList>
		),
		pairs: [
			["dl", "dl"],
			["dl > div", "dl > div"],
			["dt", "dt"],
			["dd", "dd"],
		],
	},
	{
		name: "empty",
		css: `<div class="ui-empty"><div class="ui-empty__title">제목</div><div class="ui-empty__description">설명</div><div class="ui-empty__actions">단추</div></div>`,
		react: (
			<EmptyState title="제목" action="단추">
				설명
			</EmptyState>
		),
		pairs: [
			[".ui-empty", "[data-case-side=react] > div"],
			[".ui-empty__title", "[data-case-side=react] > div > div:nth-child(1)"],
			[".ui-empty__description", "[data-case-side=react] > div > div:nth-child(2)"],
			[".ui-empty__actions", "[data-case-side=react] > div > div:nth-child(3)"],
		],
	},
	...(["primary", "danger", "warn", "success", "info"] as const).map((color): Case => ({
		name: `meter ${color}`,
		css: `<div class="ui-meter ${color === "primary" ? "" : `ui-meter--${color}`}"><div style="width:40%"></div></div>`,
		react: <Meter aria-label="m" value={40} color={color} />,
		pairs: [
			// React 판은 이름과 숫자를 함께 놓는 격자 안에 있다.
			[".ui-meter", "[role~=meter] > div", ["grid-column-start", "grid-column-end"]],
			[".ui-meter > div", "[role~=meter] > div > div"],
		],
	})),
	{
		name: "kbd, code",
		css: `<kbd class="ui-kbd">K</kbd><code class="ui-code">test</code>`,
		react: (
			<>
				<Kbd>K</Kbd>
				<Code>test</Code>
			</>
		),
		pairs: [
			["kbd", "kbd"],
			["code", "code"],
		],
	},
	{
		name: "settings",
		css: `<section class="ui-settings"><div class="ui-settings__title">제목</div><div class="ui-settings__box"><div class="ui-settings__row"><div class="ui-settings__text"><label class="ui-settings__label">이름</label><div class="ui-settings__description">설명</div></div><div class="ui-settings__control"></div><div class="ui-settings__error">오류</div></div></div></section>`,
		react: (
			<SettingsGroup title="제목">
				<SettingsRow label="이름" description="설명" error="오류" />
			</SettingsGroup>
		),
		pairs: [
			[".ui-settings", "[role=group]"],
			[".ui-settings__title", "[role=group] > div > div"],
			[".ui-settings__box", "[role=group] > div:nth-child(2)"],
			[".ui-settings__row", "[role=group] > div:nth-child(2) > div"],
			[".ui-settings__text", "[role=group] > div:nth-child(2) > div > div:nth-child(1)"],
			// React 판의 라벨은 상태 글과 한 줄에 놓여 flex 의 자식이다.
			[".ui-settings__label", "label", [...SIZE, "display"]],
			[".ui-settings__control", "[role=group] > div:nth-child(2) > div > div:nth-child(2)"],
			[".ui-settings__error", "[role=group] > div:nth-child(2) > div > div:nth-child(3)"],
		],
	},
];

const FIELD_STATES = [
	["", "", {}],
	["막힘", "disabled", { disabled: true }],
	["오류", 'aria-invalid="true"', { "aria-invalid": true }],
	["읽기만", "readonly", { readonly: true }],
] as const;

// React 판은 껍데기와 입력이 따로다. 겉의 상자만 견준다.
const INPUTS: Case[] = FIELD_STATES.flatMap(([state, attributes, props]): Case[] => [
	...(["", "sm"] as const).map((size): Case => ({
		name: `input ${size} ${state}`,
		css: `<input class="ui-input ${size && "ui-input--sm"}" value="글" ${attributes}>`,
		react: <TextInput size={size || undefined} defaultValue="글" {...props} />,
		pairs: [["input", "[data-case-side=react] > div", ONE_ELEMENT_INPUT]],
	})),
	{
		name: `textarea ${state}`,
		css: `<textarea class="ui-textarea" rows="3" ${attributes}>글</textarea>`,
		react: <Textarea defaultValue="글" {...props} />,
		pairs: [["textarea", "[data-case-side=react] > div", ONE_ELEMENT_INPUT]],
	},
]);

/** 두께가 0 이라 안 보이는 선. 칸이 자기 것으로 갖고, 칸 안의 상자는 갖지 않는다. */
const CELL_EDGE = [
	...["top", "right", "bottom", "left"].map((side) => `border-${side}-color`),
	...["block-start", "block-end", "inline-start", "inline-end"].map((side) => `border-${side}-color`),
	...["color", "offset", "style", "width"].map((name) => `outline-${name}`),
];

/** React 의 `Icon` 은 `<span>` 으로 감싼다. 줄 안에서의 자리는 그 껍데기가 정한다. */
const SVG_WRAP = ["display", "flex-shrink", "vertical-align"];

/** 앞에서 안 나온 값: 작은 크기, 모서리, 링크의 색 등. */
const VARIANTS: Case[] = [
	...(["neutral", "muted", "danger"] as const).map((color): Case => ({
		name: `link ${color}`,
		css: `<a class="ui-link ui-link--${color}" href="#a">글</a>`,
		react: (
			<Link href="#a" color={color}>
				글
			</Link>
		),
		pairs: [["a", "a"]],
	})),
	...(["hover", "none"] as const).map((underline): Case => ({
		name: `link 밑줄 ${underline}`,
		css: `<a class="ui-link ui-link--${underline === "none" ? "no-underline" : "hover"}" href="#a">글</a>`,
		react: (
			<Link href="#a" underline={underline}>
				글
			</Link>
		),
		pairs: [["a", "a"]],
	})),
	...(["pill", "sharp-corner"] as const).flatMap((shape): Case[] => [
		{
			name: `button ${shape}`,
			css: `<button class="ui-button ui-button--${shape}">글</button>`,
			react: <Button color="neutral" shape={shape} label="글" />,
			pairs: [["button", "button"]],
		},
		{
			name: `badge ${shape}`,
			css: `<span class="ui-badge ui-badge--${shape}">글</span>`,
			react: <Badge shape={shape}>글</Badge>,
			pairs: [["span", "span"]],
		},
		{
			name: `chip ${shape}`,
			css: `<button class="ui-chip ui-chip--${shape}">글</button>`,
			react: (
				<Chip shape={shape} onPress={() => {}}>
					글
				</Chip>
			),
			pairs: [["button", "button"]],
		},
	]),
	{
		name: "button solid",
		css: `<button class="ui-button ui-button--primary ui-button--solid">글</button>`,
		react: <Button buttonStyle="solid" label="글" />,
		pairs: [["button", "button"]],
	},
	{
		name: "field 필수",
		css: `<div class="ui-field"><label class="ui-field__label">이름<span class="ui-field__required">*</span></label></div>`,
		react: (
			<Field label="이름" isRequired>
				{null}
			</Field>
		),
		pairs: [[".ui-field__required", "label span"]],
	},
	{
		name: "segmented 작은",
		css: `<div class="ui-segmented ui-segmented--sm"><button aria-pressed="true">가</button><button aria-pressed="false">나</button></div>`,
		react: (
			<SegmentedControl aria-label="s" size="sm" defaultValue="a">
				<Segment value="a">가</Segment>
				<Segment value="b">나</Segment>
			</SegmentedControl>
		),
		pairs: [
			[".ui-segmented", "[role=radiogroup]"],
			["button:nth-child(1)", "button:nth-child(1)"],
			["button:nth-child(2)", "button:nth-child(2)"],
		],
	},
	{
		name: "tabs 작은",
		css: `<div class="ui-tabs ui-tabs--sm"><button aria-selected="true">가</button><button aria-selected="false">나</button></div>`,
		react: (
			<Tabs>
				<TabList aria-label="t" size="sm">
					<Tab id="a">가</Tab>
					<Tab id="b">나</Tab>
				</TabList>
				<TabPanel id="a">{null}</TabPanel>
			</Tabs>
		),
		pairs: [
			["button:nth-child(1)", "[role=tab]:nth-of-type(1)", TAB_TAG],
			["button:nth-child(2)", "[role=tab]:nth-of-type(2)", TAB_TAG],
		],
	},
	{
		name: "list 작은, 나눈",
		css: `<ul class="ui-list ui-list--sm ui-list--divided"><li><a class="ui-list__item" href="#a">가</a></li><li><a class="ui-list__item" href="#b">나</a></li></ul>`,
		react: (
			<List size="sm" divider>
				<ListItem href="#a" title="가" />
				<ListItem href="#b" title="나" />
			</List>
		),
		pairs: [
			["ul", "ul"],
			["li:nth-child(2)", "li:nth-child(2)"],
			["li:nth-child(2) a", "li:nth-child(2) a"],
		],
	},
	{
		name: "list 막힌",
		css: `<ul class="ui-list"><li><button class="ui-list__item" disabled><span class="ui-list__text"><span class="ui-list__title">가</span><span class="ui-list__description">설명</span></span></button></li></ul>`,
		react: (
			<List>
				<ListItem title="가" isDisabled onClick={() => {}}>
					설명
				</ListItem>
			</List>
		),
		pairs: [
			["button", "button"],
			[".ui-list__title", "button > span > span:nth-child(1)"],
			[".ui-list__description", "button > span > span:nth-child(2)"],
		],
	},
	{
		name: "table 줄무늬",
		css: `<div class="ui-table ui-table--striped"><table><thead><tr><th>이름</th></tr></thead><tbody><tr><td>가</td></tr><tr><td>나</td></tr></tbody></table></div>`,
		react: (
			<Table aria-label="t3" striped>
				<TableHeader>
					<Column isRowHeader>이름</Column>
				</TableHeader>
				<TableBody>
					<Row>
						<Cell>가</Cell>
					</Row>
					<Row>
						<Cell>나</Cell>
					</Row>
				</TableBody>
			</Table>
		),
		pairs: [
			["tbody tr:nth-child(1)", "tbody tr:nth-child(1)"],
			["tbody tr:nth-child(2)", "tbody tr:nth-child(2)"],
		],
	},
	{
		name: "description list 세로",
		css: `<dl class="ui-description-list ui-description-list--vertical"><div><dt>가</dt><dd>나</dd></div></dl>`,
		react: (
			<DescriptionList layout="vertical">
				<DescriptionItem term="가">나</DescriptionItem>
			</DescriptionList>
		),
		pairs: [
			["dl", "dl"],
			["dl > div", "dl > div"],
			["dt", "dt"],
			["dd", "dd"],
		],
	},
	{
		name: "empty 작은",
		css: `<div class="ui-empty ui-empty--sm"><div class="ui-empty__title">제목</div><div class="ui-empty__description">설명</div></div>`,
		react: (
			<EmptyState size="sm" title="제목">
				설명
			</EmptyState>
		),
		pairs: [
			[".ui-empty", "[data-case-side=react] > div"],
			[".ui-empty__title", "[data-case-side=react] > div > div:nth-child(1)"],
			[".ui-empty__description", "[data-case-side=react] > div > div:nth-child(2)"],
		],
	},
	...(["alert", "banner"] as const).map((name): Case => {
		const Component = name === "alert" ? Alert : Banner;
		return {
			name: `${name} 아이콘과 할 일`,
			css: `<div class="ui-${name} ui-${name}--danger" style="width:320px"><span class="ui-${name}__icon"><svg class="ui-icon" viewBox="0 0 24 24"></svg></span><div class="ui-${name}__body">본문</div><div class="ui-${name}__actions"><button class="ui-button ui-button--sm">다시</button></div></div>`,
			react: (
				<Component color="danger" action={<Button size="sm" color="neutral" label="다시" />}>
					본문
				</Component>
			),
			pairs: [
				// 줄바꿈을 CSS 판은 바깥 상자가, React 판은 안쪽 상자가 한다. 닫기 단추가 함께 내려가지 않게 하려는 것이다.
				[`.ui-${name}`, "[data-case-side=react] > div", [...SIZE, "flex-wrap"]],
				["svg", "svg", [...SVG_WRAP, "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin"]],
				["button", "button"],
			],
		};
	}),
	{
		name: "nav 묶음 제목",
		css: `<nav class="ui-nav"><div class="ui-nav__section">일반</div></nav>`,
		react: (
			<Sidebar>
				<SidebarNav>
					<SidebarSection title="일반">
						<SidebarItem href="#a">가</SidebarItem>
					</SidebarSection>
				</SidebarNav>
			</Sidebar>
		),
		pairs: [[".ui-nav__section", "nav li > :first-child", [...SIZE, "list-style-type"]]],
	},
	{
		name: "pagination 줄임",
		css: `<nav class="ui-pagination"><ul><li class="ui-pagination__gap">…</li></ul></nav>`,
		react: <Pagination count={20} page={10} onChange={() => {}} />,
		// 글자 「…」 와 점 셋 그림의 차이다.
		pairs: [[".ui-pagination__gap", "li[aria-hidden]", ["font-size", "line-height"]]],
	},
	{
		name: "table 위 맞춤, 넓은 칸",
		css: `<div class="ui-table ui-table--top"><table><thead><tr><th>시각</th><th>오류</th></tr></thead><tbody><tr><td class="ui-table__nowrap">2026-12-22</td><td class="ui-table__wide">응답을 기다리다 끊겼어요</td></tr></tbody></table></div>`,
		react: (
			<Table aria-label="t5" verticalAlign="top">
				<TableHeader>
					<Column isRowHeader>시각</Column>
					<Column>오류</Column>
				</TableHeader>
				<TableBody>
					<Row>
						<Cell nowrap>2026-12-22</Cell>
						<Cell wide>응답을 기다리다 끊겼어요</Cell>
					</Row>
				</TableBody>
			</Table>
		),
		pairs: [
			["thead th:nth-child(1)", "thead th:nth-child(1)", CELL_EDGE],
			["tbody td:nth-child(1)", "tbody tr > :nth-child(1)", CELL_EDGE],
			["tbody td:nth-child(2)", "tbody tr > :nth-child(2)", CELL_EDGE],
		],
	},
	{
		name: "app header",
		css: `<header class="ui-app-header"><span class="ui-app-header__brand">회의록</span><div class="ui-app-header__end">김하늘</div></header>`,
		react: <AppHeader brand="회의록" end="김하늘" />,
		pairs: [
			["header", "header"],
			[".ui-app-header__brand", "header > span"],
			[".ui-app-header__end", "header > div"],
		],
	},
	{
		name: "app header link",
		css: `<header class="ui-app-header"><a class="ui-app-header__brand" href="#a">회의록</a></header>`,
		react: <AppHeader brand="회의록" brandHref="#a" />,
		pairs: [[".ui-app-header__brand", "header > a"]],
	},
	{
		name: "heading",
		css: `<h1 class="ui-heading">제목</h1><h2 class="ui-heading ui-heading--title">구역</h2>`,
		react: (
			<>
				<Heading level={1} size="sm">
					제목
				</Heading>
				<Heading level={2} size="title">
					구역
				</Heading>
			</>
		),
		pairs: [
			["h1", "h1"],
			["h2", "h2"],
		],
	},
	{
		name: "code 여러 줄",
		css: `<pre class="ui-code">가\n나</pre><pre class="ui-code ui-code--plain">가\n나</pre>`,
		react: (
			<>
				<CodeBlock>{"가\n나"}</CodeBlock>
				<CodeBlock variant="plain">{"가\n나"}</CodeBlock>
			</>
		),
		pairs: [
			["pre:nth-child(1)", "pre:nth-child(1)"],
			["pre:nth-child(2)", "pre:nth-child(2)"],
		],
	},
	{
		name: "table 빈",
		css: `<div class="ui-table"><table><thead><tr><th>이름</th></tr></thead><tbody><tr><td class="ui-table__empty">없음</td></tr></tbody></table></div>`,
		react: (
			<Table aria-label="t4">
				<TableHeader>
					<Column isRowHeader>이름</Column>
				</TableHeader>
				<TableBody renderEmptyState={() => "없음"}>{[]}</TableBody>
			</Table>
		),
		// CSS 판은 칸 하나가 React 판의 칸과 그 안의 상자를 함께 맡는다.
		pairs: [
			[
				".ui-table__empty",
				"tbody td > div",
				[
					"display",
					"vertical-align",
					"padding-left",
					"padding-right",
					"padding-inline-start",
					"padding-inline-end",
					...CELL_EDGE,
				],
			],
		],
	},
	{
		name: "icon",
		css: `<svg class="ui-icon" viewBox="0 0 24 24"></svg><svg class="ui-icon ui-icon--sm" viewBox="0 0 24 24"></svg>`,
		react: (
			<>
				<Icon size="control">
					<svg viewBox="0 0 24 24" />
				</Icon>
				<Icon size="control-sm">
					<svg viewBox="0 0 24 24" />
				</Icon>
			</>
		),
		pairs: [
			["svg:nth-child(1)", "span:nth-child(1) > svg", SVG_WRAP],
			["svg:nth-child(2)", "span:nth-child(2) > svg", SVG_WRAP],
		],
	},
];

/**
 * React 짝이 없거나 여기서 견줄 수 없는 클래스와 그 이유. 견본의 대비와 높이는 `Samples` 가 잰다.
 */
const NOT_COMPARED: Record<string, string> = {
	".ui-toolbar": "React 짝이 없다",
	".ui-toolbar__spacer": "React 짝이 없다",
	".ui-toolbar__group": "React 는 가로 `Stack` 이다",
	".ui-stack": "React 는 간격을 이름으로 받는 `Stack` 이다",
	".ui-card__end": "React 는 `Spacer` 로 민다",
	".ui-nav--horizontal": "React 짝이 없다",
	".ui-details": "React 는 `Accordion` 이고 구조가 다르다",
	".ui-details__body": "같다",
	".ui-spinner": "React 는 SVG 를, 이것은 테두리를 돌린다. HTML 이 한 요소로 끝나게 하려는 것이다",
	".ui-muted": "React 는 `Text` 의 색이다",
};

const CASES = [...BUTTONS, ...BADGES, ...CHIPS, ...BOXES, ...NOTICES, ...INPUTS, ...REST, ...VARIANTS];

/** 떠 있는 창은 `body` 아래에 그려져 짝을 문서 전체에서 찾는다. */
const OVERLAY_CSS = [
	...(["sm", "", "lg", "xl"] as const).map(
		(size) =>
			`<div data-size="${size}" class="ui-dialog ${size && `ui-dialog--${size}`}"><div class="ui-dialog__header"><h2 class="ui-dialog__title">제목</h2></div><div class="ui-dialog__body">본문</div><div class="ui-dialog__footer"><button class="ui-button ui-button--danger-confirm">삭제</button></div></div>`,
	),
	...["default", "danger", "warn", "success", "info"].map(
		(color) =>
			`<div data-tone="${color}" class="ui-toast ${color === "default" ? "" : `ui-toast--${color}`}"><div class="ui-toast__body"><span class="ui-toast__title">제목</span><span class="ui-toast__description">설명</span></div></div>`,
	),
].join("");

const Grid = ({ cases }: { cases: Case[] }) => (
	<div>
		{cases.map(({ name, css, react }) => (
			<div
				key={name}
				data-case={name}
				style={{ display: "grid", gridTemplateColumns: "320px 320px", gap: 16, padding: 4 }}
			>
				{/* 견본은 이 파일에 적힌 글자뿐이다. */}
				<div data-case-side="css" dangerouslySetInnerHTML={{ __html: css }} />
				<div data-case-side="react">{react}</div>
			</div>
		))}
	</div>
);

const compareAll = (root: HTMLElement, cases: Case[]) =>
	cases.flatMap(({ name, pairs }) => {
		const box = root.querySelector(`[data-case="${name}"]`)!;
		return pairs.flatMap(([cssSelector, reactSelector, except]) => {
			const css = box.querySelector(`[data-case-side=css]`)!.querySelector(cssSelector);
			const react = reactSelector.startsWith("[data-case-side")
				? box.querySelector(reactSelector)
				: box.querySelector("[data-case-side=react]")!.querySelector(reactSelector);
			if (css === null || react === null) return [`${name}: 요소가 없다 ${css === null ? cssSelector : reactSelector}`];
			return differences(css, react, except).map((line) => `${name} ${cssSelector} — ${line}`);
		});
	});

const MODES = (["compact", "regular", "comfortable"] as const).flatMap((density) =>
	(["light", "dark"] as const).map((theme) => ({ density, theme })),
);

export const SameLook: Story = {
	render: () => <Grid cases={CASES} />,
	play: async ({ canvasElement }) => {
		const html = document.documentElement;
		const before = { density: html.dataset["uiDensity"], theme: html.dataset["uiTheme"] };
		const sheet = document.createElement("style");
		try {
			for (const { density, theme } of MODES) {
				html.dataset["uiDensity"] = density;
				html.dataset["uiTheme"] = theme;
				await settleTransitions(canvasElement, { subtree: true });
				const found = compareAll(canvasElement, CASES);
				await expect(found, `${density} ${theme}`).toEqual([]);
			}
			// 앱의 옛 CSS 를 깔고 한 번 더.
			sheet.textContent = LEGACY_LAYER;
			document.head.append(sheet);
			await settleTransitions(canvasElement, { subtree: true });
			await expect(compareAll(canvasElement, CASES), "옛 CSS 위에서").toEqual([]);
		} finally {
			sheet.remove();
			html.dataset["uiDensity"] = before.density;
			html.dataset["uiTheme"] = before.theme;
		}
	},
};

const overlayToaster = createToaster({ maxVisibleToasts: 5, wrapUpdate: (update) => update() });

/** 대화상자와 토스트. React 판은 `ConfirmDialog` 의 마지막 단추까지 실제로 연 것이다. */
export const SameLookOverlays: Story = {
	render: () => (
		<>
			<div data-case-side="css" style={{ width: 360 }} dangerouslySetInnerHTML={{ __html: OVERLAY_CSS }} />
			{(["sm", "md", "lg", "xl"] as const).map((size) => (
				<Dialog
					key={size}
					isOpen
					size={size}
					title="제목"
					showCloseButton={false}
					className={`react-${size}`}
					footer={<Button color="danger" className={DANGER_CONFIRM} label="삭제" />}
				>
					본문
				</Dialog>
			))}
			<ToastRegion queue={overlayToaster.queue} />
		</>
	),
	play: async ({ canvasElement }) => {
		overlayToaster.clear();
		for (const color of STATUS) overlayToaster({ title: color, description: "설명", color, icon: null });
		await waitFor(() => expect(document.querySelectorAll('[aria-modal="false"][role=alertdialog]').length).toBe(5));
		await settleTransitions(document.body, { subtree: true });

		// 자리를 잡는 일(가운데, 화면에 고정)은 React 판의 바깥 껍데기가 한다.
		const PLACE = [
			...SIZE,
			"position",
			"display",
			"top",
			"bottom",
			"left",
			"right",
			"z-index",
			"max-height",
			"max-block-size",
			"inset-block-start",
			"inset-block-end",
			"inset-inline-start",
			"inset-inline-end",
			"margin-top",
			"margin-bottom",
			"margin-left",
			"margin-right",
			"margin-block-start",
			"margin-block-end",
			"margin-inline-start",
			"margin-inline-end",
			"view-transition-name",
			"animation-name",
			"animation-duration",
			"animation-timing-function",
			"animation-fill-mode",
			"flex-shrink",
		];
		// 열린 대화상자 뒤는 `inert` 가 되고, 토스트는 목록 안에 있다.
		const AROUND = ["interactivity", "list-style-type"];
		const css = (selector: string) => canvasElement.querySelector(selector)!;
		const pairs: [string, Element, Element, readonly string[]][] = [
			...(["sm", "md", "lg", "xl"] as const).flatMap((size): [string, Element, Element, readonly string[]][] => {
				const panel = document.querySelector(`.react-${size}`)!;
				const own = `[data-size="${size === "md" ? "" : size}"]`;
				const [header, body, footer] = [...panel.querySelector("section")!.children];
				return [
					[`dialog ${size}`, css(own), panel, PLACE],
					[`dialog ${size} 제목`, css(`${own} h2`), header!.querySelector("h2")!, SIZE],
					[`dialog ${size} 머리`, css(`${own} .ui-dialog__header`), header!, SIZE],
					[`dialog ${size} 본문`, css(`${own} .ui-dialog__body`), body!, SIZE],
					[`dialog ${size} 하단`, css(`${own} .ui-dialog__footer`), footer!, SIZE],
					[`dialog ${size} 삭제`, css(`${own} button`), footer!.querySelector("button")!, []],
				];
			}),
			...STATUS.flatMap((color): [string, Element, Element, readonly string[]][] => {
				const toast = [...document.querySelectorAll("[role=alertdialog]")].find(
					(element) => element.querySelector("[slot=title]")?.textContent === color,
				)!;
				const own = `[data-tone=${color}]`;
				return [
					[`toast ${color}`, css(own), toast, PLACE],
					[`toast ${color} 제목`, css(`${own} .ui-toast__title`), toast.querySelector("[slot=title]")!, SIZE],
					[
						`toast ${color} 설명`,
						css(`${own} .ui-toast__description`),
						toast.querySelector("[slot=description]")!,
						SIZE,
					],
				];
			}),
		];
		const found = pairs.flatMap(([name, left, right, except]) =>
			differences(left, right, [...except, ...AROUND]).map((line) => `${name} — ${line}`),
		);
		await expect(found).toEqual([]);
		overlayToaster.clear();
	},
};

/** 새 클래스를 더하고 견주는 것을 잊으면 여기서 실패한다. */
export const EveryClassIsCompared: Story = {
	render: () => <p>목록만 견준다.</p>,
	play: async () => {
		const compared = new Set(
			[...CASES.map(({ css }) => css), OVERLAY_CSS]
				.join(" ")
				.match(/ui-[a-z0-9_-]+/g)!
				.map((name) => `.${name}`),
		);
		const all = RECIPES.flatMap(classNames);
		await expect(all.length).toBeGreaterThan(100);
		await expect(all.filter((name) => !compared.has(name) && !(name in NOT_COMPARED))).toEqual([]);
		await expect(Object.keys(NOT_COMPARED).filter((name) => !all.includes(name))).toEqual([]);
	},
};

/** 올림과 포커스는 네이티브의 `:hover`, `:focus-visible` 이라 진짜 마우스와 키보드로만 잴 수 있다. */
const LIVE: Pair[] = [
	["[data-testid=css-button]", "[data-testid=react-button]"],
	["[data-testid=css-primary]", "[data-testid=react-primary]"],
	["[data-testid=css-link]", "[data-testid=react-link]"],
	["[data-testid=css-list]", "[data-testid=react-list]"],
	["[data-testid=css-nav]", "[data-testid=react-nav]", [...SIZE, "list-style-type"]],
	["[data-testid=css-chip]", "[data-testid=react-chip]"],
	["[data-testid=css-current]", "[data-testid=react-current]"],
];

const LIVE_FIELDS: Pair[] = [
	["[data-testid=css-select]", "[data-testid=react-select]"],
	["[data-testid=css-input]", "[data-testid=react-input]", ONE_ELEMENT_INPUT],
	["[data-testid=css-wrong]", "[data-testid=react-wrong]", ONE_ELEMENT_INPUT],
	["[data-testid=css-readonly]", "[data-testid=react-readonly]", ONE_ELEMENT_INPUT],
];

/** 올려도 그대로인 것. 고른 항목에는 올림을 겹치지 않는다. */
const STILL_ON_HOVER = /link|select|current|input|wrong|readonly/;

const renderLive = () => (
	<div className="flex gap-6">
		<div
			data-case-side="css"
			className="flex w-60 flex-col items-start gap-3"
			dangerouslySetInnerHTML={{
				__html: `<button data-testid="css-button" class="ui-button">취소</button><button data-testid="css-primary" class="ui-button ui-button--primary">저장</button><a data-testid="css-link" class="ui-link" href="#a">글</a><ul class="ui-list"><li><a data-testid="css-list" class="ui-list__item" href="#a">가</a></li></ul><nav class="ui-nav"><a data-testid="css-nav" class="ui-nav__item" href="#a">가</a></nav><button data-testid="css-chip" class="ui-chip">태그</button><select data-testid="css-select" class="ui-select"><option>하나</option></select><ul class="ui-list"><li><a data-testid="css-current" class="ui-list__item" href="#a" aria-current="page">가</a></li></ul><input data-testid="css-input" class="ui-input" value="글"><input data-testid="css-wrong" class="ui-input" value="글" aria-invalid="true"><input data-testid="css-readonly" class="ui-input" value="글" readonly>`,
			}}
		/>
		<div data-case-side="react" className="flex w-60 flex-col items-start gap-3">
			<Button data-testid="react-button" color="neutral" label="취소" />
			<Button data-testid="react-primary" label="저장" />
			<Link data-testid="react-link" href="#a">
				글
			</Link>
			<List>
				<ListItem data-testid="react-list" href="#a" title="가" />
			</List>
			<Sidebar>
				<SidebarNav>
					<SidebarItem data-testid="react-nav" href="#a">
						가
					</SidebarItem>
				</SidebarNav>
			</Sidebar>
			<Chip data-testid="react-chip" onPress={() => {}}>
				태그
			</Chip>
			<NativeSelect data-testid="react-select">
				<option>하나</option>
			</NativeSelect>
			<List>
				<ListItem data-testid="react-current" href="#a" title="가" isCurrent />
			</List>
			<TextInput data-testid="react-input" defaultValue="글" />
			<TextInput data-testid="react-wrong" defaultValue="글" aria-invalid />
			<TextInput data-testid="react-readonly" defaultValue="글" readonly />
		</div>
		<div data-testid="away" className="size-20" />
	</div>
);

const compareLive = async (canvasElement: HTMLElement, pairs: Pair[]) => {
	const user = await trustedUserEvent();
	const commands = await browserCommands();
	if (user === null || commands === null) return;
	// 누른 채 밖으로 나가면 링크 끌기가 시작되고, Firefox 와 WebKit 은 그 뒤의 마우스 이동을 알리지 않는다.
	for (const link of canvasElement.querySelectorAll("a")) link.draggable = false;
	const away = canvasElement.querySelector<HTMLElement>("[data-testid=away]")!;
	const find = (side: string, selector: string) =>
		canvasElement.querySelector<HTMLElement>(`[data-case-side=${side}]`)!.querySelector<HTMLElement>(selector)!;

	for (const [cssSelector, reactSelector, except] of pairs) {
		const css = find("css", cssSelector);
		const react = find("react", reactSelector);
		const read = async (element: HTMLElement) => {
			// React 의 입력은 껍데기가 상자를 그린다.
			const box = element.closest<HTMLElement>(".input-field-wrapper") ?? element;
			await settleTransitions(box);
			return readAll(box);
		};
		const press = async (element: HTMLElement) => {
			await user.hover(element);
			await commands.setRealPointerDown(true);
			const pressed = await read(element);
			// 빈자리에서 떼어 누름이 완성되지 않게 한다. 링크는 이동하고 선택 상자는 열린다.
			// 창 밖에서 떼면 Firefox 는 아직 누른 줄 알고 그 뒤의 올림을 무시한다.
			await user.hover(away);
			await commands.setRealPointerDown(false);
			await commands.parkRealPointer();
			element.blur();
			return pressed;
		};
		const rest = await read(css);

		await user.hover(css);
		const hoveredCss = await read(css);
		await user.hover(react);
		const hoveredReact = await read(react);
		await user.unhover(react);

		// 키보드로 들어간 것으로 치게 한다.
		await user.keyboard("{Tab}");
		css.focus();
		const focusedCss = await read(css);
		await user.keyboard("{Tab}");
		react.focus();
		const focusedReact = await read(react);
		react.blur();

		const differing = (left: Record<string, string>, right: Record<string, string>) =>
			Object.keys(left).filter((name) => !sameValue(name, left[name], right[name]) && !except?.includes(name));
		await expect(differing(hoveredCss, hoveredReact), `${cssSelector} 올림`).toEqual([]);
		// 네이티브 선택 상자는 누르는 순간 목록이 열려 잴 수 없다.
		if (!cssSelector.includes("select"))
			await expect(
				// react-aria 는 누르는 동안 글자 선택을 막는다.
				differing(await press(css), await press(react)).filter((name) => !name.endsWith("user-select")),
				`${cssSelector} 누름`,
			).toEqual([]);
		await expect(differing(focusedCss, focusedReact), `${cssSelector} 포커스`).toEqual([]);
		// 상태가 정말 모양을 바꿨는지.
		await expect(focusedCss, `${cssSelector} 포커스가 안 보인다`).not.toEqual(rest);
		if (!STILL_ON_HOVER.test(cssSelector))
			await expect(hoveredCss, `${cssSelector} 올림이 안 보인다`).not.toEqual(rest);
	}
};

/** 진짜 마우스를 수십 번 움직여 오래 걸린다. 다른 시험과 함께 돌아도 한도에 안 걸리게 둘로 나눈다. */
export const SameLookWhenUsed: Story = {
	render: renderLive,
	play: ({ canvasElement }) => compareLive(canvasElement, LIVE),
};

export const SameFieldsWhenUsed: Story = {
	render: renderLive,
	play: ({ canvasElement }) => compareLive(canvasElement, LIVE_FIELDS),
};

/** 짝이 없는 것의 크기는 `docs/guides/design-system.md` 의 값으로 직접 잰다. */
export const UnpairedSizes: Story = {
	render: () => (
		<div style={{ width: 600 }}>
			{["toolbar", "details", "spinner"].map((name) => (
				<CssSample key={name} name={name} />
			))}
			<nav className="ui-nav ui-nav--horizontal">
				<a className="ui-nav__item" href="#a">
					가
				</a>
			</nav>
			<span className="ui-muted">글</span>
		</div>
	),
	play: async ({ canvasElement }) => {
		const html = document.documentElement;
		const before = html.dataset["uiDensity"];
		const height = (selector: string) => canvasElement.querySelector(selector)!.getBoundingClientRect().height;
		const font = (selector: string) => getComputedStyle(canvasElement.querySelector(selector)!).fontSize;
		try {
			for (const [density, control, row, icon, sub] of [
				["compact", 28, 36, 16, "12px"],
				["regular", 36, 44, 16, "12px"],
				["comfortable", 44, 56, 20, "14px"],
			] as const) {
				html.dataset["uiDensity"] = density;
				await settleTransitions(canvasElement, { subtree: true });
				await expect(
					{
						toolbar: height(".ui-toolbar"),
						nav: height(".ui-nav__item"),
						summary: height(".ui-details > summary"),
						spinner: getComputedStyle(canvasElement.querySelector(".ui-spinner")!).height,
						muted: font(".ui-muted"),
					},
					density,
				).toEqual({ toolbar: control, nav: control, summary: row, spinner: `${icon}px`, muted: sub });
			}
		} finally {
			html.dataset["uiDensity"] = before;
		}
	},
};

/** 휴대폰 폭에서 넘치지 않고, 앱의 요소를 놓기만 하는 것은 그 요소의 모양을 바꾸지 않는다. */
export const Layouts: Story = {
	render: () => (
		<div
			style={{ width: 320 }}
			dangerouslySetInnerHTML={{
				// 스토리북의 preflight 가 지운 브라우저 기본 모양을 되살려, 우리가 지우는지 볼 수 있게 한다.
				__html: `<style>@layer legacy { h2, p, ul { margin: 20px } h2 { font: 700 24px serif } ul { list-style: disc; padding-left: 40px } }</style>
<header class="ui-app-header"><a class="ui-app-header__brand" href="#a">앱</a><nav class="ui-nav ui-nav--horizontal">${["시장 현황", "지표 차트", "뉴스와 일정", "소스 상태", "수집 이력", "설정"].map((name) => `<a class="ui-nav__item" href="#a">${name}</a>`).join("")}</nav><div class="ui-app-header__end"><button class="ui-button ui-button--sm">로그아웃</button></div></header>
<div class="ui-toolbar"><span class="ui-toolbar__group"><input class="ui-input" type="date" value="2026-12-01"> ~ <input class="ui-input" type="date" value="2026-12-22"></span><button class="ui-button">조회</button></div>
<div class="ui-toolbar__group" data-days><button class="ui-button">이전</button><form class="ui-toolbar__group"><input class="ui-input" type="date" value="2026-12-22"><button class="ui-button">보기</button></form><button class="ui-button">다음</button></div>
<input class="ui-input" type="date" value="2026-12-22" data-free>
<div class="ui-stack"><h2>제목</h2><p>글</p><ul><li>하나</li></ul><button class="ui-button">단추</button><span class="ui-badge">배지</span><span class="ui-chip">칩</span><code class="ui-code">코드</code><kbd class="ui-kbd">K</kbd></div>
<div class="ui-card"><div class="ui-card__header">제목<span class="ui-card__end">끝</span></div></div>
<div data-outside><h2>제목</h2><ul><li>하나</li></ul></div>
<div class="ui-table ui-table--top"><table><thead><tr><th>소스</th><th>마지막 오류</th><th>다음 시도</th></tr></thead><tbody><tr><td>국립중앙도서관 목록</td><td class="ui-table__wide">응답을 기다리다 연결이 끊겼어요</td><td class="ui-table__nowrap">2026-12-22 14:30</td></tr></tbody></table></div>`,
			}}
		/>
	),
	play: async ({ canvasElement }) => {
		const html = document.documentElement;
		const before = html.dataset["uiDensity"];
		const find = (selector: string) => canvasElement.querySelector<HTMLElement>(selector)!;
		const box = (selector: string) => find(selector).getBoundingClientRect();
		try {
			for (const density of ["compact", "regular", "comfortable"]) {
				html.dataset["uiDensity"] = density;
				await settleTransitions(canvasElement, { subtree: true });
				for (const selector of [
					".ui-app-header",
					".ui-nav",
					".ui-toolbar",
					".ui-toolbar__group",
					"[data-days]",
					".ui-stack",
				])
					await expect(find(selector).scrollWidth, `${density} ${selector} 이 넘친다`).toBeLessThanOrEqual(320);

				// 메뉴는 칸을 누르지 않고 줄을 바꾼다. 눌리면 넘치지 않아도 글자가 두세 줄이 된다.
				const row = { compact: 28, regular: 36, comfortable: 44 }[density]!;
				for (const item of canvasElement.querySelectorAll(".ui-nav__item"))
					await expect(item.getBoundingClientRect().height, `${density} ${item.textContent}`).toBeCloseTo(row, 0);
				await expect(box(".ui-nav").width, `${density} 메뉴가 눌렸다`).toBeGreaterThan(240);

				// 날짜 둘은 한 줄에 있다.
				const [from, to] = [...canvasElement.querySelectorAll(".ui-toolbar__group input")].map((input) =>
					input.getBoundingClientRect(),
				);
				await expect(to!.top, `${density} 날짜가 갈라졌다`).toBe(from!.top);
				await expect(to!.right).toBeLessThanOrEqual(box(".ui-toolbar").right + 0.5);

				// 이전, 날짜, 다음이 한 줄에 안 들어가면 날짜를 누르지 않고 줄을 바꾼다. 눌리면 연도만 보인다.
				await expect(box("[data-days] input").width, `${density} 날짜가 잘렸다`).toBeCloseTo(
					box("[data-free]").width,
					0,
				);

				// 넓은 칸은 폭을 지키고 날짜는 꺾이지 않는다. 대신 표가 옆으로 밀린다.
				const font = Number.parseFloat(getComputedStyle(find("td.ui-table__wide")).fontSize);
				await expect(box("td.ui-table__wide").width, `${density} 넓은 칸`).toBeGreaterThanOrEqual(font * 16);
				await expect(find(".ui-table").scrollWidth).toBeGreaterThan(320);
				const dates = document.createRange();
				dates.selectNodeContents(find("td.ui-table__nowrap"));
				await expect(dates.getClientRects(), `${density} 날짜가 꺾였다`).toHaveLength(1);
				await expect(getComputedStyle(find("td")).verticalAlign).toBe("top");

				const card = find(".ui-card__header");
				await expect(card.getBoundingClientRect().right - box(".ui-card__end").right).toBeCloseTo(
					Number.parseFloat(getComputedStyle(card).paddingRight),
					0,
				);
				// 「국립중앙도서관」 일곱 글자가 갈라지지 않는다.
				await expect(box("td").width, `${density} 한글 칸`).toBeGreaterThan(font * 6);

				const [heading, text, list] = ["h2", "p", "ul"].map((tag) => box(`.ui-stack > ${tag}`));
				const gap = { compact: 8, regular: 12, comfortable: 16 }[density]!;
				await expect(text!.top - heading!.bottom, `${density} 간격`).toBeCloseTo(gap, 1);
				await expect(list!.top - text!.bottom, `${density} 간격`).toBeCloseTo(gap, 1);
			}
			// 앱의 제목과 글머리표는 그대로다.
			const look = (selector: string) => {
				const { font, color, listStyleType, paddingLeft } = getComputedStyle(find(selector));
				return { font, color, listStyleType, paddingLeft };
			};
			for (const tag of ["h2", "ul"]) await expect(look(`.ui-stack > ${tag}`)).toEqual(look(`[data-outside] > ${tag}`));
			for (const kind of ["button", ".ui-badge", ".ui-chip", ".ui-code", ".ui-kbd"])
				await expect(box(`.ui-stack > ${kind}`).width, kind).toBeLessThan(160);
		} finally {
			html.dataset["uiDensity"] = before;
		}
	},
};

/** 조상 가운데 처음으로 칠해진 바탕. */
const backdropOf = (element: Element): string => {
	for (let node: Element | null = element; node !== null; node = node.parentElement) {
		const color = getComputedStyle(node).backgroundColor;
		if (color !== "rgba(0, 0, 0, 0)") return color;
	}
	throw new Error("바탕이 없습니다.");
};

/** 문서에 싣는 견본 전부: 글자 대비 4.5:1, 앱의 옛 CSS 에 안 물듦. React 짝이 없는 것도 여기서 지킨다. */
export const Samples: Story = {
	render: () => (
		<div style={{ width: 720 }}>
			{CSS_NAMES.map((name) => (
				<CssSample key={name} name={name} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const html = document.documentElement;
		const before = html.dataset["uiTheme"];
		const elements = [...canvasElement.querySelectorAll("[data-css-sample] *")].filter(
			(element) => !element.closest("svg") && !(element instanceof HTMLOptionElement),
		);
		await expect(elements.length).toBeGreaterThan(100);
		try {
			for (const theme of ["light", "dark"]) {
				html.dataset["uiTheme"] = theme;
				await settleTransitions(canvasElement, { subtree: true });
				const faint = elements
					.filter((element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()))
					.filter((element) => !element.closest(":disabled, :has(> :disabled)"))
					.map((element) => ({
						text: element.textContent!.slice(0, 20),
						ratio: contrastRatio(toPaintedSrgb(getComputedStyle(element).color), toPaintedSrgb(backdropOf(element))),
					}))
					.filter(({ ratio }) => ratio < 4.5);
				await expect(faint, theme).toEqual([]);
			}
		} finally {
			html.dataset["uiTheme"] = before;
		}

		await settleTransitions(canvasElement, { subtree: true });
		// 도는 것은 재는 순간마다 각도가 다르다.
		const still = elements.filter((element) => element.getAnimations().length === 0);
		const snapshot = () => still.map((element) => readAll(element));
		const clean = snapshot();
		const sheet = document.createElement("style");
		sheet.textContent = LEGACY_LAYER;
		document.head.append(sheet);
		try {
			await settleTransitions(canvasElement, { subtree: true });
			const leaks = snapshot().flatMap((values, index) =>
				Object.keys(values)
					.filter((name) => values[name] !== clean[index]![name])
					.map((name) => `${still[index]!.outerHTML.slice(0, 60)} ${name}: ${values[name]}`),
			);
			await expect(leaks).toEqual([]);
		} finally {
			sheet.remove();
		}
	},
};

/** GitHub 에서 읽는 클래스 표가 원본과 같은가. 다르면 `pnpm gen:css-docs` 를 돌린다. */
export const ClassDocsAreFresh: Story = {
	render: () => <p>문서를 견준다. 그릴 것이 없다.</p>,
	play: async () => {
		await expect(classDocs).toBe(renderClassDocs(RECIPES));
	},
};
