import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect } from "storybook/test";

import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { SettingsGroup } from "../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Field } from "../../form/Field.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Card, CardBody, CardHeader } from "../../primitives/card/Card.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Progress } from "../../primitives/progress/Progress.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";

/**
 * 앱에 이미 있는 CSS 와 함께 살 수 있는가.
 *
 * 여러 앱에서 실제로 `button { … }` 이 우리 단추를 흰색으로 만들었다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

/** 앱이 흔히 두는 태그 규칙. 값은 새면 바로 보이도록 일부러 지나치다. */
const APP_RULES = `
	button, input, select, textarea { font: 700 21px serif; background: rgb(255, 0, 0); color: rgb(0, 0, 255);
		border: 3px dashed rgb(0, 255, 0); border-radius: 17px; padding: 9px 31px; margin: 5px; box-shadow: 0 0 9px red;
		letter-spacing: 3px; text-transform: uppercase; }
	h1, h2, h3, p, label { margin: 13px; font: 900 33px serif; color: rgb(0, 0, 255); letter-spacing: 3px; }
	ul, ol, dl { margin: 13px; padding: 41px; list-style: square; }
	table { border-collapse: collapse; border: 3px solid red; margin: 13px; background: rgb(255, 0, 0); }
	th, td { padding: 19px; border: 3px solid red; font: 900 33px serif; background: rgb(255, 0, 0); }
	a { color: rgb(0, 0, 255); text-decoration: underline; }
	svg { margin: 5px; }
	button, input, select, textarea, label, table, td, th, li { min-height: 52px; max-width: 90px; opacity: 0.5;
		transform: translateY(-3px); filter: brightness(1.4); text-shadow: 0 0 3px red; }
	input, select, textarea, table { width: 100%; height: 50px; }
`;

const Samples = (): ReactNode => (
	<div className="ui-root" style={{ display: "grid", gap: 12, width: 640 }}>
		<div>
			<Button>저장</Button>
			<Button color="danger">삭제</Button>
			<Button disabled>저장</Button>
		</div>
		<Field label="이름" description="세 글자 이상">
			<TextInput defaultValue="회의록" />
		</Field>
		<Field label="메모" isInvalid errorMessage="비어 있습니다">
			<Textarea defaultValue="여러 줄" />
		</Field>
		<Select aria-label="기간" defaultSelectedKey="7">
			<SelectItem id="7">최근 7일</SelectItem>
		</Select>
		<Checkbox defaultSelected>자동 저장</Checkbox>
		<RadioGroup aria-label="주기" defaultValue="a">
			<Radio value="a">매일</Radio>
			<Radio value="b">매주</Radio>
		</RadioGroup>
		<Switch defaultSelected>알림</Switch>
		<SettingsGroup title="입력">
			<SettingsRow label="언어" description="다음부터 적용됩니다" status="saved">
				<NativeSelect>
					<option>한국어</option>
				</NativeSelect>
			</SettingsRow>
		</SettingsGroup>
		<SegmentedControl aria-label="보기" defaultValue="a">
			<Segment value="a">전체</Segment>
			<Segment value="b">사진</Segment>
		</SegmentedControl>
		<Tabs>
			<TabList aria-label="탭">
				<Tab id="a">하나</Tab>
				<Tab id="b">둘</Tab>
			</TabList>
			<TabPanel id="a">내용</TabPanel>
		</Tabs>
		<List>
			<ListItem title="세션" href="#s" isCurrent>
				설명
			</ListItem>
			<ListItem title="파일" onClick={() => {}} />
		</List>
		<Table aria-label="표">
			<TableHeader>
				<Column isRowHeader>이름</Column>
				<Column align="end">크기</Column>
			</TableHeader>
			<TableBody>
				<Row>
					<Cell>a.txt</Cell>
					<Cell align="end">12</Cell>
				</Row>
			</TableBody>
		</Table>
		<Card>
			<CardHeader>제목</CardHeader>
			<CardBody>본문</CardBody>
		</Card>
		<Alert color="danger" title="불러오지 못했습니다">
			다시 해 주세요
		</Alert>
		<div>
			<Badge color="success">완료</Badge>
		</div>
		<Progress value={60} aria-label="진행" />
	</div>
);

const snapshot = (root: Element) =>
	[root, ...root.querySelectorAll("*")]
		// 화면에서 감춘 네이티브 입력은 모양이 뜻이 없다.
		.filter((element) => element.closest('[style*="clip-path"], [data-testid="hidden-select-container"]') === null)
		.map((element) => {
			const style = getComputedStyle(element);
			const values = Object.fromEntries(
				[...style].filter((name) => !name.startsWith("--")).map((name) => [name, style.getPropertyValue(name)]),
			);
			return { label: `${element.tagName.toLowerCase()}.${element.getAttribute("class") ?? ""}`, values };
		});

export const AppTagRulesDoNotLeak: Story = {
	render: () => <Samples />,
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector(".ui-root")!;
		await settleTransitions(root, { subtree: true });
		const before = snapshot(root);
		await expect(before.length).toBeGreaterThan(50);

		const sheet = document.createElement("style");
		sheet.textContent = `@layer legacy {${APP_RULES}}`;
		document.head.append(sheet);
		try {
			// 접지 — 규칙이 정말 걸리는가.
			const probe = document.createElement("button");
			document.body.append(probe);
			await expect(getComputedStyle(probe).borderTopStyle).toBe("dashed");
			probe.remove();

			await settleTransitions(root, { subtree: true });
			const after = snapshot(root);
			const leaks = after.flatMap(({ label, values }, index) =>
				Object.entries(values)
					.filter(([name, value]) => before[index]!.values[name] !== value)
					.map(([name, value]) => `${label.slice(0, 80)} ${name}: ${before[index]!.values[name]} → ${value}`),
			);
			await expect(leaks).toEqual([]);
		} finally {
			sheet.remove();
		}
	},
};

/** 앱이 일부러 준 클래스는 언제나 이긴다. 레이어가 근거라서 특이도도, 상태도 상관없다. */
export const AppClassesWin: Story = {
	render: () => (
		<div>
			<Button className="rounded-none bg-red-500" data-testid="utility">
				저장
			</Button>
			<Button data-testid="unlayered">저장</Button>
		</div>
	),
	play: async ({ canvas }) => {
		const utility = canvas.getByTestId("utility");
		await expect(getComputedStyle(utility).borderRadius).toBe("0px");
		const reference = document.createElement("span");
		reference.className = "bg-red-500";
		document.body.append(reference);
		await expect(getComputedStyle(utility).backgroundColor).toBe(getComputedStyle(reference).backgroundColor);
		reference.remove();

		const sheet = document.createElement("style");
		sheet.textContent = "button { border-radius: 19px }";
		document.head.append(sheet);
		try {
			await expect(getComputedStyle(canvas.getByTestId("unlayered")).borderRadius).toBe("19px");
		} finally {
			sheet.remove();
		}
	},
};
