import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";

import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import {
	VirtualList,
	type VirtualListHandle,
	type VirtualListProps,
} from "../../components/virtual-list/VirtualList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { UIScope } from "../../UIScope.tsx";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { eventually } from "../test-utils/eventually.ts";
import { expectHoverOverlay, expectSelectedLook } from "../test-utils/selectedLook.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

type Memo = { id: number; name: string; preview?: string };
type DemoProps = Omit<VirtualListProps<Memo>, "getKey" | "getText" | "children" | "items" | "ref"> & {
	items?: Memo[];
	/** 줄 끝에 붙일 말. 항목은 그대로인데 앱의 다른 상태가 바뀐 것을 흉내 낸다. */
	suffix?: string;
	height?: number;
};

const memos = (count: number): Memo[] =>
	Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `메모 ${index + 1}` }));

const MEMOS = memos(5000);

/** 이름 거르기와, 화면 밖의 줄로 가는 단추 둘. */
const Demo = ({ items = MEMOS, suffix = "", height = 240, ...props }: DemoProps) => {
	const list = useRef<VirtualListHandle>(null);
	const [filter, setFilter] = useState("");
	const [mark, setMark] = useState(suffix);
	return (
		<div style={{ width: 320, display: "grid", gap: 8 }}>
			<TextInput aria-label="거르기" value={filter} onChange={(event) => setFilter(event.currentTarget.value)} />
			<div style={{ display: "flex", gap: 8 }}>
				<Button size="sm" onClick={() => list.current?.scrollTo(4000)}>
					4000번 보기
				</Button>
				<Button size="sm" onClick={() => list.current?.focus(3000)}>
					3000번으로
				</Button>
				<Button size="sm" onClick={() => setMark("!")}>
					표시
				</Button>
			</div>
			<div style={{ display: "grid", height }}>
				<VirtualList
					{...props}
					ref={list}
					items={filter === "" ? items : items.filter(({ name }) => name.includes(filter))}
					getKey={(memo) => memo.id}
					getText={(memo) => memo.name}
				>
					{(memo) => (
						<span style={{ minWidth: 0 }}>
							{memo.name}
							{mark}
							{memo.preview === undefined ? null : <span style={{ display: "block" }}>{memo.preview}</span>}
						</span>
					)}
				</VirtualList>
			</div>
		</div>
	);
};

const meta: Meta<typeof Demo> = {
	component: VirtualList as unknown as typeof Demo,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label", "size", "selectionMode"] } },
	argTypes: {
		label: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		selectionMode: { control: "select", options: ["none", "single", "multiple"] },
	},
	args: { label: "메모", selectionMode: "single", selectionBehavior: "replace", onAction: fn() },
	render: (args) => <Demo {...args} />,
};
export default meta;
type Story = StoryObj<typeof Demo>;

const list = () => screen.getByRole("listbox", { name: "메모" });
const row = (index: number) => screen.getByRole("option", { name: `메모 ${index}` });
const button = (name: string) => screen.getByRole("button", { name });
/** 줄이 목록의 창 안에 다 들어 있는가. */
const isInView = (element: HTMLElement) => {
	const outer = list().getBoundingClientRect();
	const inner = element.getBoundingClientRect();
	return inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
};

/** 5천 줄에서도 보이는 줄만 그린다. 낭독기에는 전체 개수와 몇 번째인지를 알린다. */
export const Playground: Story = {
	play: async () => {
		await waitFor(() => expect(row(1)).toBeVisible());
		await expect(screen.getAllByRole("option").length).toBeLessThan(30);
		await expect(row(2)).toHaveAttribute("aria-setsize", "5000");
		await expect(row(2)).toHaveAttribute("aria-posinset", "2");

		list().scrollTop = list().scrollHeight;
		await waitFor(() => expect(row(5000)).toBeVisible());
		await expect(isInView(row(5000))).toBe(true);
		await expect(row(5000)).toHaveAttribute("aria-posinset", "5000");
		await expect(screen.getAllByRole("option").length).toBeLessThan(30);
		await expect(screen.queryByRole("option", { name: "메모 1" })).toBeNull();
	},
};

/** 고른 모양과 올림은 다른 목록과 같다. */
export const Look: Story = {
	parameters: { controls: { disable: true } },
	args: { defaultSelectedKeys: [2] },
	play: async () => {
		await waitFor(() => expect(row(2)).toHaveAttribute("aria-selected", "true"));
		await expectSelectedLook(row(2));
		await expectHoverOverlay(row(3));
	},
};

/** 화살표, Page, Home, End 로 옮긴다. 한참 밀었다 돌아와도 있던 줄에서 이어진다. */
export const Keyboard: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(row(2));
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(row(3)).toHaveFocus());
		await expect(getComputedStyle(row(3)).outline).toContain("2px");
		await expect(getComputedStyle(row(3)).outlineStyle).toBe("solid");
		await expect(row(3)).toHaveAttribute("aria-selected", "true");

		await user.keyboard("{End}");
		await waitFor(() => expect(row(5000)).toHaveFocus());
		await waitFor(() => expect(isInView(row(5000))).toBe(true));
		await user.keyboard("{PageUp}");
		await waitFor(() => expect(row(5000)).not.toHaveFocus());
		await waitFor(() => expect(isInView(document.activeElement as HTMLElement)).toBe(true));

		await user.keyboard("{Home}");
		await waitFor(() => expect(row(1)).toHaveFocus());
		list().scrollTop = 50_000;
		await waitFor(() => expect(screen.queryByRole("option", { name: "메모 9" })).toBeNull());
		await expect(row(1)).toHaveFocus();
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(row(2)).toHaveFocus());
		await waitFor(() => expect(isInView(row(2))).toBe(true));

		await user.keyboard("{Enter}");
		await expect(args.onAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 2 }));
	},
};

/** 두 번 누르면 연다. 고르기가 없으면 한 번에 연다. */
export const PointerAction: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(row(2));
		await expect(args.onAction).not.toHaveBeenCalled();
		await user.dblClick(row(3));
		await expect(args.onAction).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 3 }));
	},
};

/** 고른 줄이 화면 밖이어도 Tab 으로 들어오면 그 줄로 간다. */
export const TabToSelected: Story = {
	parameters: { controls: { disable: true } },
	args: { defaultSelectedKeys: [2500] },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(button("표시"));
		await user.keyboard("{Tab}");
		await waitFor(() => expect(screen.getByRole("option", { name: "메모 2500!" })).toHaveFocus());
		await waitFor(() => expect(isInView(document.activeElement as HTMLElement)).toBe(true));
	},
};

const VARIED = memos(5000).map((memo) =>
	memo.id % 3 === 0 ? { ...memo, preview: "두 줄째 미리보기. ".repeat((memo.id % 4) + 1) } : memo,
);

/** 그린 줄들의 자리, 위에서부터 */
const rowRects = () =>
	screen
		.getAllByRole("option")
		.map((element) => element.getBoundingClientRect())
		.sort((a, b) => a.top - b.top);

/** 높이가 제각각이어도 겹치지 않고, 특정 줄로 가면 그 줄이 다 보인다. */
export const VariedHeights: Story = {
	parameters: { controls: { disable: true } },
	args: { items: VARIED },
	play: async () => {
		const gaps = () =>
			rowRects().flatMap((rect, index, all) => (index === 0 ? [] : [rect.top - all[index - 1]!.bottom]));
		const isTight = () => gaps().every((gap) => Math.abs(gap) <= 1);
		await waitFor(() => expect(isTight()).toBe(true));
		await expect(new Set(rowRects().map(({ height }) => Math.round(height))).size).toBeGreaterThan(1);

		button("4000번 보기").click();
		await eventually(() => expect(isInView(screen.getByRole("option", { name: /^메모 4000/ }))).toBe(true));
		await eventually(() => expect(isTight()).toBe(true));
		button("3000번으로").click();
		await eventually(() => expect(screen.getByRole("option", { name: /^메모 3000/ })).toHaveFocus());
		await eventually(() => expect(isInView(document.activeElement as HTMLElement)).toBe(true));
	},
};

/** 이미 보이는 줄로 가라고 하면 밀지 않는다. 앱의 다른 상태가 바뀌면 그린 줄도 바뀐다. */
export const AppState: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		button("4000번 보기").click();
		await eventually(() => expect(isInView(row(4000))).toBe(true));
		const { scrollTop } = list();
		list().scrollTop = scrollTop + 60;
		await eventually(() => expect(isInView(row(4000))).toBe(true));
		button("4000번 보기").click();
		await new Promise((resolve) => setTimeout(resolve, 200));
		await expect(list().scrollTop).toBe(scrollTop + 60);

		button("표시").click();
		await waitFor(() => expect(screen.getByRole("option", { name: "메모 4000!" })).toBeVisible());
	},
};

/** 한참 민 채로 줄 수가 줄어도 빈 화면이 되지 않고 개수가 바뀐다. 남은 것이 없으면 준 것을 보인다. */
export const FilterAndEmpty: Story = {
	parameters: { controls: { disable: true } },
	args: { emptyState: <EmptyState title="맞는 메모가 없습니다" /> },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		list().scrollTop = 90_000;
		await user.click(screen.getByRole("textbox"));
		await user.keyboard("499");
		await waitFor(() => expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-setsize", "15"));
		await waitFor(() => expect(screen.getAllByRole("option").filter(isInView).length).toBeGreaterThan(4));
		await user.keyboard("x");
		await waitFor(() => expect(screen.getByText("맞는 메모가 없습니다")).toBeVisible());
		await expect(screen.queryByRole("option", { name: /^메모/ })).toBeNull();
	},
};

/** 여럿 고르기. Shift 로 이어서 고른 줄은 화면 밖까지 든다. */
export const Multiple: Story = {
	parameters: { controls: { disable: true } },
	args: { selectionMode: "multiple", onSelectionChange: fn() },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(row(2));
		await user.keyboard("{Shift>}{PageDown}{PageDown}{PageDown}{/Shift}");
		await waitFor(() => {
			const keys = (args.onSelectionChange as ReturnType<typeof fn>).mock.lastCall![0] as Set<number>;
			expect(keys.size).toBeGreaterThan(12);
			expect(keys.has(2) && keys.has(10)).toBe(true);
		});
	},
};

/** 줄 높이는 `ListItem` 과 같은 표를 따른다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<DensityRows>
			<Demo {...args} height={150} defaultSelectedKeys={[2]} />
			<Demo {...args} height={150} size="sm" label="작은 메모" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (label: string) =>
			readDensities(canvasElement, (density) => {
				const rows = [...density.getByRole("listbox", { name: label }).querySelectorAll("[role=option]")];
				const [first, second] = rows.map((element) => element.getBoundingClientRect().top);
				return second! - first!;
			});
		await waitFor(() => expect(read("메모")).toEqual([28, 36, 44]));
		await waitFor(() => expect(read("작은 메모")).toEqual([24, 32, 40]));
	},
};

/** 다크 */
export const Dark: Story = {
	parameters: { controls: { disable: true } },
	args: { defaultSelectedKeys: [2] },
	render: (args) => (
		<UIScope theme="dark">
			<Demo {...args} />
		</UIScope>
	),
};

const pageHandle: { current: VirtualListHandle | null } = { current: null };

/** 높이를 안 주면 목록을 담은 화면이 밀린다. `scrollTo` 와 `focus` 도 그 화면을 민다. */
export const HandleMovesOuterScroller: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div data-testid="outer" style={{ height: 240, overflow: "auto" }}>
			<div style={{ height: 100 }}>머리</div>
			<VirtualList
				ref={(handle) => {
					pageHandle.current = handle;
				}}
				label="메모"
				items={MEMOS}
				getKey={(memo) => memo.id}
				getText={(memo) => memo.name}
				selectionMode="single"
			>
				{(memo) => memo.name}
			</VirtualList>
		</div>
	),
	play: async ({ canvas }) => {
		const outer = canvas.getByTestId("outer");
		const isShown = (element: HTMLElement) => {
			const [box, inner] = [outer.getBoundingClientRect(), element.getBoundingClientRect()];
			return inner.top >= box.top - 1 && inner.bottom <= box.bottom + 1;
		};
		await waitFor(() => expect(row(1)).toBeVisible());
		pageHandle.current!.focus(MEMOS[1499]!.id);
		await waitFor(() => expect(row(1500)).toHaveFocus());
		await expect(isShown(row(1500))).toBe(true);
		pageHandle.current!.scrollTo(MEMOS[0]!.id);
		await waitFor(() => expect(isShown(row(1))).toBe(true));
	},
};

const FocusOnMount = () => {
	const list = useRef<VirtualListHandle>(null);
	useEffect(() => list.current!.focus(MEMOS[1499]!.id), []);
	return (
		<VirtualList
			ref={list}
			label="메모"
			items={MEMOS}
			getKey={(memo) => memo.id}
			getText={(memo) => memo.name}
			selectionMode="single"
			className="h-60"
		>
			{(memo) => memo.name}
		</VirtualList>
	);
};

/** 앱이 처음 그리자마자 옮겨도 그 줄로 간다. 그때는 줄의 자리를 아직 모른다. */
export const HandleOnMount: Story = {
	parameters: { controls: { disable: true } },
	render: () => <FocusOnMount />,
	play: async () => {
		await waitFor(() => expect(row(1500)).toHaveFocus());
	},
};
