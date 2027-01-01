import { createContext, type ReactNode, useContext } from "react";
import type { PressEvent } from "react-aria";
import {
	ButtonContext,
	Disclosure,
	DisclosureGroup,
	DisclosurePanel,
	DisclosureStateContext,
	Heading,
	type Key,
	useSlottedContext,
} from "react-aria-components";

import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import {
	accordionBodyCva,
	accordionChevronCva,
	accordionCountCva,
	accordionCva,
	accordionItemCva,
	accordionPanelCva,
	accordionTitleCva,
	accordionTriggerCva,
} from "./accordion.styles.ts";

type ACCORDION_VARIANT = "box" | "plain";

const AccordionVariantContext = createContext<ACCORDION_VARIANT>("box");

/**
 * RAC Disclosure 가 ButtonContext 의 "trigger" 슬롯에 넣어 두는 props.
 *
 * 근거: Disclosure.mjs:95-101 이 { slots: { [DEFAULT_SLOT]: {}, trigger: buttonProps } }
 * 를 내려보내고(DEFAULT_SLOT 에는 빈 객체가 들어가므로 슬롯 지정이 필수다),
 * buttonProps 의 내용은 @react-aria/disclosure 의 useDisclosure.mjs:95-106 이 만든다.
 *
 * `as` 캐스트 전용이라 **완전한 키 목록이 아니다** — 여기 없는 키도 아래
 * {...triggerProps} 스프레드로 전부 통과한다. 화이트리스트가 아니라 타입 힌트다.
 * (NumberInput 의 StepperSlotProps 와 같은 성격.)
 */
type DisclosureTriggerSlotProps = {
	id?: string;
	"aria-expanded"?: boolean;
	"aria-controls"?: string;
	onPress?: (e: PressEvent) => void;
	onPressStart?: (e: PressEvent) => void;
	isDisabled?: boolean;
};

/**
 * 트리거 어댑터 — **내부 전용이다. export 하지 않는다.**
 *
 * Disclosure 컨텍스트 밖에서 쓰면 슬롯이 비어 무증상으로 아무 동작도 하지 않는다.
 *
 * 두 가지를 절대 건드리지 말 것.
 * 1) onPress 와 onPressStart 를 **둘 다** 넘긴다. useDisclosure 는 onPress 에서
 *    pointerType !== 'keyboard' 일 때만 토글하고 키보드는 onPressStart 가 담당한다
 *    (useDisclosure.mjs:99-105). 하나만 넘기면 마우스 또는 키보드 한쪽이
 *    **무증상으로** 죽는다. 아래 스프레드를 화이트리스트로 좁히지 말 것.
 * 2) 커스텀 prop 을 HeadlessButton 에 얹지 않는다. HeadlessButton 의 rest 계산은
 *    ARIA_ONLY_PROPS/REACT_ARIA_OWNED_DOM_PROPS 에 **명시된 키만** 지운다
 *    (HeadlessButton.tsx:82-89). 목록 밖의 비-DOM prop 은 <button> 으로 샌다.
 */
const AccordionTrigger = ({ title, icon, count }: { title: ReactNode; icon?: ReactNode; count?: number }) => {
	const variant = useContext(AccordionVariantContext);
	const ctx = (useSlottedContext(ButtonContext, "trigger") ?? {}) as DisclosureTriggerSlotProps;

	// RAC 는 isDisabled, HeadlessButton 은 native disabled 를 본다 — 이름만 바꿔 전달한다.
	const { isDisabled, ...triggerProps } = ctx;

	// 화살표는 부품의 것이다(prop 이 아니다). 펼침은 항목의 뿌리에만 적히므로(Disclosure.mjs:118) 그 이름 붙인 group 을 보고 돈다.
	const chevron = (
		<SystemIcon name="chevronDown" size="control" className={accordionChevronCva({ variant, muted: !isDisabled })} />
	);

	return (
		<HeadlessButton {...triggerProps} disabled={isDisabled} className={accordionTriggerCva({ variant })}>
			{variant === "plain" ? chevron : null}
			{icon !== undefined ? (
				/*
				 * icon 슬롯에 들어온 것은 무조건 장식이라는 계약을 여기서 강제한다.
				 * 트리거의 접근명은 자식 콘텐츠를 이어붙여 계산되므로, 텍스트를 가진
				 * 노드가 아이콘 자리에 오면 접근명이 오염된다("🔔 알림").
				 *
				 * Icon 은 라벨이 없으면 스스로 aria-hidden 을 달아 이 래퍼 없이도
				 * 안전하다 — 하지만 icon 의 타입은 ReactNode 라 그 보호를 받지 못하는
				 * 노드도 들어온다. 즉 중복 방어가 아니라 **슬롯 계약**이다. 지우지 말 것.
				 */
				<span aria-hidden="true" className="ui:flex ui:shrink-0 ui:items-center">
					{icon}
				</span>
			) : null}

			<span className={accordionTitleCva({ variant })}>{title}</span>
			{count === undefined ? null : <span className={accordionCountCva({ muted: !isDisabled })}>{count}</span>}

			{variant === "box" ? chevron : null}
		</HeadlessButton>
	);
};

/**
 * 패널 본문 래퍼 — **내부 전용이다. export 하지 않는다.**
 *
 * 두 가지를 동시에 한다.
 *
 * 1) **패딩을 여기가 갖는다.** `box-sizing: border-box` 에서 패딩은 사용 높이의 하한이라,
 *    패널(`DisclosurePanel`)에 직접 주면 접힘이 0 이 아니라 패딩 높이에서 멈춘다.
 *    회귀 가드: `PanelPaddingCollapse`.
 *
 * 2) **접혀 있는 동안 `inert` 를 건다.** RAC 는 접기 시작 시점에 `aria-hidden="true"` 를
 *    즉시 주지만 `hidden="until-found"` 는 애니메이션이 끝난 뒤에야 붙인다
 *    (useDisclosure.mjs:97·63). 그 ~200ms 동안 패널은 "aria-hidden 이면서 포커스 가능"한
 *    접근성 위반 상태가 된다(RAC 1.19 실측). `inert` 를 패널 자신이 아니라 **우리가
 *    소유한 이 래퍼**에 거는 이유는 RAC 의 `filterDOMProps` 통과 여부에 의존하지 않기
 *    위해서다 — 래퍼가 패널 콘텐츠 전체를 감싸므로 효과는 같다.
 *    **포커스는 `body` 로 빠지지 않는다** — 접는 경로가 트리거 클릭이라 클릭이 먼저
 *    포커스를 **트리거**로 옮기고, 그다음에 `inert` 가 선다(실측: 패널 안 버튼에
 *    포커스를 준 뒤 접었을 때 `activeElement` 는 트리거 버튼, `isBody=false`,
 *    `panel.contains(activeElement)=false`). `inert` 는 그래도 패널 안에 포커스가
 *    남아 있는 경우를 걷어내는 안전망이다. 어느 쪽이든 aria-hidden 인 요소에 포커스가
 *    남는 것보다 낫다.
 *    회귀 가드: `CollapsingPanelIsInert`.
 */
const AccordionPanelBody = ({ children }: { children: ReactNode }) => {
	const state = useContext(DisclosureStateContext);
	const variant = useContext(AccordionVariantContext);

	return (
		<div inert={!state?.isExpanded || undefined} className={accordionBodyCva({ variant })}>
			{children}
		</div>
	);
};

type AccordionProps = {
	/** AccordionItem 들 */
	children: ReactNode;

	/** `box` 는 테두리 있는 상자, `plain` 은 목록 위에 두는 묶음 머리. `plain` 은 본문에 여백을 두지 않는다 */
	variant?: ACCORDION_VARIANT;

	/** 여러 항목을 동시에 펼칠 수 있는지 */
	allowsMultipleExpanded?: boolean;

	/**
	 * 제어 — 펼쳐진 항목의 id 집합.
	 * 쓰려면 각 AccordionItem 에 **id 를 명시**해야 한다(없으면 RAC 가 자동 생성한
	 * id 를 쓰므로 여기서 지정한 키와 맞지 않는다).
	 *
	 * allowsMultipleExpanded=false 인데 키가 2개 이상이면 RAC 가 첫 키만 남기고
	 * 잘라낸다(useDisclosureGroupState.mjs:23-31).
	 */
	expandedKeys?: Iterable<Key>;

	/** 비제어 초기 펼침 */
	defaultExpandedKeys?: Iterable<Key>;

	onExpandedChange?: (keys: Set<Key>) => void;

	/** 그룹 전체 비활성 */
	isDisabled?: boolean;

	className?: string;
};

/**
 * 접었다 펼 수 있는 항목 목록.
 *
 * 단일 항목이어도 이 래퍼를 쓴다 — 단독 Disclosure 를 내보내지 않는다. 그룹 밖과
 * 안에서 제어 API 가 갈리는데(isExpanded vs expandedKeys) 두 모드를 다 열면 문서와
 * 테스트가 두 배가 되고, 단일 항목은 이 조합으로 완전히 커버된다.
 */
const Accordion = ({
	children,
	variant = "box",
	allowsMultipleExpanded = false,
	expandedKeys,
	defaultExpandedKeys,
	onExpandedChange,
	isDisabled,
	className,
}: AccordionProps) => {
	return (
		<DisclosureGroup
			allowsMultipleExpanded={allowsMultipleExpanded}
			expandedKeys={expandedKeys}
			defaultExpandedKeys={defaultExpandedKeys}
			onExpandedChange={onExpandedChange}
			isDisabled={isDisabled}
			className={twMerge(accordionCva({ variant }), className)}
		>
			<AccordionVariantContext value={variant}>{children}</AccordionVariantContext>
		</DisclosureGroup>
	);
};

type AccordionItemProps = {
	/** 트리거 라벨 */
	title: ReactNode;

	/** 제목 옆에 흐리게 적는 수. 접어도 몇 개인지 안다 */
	count?: number;

	/** 패널 본문 */
	children: ReactNode;

	/** 제어(Accordion 의 expandedKeys)를 쓸 때 필수. 없으면 RAC 가 자동 생성한다 */
	id?: Key;

	/**
	 * 트리거 선행 아이콘. **항상 장식으로 취급된다** — 접근성 트리에서 제거되므로
	 * 여기에만 있는 정보는 스크린리더 사용자에게 전달되지 않는다.
	 * 의미를 담아야 한다면 title 에 넣을 것.
	 */
	icon?: ReactNode;

	/** 트리거를 감싸는 헤딩 레벨 — 문서 계층에 맞춘다 */
	headingLevel?: number;

	isDisabled?: boolean;

	/** 패널 role — 항목이 적고 랜드마크로 노출하고 싶을 때만 region */
	panelRole?: "group" | "region";

	className?: string;
};

/**
 * 아코디언 항목 하나.
 *
 * isExpanded/defaultExpanded 를 **의도적으로 두지 않았다.** 그룹 안에서는
 * Disclosure.mjs:58 이 isExpanded 를 groupState 로 덮어써 항상 제어 모드가 되므로,
 * 항목 레벨 초기값은 런타임에서 그냥 버려진다. 타입에 두면 무증상 거짓말이 된다.
 * 초기 펼침은 Accordion 의 defaultExpandedKeys 로 준다.
 */
const AccordionItem = ({
	title,
	count,
	children,
	id,
	icon,
	headingLevel = 3,
	isDisabled,
	panelRole = "group",
	className,
}: AccordionItemProps) => {
	const variant = useContext(AccordionVariantContext);
	return (
		<Disclosure id={id} isDisabled={isDisabled} className={twMerge(accordionItemCva(), className)}>
			<Heading level={headingLevel} className="ui:m-0">
				<AccordionTrigger {...{ title, icon, count }} />
			</Heading>

			<DisclosurePanel role={panelRole} className={accordionPanelCva({ variant })}>
				<AccordionPanelBody>{children}</AccordionPanelBody>
			</DisclosurePanel>
		</Disclosure>
	);
};

export { Accordion, AccordionItem };

export type { ACCORDION_VARIANT, AccordionItemProps, AccordionProps };
