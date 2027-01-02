import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { type DocTabDragEvent, docTabIndexAt, DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { ReorderList } from "../../components/reorder-list/ReorderList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { centerOf, grab } from "../test-utils/dragTo.ts";
import { engine } from "../test-utils/engine.ts";
import { settleMotion } from "../test-utils/motion.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 마우스로 끌어 순서를 바꾸는 것은 포인터 이벤트로 한다. HTML5 의 끌기는 파일 놓기를 받는 Tauri 창에서 안 된다.
 *
 * 그 창을 여기서 띄울 수는 없으므로 브라우저의 끌기가 아예 시작되지 않는 것을 잰다(`dragstart` 가 막힌다).
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const reordered = fn<(names: string[]) => void>();
const previewed = fn<(names: string[] | null) => void>();
const pressed = fn<(name: string) => void>();

type ListProps = {
	names: string[];
	fixed?: string[];
	heights?: Record<string, number>;
	selectionMode?: "multiple";
	onRow?: (name: string) => void;
};

const List = ({ names, fixed = [], heights = {}, selectionMode }: ListProps) => {
	const [items, setItems] = useState(names);
	return (
		<div style={{ width: 280 }}>
			<ReorderList
				label="차례"
				items={items}
				getKey={(name) => name}
				getText={(name) => name}
				isFixed={fixed.length === 0 ? undefined : (name) => fixed.includes(name)}
				selectionMode={selectionMode}
				onReorderPreview={previewed}
				onReorder={(next) => {
					setItems(next);
					reordered(next);
				}}
			>
				{(name) => (
					<div data-content={name} style={{ height: heights[name], display: "flex", gap: 8 }}>
						<span style={{ flexGrow: 1 }}>{name}</span>
						<Button size="sm" label={`${name} 열기`} onClick={() => pressed(name)} />
					</div>
				)}
			</ReorderList>
		</div>
	);
};

const rowNames = () => [...document.querySelectorAll("[data-content]")].map((row) => row.getAttribute("data-content"));
const row = (name: string) => document.querySelector<HTMLElement>(`[data-content="${name}"]`)!.closest("[role=row]")!;
const grip = (name: string) => row(name).querySelector('[slot="drag"]')!;
/** 화면에서 위아래로 놓인 차례. DOM 의 차례와 달리 비켜 준 것이 보인다. */
const seen = () => rowNames().sort((a, b) => row(a!).getBoundingClientRect().top - row(b!).getBoundingClientRect().top);

/** 끄는 줄이 포인터를 따라오고 나머지는 비켜 준다. 놓기 전에는 DOM 이 그대로다. 브라우저의 끌기는 시작되지 않는다. */
export const RowsFollowThePointer: Story = {
	render: () => <List names={["가", "나", "다", "라"]} heights={{ 나: 90 }} />,
	play: async () => {
		const drags = fn();
		const clicks = fn();
		document.addEventListener("dragstart", drags);
		document.addEventListener("click", clicks);
		const { top } = row("가").getBoundingClientRect();
		const far = row("다").getBoundingClientRect().bottom - row("가").getBoundingClientRect().bottom;
		const held = await grab(grip("가"));
		if (!held) return;
		await held.by(0, 3);
		await expect(previewed).not.toHaveBeenCalled();
		await held.by(0, far - 3);
		await expect(row("가").getBoundingClientRect().top).toBeCloseTo(top + far, 0);
		await waitFor(() => expect(seen()).toEqual(["나", "다", "가", "라"]));
		await expect(grip("가"), "끄는 동안에도 손잡이가 눌려 있다").not.toHaveAttribute("data-pressed");
		await expect(rowNames()).toEqual(["가", "나", "다", "라"]);
		await expect(previewed).toHaveBeenLastCalledWith(["나", "다", "가", "라"]);
		await expect(reordered).not.toHaveBeenCalled();
		await held.drop();
		await waitFor(() => expect(rowNames()).toEqual(["나", "다", "가", "라"]));
		await expect(previewed).toHaveBeenLastCalledWith(null);
		await expect(reordered).toHaveBeenCalledTimes(1);
		await expect(row("가")).not.toHaveAttribute("style", expect.stringContaining("transform"));
		await expect(drags).not.toHaveBeenCalled();
		await new Promise((resolve) => setTimeout(resolve, 150));
		await expect(clicks, "놓은 것이 누름이 됐다").not.toHaveBeenCalled();
		document.removeEventListener("dragstart", drags);
		document.removeEventListener("click", clicks);
	},
};

/** Escape 와 목록 밖에 놓은 것은 되돌린다. 목록을 담은 창은 닫히지 않는다. */
export const CancelledInDialog: Story = {
	render: () => (
		<Dialog title="설정" isOpen onOpenChange={() => pressed("닫힘")}>
			<List names={["가", "나", "다"]} />
		</Dialog>
	),
	play: async () => {
		await screen.findByRole("dialog");
		const user = await trustedUserEvent();
		const held = await grab(grip("가"));
		if (!held || !user) return;
		await held.by(0, 60);
		await waitFor(() => expect(seen()[0]).toBe("나"));
		await user.keyboard("{Escape}");
		await waitFor(() => expect(seen()).toEqual(["가", "나", "다"]));
		await held.by(0, 40);
		await held.drop();
		await expect(reordered).not.toHaveBeenCalled();
		await expect(pressed).not.toHaveBeenCalled();

		const again = await grab(grip("가"));
		await again!.by(0, 60);
		await again!.by(400, 0);
		await waitFor(() => expect(seen()).toEqual(["가", "나", "다"]));
		await again!.drop();
		await expect(reordered).not.toHaveBeenCalled();

		// 그만둔 뒤에도 누르기와 Escape 가 그대로 듣는다.
		await user.click(screen.getByRole("button", { name: "나 열기" }));
		await expect(pressed).toHaveBeenLastCalledWith("나");
		await user.keyboard("{Escape}");
		await expect(pressed).toHaveBeenLastCalledWith("닫힘");
		await expect(pressed).toHaveBeenCalledTimes(2);
	},
};

/** 붙박이 줄은 손잡이가 막히고 밀려나지 않는다. 키보드로 옮겨도 같다. */
export const FixedRows: Story = {
	render: () => <List names={["가", "나", "붙박이", "다"]} fixed={["붙박이"]} />,
	play: async () => {
		await expect(getComputedStyle(grip("붙박이")).visibility).toBe("hidden");
		const user = await trustedUserEvent();
		const held = await grab(grip("가"));
		if (!held || !user) return;
		await held.by(0, 400);
		await waitFor(() => expect(seen()).toEqual(["나", "다", "붙박이", "가"]));
		await held.drop();
		await waitFor(() => expect(rowNames()).toEqual(["나", "다", "붙박이", "가"]));

		(grip("나") as HTMLElement).focus();
		await user.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toContain("다"));
		await user.keyboard("{End}{Enter}");
		await waitFor(() => expect(rowNames()).toEqual(["다", "가", "붙박이", "나"]));
	},
};

/** 고른 줄을 끌면 고른 줄이 함께 간다. */
export const SelectedRowsMoveTogether: Story = {
	render: () => <List names={["가", "나", "다", "라"]} selectionMode="multiple" />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(within(canvasElement).getByText("가"));
		await user.click(within(canvasElement).getByText("다"));
		const held = await grab(grip("가"));
		await held!.by(0, 400);
		await held!.drop();
		await waitFor(() => expect(rowNames()).toEqual(["나", "라", "가", "다"]));
	},
};

const Outer = () => {
	const [items, setItems] = useState(["밖 1", "밖 2"]);
	return (
		<ReorderList label="바깥" items={items} getKey={String} getText={String} onReorder={setItems}>
			{(name) => (
				<div data-content={name}>
					{name}
					{name === "밖 1" ? <List names={["가", "나", "다"]} /> : null}
				</div>
			)}
		</ReorderList>
	);
};

/** 줄 안의 목록을 끌어도 바깥 줄은 그대로다. */
export const NestedList: Story = {
	render: () => <Outer />,
	play: async () => {
		const held = await grab(grip("가"));
		if (!held) return;
		await held.by(0, 36);
		await expect((row("밖 1") as HTMLElement).style.transform).toBe("");
		await held.drop();
		await waitFor(() => expect(reordered).toHaveBeenCalledTimes(1));
		await expect(rowNames()).toEqual(["밖 1", "나", "가", "다", "밖 2"]);
	},
};

const SCROLLED = ["아주 긴 문서 하나", "아주 긴 문서 둘", "아주 긴 문서 셋", "아주 긴 문서 넷"];

/** 반쯤 가려진 탭을 누르면 띠가 밀린다. 그래도 탭이 포인터에서 튀지 않는다. */
export const PressedTabScrollsIntoView: Story = {
	render: function Render() {
		const [docs, setDocs] = useState(SCROLLED);
		return (
			<div data-testid="칸" style={{ width: 900 }}>
				<Pane label="문서" docs={docs} setDocs={setDocs} />
			</div>
		);
	},
	play: async () => {
		const list = strip("문서");
		const half = boxOfTab(SCROLLED[2]!);
		// 글꼴마다 탭의 폭이 다르다. 띠의 끝을 누를 자리 바로 뒤에 둔다.
		const end = centerOf(nameOf(SCROLLED[2]!)).x + 14;
		screen.getByTestId("칸").style.width = `${end - list.getBoundingClientRect().left}px`;
		const edge = list.getBoundingClientRect().right;
		await expect(half.getBoundingClientRect().right).toBeGreaterThan(edge);
		const before = half.getBoundingClientRect().left;
		const held = await grab(nameOf(SCROLLED[2]!));
		if (!held) return;
		await waitFor(() => expect(list.scrollLeft).toBeGreaterThan(0));
		await held.by(-20, 0);
		// 누른 자리가 그대로 포인터 아래에 온다.
		await expect(Math.abs(half.getBoundingClientRect().left - (before - 20))).toBeLessThan(2);
		await held.drop();
	},
};

const MANY = Array.from({ length: 40 }, (_, index) => `줄 ${index + 1}`);

/** 구르는 상자의 끝에 대고 있으면 밀린다. */
export const LongListScrolls: Story = {
	render: () => (
		<div data-testid="scroller" style={{ height: 240, overflowY: "auto", width: 320 }}>
			<List names={MANY} />
		</div>
	),
	play: async ({ canvasElement }) => {
		const scroller = within(canvasElement).getByTestId("scroller");
		const box = scroller.getBoundingClientRect();
		const held = await grab(grip("줄 1"));
		if (!held) return;
		await held.move({ x: box.left + 20, y: box.bottom - 4 });
		await waitFor(() => expect(scroller.scrollTop).toBe(scroller.scrollHeight - scroller.clientHeight), {
			timeout: 8000,
		});
		await held.drop();
		await waitFor(() => expect(rowNames().at(-1)).toBe("줄 1"));
		await expect(rowNames()[0]).toBe("줄 2");
	},
};

const dragged = fn<(event: DocTabDragEvent<string>) => void>();
const selected = fn<(key: string) => void>();
const closed = fn<(key: string) => void>();
const lastDrag = () => dragged.mock.calls.at(-1)![0];

type PaneProps = {
	label: string;
	docs: string[];
	setDocs: (docs: string[]) => void;
	landing?: number | null;
	canReorder?: boolean;
	keepsFocus?: boolean;
	onDrag?: (event: DocTabDragEvent<string>) => void;
};

const Pane = ({ label, docs, setDocs, landing, canReorder = true, keepsFocus, onDrag }: PaneProps) => {
	const [current, setCurrent] = useState(docs[0] ?? "");
	return (
		<Tabs
			selectedKey={docs.includes(current) ? current : (docs[0] ?? "")}
			onSelectionChange={(key) => {
				setCurrent(String(key));
				selected(String(key));
			}}
		>
			<DocTabList
				label={label}
				items={docs}
				getKey={(doc) => doc}
				getText={(doc) => doc}
				onClose={closed}
				landingIndex={landing}
				preventFocusOnPress={keepsFocus}
				onReorder={
					canReorder
						? (next) => {
								setDocs(next);
								reordered(next);
							}
						: undefined
				}
				onDragOutside={onDrag}
			/>
			{docs.length === 0 ? null : <TabPanel id={docs.includes(current) ? current : docs[0]!}>본문</TabPanel>}
		</Tabs>
	);
};

/** 칸 둘 사이로 탭을 옮기는 앱의 흉내. 놓일 자리는 앱이 정하고 부품이 그린다. */
const TwoPanes = () => {
	const [left, setLeft] = useState(["가", "나", "다"]);
	const [right, setRight] = useState(["라", "마"]);
	const [landing, setLanding] = useState<number | null>(null);
	const onDrag = (event: DocTabDragEvent<string>) => {
		dragged(event);
		const strip = document
			.elementFromPoint(event.clientX, event.clientY)
			?.closest<HTMLElement>('[role="tablist"][aria-label="오른쪽"]');
		const at = strip ? docTabIndexAt(strip, event.clientX) : null;
		setLanding(event.type === "move" ? at : null);
		if (event.type !== "drop" || at === null) return;
		setLeft(left.filter((doc) => doc !== event.item));
		setRight([...right.slice(0, at), event.item, ...right.slice(at)]);
	};
	return (
		<UIProvider toastRegion={false}>
			<div style={{ display: "flex", width: 640 }}>
				<div style={{ width: 320 }}>
					<Pane label="왼쪽" docs={left} setDocs={setLeft} onDrag={onDrag} />
				</div>
				<div style={{ width: 320 }}>
					<Pane label="오른쪽" docs={right} setDocs={setRight} landing={landing} />
				</div>
			</div>
		</UIProvider>
	);
};

const strip = (label: string) => screen.getByRole("tablist", { name: label });
const tabNames = (label: string) =>
	within(strip(label))
		.queryAllByRole("tab")
		.map((tab) => tab.textContent);
const tab = (name: string) => screen.getByRole("tab", { name });
/** 누를 자리. 이름이 짧으면 탭의 가운데에 닫기 단추가 온다. */
const nameOf = (name: string) => tab(name).querySelector("[data-doc-tab-name]")!;
const boxOfTab = (name: string) => tab(name).closest<HTMLElement>("[data-doc-tab]")!;

/** 탭을 옆 칸의 띠로 옮긴다. 두 띠가 붙어 있어도 옆 띠 위면 밖이다. */
export const TabToAnotherStrip: Story = {
	render: () => <TwoPanes />,
	play: async () => {
		const held = await grab(nameOf("가"));
		if (!held) return;
		// 제 띠의 끝에서 몇 px 이라 손이 흔들린 것으로 볼 거리지만, 옆 띠의 위다.
		const near = boxOfTab("라").getBoundingClientRect();
		await held.move({ x: near.left + 6, y: near.top + 10 });
		await expect(lastDrag()).toMatchObject({ type: "move", item: "가" });
		await waitFor(() => expect(boxOfTab("라").querySelector("[data-doc-tab-landing]")).toBeVisible());

		const target = boxOfTab("마").getBoundingClientRect();
		await held.move({ x: target.left + 5, y: target.top + 10 });
		await expect(lastDrag()).toMatchObject({ type: "move", item: "가", isOutsideWindow: false });
		await waitFor(() => expect(boxOfTab("마").querySelector("[data-doc-tab-landing]")).toBeVisible());
		await expect(tabNames("왼쪽")).toEqual(["가", "나", "다"]);

		// 돌아오면 표시를 지우고 다시 띠 안에서 끈다.
		await held.move(centerOf(boxOfTab("나")));
		await expect(lastDrag().type).toBe("return");
		await waitFor(() => expect(document.querySelector("[data-doc-tab-landing]")).toBeNull());

		await held.move({ x: target.right + 60, y: target.top + 10 });
		await waitFor(() => expect(boxOfTab("마").querySelector("[data-doc-tab-landing]")).toBeVisible());
		await held.drop();
		await expect(lastDrag().type).toBe("drop");
		await waitFor(() => expect(tabNames("오른쪽")).toEqual(["라", "마", "가"]));
		await expect(tabNames("왼쪽")).toEqual(["나", "다"]);
		await expect(reordered).not.toHaveBeenCalled();
		await expect(document.querySelector("[data-doc-tab-landing]")).toBeNull();
	},
};

/** 창 밖까지 따라간다. 거기 놓으면 `drop`, Escape 는 `return` 이다. */
export const TabOutOfTheWindow: Story = {
	render: () => <TwoPanes />,
	play: async () => {
		const user = await trustedUserEvent();
		const held = await grab(nameOf("나"));
		if (!held || !user) return;
		await held.move({ x: 120, y: 240 });
		await expect(lastDrag()).toMatchObject({ type: "move", item: "나", isOutsideWindow: false });
		await user.keyboard("{Escape}");
		await expect(lastDrag().type).toBe("return");
		dragged.mockClear();
		await held.move({ x: 140, y: 260 });
		await held.drop();
		await expect(dragged).not.toHaveBeenCalled();

		// Playwright 의 Firefox 는 마우스를 창 밖으로 못 옮긴다.
		if (engine() === "firefox") return;
		// 되돌린 탭이 제자리로 미끄러져 오는 중이다. 도중에 잡으면, 자리를 재고 누르는 사이에 탭이 움직인 만큼 어긋난다.
		await settleMotion();
		const again = await grab(nameOf("나"), { x: 120, y: 240 }, { x: -40, y: 200 });
		await expect(lastDrag()).toMatchObject({ type: "move", isOutsideWindow: true });
		const { offsetX, offsetY, width } = lastDrag();
		// WebKit 은 포인터의 자리를 정수로 준다.
		await expect(
			Math.abs(offsetX - (centerOf(nameOf("나")).x - boxOfTab("나").getBoundingClientRect().left)),
		).toBeLessThan(2);
		await expect(offsetY).toBeGreaterThan(0);
		await expect(width).toBeCloseTo(boxOfTab("나").offsetWidth, 0);
		await again!.drop();
		await expect(lastDrag()).toMatchObject({ type: "drop", item: "나", isOutsideWindow: true });
		await expect(tabNames("왼쪽")).toEqual(["가", "나", "다"]);
	},
};

/** 손이 위아래로 조금 흔들려도 띠 안이다. 탭은 포인터를 따라가고, 놓은 자리의 누름은 버린다. */
export const TabFollowsThePointer: Story = {
	render: () => <TwoPanes />,
	play: async () => {
		const { left } = boxOfTab("가").getBoundingClientRect();
		const held = await grab(nameOf("가"));
		if (!held) return;
		await held.by(30, 20);
		await expect(boxOfTab("가").getBoundingClientRect().left).toBeCloseTo(left + 30, 0);
		await expect(dragged).not.toHaveBeenCalled();
		await held.by(boxOfTab("나").offsetWidth - 25, 0);
		await waitFor(() => expect(boxOfTab("나").getBoundingClientRect().left).toBeCloseTo(left, 0));
		selected.mockClear();
		await held.drop();
		await waitFor(() => expect(tabNames("왼쪽")).toEqual(["나", "가", "다"]));
		await expect(selected).not.toHaveBeenCalled();
	},
};

const OnlyOutside = () => {
	const [docs, setDocs] = useState(["가", "나", "다"]);
	return (
		<div style={{ width: 400 }}>
			<Pane label="문서" docs={docs} setDocs={setDocs} canReorder={false} onDrag={dragged} />
		</div>
	);
};

/** `onReorder` 없이 `onDragOutside` 만 주면 띠 안에서는 제자리를 지킨다. */
export const OnlyOutsideKeepsOrder: Story = {
	render: () => <OnlyOutside />,
	play: async () => {
		const held = await grab(nameOf("가"));
		if (!held) return;
		await held.by(120, 0);
		await expect(boxOfTab("가").style.transform).toBe("");
		await held.by(0, 200);
		await expect(lastDrag().type).toBe("move");
		await held.drop();
		await expect(lastDrag().type).toBe("drop");
		await expect(reordered).not.toHaveBeenCalled();
	},
};

const Editor = () => {
	const [docs, setDocs] = useState(["가", "나", "다"]);
	const input = useRef<HTMLInputElement>(null);
	return (
		<div style={{ width: 400 }}>
			<Pane label="문서" docs={docs} setDocs={setDocs} keepsFocus />
			<TextInput ref={input} aria-label="편집기" />
			<div role="textbox" aria-label="글 편집기" contentEditable suppressContentEditableWarning tabIndex={0}>
				글
			</div>
		</div>
	);
};

/** 마우스로 탭을 눌러도 편집기가 포커스를 쥔다. 키보드로 간 탭은 그대로 포커스를 받는다. */
export const PressKeepsEditorFocus: Story = {
	render: () => <Editor />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const editor = screen.getByRole("textbox", { name: "편집기" });
		await user.click(editor);
		await user.keyboard("글");
		const held = await grab(nameOf("나"));
		await held!.drop();
		await expect(selected).toHaveBeenLastCalledWith("나");
		await expect(editor).toHaveFocus();
		await user.keyboard("{Backspace}{Delete}");
		await expect(closed).not.toHaveBeenCalled();

		// 끌어도 편집기의 커서가 그 자리에 있다.
		const rich = screen.getByRole("textbox", { name: "글 편집기" });
		await user.click(rich);
		await user.keyboard("{End}a");
		const dragging = await grab(nameOf("가"));
		await dragging!.by(80, 0);
		await dragging!.drop();
		await waitFor(() => expect(tabNames("문서")).not.toEqual(["가", "나", "다"]));
		await user.keyboard("b");
		await expect(rich).toHaveTextContent("글ab");

		tab("나").focus();
		await user.keyboard("{ArrowRight}");
		await expect(tab("나")).not.toHaveFocus();
		await expect(document.activeElement).toHaveAttribute("role", "tab");
	},
};
