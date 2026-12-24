import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import type { Key, Selection } from "react-aria-components";
import { expect, fn, screen, waitFor } from "storybook/test";

import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { VirtualList } from "../../components/virtual-list/VirtualList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { engine } from "../test-utils/engine.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 탭이나 줄을 누르면 고르기 전에 치던 칸이 `blur` 를 받는다. 나갈 때 저장하는 칸이 고르는 순간 사라지면 친 글이 없어졌다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const log = fn<(what: string) => void>();
const logged = () => log.mock.calls.map(([what]) => what);

const Field = ({ id }: { id: string }) => {
	const [text, setText] = useState("");
	return (
		<input
			aria-label={`칸 ${id}`}
			value={text}
			onChange={(event) => setText(event.target.value)}
			onBlur={() => log(`저장 ${text}`)}
		/>
	);
};

const DOCS = [
	{ id: "a", name: "가" },
	{ id: "b", name: "나" },
];
type Pick = (key: Key | Selection) => void;
type Doc = (typeof DOCS)[number];
const idOf = (doc: Doc) => doc.id;
const nameOf = (doc: Doc) => doc.name;

const WIDGETS: Record<string, (selected: string, pick: Pick, field: ReactNode) => ReactNode> = {
	Tabs: (selected, pick, field) => (
		<Tabs selectedKey={selected} onSelectionChange={pick}>
			<TabList aria-label="목록">
				<Tab id="a">가</Tab>
				<Tab id="b">나</Tab>
			</TabList>
			<TabPanel key={selected} id={selected}>
				{field}
			</TabPanel>
		</Tabs>
	),
	DocTabList: (selected, pick, field) => (
		<Tabs selectedKey={selected} onSelectionChange={pick}>
			<DocTabList label="목록" items={DOCS} getKey={idOf} getText={nameOf} onClose={({ id }) => log(`닫기 ${id}`)} />
			<TabPanel key={selected} id={selected}>
				{field}
			</TabPanel>
		</Tabs>
	),
	Tree: (selected, pick, field) => (
		<>
			<Tree
				aria-label="목록"
				selectionMode="single"
				selectionBehavior="replace"
				selectedKeys={[selected]}
				onSelectionChange={pick}
			>
				<TreeItem id="a" title="가" />
				<TreeItem id="b" title="나" />
			</Tree>
			{field}
		</>
	),
	Table: (selected, pick, field) => (
		<>
			<Table aria-label="목록" selectionMode="single" selectedKeys={[selected]} onSelectionChange={pick}>
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column>일</Column>
				</TableHeader>
				<TableBody>
					{DOCS.map(({ id, name }) => (
						<Row key={id} id={id}>
							<Cell>{name}</Cell>
							<Cell>
								<Button label={`${name} 열기`} preventFocusOnPress onClick={() => log(`단추 ${id}`)} />
							</Cell>
						</Row>
					))}
				</TableBody>
			</Table>
			{field}
		</>
	),
	VirtualList: (selected, pick, field) => (
		<>
			<div style={{ height: 120 }}>
				<VirtualList
					label="목록"
					items={DOCS}
					getKey={idOf}
					getText={nameOf}
					selectionMode="single"
					selectionBehavior="replace"
					selectedKeys={[selected]}
					onSelectionChange={pick}
				>
					{nameOf}
				</VirtualList>
			</div>
			{field}
		</>
	),
};

const Subject = ({ name }: { name: string }) => {
	const [selected, setSelected] = useState("a");
	const pick: Pick = (key) => {
		const next = String(typeof key === "object" ? [...key][0] : key);
		if (next === selected) return;
		log(`고름 ${next}`);
		setSelected(next);
	};
	return WIDGETS[name]!(selected, pick, <Field key={selected} id={selected} />);
};

const type = async (text: string) => {
	const user = await trustedUserEvent();
	if (!user) return null;
	const field = await screen.findByRole("textbox", { name: "칸 a" });
	await user.click(field);
	if (text) await user.keyboard(text);
	log.mockClear();
	return { user, field };
};
const rowOrTab = (name: string) => screen.getByText(name, { exact: true });

const savesFirst = (name: string): Story => ({
	render: () => <Subject name={name} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(screen.getByRole("textbox", { name: "칸 b" })).toBeInTheDocument());
		await expect(logged()).toEqual(["저장 abc", "고름 b"]);
	},
});

export const InTabs = savesFirst("Tabs");
export const InDocTabList = savesFirst("DocTabList");
export const InTree = savesFirst("Tree");
export const InTable = savesFirst("Table");
export const InVirtualList = savesFirst("VirtualList");

/** 한글을 조합하는 중에 눌러도 조합하던 글자까지 저장된다. */
export const WhileComposing: Story = {
	render: () => <Subject name="Tabs" />,
	play: async () => {
		const commands = await browserCommands();
		const typed = await type("");
		if (!commands || !typed || engine() !== "chromium") return;
		await commands.composeText("한그");
		await expect(typed.field).toHaveValue("한그");
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(logged()).toEqual(["저장 한그", "고름 b"]));
	},
};

/** 칸을 떠날 때 값을 굳히는 우리 입력도 값을 잃지 않는다. */
export const NumberIsCommitted: Story = {
	render: () => (
		<Tabs onSelectionChange={() => {}}>
			<TabList aria-label="목록">
				<Tab id="a">가</Tab>
				<Tab id="b">나</Tab>
			</TabList>
			<TabPanel id="a">
				<NumberInput aria-label="개수" defaultValue={3} onChange={(value) => log(`굳힘 ${value}`)} />
			</TabPanel>
			<TabPanel id="b">나의 내용</TabPanel>
		</Tabs>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		log.mockClear();
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "개수" });
		await user.click(input);
		input.select();
		await user.keyboard("12");
		await user.click(rowOrTab("나"));
		await waitFor(() => expect(input.isConnected).toBe(false));
		await expect(logged()).toEqual(["굳힘 12"]);
	},
};

/** 고르지 않는 누름은 칸의 포커스를 뺏지 않거나, 저장한 뒤 제 일을 한다. */
export const OtherPresses: Story = {
	render: () => (
		<>
			<Subject name="Table" />
			<Tabs>
				<TabList aria-label="막힌 탭">
					<Tab id="x">엑스</Tab>
					<Tab id="y" isDisabled>
						와이
					</Tab>
				</TabList>
				<TabPanel id="x">.</TabPanel>
				<TabPanel id="y">.</TabPanel>
			</Tabs>
		</>
	),
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(screen.getByText("와이"), { force: true });
		await expect(typed.field, "막힌 탭이 포커스를 가져갔다").toHaveFocus();
		await expect(logged()).toEqual([]);
		await typed.user.click(screen.getByRole("button", { name: "나 열기" }));
		await expect(logged()).toEqual(["단추 b"]);
		await expect(typed.field, "줄 안의 단추가 줄에 포커스를 줬다").toHaveFocus();

		// 손가락은 누르는 것이 밀기의 시작일 수 있다. 뗄 때 고르고, 그 전에 포커스가 옮겨 간다.
		screen.getByText("엑스").dispatchEvent(
			new PointerEvent("pointerdown", {
				bubbles: true,
				cancelable: true,
				pointerType: "touch",
				button: 0,
				pointerId: 9,
			}),
		);
		await expect(typed.field).toHaveFocus();
	},
};

const Inline = () => {
	const [selected, setSelected] = useState("a");
	return (
		<Table
			aria-label="목록"
			selectionMode="single"
			selectedKeys={[selected]}
			onSelectionChange={(keys) => {
				const next = String([...keys][0]);
				log(`고름 ${next}`);
				setSelected(next);
			}}
		>
			<TableHeader>
				<Column isRowHeader>이름</Column>
			</TableHeader>
			<TableBody>
				{DOCS.map(({ id, name }) => (
					<Row key={id} id={id}>
						<Cell>{id === selected ? <Field id={id} /> : name}</Cell>
					</Row>
				))}
			</TableBody>
		</Table>
	);
};

/** 줄 안에서 고치다 다른 줄을 눌러도 같다. */
export const FieldInAnotherRow: Story = {
	render: () => <Inline />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(screen.getByRole("textbox", { name: "칸 b" })).toBeInTheDocument());
		await expect(logged()).toEqual(["저장 abc", "고름 b"]);
	},
};

/** 문서 탭의 닫기는 전처럼 치던 칸을 떠나지 않는다. */
export const CloseKeepsFocus: Story = {
	render: () => <Subject name="DocTabList" />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(screen.getByRole("button", { name: /^나.*닫기/, hidden: true }));
		await expect(logged()).toEqual(["닫기 b"]);
		await expect(typed.field).toHaveFocus();
	},
};
