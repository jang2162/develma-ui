import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { BadgeWrapper } from "../../../primitives/badge/BadgeWrapper.tsx";
import { Button } from "../../../primitives/Button.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../../primitives/tabs/Tabs.tsx";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectHoverOverlay, expectSelectedLook } from "../../test-utils/selectedLook.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta = {
	component: Tabs,
	tags: ["autodocs"],
	parameters: { controls: { include: ["orientation", "keyboardActivation", "isDisabled"] } },
	argTypes: {
		orientation: { control: "select", options: ["horizontal", "vertical"] },
		keyboardActivation: { control: "select", options: ["automatic", "manual"] },
		isDisabled: { control: "boolean" },
	},
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: { defaultSelectedKey: "profile", children: null },
	render: (args) => (
		<Tabs {...args}>
			<TabList aria-label="설정">
				<Tab id="profile">프로필</Tab>
				<Tab id="security">보안</Tab>
				<Tab id="billing" isDisabled>
					결제
				</Tab>
			</TabList>
			<TabPanel id="profile">프로필 내용</TabPanel>
			<TabPanel id="security">보안 내용</TabPanel>
			<TabPanel id="billing">결제 내용</TabPanel>
		</Tabs>
	),
};

/**
 * 회귀 가드 — RAC 실측: TabList=role="tablist", Tab=role="tab"+aria-selected,
 * 선택된 Tab 만 aria-controls 로 대응 tabpanel 과 연결, TabPanel=role="tabpanel"+aria-labelledby.
 */
export const RoleAria: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a">
			<TabList aria-label="역할 확인">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tablist = canvas.getByRole("tablist", { name: "역할 확인" });
		await expect(tablist).toBeInTheDocument();

		const tabA = canvas.getByRole("tab", { name: "A" });
		const tabB = canvas.getByRole("tab", { name: "B" });
		await expect(tabA).toHaveAttribute("aria-selected", "true");
		await expect(tabB).toHaveAttribute("aria-selected", "false");

		const panel = canvas.getByRole("tabpanel", { name: "A" });
		await expect(panel).toHaveTextContent("패널 A");
		// 선택된 탭만 aria-controls 로 패널과 연결(RAC 실측)
		await expect(tabA).toHaveAttribute("aria-controls", panel.id);
		await expect(tabB).not.toHaveAttribute("aria-controls");
		await expect(panel).toHaveAttribute("aria-labelledby", tabA.id);
	},
};

/**
 * 회귀 가드 — automatic(기본): 방향키 이동이 즉시 선택+패널 전환까지 이어진다.
 */
export const AutomaticActivation: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a">
			<TabList aria-label="automatic">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tabA = canvas.getByRole("tab", { name: "A" });
		tabA.focus();
		await waitFor(() => expect(tabA).toHaveFocus());

		await userEvent.keyboard("{ArrowRight}");
		const tabB = canvas.getByRole("tab", { name: "B" });
		await waitFor(() => expect(tabB).toHaveFocus());
		// automatic: 포커스 이동만으로 선택까지 전환
		await expect(tabB).toHaveAttribute("aria-selected", "true");
		await expect(canvas.getByRole("tabpanel")).toHaveTextContent("패널 B");
	},
};

/**
 * 회귀 가드 — manual: 방향키는 포커스만 이동, 선택은 Enter 로 확정.
 */
export const ManualActivation: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a" keyboardActivation="manual">
			<TabList aria-label="manual">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tabA = canvas.getByRole("tab", { name: "A" });
		tabA.focus();
		await waitFor(() => expect(tabA).toHaveFocus());

		await userEvent.keyboard("{ArrowRight}");
		const tabB = canvas.getByRole("tab", { name: "B" });
		await waitFor(() => expect(tabB).toHaveFocus());
		// manual: 포커스만 이동, 선택은 그대로 A
		await expect(tabB).toHaveAttribute("aria-selected", "false");
		await expect(tabA).toHaveAttribute("aria-selected", "true");

		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(tabB).toHaveAttribute("aria-selected", "true"));
		await expect(canvas.getByRole("tabpanel")).toHaveTextContent("패널 B");
	},
};

/**
 * 회귀 가드 — 비활성 탭은 방향키 이동에서 건너뛰고 클릭해도 선택되지 않는다.
 */
export const DisabledTab: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a">
			<TabList aria-label="비활성 포함">
				<Tab id="a">A</Tab>
				<Tab id="b" isDisabled>
					B
				</Tab>
				<Tab id="c">C</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
			<TabPanel id="c">패널 C</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tabA = canvas.getByRole("tab", { name: "A" });
		const tabB = canvas.getByRole("tab", { name: "B" });
		const tabC = canvas.getByRole("tab", { name: "C" });
		await expect(tabB).toHaveAttribute("aria-disabled", "true");

		tabA.focus();
		await waitFor(() => expect(tabA).toHaveFocus());
		await userEvent.keyboard("{ArrowRight}");
		// B 를 건너뛰고 C 로 포커스+선택 이동(automatic 기본)
		await waitFor(() => expect(tabC).toHaveFocus());
		await expect(tabC).toHaveAttribute("aria-selected", "true");

		// 클릭 자체가 막힌다 — tabCva 의 data-disabled:pointer-events-none 이 실제로 걸려 있는지
		// 실측(참조 스와치 없이도 이 값 자체가 "클릭해도 선택 안 됨"의 실제 메커니즘).
		await expect(getComputedStyle(tabB).pointerEvents).toBe("none");
		await expect(tabB).toHaveAttribute("aria-selected", "false");
	},
};

/** 채움형은 목록과 같은 모양이다. 밑줄형은 바탕 없이 강조색 글자와 밑줄이다. */
export const SelectedLook: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-4">
			{(["underline", "pill"] as const).map((variant) => (
				<Tabs key={variant} defaultSelectedKey="a">
					<TabList aria-label={variant} variant={variant}>
						<Tab id="a">개요</Tab>
						<Tab id="b">기록</Tab>
					</TabList>
					<TabPanel id="a">개요 내용</TabPanel>
					<TabPanel id="b">기록 내용</TabPanel>
				</Tabs>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		for (const variant of ["underline", "pill"] as const) {
			const list = within(canvas.getByRole("tablist", { name: variant }));
			if (variant === "pill") await expectSelectedLook(list.getByRole("tab", { name: "개요" }));
			await expectHoverOverlay(list.getByRole("tab", { name: "기록" }), variant);
		}
		const [on, off] = within(canvas.getByRole("tablist", { name: "underline" })).getAllByRole("tab");
		const { backgroundColor, color, fontWeight, borderBottomColor } = getComputedStyle(on!);
		await expect([backgroundColor, color, fontWeight, borderBottomColor]).toEqual([
			"rgba(0, 0, 0, 0)",
			uiColor("accent-text"),
			"600",
			uiColor("accent-text"),
		]);
		await expect(getComputedStyle(off!).borderBottomColor).toBe("rgba(0, 0, 0, 0)");
		await expect(getComputedStyle(off!).borderBottomWidth, "고를 때 높이가 바뀌면 안 된다").toBe("2px");
	},
};

/** 크기 3단계. `Tab` 은 `TabList` 의 `size` 를 받고, 자기 값이 있으면 그쪽이 이긴다. */
export const Densities: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Tabs defaultSelectedKey="a">
				<TabList aria-label="탭">
					<Tab id="a">보통</Tab>
					<Tab id="b" size="sm">
						작게
					</Tab>
				</TabList>
				<TabPanel id="a">내용</TabPanel>
				<TabPanel id="b">내용</TabPanel>
			</Tabs>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		await expect(readDensities(canvasElement, (row) => row.getAllByRole("tab").map(boxOf))).toEqual([
			["28px/13px/8px/0px", "24px/12px/8px/0px"],
			["36px/14px/12px/0px", "32px/12px/12px/0px"],
			["44px/16px/16px/0px", "40px/14px/16px/0px"],
		]);
	},
};

/** `href` 를 주면 진짜 링크다. 새 탭으로 열기와 주소 복사가 된다. */
export const LinkTabs: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs selectedKey="/docs">
			<TabList aria-label="화면">
				<Tab id="/docs" href="/docs">
					문서
				</Tab>
				<Tab id="/files" href="/files">
					파일
				</Tab>
			</TabList>
			<TabPanel id="/docs">문서 화면</TabPanel>
			<TabPanel id="/files">파일 화면</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const [docs, files] = within(canvasElement).getAllByRole("tab");
		await expect([docs!.tagName, files!.tagName, files!.getAttribute("href")]).toEqual(["A", "A", "/files"]);
		await expect(getComputedStyle(docs!).color).toBe(uiColor("accent-text"));
	},
};

export const FocusVisibleRing: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a">
			<TabList aria-label="포커스 링">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.tab();
		const tabA = canvas.getByRole("tab", { name: "A" });
		await waitFor(() => expect(tabA).toHaveFocus());
		await expect(tabA).toHaveAttribute("data-focus-visible", "true");

		const style = getComputedStyle(tabA);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};

/**
 * 회귀 가드 — vertical: data-orientation/aria-orientation 실측 + 밑줄이 하단(border-bottom)이
 * 아니라 우측(border-right)에 예약되는지 폭으로 확인.
 */
export const VerticalOrientation: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs defaultSelectedKey="a" orientation="vertical">
			<TabList aria-label="세로">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tablist = canvas.getByRole("tablist", { name: "세로" });
		await expect(tablist).toHaveAttribute("aria-orientation", "vertical");

		const tabA = canvas.getByRole("tab", { name: "A" });
		const style = getComputedStyle(tabA);
		// 세로: 우측 보더 폭 예약(2px), 하단은 예약 없음(0px)
		await expect(style.borderRightWidth).toBe("2px");
		await expect(style.borderBottomWidth).toBe("0px");
	},
};

const onSelectionChange = fn();

export const ControlledSelection: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Tabs selectedKey="a" onSelectionChange={onSelectionChange}>
			<TabList aria-label="제어형">
				<Tab id="a">A</Tab>
				<Tab id="b">B</Tab>
			</TabList>
			<TabPanel id="a">패널 A</TabPanel>
			<TabPanel id="b">패널 B</TabPanel>
		</Tabs>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onSelectionChange.mockClear();
		await userEvent.click(canvas.getByRole("tab", { name: "B" }));
		await expect(onSelectionChange).toHaveBeenCalledWith("b");
		// 제어형이라 selectedKey="a" 고정 — 부모가 안 바꾸면 화면은 그대로 A
		await expect(canvas.getByRole("tab", { name: "A" })).toHaveAttribute("aria-selected", "true");
	},
};

const MANY = ["개요", "멤버와 권한", "연결된 저장소", "알림 설정", "결제와 사용량"];

/** 좁으면 화면을 넘지 않고 안에서 민다. 고른 탭의 밑줄은 잘리지 않고 기준선을 덮는다. 아이콘은 단추의 것과 같은 크기다. */
export const NarrowScrolls: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 240 }}>
			<Tabs>
				<TabList aria-label="설정">
					{MANY.map((name, index) => (
						<Tab key={name} id={name}>
							{index === 0 ? <StoryIcon name="copy" /> : null}
							{name}
						</Tab>
					))}
				</TabList>
				{MANY.map((name) => (
					<TabPanel key={name} id={name}>
						{name} 내용
					</TabPanel>
				))}
			</Tabs>
		</div>
	),
	play: async ({ canvas }) => {
		const list = canvas.getByRole("tablist", { name: "설정" });
		const box = list.getBoundingClientRect();
		await expect(box.width).toBeLessThanOrEqual(240);
		await expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
		await expect(list.scrollHeight, "세로로는 구르지 않는다").toBe(list.clientHeight);

		const [first, ...others] = canvas.getAllByRole("tab");
		await expect(first!.getBoundingClientRect().bottom).toBeCloseTo(box.bottom, 1);
		await expect(first!.querySelector("svg")!.getBoundingClientRect().width).toBe(16);

		const last = others.at(-1)!;
		first!.focus();
		await userEvent.keyboard("{End}");
		await waitFor(() => expect(last).toHaveFocus());
		await waitFor(() => expect(last.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 1));
	},
};

const NarrowChosen = () => {
	const [selected, setSelected] = useState(MANY.at(-1)!);
	return (
		<div style={{ width: 240 }}>
			<Tabs selectedKey={selected} onSelectionChange={(key) => setSelected(String(key))}>
				<TabList aria-label="설정">
					{MANY.map((name) => (
						<Tab key={name} id={name}>
							{name}
						</Tab>
					))}
				</TabList>
				{MANY.map((name) => (
					<TabPanel key={name} id={name}>
						{name} 내용
					</TabPanel>
				))}
			</Tabs>
			<Button label="처음으로" onClick={() => setSelected(MANY[0]!)} />
		</div>
	);
};

/** 고른 탭은 처음부터, 그리고 코드로 바꿔도 보이는 자리에 있다. 화면은 밀리지 않는다. */
export const NarrowShowsChosen: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <NarrowChosen />,
	play: async ({ canvas }) => {
		const list = canvas.getByRole("tablist", { name: "설정" });
		const isShown = async (name: string) => {
			const [box, tab] = [list, canvas.getByRole("tab", { name })].map((each) => each.getBoundingClientRect());
			await expect(tab!.left).toBeGreaterThanOrEqual(box!.left - 1);
			await expect(tab!.right).toBeLessThanOrEqual(box!.right + 1);
		};
		await waitFor(() => isShown(MANY.at(-1)!));
		const before = window.scrollY;
		await userEvent.click(canvas.getByRole("button", { name: "처음으로" }));
		await waitFor(() => isShown(MANY[0]!));
		await expect(window.scrollY).toBe(before);
	},
};

/** 탭의 귀퉁이에 단 배지가 잘리지 않는다. */
export const BadgeIsNotCut: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<div data-testid="위" style={{ height: 40 }} />
			<Tabs>
				<TabList aria-label="설정">
					<Tab id="a">
						<BadgeWrapper count={3}>알림</BadgeWrapper>
					</Tab>
					<Tab id="b">멤버</Tab>
				</TabList>
				<TabPanel id="a">.</TabPanel>
				<TabPanel id="b">.</TabPanel>
			</Tabs>
		</>
	),
	play: async ({ canvas }) => {
		const list = canvas.getByRole("tablist", { name: "설정" }).getBoundingClientRect();
		const badge = canvas.getByText("3").getBoundingClientRect();
		await expect(badge.top).toBeGreaterThanOrEqual(list.top);
		// 배지의 자리를 내느라 탭이 밀리지 않는다.
		const tab = canvas.getByRole("tab", { name: "멤버" }).getBoundingClientRect();
		await expect(tab.top).toBeCloseTo(canvas.getByTestId("위").getBoundingClientRect().bottom, 0);
	},
};

let grow: () => void;
const Resizing = () => {
	const [names, setNames] = useState(MANY);
	grow = () => setNames((before) => [...before, `더한 탭 ${before.length}`]);
	return (
		<Tabs defaultSelectedKey={MANY[3]!}>
			<TabList aria-label="설정">
				{names.map((name) => (
					<Tab key={name} id={name}>
						{name}
					</Tab>
				))}
			</TabList>
			{names.map((name) => (
				<TabPanel key={name} id={name}>
					{name} 내용
				</TabPanel>
			))}
		</Tabs>
	);
};

/** 폭이 줄거나 숨겼다 보여도 고른 탭이 보인다. 사람이 민 줄은 탭이 늘어도 그대로다. */
export const KeepsChosenInView: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div data-testid="상자" style={{ width: 800 }}>
			<Resizing />
		</div>
	),
	play: async ({ canvas }) => {
		const box = canvas.getByTestId("상자");
		const list = canvas.getByRole("tablist", { name: "설정" });
		const isShown = async () => {
			const [outer, tab] = [list, canvas.getByRole("tab", { name: MANY[3]! })].map((each) =>
				each.getBoundingClientRect(),
			);
			await expect(tab!.width).toBeGreaterThan(0);
			// 양 끝 32px 은 더 있다고 흐려 둔 자리다.
			await expect(tab!.left).toBeGreaterThanOrEqual(outer!.left + 31);
			await expect(tab!.right).toBeLessThanOrEqual(outer!.right - 31);
		};
		box.style.width = "200px";
		await waitFor(isShown);
		box.style.display = "none";
		await new Promise((resolve) => setTimeout(resolve, 50));
		box.style.width = "180px";
		box.style.display = "";
		await waitFor(isShown);

		list.scrollLeft = 0;
		grow();
		await waitFor(() => expect(canvas.getAllByRole("tab")).toHaveLength(MANY.length + 1));
		await new Promise((resolve) => setTimeout(resolve, 100));
		await expect(list.scrollLeft).toBe(0);
	},
};

const WithoutResizeObserver = () => {
	const [isShown, setShown] = useState(false);
	return (
		<>
			<button type="button" onClick={() => setShown(true)}>
				그리기
			</button>
			{isShown ? <Resizing /> : null}
		</>
	);
};

/** `ResizeObserver` 가 없는 곳(앱의 jsdom 시험)에서도 그려진다. */
export const DrawsWithoutResizeObserver: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <WithoutResizeObserver />,
	play: async ({ canvas }) => {
		const saved = window.ResizeObserver;
		Reflect.deleteProperty(window, "ResizeObserver");
		try {
			await userEvent.click(canvas.getByRole("button", { name: "그리기" }));
			await waitFor(() => expect(canvas.getAllByRole("tab")).toHaveLength(MANY.length));
		} finally {
			window.ResizeObserver = saved;
		}
	},
};
