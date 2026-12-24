import { createContext, type ReactNode, use, useEffect, useRef } from "react";
import { mergeProps, useFocusable, useFocusRing } from "react-aria";
import {
	Tooltip as AriaTooltip,
	TooltipTrigger as AriaTooltipTrigger,
	TooltipTriggerStateContext,
} from "react-aria-components";
import { flushSync } from "react-dom";

import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";

/** 이미 툴팁이 감싼 자리인가. `IconButton` 이 자기 툴팁을 또 띄우지 않게 한다. */
const InsideTooltipContext = createContext(false);

const useIsInsideTooltip = (): boolean => use(InsideTooltipContext);

/**
 * 비활성 트리거용 래퍼 — **내부 전용이다. export 하지 않는다.**
 *
 * `TooltipTrigger` 는 트리거 props 를 `FocusableProvider` 로 내려보내는데
 * (`react-aria-components` Tooltip.mjs), 그 context 를 소비하는 `useFocusable` 이
 * `props.isDisabled` 일 때 **통째로 빈 객체로 갈아친다**(useFocusable.mjs:56).
 * 비활성 버튼은 그래서 아무것도 못 받는다 — 이 `<span>` 이 대신 수신처가 된다.
 *
 * `inline-flex` 인 이유: 래퍼가 hover 대상이자 툴팁 **위치 기준**이라 트리거와 같은 박스를
 * 가져야 한다. 기본 `inline` 래퍼는 라인박스 높이만 갖는다(실측 h=19 vs 버튼 36).
 * 잠금: `WrapTriggerKeepsGeometry`.
 *
 * ## 포커스 링 — `useFocusable` 만으로는 UA 기본 링이 뜬다
 *
 * `useFocusable` 은 `tabIndex` 와 focus/keyboard 핸들러만 준다. 저장소 링 계약이 기대는
 * **`data-focus-visible` 속성을 세우지 않는다** — 그래서 교정 전 이 래퍼는 포커스 시
 * chromium UA 기본 링(`outline-style:auto` · `1px` · `rgb(0,95,204)`)을 냈다(실측).
 * `useFocusRing` 을 함께 소비해 `HeadlessButton` 과 **같은 자리·같은 방식**으로
 * `data-focus-visible` 을 방출하고, base 는 `outline-0`(NOT `outline-none`) 이다.
 * 잠금: `WrapTriggerFocusRing`.
 *
 * `rounded` 는 기본 `shape` 버튼(4px)에 맞춘 값이다 — 래퍼는 트리거의 `shape` 를 알 수
 * 없으므로 `pill`·`sharp-corner` 트리거에서는 링 모서리가 트리거와 어긋난다.
 *
 * ---
 *
 * 아래는 이 래퍼를 켜는 `TooltipProps.wrapTrigger` 의 근거다. **prop JSDoc 이 아니라 여기
 * 둔다** — prop 에 달면 Storybook 컨트롤 표의 Description 칸에 통째로 렌더되어 표를 망친다
 * (실측 4061자). 내부 전용 심볼이라 docgen 이 읽지 않고, 내용은 어차피 이 래퍼의 계약이다.
 *
 * | 값 | 래퍼 `tabindex` | 포인터 hover | 키보드 도달 | 탭 순서 |
 * | -- | --------------- | ------------ | ----------- | ------- |
 * | `"hover"` | `-1` | ✅ | ❌ | 불변 |
 * | `"focusable"` | `0` | ✅ | ✅ | **정지 +1** |
 *
 * ## 어디까지 해결되고 어디부터 안 되는가
 *
 * - **`"hover"` 는 포인터 사용자만 구제한다.** 비활성 컨트롤은 포커스를 받지 못하므로
 *   키보드·스크린리더 사용자에게는 설명이 전달되지 않는다.
 * - **`"focusable"` 은 키보드 도달을 열지만 래퍼에 ARIA role 이 없다 — 이 상태는
 *   의도적으로 어중간하다(아래 별도 절).**
 * - **활성 트리거에는 쓰지 말 것.** 활성 버튼은 context 게이트를 통과하므로 래퍼와 버튼이
 *   **둘 다** 트리거 props 를 소비한다 — `aria-describedby` 가 두 요소에 중복으로 붙고
 *   탭 정지가 두 개가 된다(실측). 자식이 `ReactNode` 라 타입으로는 막을 수 없다.
 * - **flex/grid 컨테이너에서는 래퍼가 flex 아이템이 된다.** 트리거에 건 `flex-1`·`w-full`·
 *   `self-*` 는 한 단계 밖(래퍼)을 겨냥해야 한다. 블록 흐름에서는 기하가 그대로다(실측).
 *
 * 자동 감지는 하지 않는다 — `<Button loading>` 은 바깥 props 에 `disabled` 가 없어
 * (내부에서 `disabled || loading` 으로 합성) "어떤 비활성은 잡고 어떤 비활성은 못 잡는"
 * 새 무증상이 된다.
 *
 * ## 무엇이 이걸 대체했나 — `disabledMode="aria"`
 *
 * 이 래퍼가 존재하는 이유는 하나였다: **비활성 요소는 트리거 context props 를 못 받는다.**
 * `disabledMode="aria"` 는 그 조건 자체를 없앤다 — 네이티브 `disabled` 를 붙이지 않으므로
 * 버튼이 직접 context 를 받고, 래퍼가 아예 필요 없다.
 *
 * **그래서 `HeadlessButton` 계열에서는 `wrapTrigger` 를 쓰지 마라.** 아래 role 표가 보여주듯
 * 래퍼는 어떤 형태로도 `generic` 을 벗어나지 못하는데, `aria-disabled` 버튼은 chromium AX
 * 에서 `role=button` · `disabled=true` · `focusable=true` 를 **한 요소**로 갖는다(실측).
 *
 * ### 그래서 이제 없앨 수 있나 — **아니다**
 *
 * `ToggleButton`·`SegmentedControl` 까지 전환했지만 네이티브 `disabled` 를 쓰는 부품이 아직 많다.
 *
 * ```
 * # 비활성 prop 을 노출하는 자체 컴포넌트 전수
 * grep -rl "isDisabled?:\|disabled?:" --include='*.tsx' src/primitives src/components src/form
 * ```
 *
 * **31개**가 나온다. 그중 `disabledMode` 를 실제로 받는 것은 `ToggleButton`·
 * `SegmentedControl`·`SplitButton` **3개**뿐이고(`Button`·`IconButton`·`FAB` 은
 * `HeadlessButtonProps` 로 상속받아 이 grep 에 안 잡힌다 → 전체로는 **6종**),
 * 31개 중 나머지 하나인 이 파일의 `isDisabled` 는 *툴팁만* 끄는 prop 이라 트리거
 * 비활성이 아니다. 남는 **27종**은 그대로다 —
 * `Select`·`Checkbox`·`RadioGroup`·`Switch`·`InputBox`(TextInput/Textarea)·`NumberInput`·
 * `PinInput`·`Combobox`·`DatePicker`·`TimeInput`·`Slider`·`ColorPicker`·`Chip`·`Menu`·
 * `ContextMenu`·`Tabs`·`Accordion`·`Pagination`·`FileUpload`·`HoverCard`·`CommandPalette`·
 * `ListItem`·`SidebarItem`·`SidebarGroup`·`TreeItem`·`TreeExpandButton`·`Field`.
 *
 * 이들에는 `disabledMode` 가 없고, **호출자가 자기 요소에 직접 `aria-disabled` 를 붙여도
 * 소용없다** — `FocusableContext` 를 소비하는 것은 react-aria 훅뿐이라 툴팁이 아예 안
 * 붙는다. 그 자리에서는 이 래퍼가 유일한 수단이라 없애면 기능이 순감한다.
 * **"범위가 좁아졌다"는 여전히 맞고, "없어졌다"는 앞으로도 한동안 아니다.**
 *
 * ## `"focusable"` 래퍼의 role — 채울 수 없다 (실측 근거)
 *
 * 포커스 링은 갚았지만 role 은 비어 있고, 그 이유가 아래다.
 * 다음 사람이 다시 재지 않아도 되도록 실측값을 그대로 남긴다.
 *
 * react-aria 는 같은 상황을 `<Focusable>` **컴포넌트**에서
 * `'<Focusable> child must have an interactive ARIA role.'` 로 경고하고
 * `aria-describedby` 가 안정적으로 읽히는 role 목록을 따로 둔다(useFocusable.mjs:89-104).
 * 우리는 컴포넌트가 아니라 **훅**(`useFocusable`)을 쓰므로 그 경고조차 뜨지 않는다.
 *
 * chromium `Accessibility.getFullAXTree` 로 다섯 형태를 실측했다(툴팁을 연 상태).
 *
 * | 래퍼 형태 | 래퍼 AX 노드 | 접근명 | 설명(`desc`) | 부작용 |
 * | --------- | ------------ | ------ | ------------ | ------ |
 * | **오늘**(role 없음) | `generic` focusable | `"삭제"`(콘텐츠) | ✅ | ARIA 상 `generic` 은 접근명이 **금지**다 — 크롬이 계산해 주는 것에 기대고 있다 |
 * | `role="button"` + `aria-disabled` | `button` disabled | `"삭제"` | ✅ | 안쪽 `<button disabled>` 가 **중복 노출**된다(크롬은 children-presentational 을 적용하지 않았다) |
 * | `role="button"` 만 | `button` (**활성**) | `"삭제"` | ✅ | 비활성인데 활성 버튼으로 광고한다 — 더 나쁘다 |
 * | `role="group"` + `aria-disabled` | `group` | **없음** | ✅ | `group` 은 콘텐츠에서 접근명을 만들지 않는다 |
 * | `role="button"` + 자식 `aria-hidden` | `button` disabled | **없음** | ✅ | 무명 버튼(WCAG 4.1.2 후퇴) |
 *
 * **어느 형태도 근본 원인을 없애지 못한다** — 포커스를 받는 요소(래퍼)와 비활성 의미를
 * 지닌 요소(안쪽 `<button disabled>`)가 **서로 다른 요소**다. `aria-disabled` 관행은
 * 그 둘이 **같은 요소**여야 성립하므로, 지금 구현은 그 관행의 절반(포커스 유지)만 한 상태다.
 * role 만 채우는 것은 결함 하나를 다른 결함으로 바꾸는 거래이고, 어느 쪽이 스크린리더에서
 * 실제로 나은지는 이 환경에서 **잴 수 없다**(SR 없음). 재지 못한 접근성 거래는 하지 않는다.
 * 근본 해법(`disabled` → `aria-disabled`)은 위 절대로 구현됐다 — 다만 우리가 비활성
 * 상태를 소유한 컴포넌트에서만 쓸 수 있고, 이 래퍼가 남은 범위는 정확히 그 여집합이다.
 */
const TriggerWrapper = ({ mode, children }: { mode: "hover" | "focusable"; children: ReactNode }) => {
	const ref = useRef<HTMLSpanElement>(null);
	const { focusableProps } = useFocusable({ excludeFromTabOrder: mode === "hover" }, ref);
	const { focusProps, isFocusVisible } = useFocusRing();

	return (
		<span
			{...mergeProps(focusableProps, focusProps)}
			ref={ref}
			data-focus-visible={isFocusVisible || undefined}
			className="ui:outline-focus ui:inline-flex ui:rounded ui:outline-0 ui:focusvisible:outline-2"
		>
			{children}
		</span>
	);
};

/**
 * 떠 있는 툴팁이 Escape 를 삼키지 않게 한다. 툴팁은 닫히고, 같은 키가 창과 메뉴, 앱의 단축키까지 간다.
 *
 * react-aria 는 툴팁이 떠 있는 동안 문서에서 Escape 를 먼저 받아 전파를 멈춘다. 창의 닫기 단추에 포커스만 있어도 툴팁이 떠서,
 * 창을 닫으려면 두 번 눌러야 했다. 문서보다 먼저 받아 툴팁을 바로 닫으면 react-aria 는 듣던 것을 그 자리에서 거둔다.
 * 잠금: `Tests/TooltipEscape`.
 */
const EscapePassesThrough = () => {
	const state = use(TooltipTriggerStateContext);
	const isOpen = state?.isOpen ?? false;
	const close = useRef(state?.close);
	useEffect(() => {
		close.current = state?.close;
	});

	useEffect(() => {
		if (!isOpen) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") flushSync(() => close.current?.(true));
		};
		window.addEventListener("keydown", onKeyDown, true);
		return () => window.removeEventListener("keydown", onKeyDown, true);
	}, [isOpen]);

	return null;
};

/**
 * 짧은 설명을 띄우는 툴팁.
 *
 * ## `HoverCard` 와의 경계
 *
 * - **짧은 설명**(한두 줄, 상호작용 없음) → **`Tooltip`**(이 컴포넌트). `role="tooltip"` +
 *   `aria-describedby` 로 트리거에 묶여 접근성 트리에서 트리거의 "설명"으로 읽힌다.
 * - **상호작용·링크가 있는 풍부한 콘텐츠** → **`HoverCard`**. 툴팁에 링크를 넣으면 내용 전체가
 *   **하나의 설명 문자열**로 읽혀 링크·버튼의 의미가 사라지고, 툴팁 안 인터랙티브 요소는
 *   보조기술로 다루기 어렵다.
 *
 * 두 컴포넌트는 prop 형태(`content` + `children`)가 같아 교체 시 그대로 옮겨갈 수 있다 —
 * 갈리는 기준은 API 모양이 아니라 **콘텐츠의 성격**이다.
 */
type TooltipProps = {
	/** 툴팁 내용. 상호작용 요소가 필요하면 `Tooltip` 이 아니라 `HoverCard` 를 쓸 것 */
	content: ReactNode;

	/**
	 * 트리거 — 포커스 가능한 단일 요소(Button·IconButton 등).
	 * 트리거가 비활성(disabled)이면 툴팁은 아무 경고 없이 표시되지 않는다 —
	 * react-aria 가 비활성 요소에는 트리거 context props 자체를 전달하지 않기 때문이다
	 * (`useFocusable.mjs:56`).
	 *
	 * **"비활성 이유를 설명하는 툴팁"이 필요하면 순서가 정해져 있다.**
	 *
	 * 1. 트리거가 `Button`·`IconButton`·`FAB`·`ToggleButton`·`Segment`(= `HeadlessButton`
	 *    계열)이면 **`disabledMode="aria"`** 를 쓴다. 래퍼가 필요 없고, 트리거 자신이
	 *    `role=button`(세그먼트는 `role=radio`) + `disabled` + 포커스를 한 요소로 갖는다
	 *    (잠금: `AriaDisabledTriggerNeedsNoWrapper` ·
	 *    `ToggleButton/AriaDisabledTooltip` · `SegmentedControl/AriaDisabledSegmentTooltip`).
	 *    `SplitButton` 도 같은 prop 을 받지만 **루트가 포커스를 받지 않는 `<div>`** 라
	 *    툴팁은 `SplitButton` 이 아니라 그 안의 각 버튼을 감싸야 한다.
	 * 2. 그게 불가능한 트리거(`Select`·`Checkbox`·`Switch`·`TextInput` 같은 RAC 기반
	 *    폼 컨트롤, 호출자의 순수 네이티브 요소)에서만 아래 `wrapTrigger` 를 쓴다.
	 */
	children: ReactNode;

	/**
	 * **비활성 트리거 대응 — 2순위 수단이다.** 트리거가 `HeadlessButton` 계열
	 * (`Button`·`IconButton`·`FAB`·`ToggleButton`·`Segment`)이면 `disabledMode="aria"` 를
	 * 먼저 쓴다. 이 prop 은 그게 불가능한 트리거(RAC 폼 컨트롤, 호출자의 네이티브 요소)에만 쓴다.
	 *
	 * `children` 을 `<span className="inline-flex">` 로 감싸 그 래퍼를 트리거로 삼는다.
	 * `"hover"` 는 포인터 사용자만 구제하고(탭 순서 불변), `"focusable"` 은 키보드 도달까지
	 * 열지만 탭 정지가 하나 늘고 래퍼에 ARIA role 이 없다. **활성 트리거에는 쓰지 말 것** —
	 * 래퍼와 트리거가 둘 다 트리거 props 를 소비한다.
	 *
	 * 남은 한계·대체 수단·AX 실측 근거는 이 파일 `TriggerWrapper` 의 JSDoc 에 있다.
	 */
	wrapTrigger?: "hover" | "focusable";

	/** 배치 */
	placement?: "top" | "bottom" | "start" | "end";

	/** 트리거와의 거리(px) */
	offset?: number;

	/** 표시 지연(ms) */
	delay?: number;

	/**
	 * 닫힘 지연(ms).
	 * 기본값 500 — WCAG 1.4.13(Hoverable): 트리거에서 툴팁 패널로 포인터를
	 * 옮길 시간을 준다. 즉시 닫힘이 필요하면 0 으로 opt-out.
	 */
	closeDelay?: number;

	/** 툴팁만 비활성 — 트리거 자체는 정상 동작 */
	isDisabled?: boolean;

	/** 패널 className */
	className?: string;
};

const Tooltip = ({
	content,
	children,
	placement = "top",
	offset = 6,
	delay = 700,
	closeDelay = 500,
	isDisabled,
	wrapTrigger,
	className,
}: TooltipProps) => {
	const scope = useScopeAttributes();

	return (
		<AriaTooltipTrigger delay={delay} closeDelay={closeDelay} isDisabled={isDisabled}>
			<InsideTooltipContext value={true}>
				{wrapTrigger ? <TriggerWrapper mode={wrapTrigger}>{children}</TriggerWrapper> : children}
			</InsideTooltipContext>
			<AriaTooltip
				{...scope}
				placement={placement}
				offset={offset}
				className={twMerge(OVERLAY_SURFACE_BASE, "ui:text-sub ui:max-w-56 ui:rounded ui:px-2 ui:py-1", className)}
			>
				<EscapePassesThrough />
				{content}
			</AriaTooltip>
		</AriaTooltipTrigger>
	);
};

export { Tooltip, useIsInsideTooltip };

export type { TooltipProps };
