import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarGroup } from "../../components/sidebar/SidebarGroup.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav } from "../../components/sidebar/SidebarNav.tsx";
import { duringMotion, settleMotion } from "../test-utils/motion.ts";
import { hoverTrigger } from "../test-utils/pointerModality.ts";
import { expectSelectedLook } from "../test-utils/selectedLook.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

const meta: Meta<typeof SidebarGroup> = {
	component: SidebarGroup,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["title", "isDisabled"] },
	},

	argTypes: {
		title: { control: "text" },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof SidebarGroup>;

const Fixture = ({ collapsed = false }: { collapsed?: boolean }) => (
	<Sidebar isCollapsed={collapsed}>
		<SidebarNav>
			<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
				<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
			</SidebarGroup>
		</SidebarNav>
	</Sidebar>
);

/**
 * 회귀 가드 — 마우스와 키보드를 **따로** 단언한다.
 *
 * useDisclosure 는 onPress(pointerType≠keyboard)와 onPressStart(keyboard)로 핸들러가
 * 갈린다(3-D 교훈). 어댑터가 하나만 넘기면 **절반이 무증상으로 죽는다** — 한쪽만
 * 테스트하면 그 사망을 못 본다.
 */
export const TriggerMouse: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });

		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await userEvent.click(trigger);
		await waitFor(async () => {
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
		});
	},
};

export const TriggerKeyboard: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });

		trigger.focus();
		await userEvent.keyboard("{Enter}");
		await waitFor(async () => {
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
		});
	},
};

/**
 * 회귀 가드 — 트리거 포커스 링이 화면에 **실제로** 나타난다.
 *
 * sidebarGroupTriggerCva 의 링은 outline-0 기반이다. outline-none 으로 바꾸면
 * --tw-outline-style 이 none 으로 고정되어 data-focus-visible:outline-2 가 굵기·색을
 * 줘도 outline-style 은 계속 none 으로 resolve 된다 — 클래스는 다 붙는데 화면엔 링이
 * 없다. toHaveClass 로는 원리적으로 못 잡으므로 computed style 을 본다(`.ruler/30-package.md`).
 *
 * RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세우므로 진짜 Tab 을
 * 쓴다(click 으로는 링이 안 선다). 여기서는 hidden 경계를 넘지 않는다 — 트리거가 캔버스의
 * 첫 탭 스톱이라 userEvent.tab() 이 포커스를 잃는 함정에 걸리지 않는다.
 */
export const TriggerFocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });

		await userEvent.tab();
		await expect(trigger).toHaveFocus();

		await waitFor(async () => {
			const style = getComputedStyle(trigger);
			await expect(style.outlineStyle).toBe("solid");
			await expect(parseFloat(style.outlineWidth)).toBeGreaterThan(0);
		});
	},
};

/**
 * 회귀 가드 — 접힘/펼침을 **높이 실측**으로 잰다.
 *
 * aria-expanded 만 보는 가드는 CSS 가 통째로 깨져도 통과한다(3-D 변이 검증).
 *
 * 마지막 단계에서 --disclosure-panel-height 를 직접 덮어 써 높이가 그 변수를
 * **실제로 읽는지** 확인한다. 접힘 높이 0 만으로는 부족하다 — 접힌 패널은
 * hidden="until-found"(= content-visibility:hidden) 라 크기 격리가 걸려, 높이 바인딩이
 * 통째로 사라져도 0 으로 측정될 수 있기 때문이다(변이 2 로 실측 확인).
 */
export const PanelGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });
		const panelId = trigger.getAttribute("aria-controls");
		const panel = panelId ? document.getElementById(panelId) : null;
		if (!panel) throw new Error("패널을 찾지 못했다 — aria-controls 배선이 깨졌다.");

		await settleMotion();
		await expect(panel.getBoundingClientRect().height).toBe(0);

		// 패널에 패딩이 붙으면 접힘이 0 이 아니라 패딩 높이에서 멈춘다(Accordion 과 같은 함정).
		await expect(getComputedStyle(panel).paddingTop).toBe("0px");
		await expect(getComputedStyle(panel).paddingBottom).toBe("0px");

		await userEvent.click(trigger);
		await settleMotion();
		await expect(panel.getBoundingClientRect().height).toBeGreaterThan(0);

		// 높이가 --disclosure-panel-height 를 실제로 읽는다 — 절대값으로 잰다.
		panel.style.setProperty("--disclosure-panel-height", "77px");
		await settleMotion();
		await expect(panel.getBoundingClientRect().height).toBe(77);
	},
};

/**
 * 회귀 가드 — 접힌 패널의 링크는 탭 순서에서 빠진다.
 *
 * userEvent.tab() 은 쓰지 않는다 — getTabDestination() 의 isVisible() 이
 * display/visibility 만 보고 content-visibility 를 모르기 때문에
 * hidden="until-found" 경계를 잘못 계산한다(실측). 대신 직접 focus() 를
 * 걸어 "포커스를 받지 못한다"를 잰다 — 네이티브 탭 순서 계약과 같은 것을 잠근다.
 */
export const TabOrder: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarGroup title="시스템">
					<SidebarItem href="/sys/menu" data-testid="inner-link">
						메뉴 관리
					</SidebarItem>
				</SidebarGroup>
				<SidebarItem href="/after">뒤 항목</SidebarItem>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const trigger = canvas.getByRole("button", { name: "시스템" });
		const inner = canvas.getByTestId("inner-link");
		const after = canvas.getByRole("link", { name: "뒤 항목" });

		await settleMotion();

		// 기준점 — 트리거는 포커스를 받는다.
		trigger.focus();
		await expect(trigger).toHaveFocus();

		// 접힌 패널 안의 링크는 포커스를 **못 받는다** = 탭 순서 밖이다.
		inner.focus();
		await expect(document.activeElement).not.toBe(inner);

		// 그룹 바깥의 형제 항목은 받는다 — "아무것도 포커스가 안 된다"로 무너진 단언이
		// 아님을 증명한다(양방향).
		after.focus();
		await expect(after).toHaveFocus();

		// 펼치면 안쪽 링크가 도달 가능해진다(양방향).
		await userEvent.click(trigger);
		await settleMotion();
		inner.focus();
		await expect(inner).toHaveFocus();
	},
};

/**
 * 패널 안쪽 목록(`<ul>`)을 집는다. **첫 자식이 목록인지 먼저 확인**한다 — 구조가 바뀌면
 * 엉뚱한 노드에서 inert 를 재면서 조용히 통과하는 가드가 되기 때문이다.
 */
const listOf = async (panel: HTMLElement): Promise<HTMLElement> => {
	const list = panel.firstElementChild as HTMLElement | null;
	await expect(list?.tagName, "패널의 첫 자식이 <ul> 이 아닙니다 — inert 를 엉뚱한 곳에서 재고 있습니다.").toBe("UL");
	return list as HTMLElement;
};

/** 트리거의 aria-controls 로 패널을 집는다. */
const panelOf = (trigger: HTMLElement): HTMLElement => {
	const id = trigger.getAttribute("aria-controls");
	const panel = id ? document.getElementById(id) : null;
	if (!panel) throw new Error("패널을 찾지 못했다 — aria-controls 배선이 깨졌다.");
	return panel;
};

/**
 * 회귀 가드 — **그룹 접기 전이 중 패널 내부가 포커스 가능하면 안 된다.**
 *
 * RAC 는 접기 시작 시점에 패널에 `aria-hidden="true"` 를 **즉시** 주지만
 * `hidden="until-found"` 는 `panel.getAnimations()` 가 끝난 **뒤에** 붙인다
 * (useDisclosure.mjs:116 vs :82). 그 사이 `--ui-motion-disclosure`(200ms) 동안 패널은
 * "aria-hidden 이면서 내부가 포커스 가능"한 접근성 위반 상태다. 이 저장소에서 실측한
 * 타임라인(RAC 1.19 / chromium): t=0·30·60·90·120·150ms 전부 `hidden` 없음 + 내부 링크
 * `focus()` 성공, t=250ms 에 비로소 `hidden` 이 붙는다. SidebarGroup 이 `<ul>` 에 `inert` 를
 * 걸어 그 창을 닫는다.
 *
 * **그 창 안에서** 재야 의미가 있다. `hidden` 이 붙은 뒤에 재면 브라우저가 어차피 포커스를
 * 막으므로 `inert` 를 지워도 통과한다(정의상 통과 = 장식). 그래서 (a) `hidden` 이 아직 없고
 * 패널 높이가 0 이 아님을 먼저 단언해 창 안임을 확정하고 (b) 그 상태에서 잰다.
 *
 * 포커스 판정에 `userEvent.tab()` 을 쓰지 않는 이유는 TabOrder 와 같다 —
 * `getTabDestination()` 의 `isVisible()` 이 `content-visibility` 를 몰라 `hidden="until-found"`
 * 경계를 잘못 계산한다. 대신 직접 `focus()` 를 걸고 **activeElement 의 절대값**을 단언한다.
 */
export const CollapsingPanelIsInert: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarGroup title="시스템" defaultExpanded>
					<SidebarItem href="/sys/menu" data-testid="inner">
						메뉴 관리
					</SidebarItem>
				</SidebarGroup>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });
		const panel = panelOf(trigger);
		const list = await listOf(panel);
		const inner = () => canvas.getByTestId("inner");

		await settleMotion();

		// 측정 수단 검증 — 펼친 상태에서는 안쪽이 실제로 포커스를 받는다.
		// (이게 없으면 focus() 가 애초에 안 먹는 고장 상태에서도 아래가 통과한다)
		inner().focus();
		await expect(document.activeElement, "펼친 패널 안이 포커스를 못 받습니다.").toBe(inner());

		await duringMotion(async () => {
			await userEvent.click(trigger);

			// (a) 전이 창 안임을 확정한다 — aria-hidden 은 이미 섰고, hidden 은 아직 없고,
			//     패널은 아직 높이를 갖고 있다(접힘이 이미 끝났으면 창이 아니다).
			await expect(panel.getAttribute("aria-hidden"), "접기 직후 aria-hidden 이 서지 않았습니다.").toBe("true");
			await expect(panel.hasAttribute("hidden"), "이미 hidden 이 붙어 전이 창이 아닙니다.").toBe(false);
			await expect(panel.getBoundingClientRect().height, "패널이 이미 0 이라 전이 창이 아닙니다.").toBeGreaterThan(0);

			// (b) 그 창 안에서 내부는 포커스를 받을 수 없어야 한다.
			await expect(list.hasAttribute("inert"), "접기 중 패널 목록에 inert 가 없습니다.").toBe(true);

			inner().focus();
			// 절대값으로 잰다 — 접기 경로가 트리거 클릭이라 포커스는 트리거에 그대로 남는다(실측).
			await expect(document.activeElement, "aria-hidden 인 패널 안 요소가 포커스를 가져갔습니다.").toBe(trigger);
			await expect(panel.contains(document.activeElement), "포커스가 aria-hidden 패널 안에 있습니다.").toBe(false);
		});

		// 전이가 끝나면 hidden 이 붙고 inert 도 그대로 유지된다.
		await expect(panel.hasAttribute("hidden")).toBe(true);
		await expect(list.hasAttribute("inert")).toBe(true);

		/*
		 * 다시 펼칠 때 — inert 는 aria-hidden 과 **같은 시점**에 풀려야 한다. 한 커밋이라도
		 * 늦으면 "펼쳐졌는데 상호작용이 안 되는" 반대 결함이 된다. 그래서 "언젠가 사라진다"가
		 * 아니라 "aria-hidden 이 false 로 관측되는 그 상태에서 이미 없다"를 잰다.
		 */
		await userEvent.click(trigger);
		await waitFor(async () => {
			await expect(panel.getAttribute("aria-hidden")).toBe("false");
		});
		await expect(list.hasAttribute("inert"), "aria-hidden 이 풀렸는데 inert 가 남아 있습니다.").toBe(false);

		// 펼침 애니메이션이 끝나기 **전에** 이미 조작 가능해야 한다.
		await expect(panel.hasAttribute("hidden")).toBe(false);
		inner().focus();
		await expect(document.activeElement, "펼치는 도중 패널 안이 포커스를 못 받습니다.").toBe(inner());
	},
};

/**
 * 회귀 가드 — 레일에서 그룹 트리거는 **펼침 토글이 아니라 사이드바 확장**이다.
 *
 * 레일에서 그 버튼의 의미는 "펼침 토글"이 아니라 "사이드바를 펼친다"다. aria-expanded 를
 * 내면 접근성 트리에 없는 패널을 가리키게 되므로 **없어야** 한다 — 트리거가 Disclosure
 * 슬롯을 소비하지 않는다는 계약이 여기에 걸린다.
 *
 * 자식은 언마운트하지 않고 **강제로 접힌 DisclosurePanel 안에 그대로 둔다** — DOM 에는
 * 남아 활성 등록이 유지되지만(getByTestId) aria-hidden="true" + hidden="until-found" 라
 * 접근성 트리에서는 빠진다(queryByRole null). 이 두 단언이 짝을 이뤄야 "숨김"과
 * "언마운트"를 구분한다.
 */
export const RailGroupExpands: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(true);
		return (
			<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed} data-testid="shell">
				<SidebarNav>
					<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
						<SidebarItem href="/sys/menu" data-testid="rail-child">
							메뉴 관리
						</SidebarItem>
					</SidebarGroup>
				</SidebarNav>
			</Sidebar>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });

		// 레일 트리거는 펼침 토글이 아니다.
		await expect(trigger).not.toHaveAttribute("aria-expanded");
		await settleMotion();
		await expect(canvas.getByTestId("shell").getBoundingClientRect().width).toBe(53);

		// 자식은 마운트된 채 접근성 트리에서만 빠진다.
		await expect(canvas.getByTestId("rail-child")).toBeInTheDocument();
		await expect(canvas.queryByRole("link", { name: "메뉴 관리" })).toBeNull();

		// 트리거가 슬롯을 소비하지 않아도 **id 만은 받아 온다** — 패널의 aria-labelledby 가
		// 그 id 를 가리키므로, 안 받으면 접근성 트리에 존재하지 않는 요소를 참조하는 패널이
		// 남는다(레일에서 aria-expanded 를 안 내는 이유와 정확히 같은 종류의 결함이다).
		const panel = canvas.getByTestId("rail-child").closest("[role='group']");
		const labelledBy = panel?.getAttribute("aria-labelledby");
		await expect(labelledBy).toBeTruthy();
		await expect(labelledBy ? document.getElementById(labelledBy) : null).toBe(trigger);

		await userEvent.click(trigger);
		await settleMotion();

		// 사이드바가 펼쳐지고 그 그룹이 열려 자식이 도달 가능해진다.
		await expect(canvas.getByTestId("shell").getBoundingClientRect().width).toBe(256);
		await expect(canvas.getByRole("link", { name: "메뉴 관리" })).toBeVisible();
	},
};

/**
 * 회귀 가드 — **레일 접기도 같은 전이 창을 연다.**
 *
 * SidebarGroup 에는 Accordion 에 없는 두 번째 접기 경로가 있다. 레일이 접히면 그룹의
 * Disclosure 가 강제로 닫히므로(`isCollapsed ? false : expanded`) 같은 200ms 창이 열린다.
 * 실측(RAC 1.19 / chromium, inert 없는 상태): 레일 접기 후 t=30~150ms 내내 `hidden` 없음 +
 * 내부 링크 `focus()` 성공이었다. **그룹 트리거를 한 번도 누르지 않고** 열리는 창이라
 * CollapsingPanelIsInert 로는 못 잡는다.
 *
 * 안쪽 요소는 **매번 다시 조회한다.** 레일 토글은 `SidebarItem` 의 Tooltip 래퍼 유무를 바꿔
 * `<a>` 를 **재마운트**하므로, 미리 잡아 둔 참조는 detach 된 노드가 되어 `focus()` 가 조용히
 * 실패한다 — 그러면 `inert` 가 없어도 "포커스 불가"로 읽히는 **거짓 통과**가 된다(이 사이클의
 * 1차 측정이 실제로 그렇게 나왔다).
 *
 * 포커스가 어디에 있는지도 절대값으로 못박는다. 두 접기 경로 모두 실사용에서는 **누른 컨트롤이
 * 먼저 포커스를 가져가므로**(여기서는 레일 토글 버튼) 패널 안에 포커스가 남지는 않는다 —
 * `inert` 는 그래도 남는 경우를 걷어내는 안전망이고, 이 가드가 재는 계약은 "aria-hidden 인
 * 패널 안이 포커스를 **되받을 수 없다**"다.
 *
 * 되돌리는 경로도 둘이라 둘 다 잰다 — 바깥 레일 토글로 펼치는 경우와, 레일 그룹 트리거를
 * 눌러 사이드바째 펼치는 경우. 어느 쪽이든 `inert` 가 남으면 "펼쳐졌는데 조작이 안 되는"
 * 반대 결함이 된다.
 */
export const RailCollapseIsInert: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					레일 토글
				</button>
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarNav>
						<SidebarGroup title="시스템" defaultExpanded>
							<SidebarItem href="/sys/menu" data-testid="inner">
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const railToggle = canvas.getByRole("button", { name: "레일 토글" });
		const groupTrigger = () => canvas.getByRole("button", { name: "시스템" });
		const inner = () => canvas.getByTestId("inner");

		const panel = panelOf(groupTrigger());
		const list = await listOf(panel);

		await settleMotion();

		// 측정 수단 검증 + 포커스를 패널 **안에** 두고 시작한다.
		inner().focus();
		await expect(document.activeElement, "펼친 패널 안이 포커스를 못 받습니다.").toBe(inner());

		await duringMotion(async () => {
			await userEvent.click(railToggle);

			/*
			 * 창 진입을 기다린다. 레일 접기는 셸 상태를 한 번 거치므로 클릭 직후 프레임에는 아직
			 * aria-hidden 이 서지 않는다(실측: t=0 에서 "false", t=30 에서 "true").
			 */
			await waitFor(async () => {
				await expect(panel.getAttribute("aria-hidden")).toBe("true");
			});
			await expect(panel.hasAttribute("hidden"), "이미 hidden 이 붙어 전이 창이 아닙니다.").toBe(false);
			await expect(panel.getBoundingClientRect().height, "패널이 이미 0 이라 전이 창이 아닙니다.").toBeGreaterThan(0);

			// 창 안에서 목록이 inert 여야 하고, 안쪽은 포커스를 되찾을 수 없어야 한다.
			await expect(list.hasAttribute("inert"), "레일 접기 중 패널 목록에 inert 가 없습니다.").toBe(true);

			inner().focus();
			// 절대값 — 포커스는 누른 레일 토글에 그대로 있고, inert 라 패널이 되받지 못한다.
			await expect(document.activeElement, "aria-hidden 인 패널 안 요소가 포커스를 가져갔습니다.").toBe(railToggle);
			await expect(panel.contains(document.activeElement), "포커스가 aria-hidden 패널 안에 있습니다.").toBe(false);
		});

		await expect(panel.hasAttribute("hidden")).toBe(true);
		await expect(list.hasAttribute("inert")).toBe(true);
		// 레일 트리거는 슬롯을 소비하지 않는다 — 여기가 레일 분기임을 못박는다.
		await expect(groupTrigger()).not.toHaveAttribute("aria-expanded");

		// 되돌리기 ① — 바깥 레일 토글. aria-hidden 이 풀린 그 상태에서 inert 는 이미 없어야 한다.
		await userEvent.click(railToggle);
		await waitFor(async () => {
			await expect(panel.getAttribute("aria-hidden")).toBe("false");
		});
		await expect(list.hasAttribute("inert"), "레일을 펼쳤는데 inert 가 남아 있습니다.").toBe(false);
		inner().focus();
		await expect(document.activeElement, "레일을 펼쳤는데 패널 안이 포커스를 못 받습니다.").toBe(inner());

		// 되돌리기 ② — 레일에서 그룹 트리거를 눌러 사이드바째 펼치는 경로.
		await userEvent.click(railToggle);
		await settleMotion();
		await expect(list.hasAttribute("inert")).toBe(true);

		await userEvent.click(groupTrigger());
		await waitFor(async () => {
			await expect(panel.getAttribute("aria-hidden")).toBe("false");
		});
		await expect(list.hasAttribute("inert"), "레일 트리거로 펼쳤는데 inert 가 남아 있습니다.").toBe(false);
		await settleMotion();
		inner().focus();
		await expect(document.activeElement, "레일 트리거로 펼친 뒤 패널 안이 포커스를 못 받습니다.").toBe(inner());
	},
};

/**
 * 회귀 가드 — 아이콘 없는 그룹의 레일 폴백 글자.
 *
 * icon 은 선택이라 레일 버튼에는 sr-only 라벨만 남을 수 있다. 그러면 **시각적으로는
 * 비었는데 포커스·클릭은 되는 버튼**이 생긴다. SidebarItem 이 railInitial 로 푸는 것과
 * 같은 계약을 그룹에도 건다: 아이콘이 없으면 title 첫 글자를 쓰고, title 이 문자열이
 * 아니어서 폴백조차 못 만들면 **빈 상자를 렌더하지 않는다**.
 *
 * 접근명 정확일치를 가장 먼저 잰다 — aria-hidden 이 사라지는 변이에서 "시 시스템"
 * 오염으로 이 단언이 먼저 실패해야 한다(IconFallbackInitial 과 같은 순서 이유).
 */
export const RailIconFallback: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar isCollapsed>
			<SidebarNav>
				<SidebarGroup title="시스템">
					<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
				</SidebarGroup>
				<SidebarGroup title={<span>노드</span>}>
					<SidebarItem href="/etc">기타</SidebarItem>
				</SidebarGroup>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const trigger = canvas.getByRole("button", { name: "시스템" });
		await expect(trigger).toHaveAccessibleName("시스템");

		const glyph = trigger.querySelector("[aria-hidden='true']");
		await expect(glyph).not.toBeNull();
		await expect(glyph?.textContent).toBe("시");

		// title 이 문자열이 아니면 폴백 글자를 만들 수 없다 — 빈 글리프 상자를 만들지 않는다.
		const nodeTrigger = canvas.getByRole("button", { name: "노드" });
		await expect(nodeTrigger).toHaveAccessibleName("노드");
		await expect(nodeTrigger.querySelector("[aria-hidden='true']")).toBeNull();
	},
};

/**
 * 회귀 가드 — 활성 자손을 품은 그룹만 자동으로 펼쳐진다(**양방향**).
 *
 * "활성 그룹이 열린다"만 보면 전부 열어버리는 구현도 통과한다.
 * 형제 그룹이 닫혀 있는지 함께 단언해야 등록 체인이 실제로 동작함이 증명된다.
 */
export const AncestorAutoExpand: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarGroup title="시스템">
					<SidebarItem href="/sys/menu" isActive>
						메뉴 관리
					</SidebarItem>
				</SidebarGroup>
				<SidebarGroup title="통계">
					<SidebarItem href="/stats/daily">일별</SidebarItem>
				</SidebarGroup>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "시스템" })).toHaveAttribute("aria-expanded", "true");
		});
		// 형제는 닫힌 채다 — 이 음성 단언이 "전부 열기" 구현을 잡는다.
		await expect(canvas.getByRole("button", { name: "통계" })).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * 회귀 가드 — 중첩 그룹에서 체인이 루트까지 올라간다.
 *
 * 2단계 안쪽의 활성 항목 하나가 조상 **둘 다**를 펼쳐야 한다.
 * 부모 등록(parentRegistry.register)이 빠지면 바깥 그룹만 닫힌 채 남는다.
 */
export const NestedAncestorChain: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Sidebar>
			<SidebarNav>
				<SidebarGroup title="바깥">
					<SidebarGroup title="안쪽">
						<SidebarItem href="/deep" isActive>
							깊은 항목
						</SidebarItem>
					</SidebarGroup>
				</SidebarGroup>
			</SidebarNav>
		</Sidebar>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "true");
			await expect(canvas.getByRole("button", { name: "안쪽" })).toHaveAttribute("aria-expanded", "true");
		});
		await expect(canvas.getByRole("link", { name: "깊은 항목" })).toBeVisible();
	},
};

/**
 * 회귀 가드 — 자동 펼침은 **전이 순간에만** 일어난다.
 *
 * 사용자가 손으로 접은 뒤 무관한 리렌더가 나도 다시 열리지 않아야 한다.
 * 전이 판정(prevHasActive)을 빼고 `if (hasActiveDescendant) setExpanded(true)` 로
 * 두면 여기가 깨진다 — 5-A 가 겪은 "무관한 리렌더가 숨긴 상태를 되살림"과 같은 결함이다.
 */
export const AutoExpandOnlyOnTransition: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [tick, setTick] = useState(0);
		return (
			<div>
				<button type="button" onClick={() => setTick((t) => t + 1)}>
					리렌더 {tick}
				</button>
				<Sidebar>
					<SidebarNav>
						<SidebarGroup title="시스템">
							<SidebarItem href="/sys/menu" isActive>
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "시스템" });

		await waitFor(async () => {
			await expect(trigger).toHaveAttribute("aria-expanded", "true");
		});

		// 사용자가 손으로 접는다.
		await userEvent.click(trigger);
		await waitFor(async () => {
			await expect(trigger).toHaveAttribute("aria-expanded", "false");
		});

		// 무관한 리렌더를 두 번 일으켜도 되살아나지 않는다.
		await userEvent.click(canvas.getByRole("button", { name: /리렌더/ }));
		await userEvent.click(canvas.getByRole("button", { name: /리렌더/ }));
		await settleMotion();
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * 회귀 가드 — **레일 왕복**이 손으로 접어 둔 그룹을 되살리지 않는다.
 *
 * 레일 분기가 자식을 **마운트한 채로** 두는 이유가 이것이다. 자식을 언마운트하면 활성
 * 카운터가 0 으로 떨어지며 prevHasActive 가 false 로 리셋되고, 사이드바를 다시 펼치는
 * 순간 false→true 전이가 재발해 **사용자가 접어 둔 그룹이 멋대로 열린다**.
 *
 * 이 1단계 배치는 자식 구조가 갈아끼워져도 증상이 안 나온다 — SidebarItem 이 재마운트
 * 되더라도 React 가 나가는 쪽 cleanup(-1)과 들어오는 쪽 effect(+1)를 **같은 flush** 에
 * 묶어 카운터가 밖에서 0 으로 관측되지 않기 때문이다. 그래서 이 가드만으로는 부족하고,
 * 중첩 배치(NestedRailRoundTripKeepsManualCollapse)가 짝으로 있어야 한다 — 거기서는
 * 안쪽 그룹이 자기 effect 를 한 번 더 거치느라 두 사건이 서로 다른 commit 으로 갈라진다.
 *
 * AutoExpandOnlyOnTransition 은 같은 화면 안의 리렌더만 보므로 이 경로를 못 잡는다 —
 * 접힘 상태를 한 바퀴 돌려야만 드러난다(2-B 의 `??` 단락 교훈과 같은 형태다).
 *
 * 레일 토글은 그룹 트리거가 아니라 **바깥 버튼**으로 한다. 레일 트리거는 expand() 와
 * 함께 setExpanded(true) 를 부르므로 그것으로 토글하면 무엇을 재는지 흐려진다.
 */
export const RailRoundTripKeepsManualCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					레일 토글
				</button>
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarNav>
						<SidebarGroup title="시스템">
							<SidebarItem href="/sys/menu" isActive>
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const railToggle = canvas.getByRole("button", { name: "레일 토글" });

		// 활성 자손이 그룹을 자동으로 열었다.
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "시스템" })).toHaveAttribute("aria-expanded", "true");
		});

		// 사용자가 손으로 접는다.
		await userEvent.click(canvas.getByRole("button", { name: "시스템" }));
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "시스템" })).toHaveAttribute("aria-expanded", "false");
		});

		// 레일로 접는다 — 트리거가 레일 버전으로 갈아끼워진다(aria-expanded 없음).
		await userEvent.click(railToggle);
		await settleMotion();
		await expect(canvas.getByRole("button", { name: "시스템" })).not.toHaveAttribute("aria-expanded");

		// 다시 펼친다.
		await userEvent.click(railToggle);
		await settleMotion();

		// 접어 둔 상태가 살아 있어야 한다 — 자동 펼침이 다시 튀면 여기서 깨진다.
		await expect(canvas.getByRole("button", { name: "시스템" })).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * 회귀 가드 — **중첩** 그룹에서도 레일 왕복이 손으로 접어 둔 상태를 되살리지 않는다.
 *
 * RailRoundTripKeepsManualCollapse 는 그룹이 SidebarItem 을 **직접** 품는 1단계만 본다.
 * 그 경우 자식의 해제(-1)와 재등록(+1)이 같은 flush 에 묶여 부모의 카운터가 밖에서 0 으로
 * 관측되지 않으므로, 레일 분기가 자식 구조를 통째로 갈아끼워도 증상이 나오지 않는다.
 *
 * 그룹이 그룹을 품으면 얘기가 다르다. 안쪽 그룹은 자기 activeCount 를 **자기 effect 로**
 * 먼저 계산한 뒤에야 바깥 registry 에 register() 할 수 있어, 해제와 재등록 사이에 commit
 * 이 하나 더 낀다. 그 틈에서 바깥의 hasActiveDescendant 가 순간 false 로 읽히면
 * prevHasActive 가 false 로 리셋되고, 다음 flush 의 false→true 가 **진짜 내비게이션과
 * 구분되지 않아** 자동 펼침이 재발한다.
 *
 * 설계 문서가 명시한 "사이드바를 다시 펼치면 이전 펼침 상태가 복원된다"를 잰다.
 */
export const NestedRailRoundTripKeepsManualCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					레일 토글
				</button>
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarNav>
						<SidebarGroup title="바깥">
							<SidebarGroup title="안쪽">
								<SidebarItem href="/deep" isActive>
									깊은 항목
								</SidebarItem>
							</SidebarGroup>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const railToggle = canvas.getByRole("button", { name: "레일 토글" });

		// 활성 자손이 조상 체인을 자동으로 열었다.
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "true");
		});

		// 사용자가 바깥 그룹을 손으로 접는다.
		await userEvent.click(canvas.getByRole("button", { name: "바깥" }));
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "false");
		});

		// 레일로 접는다.
		await userEvent.click(railToggle);
		await settleMotion();
		await expect(canvas.getByRole("button", { name: "바깥" })).not.toHaveAttribute("aria-expanded");

		// 다시 펼친다.
		await userEvent.click(railToggle);
		await settleMotion();

		// 접어 둔 상태가 살아 있어야 한다.
		await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * 회귀 가드 — 레일 왕복이 중첩 그룹의 **펼침 상태를 잃지 않는다**.
 *
 * 위 가드가 "멋대로 열림"을 잰다면 이쪽은 반대 방향 — "멋대로 닫힘"이다. 활성 자손이
 * 아예 없어 자동 펼침이 개입하지 않으므로, 손으로 만든 상태가 왕복에서 살아남는지만
 * 남는다. 레일 분기가 children 서브트리를 언마운트하면 안쪽 그룹의 uncontrolledExpanded
 * 가 통째로 사라져 defaultExpanded(false) 로 되돌아간다 — 바깥은 멀쩡한데 안쪽만 닫히는,
 * 원인을 짚기 어려운 증상이다.
 */
export const NestedRailRoundTripKeepsManualExpand: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					레일 토글
				</button>
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarNav>
						<SidebarGroup title="바깥">
							<SidebarGroup title="안쪽">
								<SidebarItem href="/deep">깊은 항목</SidebarItem>
							</SidebarGroup>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const railToggle = canvas.getByRole("button", { name: "레일 토글" });

		// 손으로 둘 다 편다.
		await userEvent.click(canvas.getByRole("button", { name: "바깥" }));
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "true");
		});

		await userEvent.click(canvas.getByRole("button", { name: "안쪽" }));
		await waitFor(async () => {
			await expect(canvas.getByRole("button", { name: "안쪽" })).toHaveAttribute("aria-expanded", "true");
		});

		// 레일로 접었다 다시 펼친다.
		await userEvent.click(railToggle);
		await settleMotion();
		await userEvent.click(railToggle);
		await settleMotion();

		// 둘 다 펼쳐진 채여야 한다 — 안쪽이 닫혀 있으면 서브트리가 언마운트된 것이다.
		await expect(canvas.getByRole("button", { name: "바깥" })).toHaveAttribute("aria-expanded", "true");
		await expect(canvas.getByRole("button", { name: "안쪽" })).toHaveAttribute("aria-expanded", "true");
	},
};

/**
 * 회귀 가드 — 레일에서만 그룹 트리거에 라벨 툴팁이 뜬다(**양방향**).
 *
 * 레일에서 그룹은 아이콘 하나 또는 폴백 글자 하나("시")로 줄어든다. 스크린리더
 * 사용자는 sr-only 라벨로 전체 라벨을 얻지만 **마우스 전용 사용자는 얻을 방법이 없다** —
 * SidebarItem 이 같은 이유로 이미 툴팁을 달고 있고, 그룹만 빠져 있었다.
 *
 * hoverTrigger() 를 쓴다 — 이 환경의 userEvent.hover 만으로는 RAC 툴팁이 열리지 않는다
 * (getInteractionModality()==='pointer' 일 때만 hover 로 연다). **안 쓰면 테스트가
 * 실패하는 대신 무증상으로 약해진다.** 툴팁은 포털이라 screen 으로 조회한다.
 *
 * 확장 쪽 부정 단언은 툴팁 기본 open delay(700ms)를 **넘겨서** 잰다 — 호버 직후 즉시
 * 조회만으로는 "아직 안 열렸다"와 "절대 안 열린다"를 구분하지 못한다.
 */
export const RailGroupTooltip: Story = {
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
						<SidebarGroup title="시스템" icon={<StoryIcon name="settings" />}>
							<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 앞 스토리가 남긴 pointer 모달리티를 지우고 keyboard 로 초기화한다 — 이 가드가
		// 실행 순서에 조용히 의존하지 않게 한다(Sidebar.stories 의 RailTooltip 과 같은 이유).
		document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Tab" }));

		await hoverTrigger(canvas.getByRole("button", { name: "시스템" }));
		await expect(await screen.findByRole("tooltip")).toHaveTextContent("시스템");

		// 확장 상태에서는 라벨이 이미 보이므로 툴팁을 달지 않는다(양방향).
		await userEvent.click(canvas.getByRole("button", { name: "토글" }));
		await settleMotion();
		// 레일에서 열려 있던 툴팁이 닫히기를 먼저 기다린다 — 아래 부정 단언이 "직전 툴팁이
		// 아직 안 닫혔다"를 잡는 일이 없도록 정리 단계와 측정 단계를 분리한다.
		await waitFor(async () => {
			await expect(screen.queryByRole("tooltip")).toBeNull();
		});

		await hoverTrigger(canvas.getByRole("button", { name: "시스템" }));
		await new Promise((resolve) => setTimeout(resolve, 900));
		await expect(screen.queryByRole("tooltip")).toBeNull();
	},
};

/**
 * 회귀 가드 — 자동 펼침의 **전이 판정(prevHasActive)** 단독으로 이빨을 세운다.
 *
 * AutoExpandOnlyOnTransition 은 무관한 리렌더만 일으키는데, effect 의 deps 가
 * [hasActiveDescendant, isControlled] 라 그런 리렌더로는 effect 자체가 재실행되지 않는다 —
 * 그래서 ref 검사를 지워도 그 가드는 통과한다(실측). ref 검사가 실제로 일하는 것을 보려면
 * **effect 를 재실행시키면서 hasActiveDescendant 의 false→true 전이는 없는** 상황이
 * 필요하고, 그건 isControlled 가 바뀌는 순간뿐이다(deps 가 그 둘뿐이므로).
 *
 * 그래서 소비자가 제어를 잠깐 가져갔다 되돌리는 왕복을 만든다 — "모두 펼치기" 같은 기능을
 * 제어로 구현했다가 놓아주는, 실제로 있을 수 있는 사용이다. 손으로 접어 둔 상태는 그 왕복을
 * 건너서도 유지돼야 한다.
 *
 * 이 가드는 isControlled 가드(!isControlled)를 지우는 변이에는 **걸리지 않는다** — 그쪽은
 * ControlledNoAutoExpand 가 잡는다. 두 가드의 담당이 실제로 갈린다.
 */
export const AutoExpandKeepsManualCollapseAcrossControlFlip: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [controlled, setControlled] = useState<boolean | undefined>(undefined);
		return (
			<div>
				<button type="button" onClick={() => setControlled(false)}>
					제어 켜기
				</button>
				<button type="button" onClick={() => setControlled(undefined)}>
					제어 끄기
				</button>
				<Sidebar>
					<SidebarNav>
						<SidebarGroup title="시스템" isExpanded={controlled}>
							<SidebarItem href="/sys/menu" isActive>
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = () => canvas.getByRole("button", { name: "시스템" });

		// 비제어 + 활성 자손 → 마운트 직후 전이 1회로 자동 펼침.
		await waitFor(async () => {
			await expect(trigger()).toHaveAttribute("aria-expanded", "true");
		});

		// 사용자가 손으로 접는다.
		await userEvent.click(trigger());
		await waitFor(async () => {
			await expect(trigger()).toHaveAttribute("aria-expanded", "false");
		});

		// 소비자가 제어를 가져간다 — effect 가 재실행되지만 전이는 없다.
		await userEvent.click(canvas.getByRole("button", { name: "제어 켜기" }));
		await settleMotion();
		await expect(trigger()).toHaveAttribute("aria-expanded", "false");

		// 제어를 되돌린다 — 여기서 ref 검사가 없으면 자동 펼침이 재발한다.
		await userEvent.click(canvas.getByRole("button", { name: "제어 끄기" }));
		await settleMotion();
		await expect(trigger()).toHaveAttribute("aria-expanded", "false");
	},
};

const onControlledGroupExpandedChange = fn();

/**
 * 회귀 가드 — **제어 모드**에서는 자동 펼침이 일어나지 않고, 라이브러리가 제어값을
 * 직접 바꾸지도 않는다.
 *
 * SidebarGroup 의 제어 모드는 이 가드가 생기기 전까지 완전히 미검증이었다.
 *
 * "제어 중에는 aria-expanded 가 안 바뀐다"만 보면 부족하다 — expanded 는
 * `isExpanded ?? uncontrolledExpanded` 라 prop 이 켜져 있는 동안은 내부 state 가 몰래
 * 오염돼도 렌더에 드러나지 않는다. 그래서 마지막에 **제어를 해제**해 내부 state 를
 * 노출시킨다(Sidebar 의 ExpandContract 와 같은 장치).
 */
export const ControlledNoAutoExpand: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [controlled, setControlled] = useState<boolean | undefined>(false);
		return (
			<div>
				<button type="button" onClick={() => setControlled(undefined)}>
					제어 해제
				</button>
				<Sidebar>
					<SidebarNav>
						<SidebarGroup title="시스템" isExpanded={controlled} onExpandedChange={onControlledGroupExpandedChange}>
							<SidebarItem href="/sys/menu" isActive>
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onControlledGroupExpandedChange.mockClear();
		const trigger = () => canvas.getByRole("button", { name: "시스템" });

		// 활성 자손이 있어도 제어 모드면 자동 펼침이 없다.
		await settleMotion();
		await expect(trigger()).toHaveAttribute("aria-expanded", "false");
		// 자동 펼침은 setUncontrolledExpanded 를 직접 부르므로 콜백이 오지 않는 것도 계약이다.
		await expect(onControlledGroupExpandedChange).not.toHaveBeenCalled();

		// 사용자가 눌러도 라이브러리는 제어값을 바꾸지 않는다 — 콜백만 나간다.
		await userEvent.click(trigger());
		await settleMotion();
		await expect(onControlledGroupExpandedChange).toHaveBeenCalledWith(true);
		await expect(trigger()).toHaveAttribute("aria-expanded", "false");

		// 제어를 해제하면 내부 state 가 드러난다 — 오염됐다면 여기서 열린다.
		await userEvent.click(canvas.getByRole("button", { name: "제어 해제" }));
		await settleMotion();
		await expect(trigger()).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * 회귀 가드 — isDisabled 가 **레일·확장 두 분기 모두**에서 네이티브 disabled 를 만든다.
 *
 * 클래스(opacity-50 등)로 재면 "흐리게는 보이는데 여전히 눌리는" 회귀를 못 잡는다.
 * 두 분기는 배선 경로가 아예 다르다 — 확장은 Disclosure 슬롯을 거쳐(isDisabled →
 * buttonProps.isDisabled → disabled), 레일은 그룹의 prop 을 트리거로 직접 넘긴다.
 * 한쪽만 재면 나머지 한쪽이 무증상으로 죽는다.
 *
 * 비활성이 아닌 형제 그룹도 함께 잰다(양방향) — "전부 disabled" 회귀를 잡는다.
 */
export const DisabledTrigger: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const [collapsed, setCollapsed] = useState(false);
		return (
			<div>
				<button type="button" onClick={() => setCollapsed((c) => !c)}>
					레일 토글
				</button>
				<Sidebar isCollapsed={collapsed} onCollapsedChange={setCollapsed}>
					<SidebarNav>
						<SidebarGroup title="시스템" isDisabled>
							<SidebarItem href="/sys/menu">메뉴 관리</SidebarItem>
						</SidebarGroup>
						<SidebarGroup title="통계">
							<SidebarItem href="/stats/daily">일별</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const disabledTrigger = () => canvas.getByRole("button", { name: "시스템" }) as HTMLButtonElement;
		const enabledTrigger = () => canvas.getByRole("button", { name: "통계" }) as HTMLButtonElement;

		// 확장 분기.
		await expect(disabledTrigger().disabled).toBe(true);
		await expect(enabledTrigger().disabled).toBe(false);

		// 레일 분기 — 트리거가 통째로 갈아끼워져도 계속 비활성이다.
		await userEvent.click(canvas.getByRole("button", { name: "레일 토글" }));
		await settleMotion();
		await expect(disabledTrigger().disabled).toBe(true);
		await expect(enabledTrigger().disabled).toBe(false);
	},
};

/**
 * 지금 화면이 든 묶음은 글자로만 알린다. 바탕까지 칠하면 고른 것이 둘로 보인다.
 * 접은 옆 메뉴에서는 묶음 단추가 그 항목을 대신하므로 고른 모양을 다 갖는다.
 */
export const ActiveHint: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-4">
			{[false, true].map((collapsed) => (
				<Sidebar key={String(collapsed)} isCollapsed={collapsed}>
					<SidebarNav aria-label={collapsed ? "접음" : "펼침"}>
						<SidebarGroup title="시스템">
							<SidebarItem href="/" isActive>
								메뉴 관리
							</SidebarItem>
						</SidebarGroup>
					</SidebarNav>
				</Sidebar>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const trigger = (name: string) =>
			within(within(canvasElement).getByRole("navigation", { name })).getByRole("button", { name: "시스템" });
		await settleMotion();
		const style = getComputedStyle(trigger("펼침"));
		await expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		await expect(style.color).toBe(uiColor("accent-text"));
		await expect(style.fontWeight).toBe("600");
		await expectSelectedLook(trigger("접음"));
	},
};
