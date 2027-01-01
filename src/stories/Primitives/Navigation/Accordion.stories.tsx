import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { Key } from "react-aria-components";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Accordion, AccordionItem } from "../../../primitives/accordion/Accordion.tsx";
import { duringMotion, settleMotion } from "../../test-utils/motion.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { TRANSPARENT, uiColor } from "../../test-utils/uiColor.ts";

/**
 * 접힌 패널은 hidden + aria-hidden 이라 role 쿼리로 잡히지 않는다.
 * aria-controls 를 타고 들어가는데, 이 경로 자체가 트리거↔패널 배선 가드를 겸한다.
 */
const panelOf = (trigger: HTMLElement) => {
	const id = trigger.getAttribute("aria-controls");
	const panel = id ? document.getElementById(id) : null;
	if (!panel) throw new Error("패널을 찾지 못했다 — aria-controls 배선이 깨졌다.");
	return panel;
};

const meta: Meta<typeof Accordion> = {
	component: Accordion,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["variant", "allowsMultipleExpanded", "isDisabled"] },
	},

	argTypes: {
		variant: { control: "select", options: ["box", "plain"] },
		allowsMultipleExpanded: { control: "boolean" },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Accordion>;

export const Playground: Story = {
	args: { allowsMultipleExpanded: false },

	render: (args) => (
		<Accordion {...args} className="w-80">
			<AccordionItem title="배송 안내">평일 오후 2시 이전 주문은 당일 출고됩니다.</AccordionItem>
			<AccordionItem title="교환·반품">수령 후 7일 이내 신청할 수 있습니다.</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByRole("button", { name: "배송 안내" })).toBeInTheDocument();
		await expect(canvas.getByRole("button", { name: "교환·반품" })).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — 어댑터가 슬롯 props 를 실제로 통과시킨다.
 *
 * useSlottedContext(ButtonContext, "trigger") 를 빼거나 스프레드를 화이트리스트로
 * 좁히면 여기가 깨진다. aria-* 는 순수 DOM 속성이라 rest 로 흘러가야 한다.
 */
export const AriaWiring: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="첫 번째">첫 번째 내용</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "첫 번째" });
		const panel = panelOf(trigger);

		await expect(trigger.id).not.toBe("");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger.getAttribute("aria-controls")).toBe(panel.id);
		await expect(panel.getAttribute("aria-labelledby")).toBe(trigger.id);
		await expect(panel).toHaveAttribute("role", "group");
	},
};

/**
 * 회귀 가드 — 트리거가 헤딩 안에 있다(APG 아코디언 패턴).
 *
 * RAC 는 헤딩을 만들어 주지 않는다 — Disclosure.mjs:115-121 은 div 하나뿐이다.
 * 우리가 넣지 않으면 조용히 사라진다.
 */
export const HeadingWrapper: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="기본 레벨">내용</AccordionItem>
			<AccordionItem title="레벨 2" headingLevel={2}>
				내용
			</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const defaultLevel = canvas.getByRole("button", { name: "기본 레벨" });
		const level2 = canvas.getByRole("button", { name: "레벨 2" });

		await expect(defaultLevel.parentElement?.tagName).toBe("H3");
		await expect(level2.parentElement?.tagName).toBe("H2");
	},
};

/**
 * 회귀 가드 — 트리거 접근명은 title 뿐이다.
 *
 * Icon 은 라벨이 없으면 스스로 aria-hidden 을 달지만(T2 근본 수정), icon 슬롯의
 * 타입은 ReactNode 라 그 보호를 못 받는 노드(이모지 span, <img alt>)도 들어온다.
 * 그래서 슬롯 래퍼가 필요하다 — MenuItem 과 **전제가 같다**(접근명을 콘텐츠에서
 * 계산한다). chevron 은 우리가 넣는 Icon 이라 타입이 확정적이라 래퍼가 필요 없다.
 */
export const TriggerAccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="설정" icon={<StoryIcon name="settings" />}>
				내용
			</AccordionItem>
			<AccordionItem title="알림" icon={<span>🔔</span>}>
				내용
			</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const [first, second] = canvas.getAllByRole("button");

		// 아이콘 글리프("settings")도 chevron("expand_more")도 섞이면 안 된다.
		await expect(first).toHaveAccessibleName("설정");
		await expect(second).toHaveAccessibleName("알림");
	},
};

/**
 * 회귀 가드 — 마우스로 펼치고 접는다.
 *
 * aria-expanded 만 보면 CSS 가 통째로 깨져도 통과한다. **높이를 실측한다.**
 */
export const ToggleByMouse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="첫 번째">첫 번째 내용</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "첫 번째" });
		const panel = panelOf(trigger);

		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(panel.getBoundingClientRect().height).toBe(0);

		await userEvent.click(trigger);
		await settleMotion();

		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(panel.getBoundingClientRect().height).toBeGreaterThan(0);

		await userEvent.click(trigger);
		await settleMotion();

		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(panel.getBoundingClientRect().height).toBe(0);
	},
};

/**
 * 회귀 가드 — 키보드로 펼치고 접는다. **마우스와 별도 스토리인 것이 핵심이다.**
 *
 * useDisclosure 는 onPress 에서 pointerType !== 'keyboard' 일 때만 토글하고
 * 키보드는 onPressStart 가 담당한다(useDisclosure.mjs:99-105). 어댑터가 둘 중
 * 하나만 넘기면 나머지 절반이 무증상으로 죽는데, 한쪽만 테스트하면 그걸 못 잡는다.
 */
export const ToggleByKeyboard: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="첫 번째">첫 번째 내용</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "첫 번째" });
		const panel = panelOf(trigger);

		trigger.focus();
		await expect(trigger).toHaveFocus();

		await userEvent.keyboard("{Enter}");
		await settleMotion();
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(panel.getBoundingClientRect().height).toBeGreaterThan(0);

		await userEvent.keyboard("{Enter}");
		await settleMotion();
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(panel.getBoundingClientRect().height).toBe(0);

		await userEvent.keyboard(" ");
		await settleMotion();
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(panel.getBoundingClientRect().height).toBeGreaterThan(0);
	},
};

/**
 * 회귀 가드 — 접힘 높이가 정확히 0 이고, 패딩은 안쪽 래퍼가 갖는다.
 *
 * box-sizing: border-box 에서 패딩은 사용 높이의 하한이다. 패널에 직접 패딩을
 * 주면 접힘이 0 이 아니라 패딩 높이에서 멈춘다 — 이 스토리가 그 설계를 잠근다.
 */
export const PanelPaddingCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="패딩">본문</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "패딩" });
		const panel = panelOf(trigger);

		await expect(panel.getBoundingClientRect().height).toBe(0);
		await expect(getComputedStyle(panel).paddingTop).toBe("0px");
		await expect(getComputedStyle(panel).paddingBottom).toBe("0px");

		await userEvent.click(trigger);
		await settleMotion();

		// 펼친 뒤에는 안쪽 래퍼가 패딩을 갖는다.
		const inner = panel.firstElementChild as HTMLElement;
		await expect(getComputedStyle(inner).paddingTop).not.toBe("0px");
		await expect(getComputedStyle(inner).paddingBottom).not.toBe("0px");
	},
};

/**
 * 회귀 가드 — 트리거 포커스 링이 화면에 **실제로** 나타난다("Select 사건" 4회차 방지).
 *
 * accordionTriggerCva 의 링은 outline-0 기반이다. 이걸 outline-none 으로 바꾸면
 * --tw-outline-style 이 none 으로 고정되어 data-focus-visible:outline-2 가 굵기·색을
 * 줘도 outline-style 은 계속 none 으로 resolve 된다 — 클래스는 다 붙는데 화면엔
 * 링이 없다. `toHaveClass` 로는 절대 못 잡으므로 **computed style** 을 본다
 * (`.ruler/30-package.md` 스타일 관례 · Select.stories.tsx 의 FocusVisibleRing 과 동일 패턴).
 *
 * RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세우므로 진짜
 * Tab 키를 재현한다(click 으로는 링이 안 선다).
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="첫 번째">첫 번째 내용</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "첫 번째" });

		await userEvent.tab();

		await waitFor(() => expect(trigger).toHaveFocus());
		await expect(trigger).toHaveAttribute("data-focus-visible", "true");

		const style = getComputedStyle(trigger);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).toBe("2px");
		await expect(style.outlineOffset).toBe("-2px");
	},
};

/**
 * 회귀 가드 — chevron 이 펼침 시 실제로 회전한다.
 *
 * Tailwind v4 의 rotate-180 은 transform 이 아니라 독립 `rotate` 프로퍼티를 세운다.
 * `getComputedStyle(chevron).transform` 은 "none" 이고 `toHaveClass("ui:rotate-180")`
 * 로는 회귀를 못 잡는다 — 반드시 **computed `rotate`** 를 본다.
 * chevron 은 icon prop 없는 트리거의 유일한 <i>(expand_more 글리프)다.
 */
export const ChevronRotate: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="첫 번째">첫 번째 내용</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "첫 번째" });
		const chevron = trigger.querySelector('[data-icon="chevronDown"]');
		if (!chevron) throw new Error("chevron 을 찾지 못했다.");

		// 접힘: 회전 없음.
		await expect(getComputedStyle(chevron).rotate).toBe("none");

		await userEvent.click(trigger);
		await settleMotion();

		// 펼침: 180deg 회전. transform 은 여전히 none 이다(rotate 프로퍼티가 담당).
		await expect(getComputedStyle(chevron).rotate).toBe("180deg");
		await expect(getComputedStyle(chevron).transform).toBe("none");
	},
};

/**
 * 회귀 가드 — 단일/다중 펼침.
 *
 * allowsMultipleExpanded 기본값은 false 다(useDisclosureGroupState.mjs:17).
 */
export const SingleVsMultiple: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Accordion className="w-80">
				<AccordionItem title="단일 A">A 내용</AccordionItem>
				<AccordionItem title="단일 B">B 내용</AccordionItem>
			</Accordion>

			<Accordion allowsMultipleExpanded className="w-80">
				<AccordionItem title="다중 A">A 내용</AccordionItem>
				<AccordionItem title="다중 B">B 내용</AccordionItem>
			</Accordion>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const singleA = canvas.getByRole("button", { name: "단일 A" });
		const singleB = canvas.getByRole("button", { name: "단일 B" });

		await userEvent.click(singleA);
		await settleMotion();
		await userEvent.click(singleB);
		await settleMotion();

		// 단일 모드 — B 를 열면 A 가 닫힌다.
		await expect(singleA).toHaveAttribute("aria-expanded", "false");
		await expect(singleB).toHaveAttribute("aria-expanded", "true");

		const multiA = canvas.getByRole("button", { name: "다중 A" });
		const multiB = canvas.getByRole("button", { name: "다중 B" });

		await userEvent.click(multiA);
		await settleMotion();
		await userEvent.click(multiB);
		await settleMotion();

		// 다중 모드 — 둘 다 열린 채로 남는다.
		await expect(multiA).toHaveAttribute("aria-expanded", "true");
		await expect(multiB).toHaveAttribute("aria-expanded", "true");
	},
};

const ControlledExample = () => {
	const [keys, setKeys] = useState<Set<Key>>(new Set(["a"]));

	return (
		<div>
			<span data-testid="keys">{[...keys].join(",")}</span>

			<Accordion className="w-80" expandedKeys={keys} onExpandedChange={setKeys}>
				<AccordionItem id="a" title="항목 A">
					A 내용
				</AccordionItem>
				<AccordionItem id="b" title="항목 B">
					B 내용
				</AccordionItem>
			</Accordion>
		</div>
	);
};

/**
 * 회귀 가드 — 제어 모드.
 *
 * expandedKeys 를 쓰려면 각 AccordionItem 에 **id 를 명시**해야 한다.
 * 안 주면 RAC 가 자동 생성한 id 를 쓰므로 여기서 지정한 키와 맞지 않아
 * 아무것도 열리지 않는다(Disclosure.mjs:56-58).
 */
export const ControlledKeys: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ControlledExample />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const a = canvas.getByRole("button", { name: "항목 A" });
		const b = canvas.getByRole("button", { name: "항목 B" });

		// 초기 expandedKeys=["a"] 가 실제로 반영된다.
		await expect(a).toHaveAttribute("aria-expanded", "true");
		await expect(b).toHaveAttribute("aria-expanded", "false");

		await userEvent.click(b);
		await settleMotion();

		// 콜백이 실제로 부모 상태를 갱신했다 — 화면 표시로 확인한다.
		await expect(canvas.getByTestId("keys")).toHaveTextContent("b");
		await expect(a).toHaveAttribute("aria-expanded", "false");
		await expect(b).toHaveAttribute("aria-expanded", "true");
	},
};

/** 회귀 가드 — 비활성 항목은 열리지 않는다. */
export const DisabledItem: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80">
			<AccordionItem title="비활성" isDisabled>
				내용
			</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "비활성" });
		const panel = panelOf(trigger);

		// RAC 의 isDisabled 가 native disabled 로 변환돼 어댑터를 통과했다는 증거.
		await expect(trigger).toBeDisabled();
		await expect(trigger).toHaveAttribute("data-disabled");

		await userEvent.click(trigger);
		await settleMotion();

		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(panel.getBoundingClientRect().height).toBe(0);
	},
};

/**
 * 회귀 가드 — **접기 전이 중 패널 내부가 포커스 가능하면 안 된다.**
 *
 * RAC 는 접기 시작 시점에 `aria-hidden="true"` 를 **즉시** 주고, `hidden="until-found"` 는
 * `panel.getAnimations()` 가 전부 끝난 **뒤에** 붙인다(useDisclosure.mjs:97·63). 그 사이
 * `--ui-motion-disclosure`(200ms) 동안 패널은 "aria-hidden 이면서 포커스 가능"한
 * 접근성 위반 상태가 된다 — RAC 1.19 에서 실측했다(t=0~150ms 내내 hidden 없음, 내부 버튼
 * 포커스 가능). 업스트림 동작이라 우리가 안쪽 패딩 래퍼에 `inert` 를 걸어 그 창을 닫는다.
 *
 * **그 창 안에서** 재야 의미가 있다. `hidden` 이 붙은 뒤에 재면 브라우저가 어차피
 * 포커스를 막으므로 `inert` 를 지워도 통과한다(정의상 통과 = 장식). 그래서
 * (a) `hidden` 이 아직 없음을 먼저 단언해 창 안임을 확정하고 (b) 그 상태에서 잰다.
 */
export const CollapsingPanelIsInert: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Accordion className="w-80" defaultExpandedKeys={["a"]}>
			<AccordionItem id="a" title="접기">
				<button type="button" data-testid="inside">
					안쪽 버튼
				</button>
			</AccordionItem>
		</Accordion>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "접기" });
		const panel = panelOf(trigger);
		const body = panel.firstElementChild as HTMLElement;
		const inside = canvas.getByTestId("inside");

		// 펼친 상태에서는 내부가 정상적으로 포커스를 받는다 — 측정 수단 검증.
		// (이게 없으면 focus() 가 애초에 안 먹는 고장 상태에서도 아래가 통과한다)
		inside.focus();
		await expect(document.activeElement, "펼친 패널 안이 포커스를 못 받습니다.").toBe(inside);

		await duringMotion(async () => {
			await userEvent.click(trigger);

			// (a) 전이 창 안임을 확정한다 — aria-hidden 은 이미 섰고 hidden 은 아직 없다.
			await expect(panel.getAttribute("aria-hidden"), "접기 직후 aria-hidden 이 서지 않았습니다.").toBe("true");
			await expect(panel.hasAttribute("hidden"), "이미 hidden 이 붙어 전이 창이 아닙니다.").toBe(false);

			// (b) 그 창 안에서 내부는 포커스를 받을 수 없어야 한다.
			await expect(body.hasAttribute("inert"), "접기 중 패널 본문에 inert 가 없습니다.").toBe(true);

			inside.focus();
			await expect(document.activeElement, "aria-hidden 인 패널 안 요소가 포커스를 받았습니다.").not.toBe(inside);
		});

		// 전이가 끝나면 hidden 이 붙고 inert 도 그대로 유지된다.
		await expect(panel.hasAttribute("hidden")).toBe(true);
		await expect(body.hasAttribute("inert")).toBe(true);

		// 다시 펼치면 inert 가 즉시 사라져 내부가 도로 조작 가능해진다.
		await userEvent.click(trigger);
		await expect(body.hasAttribute("inert"), "펼쳤는데 inert 가 남아 있습니다.").toBe(false);
		await settleMotion();
		inside.focus();
		await expect(document.activeElement).toBe(inside);
	},
};

/** 목록 위에 두는 묶음 머리. 테두리와 여백이 없고 제목 옆에 수를 적는다. */
export const PlainWithCount: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="w-80 px-4">
			<div data-testid="list">
				<Accordion variant="plain" allowsMultipleExpanded defaultExpandedKeys={["mine"]}>
					<AccordionItem id="mine" title="내가 할 것" count={4}>
						<div data-testid="body">본문</div>
						<div data-testid="row" className="-mx-2">
							줄의 바탕은 글보다 넓다
						</div>
					</AccordionItem>
					<AccordionItem id="waiting" title="대기 중" count={0}>
						본문
					</AccordionItem>
					<AccordionItem id="blocked" title="막힌 것" count={2} isDisabled>
						본문
					</AccordionItem>
				</Accordion>
			</div>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const mine = canvas.getByRole("button", { name: "내가 할 것 4" });
		const waiting = canvas.getByRole("button", { name: "대기 중 0" });
		await expect([mine, waiting].map((button) => button.getAttribute("aria-expanded"))).toEqual(["true", "false"]);

		const group = mine.closest<HTMLElement>('[data-testid="list"]')!.firstElementChild!;
		await expect([getComputedStyle(group).borderTopWidth, getComputedStyle(group).backgroundColor]).toEqual([
			"0px",
			TRANSPARENT,
		]);
		// 본문은 머리의 화살표와 같은 자리에서 시작한다. 여백은 안에 든 목록이 갖는다.
		const edge = canvas.getByTestId("list").getBoundingClientRect().left;
		await expect(canvas.getByTestId("body").getBoundingClientRect().left).toBe(edge);
		await expect(mine.querySelector("svg")!.getBoundingClientRect().left).toBeCloseTo(edge, 0);

		// 바깥까지 칠하는 줄(`List flush`)이 본문의 끝에서 잘리지 않는다.
		const row = canvas.getByTestId("row").getBoundingClientRect();
		await expect(document.elementFromPoint(edge - 4, row.top + row.height / 2)).toBe(canvas.getByTestId("row"));

		// 접으면 화살표가 오른쪽을, 펴면 아래를 본다.
		const angle = (button: HTMLElement) => getComputedStyle(button.querySelector('[data-icon="chevronDown"]')!).rotate;
		await expect(["none", "0deg"]).toContain(angle(mine));
		await expect(angle(waiting)).toBe("-90deg");

		const count = (button: HTMLElement) => button.querySelector<HTMLElement>("span:last-child")!;
		await expect(getComputedStyle(count(mine)).color).toBe(uiColor("muted"));
		const blocked = canvas.getByRole("button", { name: "막힌 것 2" });
		await expect(getComputedStyle(count(blocked)).color).toBe(uiColor("disabled-fg"));
	},
};

/** 긴 이름은 줄이고 수는 끝까지 보인다. */
export const PlainLongTitle: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="w-48" data-testid="narrow">
			<Accordion variant="plain">
				<AccordionItem title="아주 길어서 한 줄에 다 안 들어가는 묶음의 이름" count={128}>
					본문
				</AccordionItem>
			</Accordion>
		</div>
	),
	play: async ({ canvasElement }) => {
		const box = within(canvasElement).getByTestId("narrow").getBoundingClientRect();
		const count = within(canvasElement).getByText("128");
		await expect(count.getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 4);
		await expect(count.scrollWidth).toBeLessThanOrEqual(count.clientWidth + 1);
		const title = within(canvasElement).getByText(/아주 길어서/);
		await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
	},
};
