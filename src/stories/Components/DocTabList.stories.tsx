import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fireEvent, fn, screen, waitFor, within } from "storybook/test";

import { useConfirm } from "../../components/confirm-dialog/useConfirm.tsx";
import { DocTabList, type DocTabListProps } from "../../components/doc-tabs/DocTabList.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { eventually } from "../test-utils/eventually.ts";
import { settleMotion } from "../test-utils/motion.ts";
import { primePointerModality } from "../test-utils/pointerModality.ts";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

type Doc = { id: string; name: string; unsaved?: boolean };
type DemoProps = Partial<DocTabListProps<Doc>> & {
	docs: Doc[];
	selected?: string;
	width?: number;
	reorderable?: boolean;
	keyboardActivation?: "automatic" | "manual";
	/** 닫기 전에 묻는 앱을 흉내 낸다. */
	confirms?: boolean;
	/** F8 로 고른 탭을 닫는다. */
	hasShortcut?: boolean;
	/** 고른 탭을 닫으면 옆이 아니라 끝의 탭을 고른다. */
	selectsLast?: boolean;
	onClosed?: (id: string) => void;
	onReordered?: (ids: string[]) => void;
};

/** 문서를 여는 앱의 흉내. 고른 탭을 닫으면 오른쪽, 없으면 왼쪽을 고른다. */
const Demo = ({
	docs: initial,
	selected = initial[0]?.id,
	width = 480,
	reorderable = true,
	keyboardActivation,
	confirms = false,
	selectsLast = false,
	hasShortcut = false,
	onClosed,
	onReordered,
	...props
}: DemoProps) => {
	const [docs, setDocs] = useState(initial);
	const [current, setCurrent] = useState(selected);
	const confirm = useConfirm();
	const close = async (doc: Doc) => {
		if (confirms && !(await confirm({ title: "저장하지 않고 닫을까요?", confirmLabel: "저장 안 함" }))) return;
		const index = docs.findIndex(({ id }) => id === doc.id);
		const rest = docs.filter(({ id }) => id !== doc.id);
		setDocs(rest);
		if (doc.id === current) setCurrent(rest[selectsLast ? rest.length - 1 : Math.min(index, rest.length - 1)]?.id);
		onClosed?.(doc.id);
	};
	useEffect(() => {
		if (!hasShortcut) return;
		const onKeyDown = (event: KeyboardEvent) => {
			const doc = docs.find(({ id }) => id === current);
			if (event.key === "F8" && doc) void close(doc);
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	});
	return (
		<div style={{ width, maxWidth: "100%" }}>
			<Tabs
				selectedKey={current ?? ""}
				onSelectionChange={(key) => setCurrent(String(key))}
				keyboardActivation={keyboardActivation}
			>
				<DocTabList
					label="열린 문서"
					getKey={(doc) => doc.id}
					getText={(doc) => doc.name}
					isUnsaved={(doc) => doc.unsaved === true}
					{...props}
					items={docs}
					onClose={(doc) => void close(doc)}
					onReorder={
						reorderable
							? (next) => {
									setDocs(next);
									onReordered?.(next.map(({ id }) => id));
								}
							: undefined
					}
				/>
				{current === undefined ? null : (
					<TabPanel key={current} id={current}>
						<TextInput aria-label="본문" defaultValue={docs.find(({ id }) => id === current)?.name} />
					</TabPanel>
				)}
			</Tabs>
		</div>
	);
};

const DOCS: Doc[] = [
	{ id: "a", name: "회의록" },
	{ id: "b", name: "할 일", unsaved: true },
	{ id: "c", name: "장보기" },
	{ id: "d", name: "여행 계획" },
];

const meta: Meta<typeof Demo> = {
	component: DocTabList as unknown as typeof Demo,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label", "size", "unsavedLabel"] } },
	argTypes: {
		label: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		unsavedLabel: { control: "text" },
	},
	args: { label: "열린 문서", docs: DOCS, onClosed: fn(), onReordered: fn() },
	render: (args) => (
		<UIProvider>
			<Demo {...args} />
		</UIProvider>
	),
};
export default meta;
type Story = StoryObj<typeof Demo>;

const names = () => screen.queryAllByRole("tab").map((tab) => tab.textContent);
const tab = (name: string | RegExp) => screen.getByRole("tab", { name });
/**
 * 탭을 누를 때 쓰는 안쪽 글자. `role=tab` 을 그대로 주면 Vitest 가 `::after` 의 `content` 까지 이름으로 읽어 만든 선택자에서
 * 멈춘다.
 */
const hit = (name: string | RegExp) => tab(name).querySelector<HTMLElement>("[data-doc-tab-name]")!;
const box = (element: HTMLElement) => element.closest<HTMLElement>("[data-doc-tab]")!;
const closeButton = (name: string) => screen.getByRole("button", { name: `${name} 닫기` });

/** 고르면 패널이 바뀐다. 닫기 단추는 탭의 옆에 있고 이름이 섞이지 않는다. */
export const Playground: Story = {
	play: async ({ args }) => {
		await expect(names()).toEqual(["회의록", "할 일", "장보기", "여행 계획"]);
		await expect(tab("할 일 저장 안 됨")).toBeVisible();
		await expect(tab("장보기")).not.toContainElement(closeButton("장보기"));
		await expect(closeButton("장보기").tabIndex).toBe(-1);
		await expect(tab("회의록")).toHaveAttribute("aria-controls", screen.getByRole("tabpanel").id);
		await expect(screen.getByRole("tabpanel", { name: "회의록" })).toBeVisible();

		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit("장보기"));
		await expect(tab("장보기")).toHaveAttribute("aria-selected", "true");
		await expect(screen.getByRole("textbox")).toHaveValue("장보기");
		await user.click(closeButton("회의록"));
		await waitFor(() => expect(names()).toEqual(["할 일", "장보기", "여행 계획"]));
		await expect(tab("장보기")).toHaveAttribute("aria-selected", "true");
		await expect(args.onClosed).toHaveBeenCalledTimes(1);
	},
};

const look = (element: HTMLElement) => {
	const { borderBottomColor, color, fontWeight, backgroundImage } = getComputedStyle(element);
	return { borderBottomColor, color, fontWeight, overlay: backgroundImage !== "none" };
};

/** 고른 모양은 밑줄형 `Tabs` 와 같고, 올림은 닫기 단추 위에서도 남는다. 굵어져도 폭은 그대로다. */
export const Look: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const selected = box(tab("회의록"));
		const accent = uiColor("accent-text", selected.parentElement!);
		const expected = { borderBottomColor: accent, color: accent, fontWeight: "600", overlay: false };
		await settleTransitions(selected);
		await expect(look(selected)).toEqual(expected);
		await user.hover(hit("회의록"));
		await expect(look(selected)).toEqual(expected);

		const other = box(tab("장보기"));
		await expect(look(other)).toMatchObject({ fontWeight: "400", overlay: false });
		await user.hover(closeButton("장보기"));
		await waitFor(() => expect(look(other).overlay).toBe(true));

		const { width } = other.getBoundingClientRect();
		await user.click(hit("장보기"));
		await waitFor(() => expect(look(other).fontWeight).toBe("600"));
		await expect(other.getBoundingClientRect().width).toBeCloseTo(width, 1);
	},
};

/** 화살표로 옮기고 Delete 로 닫는다. 닫은 탭이 고른 탭이면 앱이 새로 고른 탭이, 아니면 옆 탭이 포커스를 받는다. */
export const KeyboardClose: Story = {
	parameters: { controls: { disable: true } },
	args: { keyboardActivation: "manual", selectsLast: true },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit("회의록"));
		await user.keyboard("{ArrowRight}");
		await expect(tab(/할 일/)).toHaveFocus();
		await expect(getComputedStyle(tab(/할 일/)).outline).toContain("2px");
		await expect(getComputedStyle(tab(/할 일/)).outlineStyle).toBe("solid");
		await expect(tab("회의록")).toHaveAttribute("aria-selected", "true");

		await user.keyboard("{Delete}");
		await waitFor(() => expect(names()).toEqual(["회의록", "장보기", "여행 계획"]));
		await expect(args.onClosed).toHaveBeenLastCalledWith("b");
		await waitFor(() => expect(tab("장보기")).toHaveFocus());

		await user.keyboard("{Home}{Delete}");
		await waitFor(() => expect(names()).toEqual(["장보기", "여행 계획"]));
		await waitFor(() => expect(tab("여행 계획")).toHaveFocus());
		await expect(tab("여행 계획")).toHaveAttribute("aria-selected", "true");
	},
};

/**
 * 닫자마자 다른 탭으로 옮겨 가면 그대로 둔다. 옆 탭으로 옮기는 일은 한 박자 늦게 하므로, 그 사이에 누른 키를 되돌리면 이어서 누른
 * Delete 가 엉뚱한 문서를 닫는다.
 */
export const MovedRightAfterClose: Story = {
	parameters: { controls: { disable: true } },
	args: { keyboardActivation: "manual" },
	play: async () => {
		const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
		tab("장보기").focus();
		await press("Delete");
		await expect(names()).toEqual(["회의록", "할 일", "여행 계획"]);
		await press("Home");
		await expect(tab("회의록")).toHaveFocus();
		for (let frame = 0; frame < 5; frame += 1) await new Promise(requestAnimationFrame);
		await expect(tab("회의록")).toHaveFocus();
	},
};

/** 끝까지 닫아도 포커스가 화면 처음으로 튀지 않는다. */
export const CloseAll: Story = {
	parameters: { controls: { disable: true } },
	args: { selected: "c" },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit("장보기"));
		for (const left of [3, 2, 1]) {
			await user.keyboard("{Backspace}");
			await waitFor(() => expect(names()).toHaveLength(left));
			await waitFor(() => expect(screen.getByRole("tab", { selected: true })).toHaveFocus());
		}
		await user.keyboard("{Delete}");
		await waitFor(() => expect(names()).toHaveLength(0));
		await waitFor(() => expect(screen.getByRole("tablist", { name: "열린 문서" })).toHaveFocus());
	},
};

/** 마우스로 닫으면 치던 자리를 지킨다. 치던 문서가 닫혔을 때만 새로 고른 탭으로 간다. 가운데 단추로도 닫는다. */
export const PointerCloseKeepsFocus: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const editor = screen.getByRole("textbox");
		await user.click(editor);
		await user.click(closeButton("장보기"));
		await waitFor(() => expect(names()).toHaveLength(3));
		await expect(editor).toHaveFocus();
		await user.click(hit("여행 계획"), { button: "middle" });
		await waitFor(() => expect(names()).toHaveLength(2));
		await expect(editor).toHaveFocus();
		await user.click(closeButton("회의록"));
		await waitFor(() => expect(names()).toHaveLength(1));
		await waitFor(() => expect(tab(/할 일/)).toHaveFocus());
	},
};

/** 부품을 거치지 않고(단축키, 메뉴) 닫혀도 같다. 포커스가 본래 없었으면 가져오지 않는다. */
export const ClosedByApp: Story = {
	parameters: { controls: { disable: true } },
	args: { hasShortcut: true },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("textbox"));
		await user.keyboard("{F8}");
		await waitFor(() => expect(names()).toHaveLength(3));
		await waitFor(() => expect(tab(/할 일/)).toHaveFocus());

		tab(/할 일/).blur();
		await user.keyboard("{F8}");
		await waitFor(() => expect(names()).toHaveLength(2));
		await settleMotion();
		await expect(document.body).toHaveFocus();
	},
};

/** 앱이 닫기 전에 물어도 같다. 취소하면 그 탭으로 돌아온다. */
export const ConfirmBeforeClose: Story = {
	parameters: { controls: { disable: true } },
	args: { confirms: true },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit(/할 일/));
		await user.keyboard("{Delete}");
		await user.click(await screen.findByRole("button", { name: "취소" }));
		await eventually(() => expect(tab(/할 일/)).toHaveFocus());

		await user.keyboard("{Delete}");
		await user.click(await screen.findByRole("button", { name: "저장 안 함" }));
		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
		await eventually(() => expect(tab("장보기")).toHaveFocus());
	},
};

const MANY: Doc[] = Array.from({ length: 20 }, (_, index) => ({ id: `${index}`, name: `문서 ${index + 1}` }));

const wheel = () => new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });

/** 넘치면 가로로 밀린다. 고른 탭은 언제나 다 보인다. 세로 바퀴로도 민다. */
export const Overflow: Story = {
	parameters: { controls: { disable: true } },
	args: { docs: MANY, selected: "15" },
	play: async () => {
		const strip = screen.getByRole("tablist");
		const isVisible = (element: HTMLElement) => {
			const outer = strip.getBoundingClientRect();
			const inner = box(element).getBoundingClientRect();
			return inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
		};
		await waitFor(() => expect(isVisible(tab("문서 16"))).toBe(true));
		await expect(isVisible(tab("문서 1"))).toBe(false);
		await expect(strip.scrollHeight).toBe(strip.clientHeight);

		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit("문서 16"));
		await user.keyboard("{Home}");
		await expect(tab("문서 1")).toHaveFocus();
		await waitFor(() => expect(isVisible(tab("문서 1"))).toBe(true));
		await user.keyboard("{End}");
		await waitFor(() => expect(isVisible(tab("문서 20"))).toBe(true));

		strip.scrollLeft = 0;
		await expect(strip.dispatchEvent(wheel())).toBe(false);
		await expect(strip.scrollLeft).toBe(120);
		strip.scrollLeft = strip.scrollWidth;
		await expect(strip.dispatchEvent(wheel())).toBe(true);
	},
};

const LONG = "2026년 하반기 제품 로드맵과 분기별 목표 정리 초안";

/** 긴 이름은 줄이고, 올리거나 포커스하면 다 보인다. 안 잘린 이름에는 뜨지 않는다. */
export const LongName: Story = {
	parameters: { controls: { disable: true } },
	args: {
		docs: [
			{ id: "a", name: LONG, unsaved: true },
			{ id: "b", name: "짧은 이름" },
		],
	},
	play: async () => {
		const long = tab(`${LONG} 저장 안 됨`);
		await expect(box(long).getBoundingClientRect().width).toBeLessThanOrEqual(225);
		const user = await trustedUserEvent();
		if (!user) return;
		primePointerModality();
		await user.hover(long.firstElementChild!);
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent(LONG);
		await user.hover(hit("짧은 이름"));
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
	},
};

/** 끌어서 순서를 바꾼다. */
export const DragToReorder: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const target = hit("장보기");
		const { width, height } = target.getBoundingClientRect();
		await user.dragAndDrop(hit("회의록"), target, { targetPosition: { x: width - 4, y: height / 2 } });
		await waitFor(() => expect(names()).toEqual(["할 일", "장보기", "회의록", "여행 계획"]));
		await expect(args.onReordered).toHaveBeenCalledTimes(1);
		await expect(tab("회의록")).toHaveAttribute("aria-selected", "true");
		// Playwright 의 WebKit 은 끌기 바로 뒤의 첫 `pointerdown` 을 빠뜨린다(`ReorderList` 의 `Playground` 참고).
		await user.click(screen.getByRole("textbox"));
	},
};

/** Alt+Enter 로 들고, 화살표로 자리를 고르고, Enter 로 놓는다. Esc 는 취소다. 그냥 Enter 는 고르기다. */
export const KeyboardReorder: Story = {
	parameters: { controls: { disable: true } },
	args: { keyboardActivation: "manual" },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(hit("회의록"));
		await user.keyboard("{ArrowRight}{ArrowRight}{Enter}");
		await expect(tab("장보기")).toHaveAttribute("aria-selected", "true");
		await expect(args.onReordered).not.toHaveBeenCalled();
		await expect(tab("장보기")).toHaveAccessibleDescription(/Alt\(Option\)\+Enter/);

		const lift = async () => {
			await user.keyboard("{Alt>}{Enter}{/Alt}");
			await waitFor(() => expect(document.activeElement).toHaveAttribute("data-drop-target", "true"));
			await expect(getComputedStyle(document.activeElement!).backgroundColor).toBe(uiColor("focus"));
		};
		await lift();
		await user.keyboard("{Escape}");
		await waitFor(() => expect(tab("장보기")).toHaveFocus());
		await expect(args.onReordered).not.toHaveBeenCalled();

		await lift();
		await user.keyboard("{Home}{Enter}");
		await waitFor(() => expect(names()).toEqual(["장보기", "회의록", "할 일", "여행 계획"]));
		await waitFor(() => expect(tab("장보기")).toHaveFocus());
	},
};

/** `onReorder` 를 안 주면 끌리지 않고, 끄는 방법도 알리지 않는다. */
export const Fixed: Story = {
	parameters: { controls: { disable: true } },
	args: { reorderable: false },
	play: async () => {
		await expect(tab("회의록").draggable).toBe(false);
		await expect(tab("회의록")).not.toHaveAttribute("aria-describedby");
	},
};

/** 아이콘, 짧은 표시, 우클릭. */
export const Decorated: Story = {
	parameters: { controls: { disable: true } },
	args: {
		width: 640,
		getIcon: () => <StoryIcon name="fileText" />,
		getBadge: (doc) => (doc.id === "c" ? <Badge>3</Badge> : null),
		getTooltip: (doc) => `/문서/${doc.name}.md`,
		onContextMenu: fn((_doc, event) => event.preventDefault()),
	},
	play: async ({ args }) => {
		await expect(tab("장보기 3")).toBeVisible();
		const user = await trustedUserEvent();
		if (!user) return;
		primePointerModality();
		await user.hover(hit("회의록"));
		await eventually(() => screen.getByRole("tooltip"));
		await expect(screen.getByRole("tooltip")).toHaveTextContent("/문서/회의록.md");
		await user.click(hit("장보기 3"), { button: "right" });
		await expect(args.onContextMenu).toHaveBeenCalledWith(expect.objectContaining({ id: "c" }), expect.anything());
		await expect(tab("회의록")).toHaveAttribute("aria-selected", "true");
	},
};

/** 높이와 글자는 `Tabs` 와 같은 표를 따른다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	args: { width: 400 },
	render: (args) => (
		<UIProvider>
			<DensityRows>
				<Demo {...args} docs={DOCS.slice(0, 2)} />
				<Demo {...args} docs={DOCS.slice(0, 2)} size="sm" label="작은 띠" />
			</DensityRows>
		</UIProvider>
	),
	play: async ({ canvasElement }) => {
		const read = (label: string) =>
			readDensities(canvasElement, (row) =>
				boxOf(box(within(row.getByRole("tablist", { name: label })).getAllByRole("tab")[0]!))
					.split("/")
					.slice(0, 2),
			);
		await expect(read("열린 문서")).toEqual([
			["28px", "13px"],
			["36px", "14px"],
			["44px", "16px"],
		]);
		await expect(read("작은 띠")).toEqual([
			["24px", "12px"],
			["32px", "12px"],
			["40px", "14px"],
		]);
	},
};

/** 대화상자 안에 둔 띠에서도 곧바로 앱이 고른 탭으로 간다. 닫을지 묻는 창만 기다린다. */
export const InsideDialog: Story = {
	parameters: { controls: { disable: true } },
	args: { selectsLast: true },
	render: (args) => (
		<UIProvider>
			<Dialog title="문서" isOpen onOpenChange={() => {}}>
				<Demo {...args} />
			</Dialog>
		</UIProvider>
	),
	play: async () => {
		await screen.findByRole("dialog");
		tab("회의록").focus();
		await fireEvent.keyDown(document.activeElement!, { key: "Delete" });
		// 기다리는 시간(1초)보다 훨씬 먼저다.
		await waitFor(() => expect(tab("여행 계획")).toHaveFocus(), { timeout: 400 });
	},
};

const BareDemo = ({ onReordered }: Pick<DemoProps, "onReordered">) => {
	const [docs, setDocs] = useState(DOCS);
	const [current, setCurrent] = useState("a");
	return (
		<Tabs selectedKey={current} onSelectionChange={(key) => setCurrent(String(key))}>
			<DocTabList
				label="열린 문서"
				items={docs}
				getKey={(doc) => doc.id}
				getText={(doc) => doc.name}
				onClose={() => {}}
				onReorder={(next) => {
					setDocs(next);
					onReordered?.(next.map(({ id }) => id));
				}}
			/>
		</Tabs>
	);
};

/** `UIProvider` 밖에서 써도 순서를 바꾼 뒤 첫 클릭이 듣는다. WebKit 은 이때 `pointerdown` 을 보내지 않는다. */
export const FirstClickAfterReorder: Story = {
	parameters: { controls: { disable: true } },
	render: ({ onReordered }) => <BareDemo onReordered={onReordered} />,
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const target = box(hit("여행 계획"));
		const { width, height } = target.getBoundingClientRect();
		await user.dragAndDrop(hit("회의록"), target, { targetPosition: { x: width - 4, y: height / 2 } });
		await waitFor(() => expect(args.onReordered).toHaveBeenCalled());
		await user.click(hit("장보기"));
		await waitFor(() => expect(tab("장보기")).toHaveAttribute("aria-selected", "true"));
	},
};
