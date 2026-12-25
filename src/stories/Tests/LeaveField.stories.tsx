import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { type Key, type Selection, useDragAndDrop } from "react-aria-components";
import { flushSync } from "react-dom";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { VirtualList } from "../../components/virtual-list/VirtualList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { dragTo } from "../test-utils/dragTo.ts";
import { engine } from "../test-utils/engine.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 탭이나 줄을 마우스로 누르면 치던 칸이 `blur` 를 받고, 그다음 앱이 고른 것을 안다. 두 쪽을 함께 지킨다.
 * - 고르면 칸이 사라지는 화면: `blur` 가 뒤면 나갈 때 저장하는 글이 없어진다.
 * - 칸을 떠나면 목록이 사라지는 화면(자동 완성): 고르기가 정해지기 전에 떠나면 고른 것이 없어진다.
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

/** 낭독기와 음성 제어는 `pointerdown` 없이 `click` 만 보낸다. */
const savesFirstByClick = (name: string): Story => ({
	render: () => <Subject name={name} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		rowOrTab("나").click();
		await waitFor(() => expect(screen.getByRole("textbox", { name: "칸 b" })).toBeInTheDocument());
		await expect(logged()).toEqual(["저장 abc", "고름 b"]);
	},
});

export const ByClickInTabs = savesFirstByClick("Tabs");
export const ByClickInDocTabList = savesFirstByClick("DocTabList");
export const ByClickInTree = savesFirstByClick("Tree");
export const ByClickInTable = savesFirstByClick("Table");
export const ByClickInVirtualList = savesFirstByClick("VirtualList");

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

const Suggest = ({ name, whileSaving }: { name: string; whileSaving: boolean }) => {
	const [text, setText] = useState("");
	const [isShown, setShown] = useState(true);
	return (
		<>
			<input
				aria-label="칸 a"
				value={text}
				onChange={(event) => setText(event.target.value)}
				onBlur={() => {
					log("떠남");
					setShown(false);
				}}
			/>
			{isShown
				? WIDGETS[name]!("a", (key) => log(`고름 ${String(typeof key === "object" ? [...key][0] : key)}`), null)
				: whileSaving
					? "불러오는 중"
					: null}
		</>
	);
};

const picksBeforeClosing = (name: string): Story => ({
	render: () => <Suggest name={name} whileSaving={name === "Tree"} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(screen.queryByText("나", { exact: true })).toBeNull());
		await expect(logged()).toEqual(["떠남", "고름 b"]);
	},
});

/** 칸을 떠나면 닫히는 목록에서도 고른 것이 남는다. */
export const SuggestTabs = picksBeforeClosing("Tabs");
export const SuggestDocTabList = picksBeforeClosing("DocTabList");
export const SuggestTree = picksBeforeClosing("Tree");
export const SuggestTable = picksBeforeClosing("Table");
export const SuggestVirtualList = picksBeforeClosing("VirtualList");

/** 글을 치다가 줄을 마우스로 눌러도 키보드용 테두리는 안 뜬다. */
export const NoRingAfterMouse: Story = {
	render: () => <Subject name="Table" />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(logged()).toEqual(["저장 abc", "고름 b"]));
		await expect(document.querySelectorAll("[data-focus-visible]")).toHaveLength(0);
		await expect(document.activeElement!.closest('[role="grid"]')).not.toBeNull();
		await expect(getComputedStyle(document.activeElement!).outlineWidth).toBe("0px");
	},
};

const DraggableTree = ({ selected, pick }: { selected: string; pick: Pick }) => {
	const { dragAndDropHooks } = useDragAndDrop({
		getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
		onReorder: ({ keys, target }) => log(`옮김 ${[...keys].join()} ${target.key}`),
	});
	return (
		<Tree
			aria-label="목록"
			selectionMode="single"
			selectionBehavior="replace"
			selectedKeys={[selected]}
			onSelectionChange={pick}
			dragAndDropHooks={dragAndDropHooks}
		>
			<TreeItem id="a" title="가" />
			<TreeItem id="b" title="나" />
			<TreeItem id="c" title="다" />
		</Tree>
	);
};

const DraggableTabs = ({ selected, pick, field }: { selected: string; pick: Pick; field: ReactNode }) => {
	const [docs, setDocs] = useState([...DOCS, { id: "c", name: "다" }]);
	return (
		<Tabs selectedKey={selected} onSelectionChange={pick}>
			<DocTabList
				label="목록"
				items={docs}
				getKey={idOf}
				getText={nameOf}
				onClose={() => {}}
				onReorder={(next) => {
					log(`옮김 ${next.map(idOf).join("")}`);
					setDocs([...next]);
				}}
			/>
			<TabPanel key={selected} id={selected}>
				{field}
			</TabPanel>
		</Tabs>
	);
};

const Draggable = ({ name }: { name: "Tree" | "DocTabList" }) => {
	const [selected, setSelected] = useState("a");
	const pick: Pick = (key) => {
		const next = String(typeof key === "object" ? [...key][0] : key);
		if (next === selected) return;
		log(`고름 ${next}`);
		setSelected(next);
	};
	const field = <Field key={selected} id={selected} />;
	return name === "Tree" ? (
		<>
			<DraggableTree selected={selected} pick={pick} />
			{field}
		</>
	) : (
		<DraggableTabs selected={selected} pick={pick} field={field} />
	);
};

const dragsAndSaves = (name: "Tree" | "DocTabList"): Story => ({
	render: () => <Draggable name={name} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		// 문서 탭은 `role=tab` 을 주면 Vitest 가 `::after` 의 글까지 이름으로 읽어 멈춘다. 안쪽 글자를 준다.
		const isTree = name === "Tree";
		const target = isTree ? rowOrTab("다").closest<HTMLElement>('[role="row"]')! : rowOrTab("가");
		await dragTo(rowOrTab("나"), target, isTree ? { x: 40, y: target.offsetHeight - 2 } : { x: 2, y: 4 });
		await waitFor(() => expect(logged().some((what) => what.startsWith("옮김"))).toBe(true));
		await expect(logged().filter((what) => what.startsWith("저장"))).toEqual(["저장 abc"]);
		if (logged().includes("고름 b"))
			await expect(logged().indexOf("저장 abc")).toBeLessThan(logged().indexOf("고름 b"));
	},
});

/** 끌 수 있는 줄과 탭은 끌리고, 치던 글도 한 번 저장된다. */
export const DraggingTree = dragsAndSaves("Tree");
export const DraggingDocTabList = dragsAndSaves("DocTabList");

const clicksDraggable = (name: "Tree" | "DocTabList"): Story => ({
	render: () => <Draggable name={name} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(screen.getByRole("textbox", { name: "칸 b" })).toBeInTheDocument());
		await expect(logged()).toEqual(["저장 abc", "고름 b"]);
	},
});
export const ClickingDraggableTree = clicksDraggable("Tree");
export const ClickingDraggableDocTabList = clicksDraggable("DocTabList");

/** 손가락으로 눌러도 저장이 먼저다. */
export const ByTouch: Story = {
	render: () => (
		<>
			{["Tabs", "DocTabList", "Tree", "Table", "VirtualList"].map((name) => (
				<section key={name} aria-label={name}>
					<Subject name={name} />
				</section>
			))}
		</>
	),
	play: async () => {
		const commands = await browserCommands();
		const user = await trustedUserEvent();
		if (!commands || !user || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			for (const section of screen.getAllByRole("region")) {
				const field = within(section).getByRole("textbox");
				await user.click(field);
				await user.keyboard("abc");
				log.mockClear();
				const row = within(section).getByText("나", { exact: true });
				row.scrollIntoView({ block: "center" });
				row.setAttribute("data-tap", "");
				await commands.tapMarked();
				await waitFor(() => expect(logged(), section.getAttribute("aria-label")!).toEqual(["저장 abc", "고름 b"]));
				row.removeAttribute("data-tap");
			}
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};

const Guarded = ({ name }: { name: string }) => (
	<div
		role="presentation"
		onPointerDownCapture={(event) => event.target instanceof HTMLInputElement || event.preventDefault()}
	>
		<Suggest name={name} whileSaving={false} />
	</div>
);

/** 앱이 누름을 막아 포커스를 지키면 우리도 옮기지 않는다. 고르기는 된다. */
export const GuardedKeepsFocus: Story = {
	render: () => <Guarded name="Tree" />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(logged()).toEqual(["고름 b"]));
		await expect(typed.field).toHaveFocus();
	},
};

const Checks = ({ name }: { name: "Tree" | "Table" }) => {
	const [selected, setSelected] = useState<Selection>(new Set<Key>());
	const common = {
		"aria-label": "목록",
		selectionMode: "multiple" as const,
		selectedKeys: selected,
		onSelectionChange: (keys: Selection) => {
			log(`고름 ${[...keys].join()}`);
			flushSync(() => setSelected(keys));
		},
	};
	return (
		<>
			{name === "Tree" ? (
				<Tree {...common} selectionBehavior="toggle" showCheckbox>
					<TreeItem id="a" title="가" />
					<TreeItem id="b" title="나" />
				</Tree>
			) : (
				<Table {...common}>
					<TableHeader>
						<Column isRowHeader>이름</Column>
					</TableHeader>
					<TableBody>
						{DOCS.map((doc) => (
							<Row key={doc.id} id={doc.id}>
								<Cell>{doc.name}</Cell>
							</Row>
						))}
					</TableBody>
				</Table>
			)}
			{[...selected].length === 0 ? <Field id="a" /> : null}
		</>
	);
};

const checksAfterSaving = (name: "Tree" | "Table"): Story => ({
	render: () => <Checks name={name} />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		const row = rowOrTab("나").closest<HTMLElement>('[role="row"]')!;
		await typed.user.click(within(row).getByRole("checkbox").closest("label")!);
		await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
		await expect(logged()).toEqual(["저장 abc", "고름 b"]);
	},
});

/** 줄의 체크박스로 골라도 같다. 앱이 그 자리에서 바로 칸을 치워도 글이 남는다. */
export const CheckboxInTree = checksAfterSaving("Tree");
export const CheckboxInTable = checksAfterSaving("Table");

/** 앱이 `onSelectionChange` 를 안 줘도 칸은 사라진다. */
export const Uncontrolled: Story = {
	render: () => (
		<Tabs>
			<TabList aria-label="목록">
				<Tab id="a">가</Tab>
				<Tab id="b">나</Tab>
			</TabList>
			<TabPanel id="a">
				<Field id="a" />
			</TabPanel>
			<TabPanel id="b">나의 내용</TabPanel>
		</Tabs>
	),
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(rowOrTab("나"));
		await waitFor(() => expect(screen.getByText("나의 내용")).toBeVisible());
		await expect(logged()).toEqual(["저장 abc"]);
	},
};

const Shrinking = () => {
	const [docs, setDocs] = useState(DOCS);
	return (
		<>
			<Tabs onSelectionChange={(key) => log(`고름 ${key}`)}>
				<TabList aria-label="목록">
					{docs.map(({ id, name }) => (
						<Tab key={id} id={id}>
							{name}
						</Tab>
					))}
				</TabList>
				{docs.map(({ id }) => (
					<TabPanel key={id} id={id}>
						{id}
					</TabPanel>
				))}
			</Tabs>
			<Field id="a" />
			<Button label="첫 탭 치우기" preventFocusOnPress onClick={() => flushSync(() => setDocs(DOCS.slice(1)))} />
		</>
	);
};

/** 고른 탭이 사라져 부품이 다른 탭을 고를 때는 치던 칸을 건드리지 않는다. */
export const RemovedTabKeepsFocus: Story = {
	render: () => <Shrinking />,
	play: async () => {
		const typed = await type("abc");
		if (!typed) return;
		await typed.user.click(screen.getByRole("button", { name: "첫 탭 치우기" }));
		await waitFor(() => expect(logged()).toEqual(["고름 b"]));
		await expect(typed.field).toHaveFocus();
	},
};

/** 반쯤 잘린 줄을 눌러도 누르는 순간 목록이 밀리지 않는다. */
export const CutRowDoesNotJump: Story = {
	render: () => (
		<>
			<div data-testid="굴리는 상자" style={{ height: 50, overflow: "auto" }}>
				<Subject name="Tree" />
			</div>
			<input aria-label="칸 밖" />
		</>
	),
	play: async () => {
		const user = await trustedUserEvent();
		const commands = await browserCommands();
		if (!user || !commands) return;
		await user.click(screen.getByRole("textbox", { name: "칸 밖" }));
		log.mockClear();
		const box = screen.getByTestId("굴리는 상자");
		const row = rowOrTab("나").closest<HTMLElement>('[role="row"]')!;
		box.scrollTop = 0;
		const visible = box.getBoundingClientRect().bottom - row.getBoundingClientRect().top;
		await expect(visible).toBeGreaterThan(4);
		await expect(visible).toBeLessThan(row.offsetHeight);
		await user.hover(box, { position: { x: 60, y: 50 - visible / 2 } });
		await commands.setRealPointerDown(true);
		await waitFor(() => expect(logged()).toEqual(["고름 b"]));
		const scrolled = box.scrollTop;
		await commands.setRealPointerDown(false);
		await expect(scrolled).toBe(0);
	},
};
