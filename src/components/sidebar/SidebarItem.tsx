import {
	type AnchorHTMLAttributes,
	type ButtonHTMLAttributes,
	type ComponentProps,
	type MouseEventHandler,
	type PointerEventHandler,
	type ReactNode,
	useContext,
	useEffect,
} from "react";
import { Link as AriaLink } from "react-aria-components";

import { IconSizeContext } from "../../contexts.ts";
import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { passPressOn } from "../../headless/passPressOn.ts";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { Tooltip } from "../../primitives/tooltip/Tooltip.tsx";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { SidebarActiveContext, SidebarLevelContext, useSidebarContext } from "./context.ts";
import {
	indentFor,
	SIDEBAR_END,
	SIDEBAR_ITEM_ROOT,
	SIDEBAR_MENU,
	SIDEBAR_MENU_HOVER,
	SIDEBAR_MENU_ROOM,
	sidebarGlyphCva,
	sidebarRowCva,
} from "./sidebar.styles.ts";

type SidebarItemBase = {
	/** 라벨. 항목의 **접근명 소스**라 필수다 */
	children: ReactNode;

	/**
	 * 선행 아이콘. **항상 장식으로 취급된다**(aria-hidden) — 여기에만 있는 정보는
	 * 스크린리더 사용자에게 전달되지 않는다. 의미가 있으면 children 에 넣을 것.
	 *
	 * 생략하면 레일에서 라벨 첫 글자가 대신 보인다(children 이 문자열일 때만).
	 */
	icon?: ReactNode;

	/** 현재 페이지인지. 호출자가 라우터에서 계산해 넘긴다(예: react-router useMatch) */
	isActive?: boolean;

	isDisabled?: boolean;

	/** 줄 끝의 표시: 수, 상태. 항목의 이름에 이어 읽힌다. 누를 것은 여기 두지 않고 `menu` 에 둔다 */
	end?: ReactNode;

	/** 줄 끝에 겹치는 단추: 「⋯」 메뉴. 마우스를 올리거나 키보드로 가면 보이고, 터치 기기에서는 늘 보인다 */
	menu?: ReactNode;

	/**
	 * 바깥 `<li>` 의 속성과 `ref`. 끌어 옮기는 도구를 줄 전체에 잇는다. 줄을 누르기 시작한 이벤트(`onPointerDown`, `onMouseDown`,
	 * `onTouchStart`)와 링크에서 누른 Space 가 여기까지 온다. `menu` 를 누른 것은 오지 않는다
	 */
	rootProps?: ComponentProps<"li"> & Record<`data-${string}`, unknown>;

	className?: string;
};

/**
 * 항목 prop — `href` 와 `onPress` 중 정확히 하나를 받는 판별 유니온.
 *
 * ## href 갈래의 rest passthrough 는 타입보다 **좁게 동작한다** (공개 계약)
 *
 * 타입은 `AnchorHTMLAttributes<HTMLAnchorElement>` 전체를 받지만, 이 갈래는 RAC `Link`
 * 로 렌더되고 RAC 는 넘긴 prop 을 **필터해서** DOM 에 붙인다. 실측 기준
 * react-aria-components 1.19.0 / react-aria 3.50.0 에서 **실제로 DOM 에 닿거나 효과가
 * 있는 것**은 다음뿐이다.
 *
 * - `id`, `dir`, `lang`, `hidden`, `inert`, `translate`
 * - `data-*` 전부
 * - 전역 이벤트 계열 — pointer/mouse/touch/scroll/animation 핸들러
 * - `aria-label` · `aria-labelledby` · `aria-describedby` · `aria-details`
 * - 링크 속성 — `href`(이 컴포넌트가 소유) · `target` · `rel` · `download` · `ping` ·
 *   `referrerPolicy`
 *
 * 그 밖은 **런타임에서 조용히 버려진다.** 특히 `title`, `role`,
 * `tabIndex`(RAC 가 `0` 으로 덮어씀), `hrefLang`, 위 목록 밖의 `aria-*`,
 * drag/change 핸들러가 그렇다. 타입은 통과하는데 화면에서는 아무 일도 일어나지 않는다.
 *
 * **타입을 좁히지 않기로 한 결정이다.** 좁히려면 RAC 가 타입으로 내주지 않는 허용목록을
 * 손으로 유지해야 하고, 업스트림이 목록을 넓히는 순간 **잘 동작하는 prop 을 컴파일 에러로
 * 막는** 반대 방향의 같은 결함이 된다. 라이브러리 전체에 걸린 질문이라 이 컴포넌트가
 * 혼자 정할 것도 아니다(설계 문서 "알면서 남기는 것" 참조).
 *
 * 아래 구현부 주석의 `onFocus`/`onBlur`/`onKeyDown`/`onKeyUp` 설명은 **다른 주제**다 —
 * 그쪽은 "DOM 에 닿느냐"가 아니라 "핸들러가 몇 번 불리느냐"를 다룬다.
 */
type SidebarItemProps =
	| (SidebarItemBase & {
			/** 링크 항목. 소비자가 RAC RouterProvider 를 깔면 SPA 네비게이션이 된다 */
			href: string;
			onPress?: never;
	  } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children" | "color">)
	| (SidebarItemBase & {
			href?: never;
			/** 버튼 항목(로그아웃 등) */
			onPress: () => void;
	  } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "color" | "disabled">);

/**
 * 레일 폴백 글자 — children 이 문자열일 때만 첫 글자를 쓴다.
 *
 * trim 한 값 하나로 판정과 산출을 모두 한다. 3-A 의 Avatar 결함(raw truthy 로 판정하고
 * trim 값으로 산출해 공백 전용 이름이 `aria-label=" "` 를 만든 것)을 반복하지 않는다.
 */
const railInitial = (children: ReactNode): string | null => {
	if (typeof children !== "string") return null;
	const trimmed = children.trim();
	return trimmed === "" ? null : trimmed.charAt(0);
};

/**
 * 내비게이션 항목.
 *
 * `href` 와 `onPress` 중 **정확히 하나**를 받는다(판별 유니온) — 아무 동작도 없는
 * 항목이 컴파일을 통과하지 못하게 한다(4-B ToggleButton 선례).
 *
 * **유효한 부모는 `SidebarNav` · `SidebarSection` · `SidebarGroup` 셋뿐이다.**
 * 이 컴포넌트는 언제나 `<li>` 를 렌더하고 그 셋만 내부에 `<ul>` 을 낸다.
 * `SidebarHeader`/`SidebarFooter` 는 `<div>` 라 거기 직접 넣으면 리스트 부모 없는
 * `<li>` 가 되어 HTML 무효(axe `listitem`)이고, 스크린리더가 항목 수를 세지 못한다.
 * 푸터에 액션이 필요하면 `Button`/`IconButton` 을 쓴다 — 그쪽은 내비게이션이 아니다.
 * 회귀 가드: `ListItemParents` · `Playground`.
 *
 * `className` 은 **컨트롤 요소**(`href` 면 `<a>`, `onPress` 면 `<button>`)에 붙는다 —
 * 바깥 `<li>` 가 아니다. 형제인 `SidebarGroup`/`SidebarSection` 은 반대로 `<li>` 에
 * 붙으므로, 한쪽에서 배운 것을 그대로 옮기면 다른 요소에 걸린다.
 */
const SidebarItem = (props: SidebarItemProps) => {
	const {
		href,
		onPress,
		children,
		icon,
		isActive = false,
		isDisabled,
		end,
		menu,
		rootProps,
		className,
		...rest
	} = props;

	const { isCollapsed } = useSidebarContext();
	const level = useContext(SidebarLevelContext);
	const registry = useContext(SidebarActiveContext);

	/*
	 * 활성 자손을 조상 그룹에 등록한다. cleanup 이 해제하므로 isActive 가 꺼지거나
	 * 언마운트되면 조상 카운터가 정확히 되돌아간다. 조상이 없으면(최상위 항목)
	 * registry 가 null 이라 아무 일도 하지 않는다.
	 */
	useEffect(() => {
		if (!isActive || !registry) return;
		return registry.register();
	}, [isActive, registry]);

	const fallback = isCollapsed ? railInitial(children) : null;
	const glyph = icon ?? fallback;

	const body = (
		<>
			{glyph !== null && glyph !== undefined ? (
				/*
				 * icon 슬롯에 들어온 것은 무조건 장식이라는 계약을 여기서 강제한다.
				 * 항목의 접근명은 자식 콘텐츠를 이어붙여 계산되므로, 텍스트를 가진 노드가
				 * 아이콘 자리에 오면 접근명이 오염된다("home 대시보드").
				 * Icon 은 라벨이 없으면 스스로 aria-hidden 을 달지만 icon 의 타입은
				 * ReactNode 라 그 보호를 못 받는 노드도 온다 — 중복 방어가 아니라 슬롯 계약이다.
				 */
				<span aria-hidden="true" className={sidebarGlyphCva()}>
					<IconSizeContext value="control">{glyph}</IconSizeContext>
				</span>
			) : null}

			{/*
			 * 레일에서도 라벨을 **제거하지 않는다** — 접근명이 레일 여부와 무관하게 동일해야
			 * 한다. 회귀 가드: RailAccessibleName(정확일치).
			 */}
			<span className={isCollapsed ? "ui:sr-only" : "ui:truncate"}>{children}</span>
			{hasContent(end) ? <span className={isCollapsed ? "ui:sr-only" : SIDEBAR_END}>{end}</span> : null}
		</>
	);

	const hasMenu = hasContent(menu) && !isCollapsed;
	const styles = twMerge(
		sidebarRowCva({ collapsed: isCollapsed }),
		hasMenu && SIDEBAR_MENU_ROOM,
		isActive ? SELECTED_ITEM : HOVER_ITEM,
		hasMenu && !isActive && !isDisabled && SIDEBAR_MENU_HOVER,
		isDisabled && "ui:text-disabled-fg",
		isCollapsed ? "" : indentFor(level),
		className,
	);

	const pressPassed = rootProps && {
		onPointerDown: passPressOn(rest.onPointerDown as PointerEventHandler | undefined),
		onMouseDown: passPressOn(rest.onMouseDown as MouseEventHandler | undefined),
	};

	const control =
		href !== undefined ? (
			<AriaLink
				/*
				 * 아래 Omit 은 컴파일 타임 캐스트일 뿐이다 — rest 의 실제 onFocus/onBlur/
				 * onKeyDown/onKeyUp 값은 그대로 스프레드된다(HeadlessButton.tsx 의
				 * omitReactAriaOwnedProps 처럼 런타임에서 delete 하지 않는다). Omit 은 순전히
				 * LinkProps 가 이 키들을 FocusableProps<Target=Element> 기준(제네릭)으로
				 * 타이핑해 AnchorHTMLAttributes<HTMLAnchorElement> 기준(구체 엘리먼트)과
				 * strictFunctionTypes 하에서 구조적으로 안 맞는 문제만 해결한다.
				 *
				 * 런타임 안전성은 별도로 실측했다(react-aria 3.50.0 / react-aria-components
				 * 1.19.0) — Link.mjs 는 최종 DOM prop 을
				 * mergeProps(DOMProps, renderProps, linkProps, hoverProps, focusProps) 로
				 * 합성한다. onFocus/onBlur/onKeyDown/onKeyUp 은 react-aria filterDOMProps 의
				 * 전역 이벤트 허용목록(globalEvents)에 없어 DOMProps 에는 실리지 않고,
				 * useLink → useFocusable → useFocus(props) 가 만든 linkProps.onFocus 경로
				 * **하나로만** rest 의 원본 핸들러를 호출한다 — 즉 caller 의 핸들러는 정확히
				 * 1회만 불린다(회귀 가드: LinkHandlerFiresOnce). onClick 은 globalEvents 에
				 * 있어 DOMProps 에도 실리지만 Link.mjs 가 `delete DOMProps.onClick` 으로
				 * 명시적으로 제거해 중복을 막는다. 따라서 HeadlessButton 처럼 런타임에서
				 * 다시 delete 하면 두 경로 중 유일하게 값을 나르던 linkProps 쪽 입력 자체가
				 * 사라져 핸들러가 0회(!) 호출로 깨진다 — 실측으로 확인, 이 파일에는 적용하지
				 * 않는다.
				 */
				{...(rest as Omit<
					AnchorHTMLAttributes<HTMLAnchorElement>,
					"onClick" | "onFocus" | "onBlur" | "onKeyDown" | "onKeyUp"
				>)}
				{...pressPassed}
				href={href}
				isDisabled={isDisabled}
				// 현재 페이지 고지. 활성이 아닐 때는 속성 자체를 만들지 않는다.
				aria-current={isActive ? "page" : undefined}
				className={styles}
			>
				{body}
			</AriaLink>
		) : (
			<HeadlessButton
				{...(rest as Omit<
					ButtonHTMLAttributes<HTMLButtonElement>,
					"onClick" | "onFocus" | "onBlur" | "onKeyDown" | "onKeyUp" | "value"
				>)}
				{...pressPassed}
				// RAC 는 isDisabled, HeadlessButton 은 native disabled 를 본다.
				disabled={isDisabled}
				onPress={onPress}
				aria-current={isActive ? "page" : undefined}
				className={styles}
			>
				{body}
			</HeadlessButton>
		);

	return (
		<li {...rootProps} className={twMerge(SIDEBAR_ITEM_ROOT, rootProps?.className)}>
			{/*
			 * 레일에서만 툴팁을 단다 — 확장 상태에서는 라벨이 이미 보이므로 중복이다.
			 * 접근명은 툴팁이 아니라 sr-only 라벨이 담당한다(툴팁이 없어도 접근성은 온전하다).
			 */}
			{isCollapsed ? (
				<Tooltip content={children} placement="end">
					{control}
				</Tooltip>
			) : (
				control
			)}
			{hasMenu ? <span className={SIDEBAR_MENU}>{menu}</span> : null}
		</li>
	);
};

export { SidebarItem };

export type { SidebarItemBase, SidebarItemProps };
