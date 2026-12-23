import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { Tooltip } from "../../../primitives/tooltip/Tooltip.tsx";
import { hoverTrigger } from "../../test-utils/pointerModality.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const meta: Meta<typeof Tooltip> = {
	component: Tooltip,

	tags: ["autodocs"],

	// 스타일·동작 prop 만 컨트롤로 노출(children·className 등은 제외).
	parameters: {
		controls: {
			include: ["content", "placement", "offset", "delay", "closeDelay", "isDisabled", "wrapTrigger"],
		},
	},

	argTypes: {
		content: { control: "text" },
		placement: { control: "select", options: ["top", "bottom", "start", "end"] },
		offset: { control: "number" },
		delay: { control: "number" },
		closeDelay: { control: "number" },
		isDisabled: { control: "boolean" },
		wrapTrigger: { control: "select", options: [undefined, "hover", "focusable"] },
	},
};

export default meta;

type Story = StoryObj<typeof Tooltip>;

export const Playground: Story = {
	// closeDelay=0: 기본값(500ms)은 WCAG 1.4.13(Hoverable)을 위한 값이라 실제 UI 기본으로
	// 유지하되, 이 스토리는 unhover 직후 닫힘을 단언하므로 테스트 속도를 위해 0 으로 opt-out.
	args: { content: "닫기", delay: 0, closeDelay: 0 },

	render: (args) => (
		<div className="p-20">
			<Tooltip {...args}>
				<IconButton icon={<StoryIcon name="close" />} label="닫기" />
			</Tooltip>
		</div>
	),

	play: async () => {
		// 초기: 툴팁 없음
		await expect(screen.queryByRole("tooltip")).toBeNull();

		const trigger = screen.getByRole("button", { name: "닫기" });
		await hoverTrigger(trigger);

		// 툴팁이 포털로 렌더된다 → screen 으로 조회
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("닫기");

		// 열린 동안 트리거에 aria-describedby 가 툴팁을 가리킨다
		await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);

		await userEvent.unhover(trigger);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
	},
};

export const KeyboardFocus: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="p-20">
			<Tooltip content="저장" delay={0}>
				<IconButton icon={<StoryIcon name="save" />} label="저장" />
			</Tooltip>
		</div>
	),

	play: async () => {
		await expect(screen.queryByRole("tooltip")).toBeNull();

		// 마우스 전용이 아니라 키보드 포커스로도 열린다
		await userEvent.tab();
		await expect(screen.getByRole("button", { name: "저장" })).toHaveFocus();

		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("저장");
	},
};

// Tooltip 은 onClick prop 이 없어(트리거로 위임) args 로 스파이를 실어보낼 수 없다.
// 모듈 스코프 변수로 render → play 사이에 같은 fn() 인스턴스를 공유한다.
let disabledTriggerClick: ReturnType<typeof fn>;

export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		disabledTriggerClick = fn();

		return (
			<div className="p-20">
				<Tooltip content="표시되지 않음" delay={0} isDisabled>
					<IconButton icon={<StoryIcon name="settings" />} label="설정" onClick={disabledTriggerClick} />
				</Tooltip>
			</div>
		);
	},

	play: async () => {
		const trigger = screen.getByRole("button", { name: "설정" });
		await hoverTrigger(trigger);

		// isDisabled 는 툴팁만 끈다 — 열린 적 없으므로 aria-describedby 도 없어야 한다
		await expect(screen.queryByRole("tooltip")).toBeNull();
		await expect(trigger).not.toHaveAttribute("aria-describedby");

		// 트리거 자체는 정상 동작한다는 것을 실제로 증명 — 클릭이 핸들러까지 도달한다
		await expect(trigger).toBeEnabled();
		await userEvent.click(trigger);
		await expect(disabledTriggerClick).toHaveBeenCalledTimes(1);
	},
};

export const Placements: Story = {
	parameters: { controls: { disable: true } },

	// closeDelay=0: 기본값(500ms)은 WCAG 1.4.13(Hoverable)을 위한 값이라 실제 UI 기본으로
	// 유지하되, 여기서는 각 배치를 순회하며 다음 hover 전 이전 툴팁이 닫힌 것을 확인해야
	// 하므로 테스트 속도를 위해 0 으로 opt-out.
	render: () => (
		<div className="flex gap-4 p-20">
			{(["top", "bottom", "start", "end"] as const).map((p) => (
				<Tooltip key={p} content={`placement: ${p}`} placement={p} delay={0} closeDelay={0}>
					<Button label={p} sizing="compact" />
				</Tooltip>
			))}
		</div>
	),

	play: async () => {
		await expect(screen.getAllByRole("button")).toHaveLength(4);

		// placement prop 이 실제로 RAC 패널에 전달됐는지 4방향 전수 검증(텍스트만으론 배치 무관).
		// 논리 배치 start/end 는 LTR 에서 물리 left/right 로 해석된다.
		const cases = [
			["top", "top"],
			["bottom", "bottom"],
			["start", "left"],
			["end", "right"],
		] as const;

		for (const [placement, expected] of cases) {
			const trigger = screen.getByRole("button", { name: placement });
			await hoverTrigger(trigger);

			const tooltip = await screen.findByRole("tooltip");
			await expect(tooltip).toHaveTextContent(`placement: ${placement}`);
			await expect(tooltip).toHaveAttribute("data-placement", expected);

			// 다음 배치를 검사하기 전에 반드시 닫힌 것을 확인한다 — 안 그러면 다음 단언이
			// 이전 툴팁을 보고 통과할 수 있다.
			await userEvent.unhover(trigger);
			await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
		}
	},
};

export const Dismissible: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="p-20">
			<Tooltip content="Esc 로 닫힘" delay={0}>
				<IconButton icon={<StoryIcon name="close" />} label="닫기" />
			</Tooltip>
		</div>
	),

	play: async () => {
		const trigger = screen.getByRole("button", { name: "닫기" });
		await hoverTrigger(trigger);

		await screen.findByRole("tooltip");

		// WCAG 1.4.13(Dismissible) — Escape 로 닫힌다
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
	},
};

// 트리거를 누르면 툴팁은 닫힌다 — 눌린 컨트롤 위에 설명이 남아 있으면 안 된다.
export const ClosesOnPress: Story = {
	parameters: { controls: { disable: true } },

	// closeDelay=0: 기본값(500ms)은 WCAG 1.4.13(Hoverable)을 위한 값이라 실제 UI 기본으로
	// 유지하되, 이 스토리는 클릭 직후 닫힘을 단언하므로 테스트 속도를 위해 0 으로 opt-out.
	render: () => (
		<div className="p-20">
			<Tooltip content="눌리면 닫힘" delay={0} closeDelay={0}>
				<Button label="트리거" />
			</Tooltip>
		</div>
	),

	play: async () => {
		const trigger = screen.getByRole("button", { name: "트리거" });
		await hoverTrigger(trigger);

		const tooltip = await screen.findByRole("tooltip");
		await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);

		await userEvent.click(trigger);

		// 툴팁이 사라지고 트리거의 설명 연결도 끊긴다
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
		await expect(trigger).not.toHaveAttribute("aria-describedby");
	},
};

/**
 * **계약 고정 — 비활성 트리거에는 툴팁이 붙지 않는다(무증상).**
 *
 * react-aria 의 `useFocusable` 이 `props.isDisabled` 일 때 트리거 context props 를 통째로
 * 빈 객체로 갈아치운다(`useFocusable.mjs:56` — `props.isDisabled ? {} : domProps`).
 * `HeadlessButton` 은 `disabled` 를 그대로 `isDisabled` 로 넘기므로, `disabled` 버튼에는
 * hover 핸들러도 `aria-describedby` 도 도달하지 않는다. 경고도 시각적 단서도 없다.
 *
 * 이 스토리는 그 한계를 **계약으로 못박는다** — 업스트림이 언젠가 이 게이트를 바꾸면
 * `wrapTrigger` 의 존재 이유가 사라지므로 여기서 먼저 드러나야 한다.
 */
export const DisabledTriggerHasNoTooltip: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4 p-20">
			<Tooltip content="열린다" delay={0} closeDelay={0}>
				<Button label="활성" />
			</Tooltip>
			<Tooltip content="비활성 이유" delay={0} closeDelay={0}>
				<Button label="비활성" disabled />
			</Tooltip>
		</div>
	),

	play: async () => {
		// 참조 스와치 — 같은 조건의 **활성** 트리거에서는 열린다. 이게 없으면 hover 가
		// 아예 동작하지 않는 고장 상태에서도 아래 부재 단언이 정의상 통과한다.
		const enabled = screen.getByRole("button", { name: "활성" });
		await hoverTrigger(enabled);
		await screen.findByRole("tooltip");
		await userEvent.unhover(enabled);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		const trigger = screen.getByRole("button", { name: "비활성" });
		await expect(trigger).toBeDisabled();

		await hoverTrigger(trigger);
		// 지연 0 이라도 열림은 다음 틱이다 — 확실히 지나가게 한 뒤 부재를 단언한다.
		await new Promise((resolve) => setTimeout(resolve, 100));

		await expect(screen.queryByRole("tooltip")).toBeNull();
		await expect(trigger).not.toHaveAttribute("aria-describedby");
	},
};

/**
 * **`wrapTrigger="hover"` — 포인터로는 열리고 탭 순서는 그대로다.**
 *
 * 래퍼가 `tabindex="-1"` 이라 탭으로는 서지 않는다(비활성 버튼도 원래 건너뛴다) →
 * 앞 버튼에서 Tab 한 번이면 뒤 버튼으로 간다. 이 값이 `0` 이 되면 탭 정지가 늘어
 * 여기서 즉시 깨진다.
 */
export const WrapTriggerHover: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-4 p-20">
			<button type="button" data-testid="before">
				앞
			</button>
			<Tooltip content="권한이 없습니다" delay={0} closeDelay={0} wrapTrigger="hover">
				<Button label="삭제" disabled />
			</Tooltip>
			<button type="button" data-testid="after">
				뒤
			</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = screen.getByRole("button", { name: "삭제" });
		const wrapper = trigger.parentElement as HTMLElement;

		await expect(wrapper.tagName).toBe("SPAN");
		await expect(wrapper.getAttribute("tabindex"), "hover 모드 래퍼가 탭 순서에 들어갔습니다.").toBe("-1");

		// 포인터로 열린다 — 래퍼가 트리거 props 의 수신처다.
		await hoverTrigger(wrapper);
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("권한이 없습니다");
		await expect(wrapper).toHaveAttribute("aria-describedby", tooltip.id);

		await userEvent.unhover(wrapper);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		// 탭 순서 불변 — 앞 → 뒤로 곧장 간다(래퍼도 비활성 버튼도 서지 않는다).
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement, "hover 모드가 탭 정지를 늘렸습니다.").toBe(canvas.getByTestId("after"));
	},
};

/**
 * **`wrapTrigger="focusable"` — 키보드로도 도달한다(탭 정지 +1).**
 *
 * 비활성 컨트롤 자체는 포커스를 받지 못하므로, 래퍼를 탭 순서에 넣는 것이
 * 키보드 사용자에게 설명을 전달하는 유일한 경로다. 그 대가가 탭 정지 하나이고,
 * 이 스토리가 그 대가를 **명시적으로** 고정한다(늘지도 줄지도 않아야 한다).
 */
export const WrapTriggerFocusable: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-4 p-20">
			<button type="button" data-testid="before">
				앞
			</button>
			<Tooltip content="권한이 없습니다" delay={0} closeDelay={0} wrapTrigger="focusable">
				<Button label="삭제" disabled />
			</Tooltip>
			<button type="button" data-testid="after">
				뒤
			</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = screen.getByRole("button", { name: "삭제" });
		const wrapper = trigger.parentElement as HTMLElement;

		await expect(wrapper.getAttribute("tabindex")).toBe("0");

		// 앞 → 래퍼(탭 정지 +1) → 뒤. 비활성 버튼 자신은 여전히 건너뛴다.
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement, "focusable 모드 래퍼가 탭 순서에 없습니다.").toBe(wrapper);

		// 키보드 포커스로 툴팁이 열린다 — hover 없이.
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("권한이 없습니다");
		await expect(wrapper).toHaveAttribute("aria-describedby", tooltip.id);

		await userEvent.tab();
		await expect(document.activeElement, "래퍼 다음 탭이 비활성 버튼에 섰습니다.").toBe(canvas.getByTestId("after"));
	},
};

/**
 * 회귀 가드 — **`focusable` 래퍼가 UA 기본 링이 아니라 DS 링을 낸다.**
 *
 * `useFocusable` 은 `tabIndex` 와 focus 핸들러만 주고 `data-focus-visible` 을 세우지
 * 않는다 — 교정 전 이 래퍼는 chromium UA 기본 링(`outline-style:auto` · `1px` ·
 * `rgb(0,95,204)`)을 냈다. `useFocusRing` 을 함께 소비해 `HeadlessButton` 과 같은
 * 방식으로 속성을 방출한다.
 *
 * **참조 스와치가 측정 수단 자체를 검증한다.** 같은 스토리의 맨 `<span tabindex="0">`
 * 은 우리 코드가 하나도 안 붙은 형태이고, 같은 Tab 으로 포커스하면 UA 링(`auto`)을
 * 낸다. 이 대조가 없으면 "아무것도 못 읽는 상태"에서도 아래 단언이 통과할 수 있다.
 *
 * `--tw-outline-style` 을 직접 재는 이유는 `outline-none`(프로퍼티 고정) 회귀가
 * `outlineStyle` 만으로는 구분되지 않기 때문이다 — `.ruler/30-package.md` "스타일 관례" 참조.
 */
export const WrapTriggerFocusRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-4 p-20">
			<button type="button" data-testid="before">
				앞
			</button>
			{/* 참조 스와치 — 우리 링 클래스가 하나도 없는 포커스 가능한 span */}
			<span tabIndex={0} data-testid="ua-ref" className="inline-flex">
				<Button label="맨스팬" disabled />
			</span>
			{/* 참조 스와치 — `outline-focus` 이 내는 색 자체. 아래 색 대조의 기준이다. */}
			<span className="outline-focus" data-testid="ring-ref" />
			<Tooltip content="권한이 없습니다" delay={0} closeDelay={0} wrapTrigger="focusable">
				<Button label="삭제" disabled />
			</Tooltip>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const uaRef = canvas.getByTestId("ua-ref");
		const wrapper = screen.getByRole("button", { name: "삭제" }).parentElement as HTMLElement;

		// 포커스 전에는 링이 없다 — 폭 0(절대값).
		await expect(getComputedStyle(wrapper).outlineWidth).toBe("0px");

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세우므로 진짜 Tab 으로 간다.
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement).toBe(uaRef);

		// ① 측정 수단 검증 — 우리 코드가 없는 같은 모양은 UA 링을 낸다.
		const ua = getComputedStyle(uaRef);
		await expect(ua.outlineStyle, "참조 스와치가 UA 링을 내지 않습니다 — 측정 조건이 틀렸습니다.").toBe("auto");
		// 굵기는 엔진마다 다르다(1px, 3px).
		await expect(ua.outlineWidth).not.toBe("0px");

		await userEvent.tab();
		await expect(document.activeElement, "focusable 래퍼가 탭 순서에 없습니다.").toBe(wrapper);

		// ② 우리 래퍼는 DS 링이다 — 기하는 절대값, 색은 참조 스와치 대조.
		//    색에 리터럴을 박으면 링 토큰을 손볼 때마다 이 파일까지 갈라진다(실측: 알파를
		//    실으면서 `rgb(…)` → `color(srgb … / a)` 로 직렬화가 바뀌었다). 여기서 잠그는 것은
		//    "이 래퍼가 DS 링 토큰을 쓰는가"이고, 그 값이 옳은가는 `Tests/FocusRingContrast` 가
		//    대비까지 재서 잠근다.
		const ring = getComputedStyle(wrapper);
		await expect(wrapper, "data-focus-visible 이 방출되지 않았습니다.").toHaveAttribute("data-focus-visible", "true");
		await expect(ring.getPropertyValue("--tw-outline-style"), "outline-none 이 프로퍼티를 고정했습니다.").toBe("solid");
		await expect(ring.outlineStyle).toBe("solid");
		await expect(ring.outlineWidth, "DS 링 굵기(2px)가 아닙니다.").toBe("2px");
		await expect(ring.outlineColor, "DS 포커스 링 색(--color-focus-outline-ring)이 아닙니다.").toBe(
			getComputedStyle(canvas.getByTestId("ring-ref")).outlineColor,
		);
	},
};

/**
 * 회귀 가드 — **래퍼가 트리거의 기하를 바꾸지 않는다.**
 *
 * 래퍼는 `inline-flex` 다. 기본 `inline` 래퍼는 라인박스 높이만 가져 툴팁 위치 기준이
 * 트리거와 어긋난다(실측: h=19 vs 36). 블록 흐름에서 버튼 박스가 그대로인지 **절대 대조**로
 * 잰다 — 래퍼 유무로 폭·높이가 한 픽셀도 달라지면 안 된다.
 */
export const WrapTriggerKeepsGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="p-8">
			<div>
				<Button label="동일라벨" disabled data-testid="bare" />
			</div>
			<div>
				<Tooltip content="설명" delay={0} closeDelay={0} wrapTrigger="hover">
					<Button label="동일라벨" disabled data-testid="wrapped" />
				</Tooltip>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const bare = canvas.getByTestId("bare").getBoundingClientRect();
		const wrapped = canvas.getByTestId("wrapped").getBoundingClientRect();
		const wrapper = canvas.getByTestId("wrapped").parentElement as HTMLElement;

		await expect(getComputedStyle(wrapper).display, "래퍼가 inline-flex 가 아닙니다.").toBe("inline-flex");

		// 래퍼가 버튼 박스를 건드리지 않는다(절대 대조).
		await expect(wrapped.width).toBe(bare.width);
		await expect(wrapped.height).toBe(bare.height);

		// 래퍼 자신도 버튼과 같은 박스를 갖는다 — 툴팁 위치 기준이 래퍼이기 때문이다.
		// `inline-flex` 를 빼면 여기서 라인박스 높이(19px)로 떨어져 깨진다.
		await expect(wrapper.getBoundingClientRect().height).toBe(bare.height);
	},
};

/**
 * **`disabledMode="aria"` 트리거는 래퍼가 필요 없다.**
 *
 * `wrapTrigger` 가 존재하는 이유는 "비활성 요소가 트리거 props 를 못 받는다"는 한 가지였다
 * (`useFocusable.mjs:56` 이 `isDisabled` 일 때 컨텍스트를 통째로 버린다). `disabledMode="aria"`
 * 는 그 조건 자체를 없앤다 — 네이티브 `disabled` 를 붙이지 않으므로 버튼이 **직접**
 * 컨텍스트를 받는다.
 *
 * 세 가지를 한꺼번에 잠근다.
 *
 * 1. **래퍼가 없다** — 트리거의 부모가 툴팁 래퍼가 아니다(`wrapTrigger` 없이 렌더된다).
 * 2. **`aria-describedby` 가 버튼 자신에 붙는다** — 래퍼 방식에서는 래퍼에 붙어, 포커스를
 *    받는 요소와 비활성 의미를 가진 요소가 갈렸다. 이제 한 요소다.
 * 3. **키보드로 도달하고 포커스만으로 열린다** — 탭 정지는 정확히 하나다.
 *
 * 참조로 같은 스토리에 **네이티브 비활성** 트리거를 두어, 그쪽은 여전히 아무것도 못 받는
 * 것을 단언한다(측정 수단 검증 겸 두 모드의 차이 고정).
 */
export const AriaDisabledTriggerNeedsNoWrapper: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-4 p-20">
			<button type="button" data-testid="before">
				앞
			</button>
			<Tooltip content="권한이 없습니다" delay={0} closeDelay={0}>
				<Button label="삭제" disabled disabledMode="aria" />
			</Tooltip>
			<button type="button" data-testid="after">
				뒤
			</button>
			<Tooltip content="이건 안 붙는다" delay={0} closeDelay={0}>
				<Button label="네이티브" disabled />
			</Tooltip>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = screen.getByRole("button", { name: "삭제" });

		// 1) 래퍼가 없다 — 부모는 스토리의 컨테이너 <div> 다.
		await expect(trigger.parentElement?.tagName).toBe("DIV");
		await expect(trigger).toHaveAttribute("aria-disabled", "true");
		await expect(trigger).not.toBeDisabled();

		// 2) 포인터로 열리고, aria-describedby 가 **버튼 자신**에 붙는다.
		await hoverTrigger(trigger);
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("권한이 없습니다");
		await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
		await userEvent.unhover(trigger);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		// 3) 키보드로 도달한다 — 탭 정지는 정확히 하나이고, 포커스만으로 열린다.
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement, "aria 비활성 트리거에 탭이 서지 않습니다.").toBe(trigger);
		await screen.findByRole("tooltip");
		await userEvent.tab();
		await expect(document.activeElement, "탭 정지가 늘었습니다.").toBe(canvas.getByTestId("after"));
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		// 참조 — 네이티브 비활성 트리거는 여전히 아무것도 못 받는다.
		const native = screen.getByRole("button", { name: "네이티브" });
		await expect(native).toBeDisabled();
		await hoverTrigger(native);
		await new Promise((resolve) => setTimeout(resolve, 100));
		await expect(screen.queryByRole("tooltip")).toBeNull();
		await expect(native).not.toHaveAttribute("aria-describedby");
	},
};

/**
 * **`omitKeyboardActivation` 의 경계를 잰다.**
 *
 * `HeadlessButton` 은 aria 모드에서 `buttonProps` 의 `onKeyDown`/`onKeyUp` 을 떼어낸다 —
 * `PressResponder` 트리거(`Menu` 등)가 키보드로 살아 있기 때문이다. 그 제거의 **범위가
 * `buttonProps` 로 한정된다**는 것이 이 가드다: `TooltipTrigger` 가 내려보내는 키 핸들러는
 * `FocusableContext`→`useFocusable`→`refocusProps` 라는 **다른 경로**로 도착하므로 그대로
 * 살아 있어야 한다. 두 경로가 다르다는 것이 애초에 그 제거가 가능한 이유다.
 *
 * 관측 대상은 `useTooltipTrigger` 가 트리거에 거는 `onKeyDown: onPressStart`
 * (useTooltipTrigger.mjs:108) — **키보드 press 로 툴팁이 닫힌다**. 두 경로를 다 지우는
 * 변이를 넣으면 여기서만 깨진다.
 *
 * **Esc 는 여기서 재지 않는다.** `useTooltipTrigger` 의 Escape 처리는 트리거 prop 이 아니라
 * `document` 캡처 리스너다(useTooltipTrigger.mjs:47) — 우리 prop 병합과 **무관**하므로
 * 그걸 재는 가드는 무엇을 지워도 통과하는 장식이 된다. 툴팁 전반의 Esc 계약은
 * `Dismissible` 이 잠근다.
 */
export const AriaDisabledTriggerKeepsTooltipKeyHandlers: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-8 p-20">
			<Tooltip content="활성 설명" delay={0} closeDelay={0}>
				<Button label="활성" />
			</Tooltip>
			<Tooltip content="비활성 설명" delay={0} closeDelay={0}>
				<Button label="비활성" disabled disabledMode="aria" />
			</Tooltip>
		</div>
	),

	play: async () => {
		// 포커스로 여는 경로라 키보드 모달리티가 필요하다 — `.focus()` 만으로는 열리지 않는다
		// (RAC 는 `isFocusVisible` 일 때만 포커스로 연다). Tab 으로 이동한다.
		await userEvent.tab();
		const enabled = screen.getByRole("button", { name: "활성" });
		await expect(enabled).toHaveFocus();

		// 참조 — 활성 트리거에서 키보드 press 가 툴팁을 닫는다(측정 수단이 살아 있다)
		await screen.findByRole("tooltip");
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		await userEvent.tab();
		const blocked = screen.getByRole("button", { name: "비활성" });
		await expect(blocked).toHaveFocus();
		await expect(blocked).toHaveAttribute("aria-disabled", "true");
		await screen.findByRole("tooltip");
		await userEvent.keyboard("{Enter}");
		await waitFor(() =>
			expect(
				screen.queryByRole("tooltip"),
				"aria 비활성 트리거에서 TooltipTrigger 의 키 핸들러까지 함께 제거됐습니다.",
			).toBeNull(),
		);
	},
};
