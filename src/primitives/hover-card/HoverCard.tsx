import { type ReactNode, useEffect, useRef, useState } from "react";
import { Popover as AriaPopover } from "react-aria-components";

import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { hoverCardPanelCva } from "./hover-card.styles.ts";

/** 포커스 가능한 자손 — Tab 진입 대상과 Esc 복귀 대상이 같은 정의를 쓴다. */
const FOCUSABLE_SELECTOR =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type HoverCardProps = {
	/** 카드 내용. 링크·버튼 등 **상호작용 요소를 담을 수 있다** — 이게 `Tooltip` 과 갈리는 지점이다 */
	content: ReactNode;

	/**
	 * 트리거. **포커스 가능한 요소**여야 한다(링크·버튼 등) — 그렇지 않으면 키보드·터치
	 * 사용자에게 카드가 열리는 경로가 사라진다.
	 */
	children: ReactNode;

	/** 배치. 카드는 툴팁보다 크므로 아래가 기본이다 */
	placement?: "top" | "bottom" | "start" | "end";

	/** 트리거와의 거리(px) */
	offset?: number;

	/** 표시 지연(ms). `Tooltip`(700)보다 짧다 — 카드는 의도적으로 보러 오는 것이다 */
	delay?: number;

	/**
	 * 닫힘 지연(ms).
	 * **0 으로 두지 말 것(WCAG 1.4.13 Hoverable)** — 트리거에서 카드로 포인터를 옮기는 동안
	 * `offset` 틈을 건널 시간이 필요하다.
	 */
	closeDelay?: number;

	/** 카드만 비활성 — 트리거 자체는 정상 동작 */
	isDisabled?: boolean;

	/** 패널 className */
	className?: string;
};

/**
 * 포인터를 올리거나 포커스하면 뜨는 **정보 카드**.
 *
 * ## `Tooltip` 과의 경계
 *
 * - **짧은 설명**(한두 줄, 상호작용 없음) → **`Tooltip`**. `role="tooltip"` + `aria-describedby`
 *   로 트리거에 묶여 접근성 트리에서 "설명"으로 읽힌다.
 * - **상호작용·링크가 있는 풍부한 콘텐츠** → **`HoverCard`**(이 컴포넌트). tooltip 에 링크를
 *   넣으면 내용 전체가 **하나의 설명 문자열**로 읽혀 링크·버튼의 의미가 사라진다.
 *
 * ## 구조 — 왜 `isNonModal` 인가
 *
 * RAC 1.19 에 HoverCard 는 없어 `Popover` 위에 조립한다. `isNonModal` 은 선택이 아니라 필수다.
 * modal 이면 (a) 열릴 때 **패널 자신에게 포커스를 옮기고**, (b) `usePreventScroll` 로
 * **페이지 스크롤을 잠그고**, (c) 바깥 전체를 `inert` 로 만든다 — hover 로 트리거되는 UI 가
 * 해서는 안 되는 일 전부다(전부 실측 확인).
 *
 * 대신 `isNonModal` 이 포기하는 것을 우리가 채운다: **Esc 로 닫기**(RAC 는 패널 내부 keydown
 * 만 잡는다)와 **Tab 진입**(포털이라 탭 순서가 트리거 다음이 아니다).
 *
 * @example
 * ```tsx
 * <HoverCard content={<UserProfile id={1} />}>
 *   <a href="/users/1">@user</a>
 * </HoverCard>
 * ```
 */
const HoverCard = ({
	content,
	children,
	placement = "bottom",
	offset = 8,
	delay = 300,
	closeDelay = 300,
	isDisabled = false,
	className,
}: HoverCardProps) => {
	const scope = useScopeAttributes();

	const [isOpen, setOpen] = useState(false);
	const triggerRef = useRef<HTMLSpanElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	const cancelTimer = () => clearTimeout(timerRef.current);

	const openNow = () => {
		if (isDisabled) return;

		cancelTimer();
		setOpen(true);
	};

	const scheduleOpen = () => {
		if (isDisabled) return;

		cancelTimer();
		timerRef.current = setTimeout(() => setOpen(true), delay);
	};

	/** 포커스가 트리거나 카드 안에 있는가 — 키보드 사용자가 카드를 쓰는 중인지 판정한다. */
	const holdsFocus = () => {
		const active = document.activeElement;
		if (active === null) return false;

		return triggerRef.current?.contains(active) === true || panelRef.current?.contains(active) === true;
	};

	/**
	 * 지연 후 닫는다 — 즉시 닫으면 트리거에서 카드로 건너갈 수 없다(WCAG 1.4.13 Hoverable).
	 *
	 * 타이머가 만료된 **시점에** 포커스 위치를 다시 본다. Tab 으로 카드에 들어가면 트리거가
	 * `blur` 되어 닫기가 예약되는데, 그대로 닫으면 방금 진입한 키보드 사용자의 카드가 사라진다.
	 * 예약 시점이 아니라 만료 시점에 판정해야 포인터 이탈과 포커스 이동을 한 곳에서 다룰 수 있다.
	 */
	const scheduleClose = () => {
		cancelTimer();
		timerRef.current = setTimeout(() => {
			if (holdsFocus()) return;

			setOpen(false);
		}, closeDelay);
	};

	// 언마운트 시 타이머 정리 — 사라진 컴포넌트가 상태를 세우지 않게 한다.
	useEffect(() => cancelTimer, []);

	/**
	 * WCAG 1.4.13 **Dismissible** — Esc 로 닫는다.
	 *
	 * RAC 가 해 주지 않는다. `usePopover` → `useOverlay` 의 Esc 처리는 패널에 붙는
	 * `overlayProps.onKeyDown` 이라 **키 이벤트가 패널 안에서 발생해야** 잡히는데, hover 로 열린
	 * 카드는 포커스가 트리거나 `body` 에 있다. 실측으로 두 경우 모두 "닫히지 않음"을 확인했다
	 * — 그래서 document 레벨에서 직접 받는다.
	 *
	 * capture 단계로 듣는다: 카드 안 요소가 Esc 를 먼저 소비해도(예: 중첩 오버레이) 닫기 자체는
	 * 보장되어야 한다.
	 */
	useEffect(() => {
		if (!isOpen) return;

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;

			cancelTimer();

			/*
			 * 포커스가 카드 안이면 트리거로 되돌린다. 그대로 닫으면 포커스가 **사라진 요소**에
			 * 남아 `body` 로 떨어져 키보드 사용자가 위치를 잃는다. 트리거 래퍼 자신은 포커스를
			 * 받지 않으므로(순수 래퍼) 감싼 요소 중 첫 포커스 가능 요소로 보낸다.
			 */
			if (panelRef.current?.contains(document.activeElement) === true) {
				triggerRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
			}

			setOpen(false);
		};

		document.addEventListener("keydown", onKeyDown, true);

		return () => document.removeEventListener("keydown", onKeyDown, true);
	}, [isOpen]);

	return (
		<>
			{/*
			 * 트리거 래퍼. 넘겨받은 엘리먼트에 `cloneElement` 로 핸들러를 주입하지 않는다 —
			 * 호출자의 핸들러를 조용히 덮어쓰는 사고가 이 저장소에서 있었다. `inline-flex` 라
			 * hover 영역이 트리거에 거의 밀착한다. 포커스는 자식이 받고 `focusin`/`focusout` 이
			 * 위임돼 올라오므로 래퍼에서 받을 수 있다.
			 */}
			<span
				ref={triggerRef}
				className="ui:inline-flex"
				onPointerEnter={scheduleOpen}
				onPointerLeave={scheduleClose}
				onFocus={openNow}
				onBlur={scheduleClose}
				onKeyDown={(event) => {
					/*
					 * Tab 진입. 카드는 `document.body` 로 포털되므로 탭 순서상 트리거 다음이 아니다 —
					 * 실측에서 Tab 이 카드를 건너뛰고 페이지의 다음 요소로 갔다. 상호작용
					 * 콘텐츠를 담는 컴포넌트에서 그건 "키보드 사용자에게 콘텐츠가 도달 불가"라는 뜻이다.
					 *
					 * Shift+Tab(역방향)은 건드리지 않는다 — 트리거 이전 요소로 나가는 게 자연스럽다.
					 */
					if (event.key !== "Tab" || event.shiftKey || !isOpen) return;

					const first = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
					if (first === null || first === undefined) return;

					event.preventDefault();
					first.focus();
				}}
			>
				{children}
			</span>

			<AriaPopover
				{...scope}
				triggerRef={triggerRef}
				isOpen={isOpen}
				onOpenChange={setOpen}
				isNonModal
				placement={placement}
				offset={offset}
				className={twMerge(hoverCardPanelCva(), className)}
			>
				{/*
				 * 카드 자신이 포인터 진입을 붙잡는다. `closeDelay` 만으로는 지연이 끝나는 순간
				 * 닫히므로, 카드 위에 머무는 동안 열림을 유지하려면 이 핸들러가 필요하다.
				 */}
				<div ref={panelRef} onPointerEnter={openNow} onPointerLeave={scheduleClose}>
					{content}
				</div>
			</AriaPopover>
		</>
	);
};

export { HoverCard };

export type { HoverCardProps };
