import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";

import { StatusBar, StatusBarButton, StatusBarItem } from "../../components/status-bar/StatusBar.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { settleMotion } from "../test-utils/motion.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const onProblems = fn();

const items = (
	<>
		<StatusBarItem isLive>저장했습니다</StatusBarItem>
		<StatusBarButton icon={<SystemIcon name="cloudOff" />} color="warn">
			오프라인
		</StatusBarButton>
		<StatusBarItem>이 컴퓨터</StatusBarItem>
	</>
);

const end = (
	<>
		<StatusBarButton icon={<SystemIcon name="warning" />} aria-label="문제 3개" onClick={onProblems}>
			3
		</StatusBarButton>
		<StatusBarItem>줄 12, 열 5</StatusBarItem>
		<StatusBarItem>1,204자</StatusBarItem>
		<StatusBarButton>마크다운</StatusBarButton>
	</>
);

const meta: Meta<typeof StatusBar> = {
	component: StatusBar,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label"] } },
	argTypes: { label: { control: "text" } },
	args: { children: items, end },
};
export default meta;
type Story = StoryObj<typeof StatusBar>;

const bar = () => screen.getByRole("contentinfo", { name: "상태 표시줄" });
const button = (name: string) => screen.getByRole("button", { name });
/** 항목은 글을 감싼 상자다. */
const item = (text: string) => screen.getByText(text).parentElement as HTMLElement;
const rect = (element: Element) => element.getBoundingClientRect();

/** 왼쪽과 오른쪽 끝에 붙고, 누르는 것에만 Tab 이 선다. */
export const Playground: Story = {
	play: async () => {
		onProblems.mockClear();
		const { left, right } = rect(bar());
		await expect(rect(item("저장했습니다")).left - left).toBe(4);
		await expect(Math.round(right - rect(button("마크다운")).right)).toBe(4);
		await expect(rect(button("문제 3개")).left).toBeGreaterThan(rect(item("이 컴퓨터")).right);

		const user = await trustedUserEvent();
		if (!user) return;
		await user.tab();
		await expect(button("오프라인")).toHaveFocus();
		await user.tab();
		await expect(button("문제 3개")).toHaveFocus();
		await user.keyboard("{Enter}");
		await expect(onProblems).toHaveBeenCalledTimes(1);
		await user.tab();
		await expect(button("마크다운")).toHaveFocus();
		await settleMotion();
		// 창의 맨 아래에서 잘리지 않게 링이 항목 안쪽에 있다.
		const focus = uiColor("focus");
		const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(button("마크다운"));
		await expect([outlineStyle, outlineWidth, outlineOffset, outlineColor]).toEqual(["solid", "2px", "-2px", focus]);
	},
};

const Typing = () => {
	const [column, setColumn] = useState(1);
	const [message, setMessage] = useState("");
	return (
		<>
			<button type="button" onClick={() => setColumn(column + 1)}>
				옮기기
			</button>
			<button type="button" onClick={() => setMessage("저장하지 못했습니다")}>
				저장
			</button>
			<StatusBar end={<StatusBarItem>{`열 ${column}`}</StatusBarItem>}>
				<StatusBarItem isLive color="danger">
					{message}
				</StatusBarItem>
				<StatusBarItem>노트</StatusBarItem>
			</StatusBar>
		</>
	);
};

/** 알리라고 한 자리만 읽힌다. 그 자리는 비어 있어도 그려져 있고 폭은 없다. */
export const OnlyLiveItemsSpeak: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Typing />,
	play: async () => {
		const live = screen.getByRole("status");
		await expect(live).toBeEmptyDOMElement();
		await expect(rect(live).width).toBe(0);
		await expect(item("열 1").closest("[aria-live], [role=status], [role=log], [role=alert]")).toBeNull();
		await userEvent.click(button("옮기기"));
		await expect(item("열 2")).toBeVisible();
		await userEvent.click(button("저장"));
		await expect(screen.getByRole("status")).toBe(live);
		await expect(live).toHaveTextContent("저장하지 못했습니다");
		await expect(getComputedStyle(live).color).toBe(uiColor("danger-text"));
		await expect(rect(live).width).toBeGreaterThan(80);
	},
};

const LONG = "동기화하지 못했습니다. 서버의 인증서가 만료되었으니 관리자에게 알려 주세요.";

/** 좁으면 긴 글부터 줄이고 한 줄을 지킨다. 짧은 글은 그대로다. */
export const Narrow: Story = {
	parameters: { controls: { disable: true } },
	args: { children: <StatusBarItem color="danger">{LONG}</StatusBarItem> },
	decorators: [
		(Story) => (
			<div style={{ width: 380 }}>
				<Story />
			</div>
		),
	],
	play: async () => {
		const text = screen.getByText(LONG);
		await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
		await expect(bar().scrollWidth).toBe(bar().clientWidth);
		for (const short of ["줄 12, 열 5", "1,204자", "마크다운"]) {
			const shown = screen.getByText(short);
			await expect(shown.scrollWidth, short).toBeLessThanOrEqual(shown.clientWidth);
			await expect(rect(shown).top, short).toBe(rect(text).top);
		}
	},
};

/** 더 좁으면 다음 줄로 내려간다. 누르는 항목이 밖으로 나가지 않는다. */
export const VeryNarrow: Story = {
	parameters: { controls: { disable: true } },
	decorators: [
		(Story) => (
			<div style={{ width: 200 }}>
				<Story />
			</div>
		),
	],
	play: async () => {
		await expect(bar().scrollWidth).toBe(bar().clientWidth);
		const { right, bottom } = rect(bar());
		for (const name of ["오프라인", "문제 3개", "마크다운"]) {
			await expect(rect(button(name)).right, name).toBeLessThanOrEqual(right);
			await expect(rect(button(name)).bottom, name).toBeLessThanOrEqual(bottom);
		}
		await expect(rect(button("마크다운")).top).toBeGreaterThan(rect(item("저장했습니다")).top);
	},
};

const HIDE = { display: "none" };

/** 앱이 좁은 자리에서 첫 항목을 감춰도 나머지가 오른쪽 끝에 붙는다. 감추는 길은 여럿이다. */
export const HiddenFirstItem: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			{[
				<StatusBarItem key="hidden" hidden>
					감춘 것
				</StatusBarItem>,
				<StatusBarItem key="style" style={HIDE}>
					감춘 것
				</StatusBarItem>,
				<StatusBarItem key="empty" isLive />,
			].map((first) => (
				<StatusBar
					key={first.key}
					label={`${first.key}`}
					end={
						<>
							{first}
							<StatusBarItem>1,204자</StatusBarItem>
							<StatusBarButton>마크다운</StatusBarButton>
						</>
					}
				>
					{items}
				</StatusBar>
			))}
			<div style={{ width: 250 }}>
				<StatusBar label="좁은 띠" end={<StatusBarButton>마크다운</StatusBarButton>}>
					{items}
				</StatusBar>
			</div>
		</>
	),
	play: async () => {
		for (const each of screen.getAllByRole("contentinfo")) {
			const last = within(each).getByRole("button", { name: "마크다운" });
			await expect(Math.round(rect(each).right - rect(last).right), each.getAttribute("aria-label")!).toBe(4);
			await expect(rect(within(each).getByText("저장했습니다")).left).toBeLessThan(rect(each).left + 20);
		}
		// 다음 줄로 내려간 것도 오른쪽 끝이다.
		const narrow = screen.getByRole("contentinfo", { name: "좁은 띠" });
		await expect(rect(narrow).height).toBeGreaterThan(50);
	},
};

/** 메뉴를 여는 단추로도 쓴다. 막힌 항목은 누를 수 없다. */
export const OpensMenu: Story = {
	parameters: { controls: { disable: true } },
	args: {
		end: (
			<>
				<StatusBarButton disabled>UTF-8</StatusBarButton>
				<Menu placement="top" trigger={<StatusBarButton>마크다운</StatusBarButton>}>
					<MenuItem>일반 글</MenuItem>
				</Menu>
			</>
		),
	},
	play: async () => {
		await expect(button("UTF-8")).toBeDisabled();
		await expect(getComputedStyle(button("UTF-8")).color).toBe(uiColor("disabled-fg"));
		await userEvent.click(button("마크다운"));
		await expect(await screen.findByRole("menuitem", { name: "일반 글" })).toBeVisible();
		await userEvent.keyboard("{Escape}");
		await settleMotion();
	},
};

/** 높이와 글자. 누르는 항목은 띠의 높이를 다 채워 24px 보다 작아지지 않는다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<DensityRows>
			<StatusBar {...args} style={{ flex: 1 }} />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (of: (bar: HTMLElement, button: HTMLElement) => unknown) =>
			readDensities(canvasElement, (row) =>
				of(row.getByRole("contentinfo"), row.getByRole("button", { name: "마크다운" })),
			);
		await expect(read((_, pressable) => rect(pressable).height)).toEqual([24, 28, 32]);
		await expect(read((root) => rect(root).height)).toEqual([25, 29, 33]);
		await expect(read((root) => getComputedStyle(root).fontSize)).toEqual(["12px", "12px", "14px"]);
	},
};
