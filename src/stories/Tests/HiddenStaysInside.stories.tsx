import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { expect } from "storybook/test";

import { ApprovalRequest } from "../../components/approval-request/ApprovalRequest.tsx";
import { CopyField } from "../../components/copy-field/CopyField.tsx";
import { DiffView } from "../../components/diff-view/DiffView.tsx";
import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarGroup } from "../../components/sidebar/SidebarGroup.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav, SidebarSection } from "../../components/sidebar/SidebarNav.tsx";
import { Stat } from "../../components/stat/Stat.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Field } from "../../form/Field.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { BadgeWrapper } from "../../primitives/badge/BadgeWrapper.tsx";
import { Button } from "../../primitives/Button.tsx";
import { ColorPicker } from "../../primitives/color-picker/ColorPicker.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { FileUpload } from "../../primitives/file-upload/FileUpload.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { ShortcutInput } from "../../primitives/input/ShortcutInput.tsx";
import { TagInput } from "../../primitives/input/TagInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Meter } from "../../primitives/meter/Meter.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox, CheckboxGroup } from "../../primitives/selection/Checkbox.tsx";
import { Choice, ChoiceGroup } from "../../primitives/selection/ChoiceGroup.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Slider } from "../../primitives/slider/Slider.tsx";
import { Step, Steps } from "../../primitives/steps/Steps.tsx";
import { Tab, TabList, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { Link } from "../../primitives/typography/Link.tsx";

/**
 * 안쪽만 스크롤하는 화면에서 문서가 따로 밀리지 않는다.
 *
 * 숨긴 입력과 낭독기용 글은 `position: absolute` 다. 부품 안에 기준이 없으면 `body` 가 기준이 되어, 스크롤되는 상자가 자르지 못하고
 * 문서의 높이를 늘린다.
 */
const meta: Meta = {
	tags: ["!autodocs"],
	parameters: { controls: { disable: true }, layout: "fullscreen" },
};
export default meta;
type Story = StoryObj;

const OPTIONS = [
	{ value: "a", label: "가" },
	{ value: "b", label: "나" },
];

const hidden = (
	<>
		가<span className="sr-only">읽지 않음</span>
	</>
);

const CASES: Record<string, ReactNode> = {
	Checkbox: <Checkbox>가</Checkbox>,
	CheckboxGroup: (
		<CheckboxGroup aria-label="묶음">
			<Checkbox value="a">가</Checkbox>
		</CheckboxGroup>
	),
	RadioGroup: (
		<RadioGroup aria-label="묶음">
			<Radio value="a">가</Radio>
		</RadioGroup>
	),
	ChoiceGroup: (
		<ChoiceGroup aria-label="요금제" defaultValue="a">
			<Choice value="a">개인</Choice>
		</ChoiceGroup>
	),
	Switch: <Switch>가</Switch>,
	FileUpload: <FileUpload />,
	Slider: <Slider aria-label="크기" defaultValue={30} />,
	Select: (
		<Select aria-label="목록" name="select">
			<SelectItem id="a">가</SelectItem>
		</Select>
	),
	Combobox: (
		<Combobox aria-label="찾기" name="combobox">
			<ComboboxItem id="a">가</ComboboxItem>
		</Combobox>
	),
	SegmentedControl: (
		<SegmentedControl aria-label="보기" defaultValue="a">
			{OPTIONS.map(({ value, label }) => (
				<Segment key={value} value={value}>
					{label}
				</Segment>
			))}
		</SegmentedControl>
	),
	DatePicker: <DatePicker aria-label="날짜" name="date" />,
	"Field 안의 DatePicker": (
		<Field label="날짜" name="date">
			<DatePicker name="date" />
		</Field>
	),
	TimeInput: <TimeInput aria-label="시각" name="time" />,
	NumberInput: <NumberInput aria-label="수" name="number" />,
	ColorPicker: <ColorPicker aria-label="색" opensNativePicker />,
	ShortcutInput: <ShortcutInput aria-label="키" value="Ctrl+," onChange={() => {}} isMac={false} />,
	CopyField: <CopyField aria-label="주소" value="a" />,
	TagInput: <TagInput aria-label="태그" name="tag" defaultValue={["가"]} />,
	Link: (
		<Link href="#a" external>
			밖
		</Link>
	),
	Meter: <Meter label="쓴 양" value={90} thresholds={{ low: 30, high: 80, optimum: 10 }} />,
	Stat: <Stat label="수" value="1" trend="up" change="3%" />,
	Steps: (
		<div style={{ width: 200 }}>
			<Steps current={0}>
				<Step>가</Step>
				<Step>나</Step>
			</Steps>
		</div>
	),
	Pagination: (
		<div style={{ width: 200 }}>
			<Pagination page={5} count={10} onChange={() => {}} />
		</div>
	),
	BadgeWrapper: (
		<BadgeWrapper count={3} label="알림 3개">
			<Button label="알림" />
		</BadgeWrapper>
	),
	"수를 적은 Badge": <Badge count={3} label="읽지 않은 글 3개" />,
	"긴 명령의 ApprovalRequest": <ApprovalRequest title="가" command={"a\n".repeat(20)} />,
	DiffView: <DiffView rows={[{ kind: "added", text: "a" }]} />,
	Table: (
		<div style={{ width: 300 }}>
			<Table aria-label="표" selectionMode="multiple" narrow="stack">
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column>역할</Column>
				</TableHeader>
				<TableBody>
					<Row id="a">
						<Cell>가</Cell>
						<Cell>나</Cell>
					</Row>
				</TableBody>
			</Table>
		</div>
	),
	// 앱도 이름을 다 보이지 않으려고 부품 안에 글을 숨긴다.
	"글을 숨긴 Switch": <Switch>{hidden}</Switch>,
	"글을 숨긴 Checkbox": <Checkbox>{hidden}</Checkbox>,
	"글을 숨긴 Radio": (
		<RadioGroup aria-label="묶음">
			<Radio value="a">{hidden}</Radio>
		</RadioGroup>
	),
	"글을 숨긴 Field": (
		<Field label={hidden}>
			<TextInput />
		</Field>
	),
	"글을 숨긴 ListItem": (
		<List>
			<ListItem href="#a" title={hidden} />
		</List>
	),
	"글을 숨긴 Tab": (
		<Tabs defaultSelectedKey="a">
			<TabList aria-label="탭">
				<Tab id="a">{hidden}</Tab>
			</TabList>
		</Tabs>
	),
	"글을 숨긴 SidebarItem": (
		<Sidebar>
			<SidebarNav aria-label="메뉴">
				<SidebarItem href="#a">{hidden}</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),
	"접은 Sidebar": (
		<Sidebar isCollapsed>
			<SidebarNav aria-label="메뉴">
				<SidebarSection title="묶음">
					<SidebarItem href="#a">가</SidebarItem>
					<SidebarGroup title="더">
						<SidebarItem href="#b">나</SidebarItem>
					</SidebarGroup>
				</SidebarSection>
			</SidebarNav>
		</Sidebar>
	),
};

/** `absolute` 인 요소의 기준이 스크롤되는 상자 안에 있다. 문서가 늘어나는지는 숨긴 방법과 브라우저의 판에 따라 갈려 기준도 함께 본다. */
const hasBaseInside = (element: Element, scroller: Element) => {
	for (let box = element.parentElement; box !== null && box !== scroller; box = box.parentElement) {
		const { position, transform } = getComputedStyle(box);
		if (position !== "static" || transform !== "none") return true;
	}
	return false;
};

let show: (name: string) => void;

const InnerScroll = () => {
	const [name, setName] = useState("");
	show = setName;
	return (
		<div data-testid="scroller" style={{ height: 200, overflow: "auto" }}>
			<div style={{ height: 3000 }} />
			<div key={name}>{CASES[name]}</div>
		</div>
	);
};

export const DocumentDoesNotGrow: Story = {
	render: () => <InnerScroll />,
	play: async ({ canvas }) => {
		const page = document.documentElement;
		const before = page.scrollHeight;
		const scroller = canvas.getByTestId("scroller");
		const grown: string[] = [];
		for (const name of Object.keys(CASES)) {
			flushSync(() => show(name));
			// 접근성을 위한 것은 effect 뒤에 붙기도 한다.
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			await expect(scroller.scrollHeight, name).toBeGreaterThan(3000);
			if (page.scrollHeight > before) grown.push(`${name}: 문서 +${page.scrollHeight - before}px`);
			for (const each of scroller.querySelectorAll("*")) {
				if (getComputedStyle(each).position !== "absolute") continue;
				if (!hasBaseInside(each, scroller)) grown.push(`${name}: ${each.tagName} 의 기준이 부품 밖이다`);
			}
		}
		await expect(grown).toEqual([]);
	},
};
