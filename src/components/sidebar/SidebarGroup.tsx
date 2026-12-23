import {
	type HTMLAttributes,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { PressEvent } from "react-aria";
import { ButtonContext, Disclosure, DisclosurePanel, useSlottedContext } from "react-aria-components";

import { IconSizeContext } from "../../contexts.ts";
import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { Tooltip } from "../../primitives/tooltip/Tooltip.tsx";
import { twMerge } from "../../tw.ts";
import { SidebarActiveContext, type SidebarActiveRegistry, SidebarLevelContext, useSidebarContext } from "./context.ts";
import {
	indentFor,
	SIDEBAR_ACTIVE_GROUP,
	sidebarGlyphCva,
	sidebarRowCva,
	sidebarListCva,
	sidebarPanelCva,
} from "./sidebar.styles.ts";

/**
 * RAC Disclosure 가 ButtonContext 의 "trigger" 슬롯에 넣어 두는 props.
 *
 * `as` 캐스트 전용이라 **완전한 키 목록이 아니다** — 여기 없는 키도 아래 스프레드로
 * 전부 통과한다. 화이트리스트가 아니라 타입 힌트다.
 *
 * primitives/accordion/Accordion.tsx 의 AccordionTrigger 와 같은 어댑터를 **의도적으로
 * 복제**했다. 그쪽은 export 되지 않는 내부 전용이고, 공유 훅으로 추출하려면
 * src/headless/ 와 primitives/accordion/ 을 건드려야 해서 병렬 진행 중인 5-C/5-D 와의
 * 파일 disjoint 보장이 깨진다. 저장소의 rule-of-three 와도 맞다(지금이 2번째 소비자).
 * **3번째 소비자가 생기면 src/headless/useDisclosureTrigger.ts 로 추출한다.**
 */
type DisclosureTriggerSlotProps = {
	id?: string;
	"aria-expanded"?: boolean;
	"aria-controls"?: string;
	onPress?: (e: PressEvent) => void;
	onPressStart?: (e: PressEvent) => void;
	isDisabled?: boolean;
};

type SidebarGroupTriggerProps = {
	title: ReactNode;
	icon?: ReactNode;
	level: number;
	activeHint: boolean;

	/** 레일(접힘) 모드 여부. 트리거의 **의미 자체**가 갈린다 — 아래 docblock 참조 */
	collapsed: boolean;

	/**
	 * 레일 전용 — 그룹 자신의 isDisabled.
	 * 레일에서는 Disclosure 트리거 슬롯을 소비하지 않으므로 슬롯의 isDisabled 가 오지 않는다.
	 */
	isDisabled?: boolean;

	/** 레일 전용 — 누르면 사이드바를 펼친다(펼침 토글이 아니다) */
	onRailPress: () => void;
};

/**
 * 펼침 트리거 어댑터 — **내부 전용이다. export 하지 않는다.**
 *
 * Disclosure 컨텍스트 밖에서 쓰면 슬롯이 비어 무증상으로 아무 동작도 하지 않는다.
 *
 * **레일과 확장에서 의미가 다르다.**
 * - 확장: Disclosure 트리거 슬롯을 소비한다(aria-expanded/aria-controls/토글).
 * - 레일: 슬롯을 **소비하지 않는다**. 패널이 aria-hidden 이라 aria-expanded 를 내면
 *   접근성 트리에 없는 패널을 가리키게 된다. 여기서 버튼의 의미는 "사이드바를 펼친다"다.
 *   슬롯에서 가져오는 것은 `id` 하나뿐인데, 패널의 aria-labelledby 가 그 id 를 가리키므로
 *   버려 두면 참조가 끊긴 채로 남는다.
 *
 * 확장 분기에서 두 가지를 절대 건드리지 말 것.
 * 1) onPress 와 onPressStart 를 **둘 다** 넘긴다. useDisclosure 는 onPress 에서
 *    pointerType !== 'keyboard' 일 때만 토글하고 키보드는 onPressStart 가 담당한다
 *    (useDisclosure.mjs:99-105). 하나만 넘기면 마우스 또는 키보드 한쪽이 **무증상으로**
 *    죽는다. 아래 스프레드를 화이트리스트로 좁히지 말 것.
 *    회귀 가드: TriggerMouse / TriggerKeyboard (반드시 둘 다).
 * 2) 커스텀 prop 을 HeadlessButton 에 얹지 않는다. HeadlessButton 의 rest 계산은
 *    ARIA_ONLY_PROPS/REACT_ARIA_OWNED_DOM_PROPS 에 명시된 키만 지운다
 *    (HeadlessButton.tsx:82-89). 목록 밖의 비-DOM prop 은 <button> 으로 샌다.
 */
const SidebarGroupTrigger = ({
	title,
	icon,
	level,
	activeHint,
	collapsed,
	isDisabled,
	onRailPress,
}: SidebarGroupTriggerProps) => {
	const ctx = (useSlottedContext(ButtonContext, "trigger") ?? {}) as DisclosureTriggerSlotProps;

	// RAC 는 isDisabled, HeadlessButton 은 native disabled 를 본다 — 이름만 바꿔 전달한다.
	const { isDisabled: slotDisabled, ...triggerProps } = ctx;

	if (collapsed) {
		// 아이콘이 없으면 title 첫 글자로 대체한다 — SidebarItem 과 같은 계약이다.
		// 둘 다 없으면 **span 자체를 렌더하지 않는다**: 빈 size-6 상자만 남은 버튼은
		// 시각적으로 비어 있으면서 포커스·클릭은 되는 상태가 된다. 회귀 가드: RailIconFallback.
		const glyph = icon ?? railInitial(title);

		return (
			// 레일에서만 툴팁을 단다 — 아이콘/첫 글자만 남은 상태에서 마우스 사용자가
			// 라벨을 알 방법이 이것뿐이다. 확장에서는 라벨이 이미 보이므로 중복이다.
			// 접근명은 툴팁이 아니라 sr-only 라벨이 담당한다(SidebarItem 과 같은 배치).
			<Tooltip content={title} placement="end">
				<HeadlessButton
					id={triggerProps.id}
					disabled={isDisabled}
					onPress={onRailPress}
					className={twMerge(sidebarRowCva({ collapsed: true }), activeHint ? SELECTED_ITEM : HOVER_ITEM)}
				>
					{glyph !== null && glyph !== undefined ? (
						<span aria-hidden="true" className={sidebarGlyphCva()}>
							<IconSizeContext value="control">{glyph}</IconSizeContext>
						</span>
					) : null}
					<span className="ui:sr-only">{title}</span>
				</HeadlessButton>
			</Tooltip>
		);
	}

	return (
		<HeadlessButton
			{...triggerProps}
			disabled={slotDisabled}
			className={twMerge(
				sidebarRowCva(),
				HOVER_ITEM,
				activeHint && SIDEBAR_ACTIVE_GROUP,
				slotDisabled && "ui:text-disabled-fg",
				indentFor(level),
			)}
		>
			{icon !== undefined ? (
				// 아이콘 슬롯 계약 — 접근명 오염 차단. SidebarItem 과 같은 이유다.
				<span aria-hidden="true" className={sidebarGlyphCva()}>
					<IconSizeContext value="control">{icon}</IconSizeContext>
				</span>
			) : null}

			<span className="ui:grow ui:truncate">{title}</span>

			{/*
			 * chevron 은 컴포넌트 소유다(소비자 prop 아님).
			 * data-expanded 는 Disclosure 루트에만 붙으므로 그 named group 을 기준으로 돈다.
			 * 회전도 패널과 같은 모션이라 같은 duration 토큰을 쓴다 — reduced-motion 에서
			 * 한 곳(0s)으로 함께 꺼진다.
			 */}
			<SystemIcon
				name="chevronDown"
				size="control-sm"
				className="ui:shrink-0 ui:transition-transform ui:duration-[var(--ui-motion-disclosure)] ui:group-data-[expanded]/sidebar-group:rotate-180"
			/>
		</HeadlessButton>
	);
};

/**
 * 레일 폴백 글자 — title 이 문자열일 때만 첫 글자를 쓴다.
 *
 * SidebarItem.tsx 의 railInitial 과 **같은 규칙을 의도적으로 복제**했다. 지금 라운드의
 * 파일 범위가 이 파일로 묶여 있어 공유 모듈로 올리려면 SidebarItem.tsx 를 함께 고쳐야
 * 한다. 3번째 소비자가 생기면 sidebar 내부 모듈로 추출한다.
 *
 * trim 한 값 하나로 판정과 산출을 모두 한다 — 공백 전용 제목이 빈 글리프 상자를
 * 만들지 않게 한다(3-A Avatar 결함 재발 방지).
 */
const railInitial = (title: ReactNode): string | null => {
	if (typeof title !== "string") return null;
	const trimmed = title.trim();
	return trimmed === "" ? null : trimmed.charAt(0);
};

type SidebarGroupProps = {
	/** 그룹 제목 */
	title: ReactNode;

	/**
	 * 선행 아이콘. 항상 장식(aria-hidden).
	 * 생략하면 레일에서 title 첫 글자가 대신 보인다(title 이 문자열일 때만).
	 */
	icon?: ReactNode;

	/** 제어 — 펼침 여부. 주면 자동 펼침이 비활성화된다(소비자가 단일 출처를 갖는다) */
	isExpanded?: boolean;

	/**
	 * 비제어 초기 펼침.
	 * **활성 자손이 있으면 자동 펼침이 이 값을 이긴다** — 현재 페이지 도달 가능성이
	 * 초기값 취향보다 우선한다.
	 */
	defaultExpanded?: boolean;

	onExpandedChange?: (expanded: boolean) => void;

	isDisabled?: boolean;

	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLLIElement>, "className" | "children" | "title">;

/**
 * 접히는 내비게이션 그룹.
 *
 * 접히지 않는 정적 분류가 필요하면 SidebarSection 을 쓴다 — 그쪽은 라벨 + 목록뿐이라
 * DOM·키보드 계약이 다르다.
 *
 * `className` 은 바깥 **`<li>`** 에 붙는다 — 트리거 버튼이 아니다. 형제인 `SidebarItem` 은
 * 반대로 컨트롤(`<a>`/`<button>`)에 붙으므로, 한쪽에서 배운 것을 그대로 옮기면 다른 요소에
 * 걸린다.
 */
const SidebarGroup = ({
	title,
	icon,
	isExpanded,
	defaultExpanded = false,
	onExpandedChange,
	isDisabled,
	children,
	className,
	...rest
}: SidebarGroupProps) => {
	const { isCollapsed, expand } = useSidebarContext();
	const level = useContext(SidebarLevelContext);
	const parentRegistry = useContext(SidebarActiveContext);

	const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);
	const isControlled = isExpanded !== undefined;
	const expanded = isExpanded ?? uncontrolledExpanded;

	const setExpanded = useCallback(
		(next: boolean) => {
			if (!isControlled) setUncontrolledExpanded(next);
			onExpandedChange?.(next);
		},
		[isControlled, onExpandedChange],
	);

	// 활성 자손 카운터. boolean 이 아닌 이유는 context.ts 의 SidebarActiveRegistry 주석 참조.
	const [activeCount, setActiveCount] = useState(0);
	const registry = useMemo<SidebarActiveRegistry>(
		() => ({
			register: () => {
				setActiveCount((n) => n + 1);
				return () => setActiveCount((n) => n - 1);
			},
		}),
		[],
	);
	const hasActiveDescendant = activeCount > 0;

	// 체이닝 — 내 안에 활성이 있으면 나도 부모에게 활성으로 등록한다. 루트까지 올라간다.
	useEffect(() => {
		if (!hasActiveDescendant || !parentRegistry) return;
		return parentRegistry.register();
	}, [hasActiveDescendant, parentRegistry]);

	/*
	 * 자동 펼침 — 비제어일 때, false→true 로 **전이하는 순간에만** 펼친다.
	 * 이미 true 인 상태에서 사용자가 손으로 접으면 다시 열리지 않는다(전이가 없으므로).
	 * 초기 마운트는 자식의 register 가 활성 카운터를 올리며 이 전이를 1회 만든다.
	 *
	 * **이빨을 가진 것은 prevHasActive 하나뿐이다.** 아래 deps 배열은 effect 재실행을
	 * 줄이는 최적화일 뿐, 행동 계약은 ref 가 전부 진다 — deps 를 지워도 ref 가 같은 것을
	 * 막으므로 관측 가능한 차이가 없다(변이로 실측). 그래서 deps 배열 단독을
	 * 잡는 회귀 가드는 존재하지 않는다. 반대로 ref 검사를 지우면
	 * AutoExpandKeepsManualCollapseAcrossControlFlip 이 깨진다.
	 */
	const prevHasActive = useRef(false);
	useEffect(() => {
		if (!isControlled && hasActiveDescendant && !prevHasActive.current) {
			setUncontrolledExpanded(true);
		}
		prevHasActive.current = hasActiveDescendant;
	}, [hasActiveDescendant, isControlled]);

	/*
	 * 패널 펼침의 **단일 출처**. Disclosure 의 제어값이자 아래 <ul> 의 inert 판정이다.
	 *
	 * **왜 inert 가 필요한가.** RAC 는 접기 시작 시점에 패널에 `aria-hidden="true"` 를 즉시
	 * 주지만 `hidden="until-found"` 는 `panel.getAnimations()` 가 전부 끝난 **뒤에** 붙인다
	 * (useDisclosure.mjs:116 vs :82). 그 사이 --motion-disclosure-duration(200ms) 동안 패널은
	 * "aria-hidden 이면서 내부가 포커스 가능"한 접근성 위반 상태가 된다. 실측(RAC 1.19,
	 * chromium): 접기 후 t=0~150ms 내내 `hidden` 없음 · 내부 링크 `focus()` 성공, t=250ms 에
	 * 비로소 `hidden` 이 붙으며 막힌다. **그룹 트리거 클릭과 레일 접기 두 경로 모두** 같았다.
	 *
	 * **왜 Accordion 과 배선이 다른가.** primitives/accordion 은 같은 창을 `DisclosureStateContext`
	 * 를 읽는 안쪽 컴포넌트(AccordionPanelBody)로 닫았다. 거기서는 펼침 상태가 DisclosureGroup
	 * 의 expandedKeys 안에 있어 항목이 그 값을 알 방법이 컨텍스트뿐이기 때문이다. 여기는 반대다 —
	 * SidebarGroup 이 Disclosure 를 **제어**하므로 그 값을 이미 손에 쥐고 있다. 컨텍스트를 읽으려면
	 * 훅이 Disclosure **안쪽**에서 불려야 해서 이미 있는 값을 되받으려고 컴포넌트를 하나 새로
	 * 만들어야 한다. 같은 값에서 갈라야 aria-hidden 과 inert 가 **같은 커밋**에서 뒤집힌다는
	 * 성질도 이쪽이 더 직접적이다. 대신 **Disclosure 를 비제어로 바꾸면 이 값이 어긋난다** —
	 * 그때는 컨텍스트 방식으로 갈아타야 한다(가드가 그 회귀를 잡는다).
	 *
	 * **inert 를 패널 자신이 아니라 <ul> 에 거는 이유**는 Accordion 과 같다. RAC 의 filterDOMProps
	 * 통과 여부에 의존하지 않기 위해서고, <ul> 이 패널 콘텐츠 전체를 감싸므로 효과는 같다.
	 * (패딩 래퍼를 쓰는 Accordion 과 달리 여기 패널에는 패딩을 둘 수 없다 — sidebar.styles.ts 참조.)
	 *
	 * 레일 접기가 같은 값을 지나가므로 두 전이가 한 지점에서 함께 닫힌다.
	 * 회귀 가드: CollapsingPanelIsInert / RailCollapseIsInert.
	 */
	const panelExpanded = isCollapsed ? false : expanded;

	/*
	 * 레일과 확장이 **같은 JSX 구조**를 쓴다 — 트리거만 갈아끼운다.
	 *
	 * 예전에는 레일이 `<HeadlessButton> + <div hidden>` 을, 확장이 `<Disclosure>` 를
	 * 렌더하는 분기였다. 같은 자리에 타입이 다른 엘리먼트가 오므로 레일 토글마다 React 가
	 * children 서브트리를 통째로 언마운트·재마운트했고, 그 결과 **중첩 그룹**에서 두 가지가
	 * 깨졌다.
	 *   ① 안쪽 그룹이 자기 uncontrolledExpanded 를 통째로 잃는다(손으로 편 상태 소실).
	 *   ② 안쪽 그룹은 자기 hasActiveDescendant 를 effect 로 먼저 정한 뒤에야 바깥 registry
	 *      에 등록할 수 있어 해제와 재등록이 서로 다른 commit 으로 갈라진다. 그 틈에 바깥의
	 *      카운터가 0 으로 관측되어 prevHasActive 가 리셋되고, 다음 flush 의 false→true 가
	 *      진짜 내비게이션과 구분되지 않아 접어 둔 그룹이 멋대로 열린다.
	 * 회귀 가드: NestedRailRoundTripKeepsManualExpand / NestedRailRoundTripKeepsManualCollapse.
	 *
	 * 그래서 `<li> → SidebarActiveContext → Disclosure → DisclosurePanel → ul` 경로를
	 * 두 모드에서 **동일하게** 유지한다. 트리거(형제)만 타입이 바뀌므로 재마운트 범위가
	 * 버튼 하나로 좁혀지고, children 은 살아남는다.
	 *
	 * 레일에서 패널을 지우지 않는 이유: 자식의 활성 등록이 사라지면 레일 활성 힌트가 꺼진다.
	 * 대신 Disclosure 를 **강제로 접어** 자식을 감춘다 — 접힌 DisclosurePanel 은
	 * aria-hidden="true" + hidden="until-found" 라 접근성 트리·탭 순서에서 모두 빠진다
	 * (useDisclosure.mjs 의 panelProps / layout effect). 트리거는 슬롯을 소비하지 않으므로
	 * aria-expanded 를 내지 않는다. 회귀 가드: RailGroupExpands.
	 *
	 * uncontrolledExpanded 는 그대로 남으므로 사이드바를 다시 펼치면 이전 펼침 상태가
	 * 복원된다.
	 */
	return (
		<li {...rest} className={className}>
			<SidebarActiveContext value={registry}>
				{/* group/sidebar-group 은 chevron 회전이 기준으로 삼는 named group 이다.
				    data-expanded 는 Disclosure 루트에만 붙는다. */}
				<Disclosure
					isExpanded={panelExpanded}
					onExpandedChange={setExpanded}
					isDisabled={isDisabled}
					className="ui:group/sidebar-group ui:flex ui:flex-col"
				>
					<SidebarGroupTrigger
						title={title}
						icon={icon}
						level={level}
						activeHint={hasActiveDescendant}
						collapsed={isCollapsed}
						isDisabled={isDisabled}
						onRailPress={() => {
							expand();
							setExpanded(true);
						}}
					/>

					<DisclosurePanel className={sidebarPanelCva()}>
						<SidebarLevelContext value={level + 1}>
							<ul inert={!panelExpanded || undefined} className={sidebarListCva()}>
								{children}
							</ul>
						</SidebarLevelContext>
					</DisclosurePanel>
				</Disclosure>
			</SidebarActiveContext>
		</li>
	);
};

export { SidebarGroup };

export type { SidebarGroupProps };
