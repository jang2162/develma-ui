import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { useSidebarContext } from "../../components/sidebar/context.ts";
import { Sidebar, SidebarFooter, SidebarHeader } from "../../components/sidebar/Sidebar.tsx";
import { SidebarGroup } from "../../components/sidebar/SidebarGroup.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav, SidebarSection } from "../../components/sidebar/SidebarNav.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { settleMotion } from "../test-utils/motion.ts";
import { hoverTrigger } from "../test-utils/pointerModality.ts";
import { expectHoverOverlay, expectSelectedLook } from "../test-utils/selectedLook.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";

/**
 * 서브트리의 모든 `<li>` 가 리스트 조상(`<ul>`/`<ol>`/`<menu>`)을 갖는지 실측한다.
 *
 * `SidebarItem` 은 언제나 `<li>` 를 렌더한다. `<li>` 는 명세상 리스트 안에서만 유효하고,
 * 밖에 놓이면 axe `listitem` 위반이자 스크린리더가 항목 수를 못 세는 상태가 된다.
 * `SidebarFooter` 는 `<div>` 라 거기에 `SidebarItem` 을 직접 넣으면 `<div><li>…</li></div>`
 * 가 나오는데, 이 저장소엔 axe 애드온이 없어 **어떤 가드도 잡지 못했고** 그 무효 구조가
 * 사용 예와 Playground 양쪽에 복사돼 있었다.
 *
 * `parentElement` 부터 훑는다 — `closest` 는 자기 자신을 포함하므로 `<li>` 에서 바로
 * 호출하면 언제나 자신이 아닌 조상만 찾긴 하나, 부모 기준이 의도를 더 정확히 드러낸다.
 */
const assertListItemsHaveListParent = async (root: HTMLElement, minimumItems: number) => {
	const listItems = Array.from(root.querySelectorAll("li"));

	// 접지 — 항목이 실제로 렌더됐는지 먼저 확인한다. 0개면 아래 루프가 공허하게 통과한다.
	await expect(listItems.length, "SidebarItem 이 기대만큼 렌더되지 않았습니다.").toBeGreaterThanOrEqual(minimumItems);

	for (const li of listItems) {
		await expect(
			li.parentElement?.closest("ul,ol,menu") ?? null,
			`<li>("${li.textContent?.trim()}")가 리스트 조상 없이 렌더됐습니다 — HTML 무효(axe listitem).`,
		).not.toBeNull();
	}
};

const meta: Meta<typeof Sidebar> = {
	component: Sidebar,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["isCollapsed"] },
	},

	argTypes: {
		isCollapsed: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Sidebar>;

/**
 * 회귀 가드 — 레일/확장 폭을 **절대 px** 로 고정한다.
 *
 * "접으면 좁아진다"(상대 비교)로 두면 w-16 을 w-40 으로 바꿔도 통과한다.
 * 여러 번 나온 "서로 다르다 ≠ 옳다" 결함이다.
 */
export const RailGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div className="h-64">
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					토글
				</button>
				<Sidebar isCollapsed={collapsed} data-testid="shell">
					<SidebarHeader>LOGO</SidebarHeader>
					<SidebarFooter>푸터</SidebarFooter>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const shell = canvas.getByTestId("shell");

		await settleMotion();
		await expect(shell.getBoundingClientRect().width).toBe(256); // w-64

		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();
		await expect(shell.getBoundingClientRect().width).toBe(53); // 줄 36 + 여백 16 + 테두리 1
	},
};

/**
 * 회귀 가드 — 비제어 초기값.
 *
 * defaultCollapsed 로 시작하면 내부 state 가 실제로 그 값으로 초기화되는지만
 * 확인한다. 제어 모드에서 expand() 가 콜백만 부르고 라이브러리가 멋대로
 * 펼치지 않는지는 여기서 다루지 않는다 — ExpandContract 가 검증한다.
 */
export const UncontrolledCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="h-64">
			<Sidebar defaultCollapsed data-testid="shell">
				<SidebarHeader>LOGO</SidebarHeader>
			</Sidebar>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await settleMotion();
		await expect(canvas.getByTestId("shell").getBoundingClientRect().width).toBe(53);
	},
};

/**
 * expand() 트리거 하네스 — SidebarContext 는 Sidebar 내부에서만 얻을 수 있으므로
 * 자식으로 렌더해 useSidebarContext().expand 를 직접 호출한다.
 */
const ExpandTrigger = ({ label }: { label: string }) => {
	const { expand } = useSidebarContext();
	return (
		<button type="button" onClick={expand}>
			{label}
		</button>
	);
};

/**
 * 회귀 가드 — expand() 의 제어/비제어 계약.
 *
 * 제어 모드: expand() 는 onCollapsedChange(false) 만 부르고 셸 폭을 직접 바꾸지
 * 않는다. 소비자(이 스토리)가 콜백을 무시하는 한 펼쳐지지 않아야 한다.
 *
 * "클릭해도 폭이 그대로다"만으로는 setUncontrolledCollapsed 가 몰래 불려도 못
 * 잡는다 — isCollapsed prop 이 계속 켜져 있는 동안은 `isCollapsed ??
 * uncontrolledCollapsed` 가 항상 prop 값을 우선하므로 내부 state 오염이 렌더에
 * 드러나지 않는다. 그래서 "제어 해제" 버튼으로 isCollapsed prop 을 걷어내
 * 내부 state 가 실제로 오염됐는지까지 드러낸다 — expand() 가 내부 state 를
 * 건드렸다면 제어를 해제하는 순간 폭이 튄다.
 *
 * 비제어 모드: expand() 는 실제로 펼치고(256) onCollapsedChange 도 함께 온다.
 */
const onControlledChange = fn();
const onUncontrolledChange = fn();

export const ExpandContract: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [controlledValue, setControlledValue] = useState<boolean | undefined>(true);
		return (
			<div className="flex gap-8">
				<div className="h-64">
					<Sidebar
						isCollapsed={controlledValue}
						defaultCollapsed
						onCollapsedChange={onControlledChange}
						data-testid="controlled-shell"
					>
						<SidebarHeader>LOGO</SidebarHeader>
						<ExpandTrigger label="제어-펼치기" />
						<button type="button" onClick={() => setControlledValue(undefined)}>
							제어 해제
						</button>
					</Sidebar>
				</div>
				<div className="h-64">
					<Sidebar defaultCollapsed onCollapsedChange={onUncontrolledChange} data-testid="uncontrolled-shell">
						<SidebarHeader>LOGO</SidebarHeader>
						<ExpandTrigger label="비제어-펼치기" />
					</Sidebar>
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onControlledChange.mockClear();
		onUncontrolledChange.mockClear();

		// 제어 모드 — expand() 는 콜백만 부르고 폭은 그대로다.
		const controlledShell = canvas.getByTestId("controlled-shell");
		await settleMotion();
		await expect(controlledShell.getBoundingClientRect().width).toBe(53);

		await userEvent.click(canvas.getByRole("button", { name: "제어-펼치기" }));
		await settleMotion();
		await expect(onControlledChange).toHaveBeenCalledWith(false);
		await expect(controlledShell.getBoundingClientRect().width).toBe(53);

		// 제어 해제 — 내부 state 가 실제로 오염되지 않았는지 드러낸다.
		await userEvent.click(canvas.getByRole("button", { name: "제어 해제" }));
		await settleMotion();
		await expect(controlledShell.getBoundingClientRect().width).toBe(53);

		// 비제어 모드 — expand() 는 실제로 펼치고 콜백도 함께 온다.
		const uncontrolledShell = canvas.getByTestId("uncontrolled-shell");
		await settleMotion();
		await expect(uncontrolledShell.getBoundingClientRect().width).toBe(53);

		await userEvent.click(canvas.getByRole("button", { name: "비제어-펼치기" }));
		await settleMotion();
		await expect(uncontrolledShell.getBoundingClientRect().width).toBe(256);
		await expect(onUncontrolledChange).toHaveBeenCalledWith(false);
	},
};

/**
 * 회귀 가드 — 헤더/푸터가 shrink-0 을 소유하고 nav 영역만 늘어난다.
 *
 * 절대 px 로 고정한다. 헤더가 flex-shrink 를 잃으면 콘텐츠가 길 때 찌그러지는데
 * "헤더가 있다"만 보는 가드로는 원리적으로 못 잡는다.
 */
export const SlotShrink: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="h-40">
			<Sidebar data-testid="shell">
				<SidebarHeader data-testid="header">LOGO</SidebarHeader>
				<div className="h-96 flex-1" />
				<SidebarFooter data-testid="footer">푸터</SidebarFooter>
			</Sidebar>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(getComputedStyle(canvas.getByTestId("header")).flexShrink).toBe("0");
		await expect(getComputedStyle(canvas.getByTestId("footer")).flexShrink).toBe("0");
	},
};

/**
 * 회귀 가드 — 랜드마크.
 *
 * navigation 랜드마크가 **정확히 하나** 있고, 셸은 complementary 를
 * **만들지 않는다**(양방향). `<aside>` 로 되돌리는 변이를 이 음성 단언이 잡는다.
 */
export const Landmarks: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarHeader>LOGO</SidebarHeader>
			<SidebarNav>
				<SidebarSection title="일반">
					<li>항목</li>
				</SidebarSection>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getAllByRole("navigation")).toHaveLength(1);
		await expect(canvas.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
		// 셸이 랜드마크를 만들지 않는다 — 이 음성 단언이 <aside> 회귀를 잡는다.
		await expect(canvas.queryByRole("complementary")).toBeNull();
	},
};

/**
 * 회귀 가드 — 섹션 라벨링과 레일에서의 보존.
 *
 * 레일에서 라벨을 **제거**하면 aria-labelledby 가 끊긴 목록이 남는다.
 * 제거가 아니라 sr-only 여야 한다는 계약을 양쪽 상태에서 잠근다.
 */
export const SectionLabelling: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					토글
				</button>
				<Sidebar isCollapsed={collapsed}>
					<SidebarNav>
						<SidebarSection title="관리">
							<li>항목</li>
						</SidebarSection>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 확장: 섹션 목록이 라벨을 갖는다.
		await expect(canvas.getByRole("list", { name: "관리" })).toBeInTheDocument();

		// 레일: 라벨은 시각적으로만 숨고 접근명은 그대로다.
		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();
		await expect(canvas.getByRole("list", { name: "관리" })).toBeInTheDocument();
	},
};

/** 지금 화면의 항목은 고른 항목과 같은 모양이고 `aria-current` 로 알린다. */
export const ActiveCurrent: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarItem href="/" isActive>
					대시보드
				</SidebarItem>
				<SidebarItem href="/stats">통계</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const active = canvas.getByRole("link", { name: "대시보드" });
		const inactive = canvas.getByRole("link", { name: "통계" });
		await expect(active.getAttribute("aria-current")).toBe("page");
		await expect(inactive.getAttribute("aria-current")).toBeNull();
		await expectSelectedLook(active);
		await expectHoverOverlay(inactive);
	},
};

/** 크기 3단계의 줄 높이와 접은 폭. 접어도 줄이 정사각이다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{[false, true].map((collapsed) => (
				<Sidebar key={String(collapsed)} isCollapsed={collapsed} data-testid={collapsed ? "rail" : "open"}>
					<SidebarNav aria-label={collapsed ? "접음" : "펼침"}>
						<SidebarItem href="/" icon={<StoryIcon name="home" />}>
							대시보드
						</SidebarItem>
					</SidebarNav>
				</Sidebar>
			))}
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const rows = readDensities(canvasElement, (row) => {
			const link = (name: string) => within(row.getByRole("navigation", { name })).getByRole("link");
			const rail = link("접음").getBoundingClientRect();
			return [boxOf(link("펼침")), row.getByTestId("rail").getBoundingClientRect().width, rail.width, rail.height];
		});
		await expect(rows).toEqual([
			["28px/13px/8px/3px", 45, 28, 28],
			["36px/14px/12px/4px", 53, 36, 36],
			["44px/16px/16px/6px", 61, 44, 44],
		]);
	},
};

/**
 * 회귀 가드 — 포커스 링.
 *
 * outline-none 을 쓰면 --tw-outline-style 이 none 으로 고정되어 클래스가 전부 붙은
 * 채로 링이 영영 안 켜진다. toHaveClass 로는 원리적으로 못 잡으므로 computed 를 잰다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarItem href="/">대시보드</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const link = canvas.getByRole("link", { name: "대시보드" });

		await userEvent.tab();
		await expect(link).toHaveFocus();

		await waitFor(async () => {
			const style = getComputedStyle(link);
			await expect(style.outlineStyle).toBe("solid");
			await expect(parseFloat(style.outlineWidth)).toBeGreaterThan(0);
		});
	},
};

const handleLinkFocus = fn();

/**
 * 회귀 가드 — href 분기의 rest 스프레드가 react-aria 소유 이벤트 핸들러를 **정확히 1회만**
 * 호출한다.
 *
 * react-aria-components 의 Link 는 최종 DOM 이벤트 핸들러를
 * `mergeProps(DOMProps, renderProps, linkProps, hoverProps, focusProps)` 로 합성한 값 **하나**로
 * 만든다. `onFocus`/`onBlur`/`onKeyDown`/`onKeyUp` 은 react-aria `filterDOMProps` 의 전역 이벤트
 * 허용목록(`globalEvents`)에 없어 `DOMProps` 쪽에는 실리지 않고, `useLink → useFocusable →
 * useFocus(props)` 가 만든 `linkProps.onFocus` 경로 **하나로만** 호출자의 핸들러를 부른다
 * (react-aria 3.50.0 / react-aria-components 1.19.0 실측 — 아래 mutation 참고).
 * `onClick` 은 `globalEvents` 에 있어 `DOMProps` 에도 실리지만, `Link.mjs` 가 렌더 직전에
 * `delete DOMProps.onClick` 으로 명시적으로 제거해 중복 호출을 막는다.
 *
 * 이 가드는 "지금 안전하다"를 넘어 "**앞으로도** 정확히 1회만 부른다"를 고정한다 — 업스트림이
 * `filterDOMProps` 의 허용목록을 바꾸거나(예: `onFocus` 를 `globalEvents` 에 추가) 병합 순서를
 * 바꾸면 `mergeProps` 가 두 경로를 체이닝해 이벤트 1회에 핸들러가 2회 불릴 수 있다
 * (`HeadlessButton.tsx` 의 `REACT_ARIA_OWNED_DOM_PROPS` 가 버튼 경로에서 막는 것과 같은 결함군).
 * `SidebarItemProps` 의 href 분기 공개 타입에서 이 핸들러들을 일부러 배제하지 않는다 —
 * 타입이 막으면 지금 안전하게 동작하는 걸 컴파일 에러로 만드는 오탐이 된다(실측이 근거).
 */
export const LinkHandlerFiresOnce: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarItem href="/" onFocus={handleLinkFocus}>
					대시보드
				</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const link = canvas.getByRole("link", { name: "대시보드" });

		handleLinkFocus.mockClear();
		link.focus();

		await expect(handleLinkFocus).toHaveBeenCalledTimes(1);
	},
};

const handleButtonPress = fn();

/**
 * 회귀 가드 — onPress 분기(버튼 항목)의 배선.
 *
 * 이 파일의 기존 가드 3개(ActiveCurrent·Colors·FocusVisibleRing)는 전부 href 분기만
 * 렌더했다 — 판별 유니온의 두 번째 갈래(onPress)는 이 태스크가 만든 코드인데도 회귀 가드가
 * 없었다. onPress 배선·isActive 의 aria-current·isDisabled 의 네이티브 disabled 반영을
 * 여기서 함께 고정한다. isDisabled 는 클래스가 아니라 **네이티브 disabled 프로퍼티**로 잰다 —
 * 클래스만 확인하면 disabled 클래스가 붙어도 실제로는 클릭 가능한 회귀를 못 잡는다.
 */
export const ButtonArm: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarItem onPress={handleButtonPress} isActive>
					로그아웃
				</SidebarItem>
				<SidebarItem onPress={() => {}} isDisabled>
					비활성 버튼
				</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		handleButtonPress.mockClear();

		const active = canvas.getByRole("button", { name: "로그아웃" });
		const disabledButton = canvas.getByRole("button", { name: "비활성 버튼" });

		// onPress 배선.
		await userEvent.click(active);
		await expect(handleButtonPress).toHaveBeenCalledTimes(1);

		// isActive → aria-current.
		await expect(active.getAttribute("aria-current")).toBe("page");

		// isDisabled → 네이티브 disabled 프로퍼티(클래스 아님).
		await expect((disabledButton as HTMLButtonElement).disabled).toBe(true);
		await expect((active as HTMLButtonElement).disabled).toBe(false);
	},
};

/**
 * 회귀 가드 — 레일에서도 접근명이 **문자 단위로 동일**하다.
 *
 * 부분일치 정규식은 오염된 문자열("home 대시보드")도 매치되므로 정확일치로 잰다(4-D 교훈).
 * 라벨을 sr-only 가 아니라 조건부 렌더로 바꾸면 여기가 깨진다.
 */
export const RailAccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					토글
				</button>
				<Sidebar isCollapsed={collapsed}>
					<SidebarNav>
						<SidebarItem href="/" icon={<StoryIcon name="home" />}>
							대시보드
						</SidebarItem>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expanded = canvas.getByRole("link");
		// 아이콘 리거처가 접근명에 새지 않는지까지 정확일치로 잡는다.
		await expect(expanded).toHaveAccessibleName("대시보드");

		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();

		const railed = canvas.getByRole("link");
		await expect(railed).toHaveAccessibleName("대시보드");
		// 라벨은 남아 있되 시각적으로만 숨는다 — 크기가 0 에 가깝다.
		const label = railed.lastElementChild as HTMLElement;
		await expect(label.textContent).toBe("대시보드");
		await expect(label.getBoundingClientRect().width).toBeLessThan(2);

		// 레일에서도 icon 이 우선한다(fallback 이 아니다) — glyph = icon ?? fallback 역전을
		// 잡는다. fallback ?? icon 으로 뒤집히면 라벨 첫 글자("대")가 대신 렌더된다.
		// Icon 의 내부 구현(<i> 인지 <img> 인지)은 보지 않는다 — 여기서 잠그려는 계약은
		// "아이콘이 폴백을 이긴다"뿐이고, textContent 단독으로 그것을 증명한다.
		const glyphWrapper = railed.querySelector("[aria-hidden='true']") as HTMLElement;
		await expect(glyphWrapper.querySelector('[data-icon="home"]')).not.toBeNull();
	},
};

/**
 * 회귀 가드 — 아이콘 없는 항목의 레일 폴백 글자.
 *
 * 폴백 글자는 aria-hidden 이라 접근명에 섞이지 않는다(양방향 단언).
 * 확장 상태에서는 폴백을 렌더하지 않는다 — 라벨 옆에 "메" 가 붙으면 안 된다.
 */
export const IconFallbackInitial: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(true);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					토글
				</button>
				<Sidebar isCollapsed={collapsed}>
					<SidebarNav>
						<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const link = canvas.getByRole("link");

		// 접근명 정확일치를 가장 먼저 잰다 — aria-hidden 이 사라지는 변이에서 이 단언이
		// "메 메뉴 관리" 오염으로 먼저 실패해야 한다. querySelector 로 glyph 존재부터 잡으면
		// 그 변이에서 glyph 가 null 이 되어 이 단언 전에 조기 종료되므로 순서가 중요하다.
		await expect(link).toHaveAccessibleName("메뉴 관리");

		const glyph = link.querySelector("[aria-hidden='true']");
		await expect(glyph).not.toBeNull();
		await expect(glyph?.textContent).toBe("메");

		// 확장하면 폴백은 사라진다(양방향).
		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();
		await expect(canvas.getByRole("link").querySelector("[aria-hidden='true']")).toBeNull();
	},
};

/**
 * 회귀 가드 — 레일에서만 라벨 툴팁이 뜬다.
 *
 * hoverTrigger() 를 쓴다 — 이 환경의 userEvent.hover 만으로는 RAC 툴팁이 열리지 않는다
 * (RAC 는 getInteractionModality()==='pointer' 일 때만 hover 로 연다).
 * **안 쓰면 테스트가 실패하는 대신 무증상으로 약해진다.**
 * 툴팁은 포털이라 canvas 가 아니라 screen 으로 조회한다.
 *
 * 이 파일 안 다른 스토리(ButtonArm 등)가 이미 실제 pointerdown 을 발생시켜(userEvent.click)
 * react-aria 의 전역 interaction-modality 트래커를 'pointer' 로 남겨둘 수 있다 — 그러면
 * hoverTrigger 를 plain userEvent.hover 로 바꿔도 우연히 통과해버려 이 가드가 스토리 실행
 * 순서에 조용히 의존하게 된다. 그래서 play 시작 시 document 레벨 keydown 을 쏴서 모달리티를
 * 'keyboard' 로 되돌린다 — pointerModality.ts 의 반대 방향(useFocusVisible.mjs 의 키보드
 * 이벤트가 모달리티를 되돌리는 경로)을 그대로 이용해, 이 스토리를 실행 순서와 무관하게
 * 만든다. 아래 hoverTrigger 호출이 각자 다시 pointer 로 프라이밍하므로 정상 동작에는 영향
 * 없다.
 */
export const RailTooltip: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(true);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					토글
				</button>
				<Sidebar isCollapsed={collapsed}>
					<SidebarNav>
						<SidebarItem href="/" icon={<StoryIcon name="home" />}>
							대시보드
						</SidebarItem>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 이전 스토리가 남긴 pointer 모달리티를 지우고 keyboard 로 초기화한다(위 docblock 참고).
		document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Tab" }));

		await hoverTrigger(canvas.getByRole("link", { name: "대시보드" }));
		await expect(await screen.findByRole("tooltip")).toHaveTextContent("대시보드");

		// 확장 상태에서는 라벨이 이미 보이므로 툴팁을 달지 않는다(양방향).
		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();
		await hoverTrigger(canvas.getByRole("link", { name: "대시보드" }));
		// Tooltip 의 기본 open delay(700ms) 가 지난 뒤에도 계속 없어야 한다 — 호버 직후
		// 즉시 조회만으로는 "아직 안 열렸다"와 "절대 안 열린다"를 구분하지 못한다(딜레이
		// 창 안에서는 always-wrap 회귀도 똑같이 null 을 준다).
		await new Promise((resolve) => setTimeout(resolve, 900));
		await expect(screen.queryByRole("tooltip")).toBeNull();
	},
};

/** args 로 구동되는 문서용 기본 스토리. */
export const Playground: Story = {
	args: { isCollapsed: false },

	render: (args) => (
		<div className="h-96">
			<Sidebar {...args}>
				<SidebarHeader>LOGO</SidebarHeader>

				<SidebarNav>
					<SidebarSection title="일반">
						<SidebarItem href="/" icon={<StoryIcon name="home" />} isActive>
							대시보드
						</SidebarItem>
						<SidebarItem href="/stats" icon={<StoryIcon name="chart" />}>
							통계
						</SidebarItem>
					</SidebarSection>

					<SidebarSection title="관리">
						<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
							<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
							<SidebarItem href="/sys/role">권한 관리</SidebarItem>
						</SidebarGroup>
					</SidebarSection>
				</SidebarNav>

				{/*
				 * 푸터는 리스트가 아니므로 `SidebarItem`(항상 `<li>`)을 직접 넣지 않는다 —
				 * 넣으면 `<div><li>` 라는 무효 HTML 이 된다(axe listitem). 로그아웃은
				 * 내비게이션이 아니라 액션이라 순수 `Button` 이 의미상으로도 맞다.
				 * 아래 play 의 assertListItemsHaveListParent 가 이 계약을 잠근다.
				 */}
				<SidebarFooter>
					<Button
						label="로그아웃"
						startIcon={<StoryIcon name="logout" />}
						buttonStyle="plain"
						color="neutral"
						onPress={() => {}}
					/>
				</SidebarFooter>
			</Sidebar>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
		await expect(canvas.getByRole("link", { name: "대시보드" })).toHaveAttribute("aria-current", "page");

		// 정본 예제 자체를 무효 HTML 로부터 잠근다 — 소비자가 그대로 복사하는 트리다.
		// 대시보드 · 통계 · 시스템(그룹) = 3 (그룹은 기본 접힘이라 자식은 세지 않는다)
		await assertListItemsHaveListParent(canvasElement, 3);
	},
};

/**
 * 접기 토글을 소비자가 어떻게 배선하는지 보여주는 데모.
 * Sidebar 는 토글 버튼을 제공하지 않는다 — 버튼의 위치·모양은 앱 셸의 결정이다.
 */
export const CollapseToggle: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div className="flex h-96">
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarHeader>
						<IconButton
							label={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
							icon={<StoryIcon name="menu" />}
							onPress={() => setCollapsed((c) => !c)}
						/>
					</SidebarHeader>

					<SidebarNav>
						<SidebarItem href="/" icon={<StoryIcon name="home" />} isActive>
							대시보드
						</SidebarItem>
						<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
							<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>

				<div className="flex-1 p-4">본문</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "사이드바 접기" }));
		await settleMotion();
		await expect(canvas.getByRole("button", { name: "사이드바 펼치기" })).toBeInTheDocument();
	},
};

/**
 * 모바일 오버레이는 Sidebar 가 아니라 Drawer 에 위임한다.
 *
 * Sidebar 는 자기 폭만 소유한다 — 백드롭·포커스 트랩·스크롤 락·dismiss 를 다시
 * 구현하지 않는다(2-B 가 이미 갖고 있다). 이 스토리가 그 역할 분담의 계약이다.
 */
export const InDrawer: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Drawer placement="start" size="sm" title="메뉴" isDismissable trigger={<Button label="메뉴 열기" />}>
			<Sidebar>
				<SidebarNav>
					<SidebarItem href="/" icon={<StoryIcon name="home" />} isActive>
						대시보드
					</SidebarItem>
					<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
						<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
					</SidebarGroup>
				</SidebarNav>
			</Sidebar>
		</Drawer>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.click(canvas.getByRole("button", { name: "메뉴 열기" }));

		// 오버레이는 포털이라 canvas 가 아니라 screen 으로 조회한다.
		await expect(await screen.findByRole("navigation", { name: "주 메뉴" })).toBeInTheDocument();
		await expect(screen.getByRole("link", { name: "대시보드" })).toHaveAttribute("aria-current", "page");
	},
};

/**
 * 회귀 가드 — 정본 조합이 유효한 HTML 을 낸다.
 *
 * 세 갈래(`SidebarNav` 직계 · `SidebarSection` 안 · `SidebarGroup` 패널 안)와 푸터를 한
 * 트리에 모아 모든 `<li>` 가 리스트 조상을 갖는지 실측한다. 같은 단언이 `Playground` 에도
 * 걸려 있어(정본 예제 자체를 잠근다) 어느 쪽으로 무효 구조가 새어도 잡힌다.
 *
 * 푸터 데모가 `SidebarItem` 이 아니라 순수 `Button` 인 것이 이 가드의 핵심이다 — 로그아웃은
 * 내비게이션이 아니라 액션이고 푸터는 리스트가 아니다. `SidebarFooter` 가 `<ul>` 을 둘러야
 * 하는지는 별도 API 설계 질문이다.
 */
export const ListItemParents: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar data-testid="shell">
			<SidebarHeader>LOGO</SidebarHeader>

			<SidebarNav>
				<SidebarItem href="/" icon={<StoryIcon name="home" />} isActive>
					대시보드
				</SidebarItem>

				<SidebarSection title="관리">
					<SidebarItem href="/stats">통계</SidebarItem>

					<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />} defaultExpanded>
						<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
					</SidebarGroup>
				</SidebarSection>
			</SidebarNav>

			<SidebarFooter>
				<Button label="로그아웃" startIcon={<StoryIcon name="logout" />} buttonStyle="plain" color="neutral" />
			</SidebarFooter>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const shell = within(canvasElement).getByTestId("shell");

		// 대시보드 · 통계 · 시스템(그룹) · 메뉴 관리 = 4
		await assertListItemsHaveListParent(shell, 4);
	},
};

/** 펼친 머리는 메뉴의 아이콘과 같은 자리에서 시작한다. 크기 3단계에서 같다. */
export const HeaderAlignsWithItems: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Sidebar>
				<SidebarHeader>
					<span>회의록</span>
				</SidebarHeader>
				<SidebarNav aria-label="메뉴">
					<SidebarItem href="#a" icon={<SystemIcon name="file" />}>
						문서
					</SidebarItem>
				</SidebarNav>
			</Sidebar>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		readDensities(canvasElement, (row, density) => {
			const icon = row.getByRole("link").querySelector("[data-icon]")!.getBoundingClientRect();
			expect(row.getByText("회의록").getBoundingClientRect().left, density).toBeCloseTo(icon.left, 0);
		});
	},
};
