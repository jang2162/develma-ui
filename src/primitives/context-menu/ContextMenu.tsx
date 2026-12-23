import { type ReactNode, useRef, useState } from "react";
import { Menu as AriaMenu, Popover as AriaPopover } from "react-aria-components";

import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { menuPanelCva } from "../menu/menu.styles.ts";
import { contextMenuTriggerCva } from "./context-menu.styles.ts";

type ContextMenuProps = {
	/**
	 * 우클릭 대상. **우리가 래퍼 요소로 감싼다** — 넘겨받은 엘리먼트에 `cloneElement` 로
	 * 핸들러를 주입하지 않는다(호출자의 핸들러를 조용히 덮어쓰는 사고가 이 저장소에서 있었다).
	 */
	children: ReactNode;

	/** `MenuItem` / `MenuSection` / `MenuSeparator` — 기존 `Menu` 의 항목을 그대로 쓴다 */
	items: ReactNode;

	/**
	 * 메뉴의 접근명. 패널(`role="dialog"`)과 `menu` 양쪽에 배선된다.
	 *
	 * 기존 `Menu` 는 트리거 버튼의 라벨이 패널 접근명이 되지만, 컨텍스트 메뉴의 트리거는
	 * "영역"이라 이름이 없다 — 지정하지 않으면 **무명 dialog** 가 된다.
	 */
	label?: string;

	/** 메뉴만 비활성 — 영역 자체는 정상 동작한다 */
	isDisabled?: boolean;

	/** 커서와의 거리(px). 기본 0 — 커서에 붙는 것이 컨텍스트 메뉴 관례다 */
	offset?: number;

	/** 배치. 화면 경계에서는 RAC 가 자동으로 반전한다(`shouldFlip` 기본 true) */
	placement?: "bottom start" | "bottom end" | "top start" | "top end";

	/** 오픈 상태 변경 콜백 */
	onOpenChange?: (isOpen: boolean) => void;

	/** 패널 className */
	className?: string;

	/** 우클릭 영역 래퍼 className */
	triggerClassName?: string;
};

/**
 * 우클릭(컨텍스트) 메뉴.
 *
 * ## 구조 — 왜 `MenuTrigger` 를 쓰지 않는가
 *
 * RAC 1.19 에는 컨텍스트 트리거가 **없다**(export 280개 전수 확인). `MenuTrigger` 를 쓰면
 * 자식이 `PressResponder` 로 감싸여 **좌클릭으로도 열리고** 트리거에 `aria-haspopup`/
 * `aria-expanded` 가 붙는다 — 컨텍스트 메뉴의 트리거는 "펼침 상태를 가진 버튼"이 아니다.
 *
 * 그래서 `Menu` 를 standalone 으로 쓰고(RAC 가 공식 지원하는 경로다 — `Menu.mjs` 에
 * "in case Menu is rendered outside a MenuTrigger" 주석과 `useMenuTriggerState({})` 폴백이
 * 있다) 위치만 좌표 앵커 `Popover` 로 잡는다.
 *
 * standalone 이라 우리가 배선하는 것과 RAC 가 그대로 해 주는 것이 갈린다 — 실측으로 확인했다.
 *
 * - **우리가 배선**: 열기(우클릭·키보드 두 경로) · 위치(좌표 앵커) · **닫기**(`Menu.onClose` —
 *   폴백 `useMenuTriggerState({})` 는 아무것도 닫지 못한다) · 패널 접근명 · `aria-haspopup`
 * - **RAC 가 해 준다**: 첫 항목 자동 포커스(`autoFocus`) · 화살표 이동 · Esc·외부 클릭 닫힘 ·
 *   스크롤 잠금 · 바깥 `inert` · **닫힘 후 트리거로 포커스 복귀**(`Menu` 내부 `FocusScope`)
 *
 * ## 터치
 *
 * 모바일 브라우저는 롱프레스에서 native `contextmenu` 이벤트를 발생시키므로 `onContextMenu`
 * 하나로 터치가 함께 커버된다. 별도 롱프레스 구현을 두지 않는 이유는 (a) `react-aria` 를
 * 직접 의존해야 하고(현재 `react-aria-components` 만 쓴다), (b) native 경로와 이중 발화
 * 위험이 생기기 때문이다.
 *
 * @example
 * ```tsx
 * <ContextMenu items={<MenuItem onAction={edit}>편집</MenuItem>}>
 *   <div>우클릭 대상</div>
 * </ContextMenu>
 * ```
 */
const ContextMenu = ({
	children,
	items,
	label = "컨텍스트 메뉴",
	isDisabled = false,
	offset = 0,
	placement = "bottom start",
	onOpenChange,
	className,
	triggerClassName,
}: ContextMenuProps) => {
	const scope = useScopeAttributes();

	const [isOpen, setOpen] = useState(false);
	const [point, setPoint] = useState({ x: 0, y: 0 });
	const anchorRef = useRef<HTMLSpanElement>(null);
	const triggerRef = useRef<HTMLDivElement>(null);

	const changeOpen = (next: boolean) => {
		setOpen(next);
		onOpenChange?.(next);
	};

	const openAt = (x: number, y: number) => {
		setPoint({ x, y });
		changeOpen(true);
	};

	/*
	 * 닫힘 후 트리거 포커스 복귀는 **우리가 하지 않는다** — RAC `Menu` 내부의 `FocusScope` 가
	 * 이미 해 준다. 처음에는 "standalone 이니 RAC 가 안 해 줄 것"이라 보고 복귀 effect 를
	 * 넣었는데, 변이 테스트에서 그 effect 를 지워도 가드가 통과했다. 실측으로 Esc·항목 실행
	 * 양쪽에서 포커스가 트리거로 돌아오는 것을 확인하고 죽은 코드를 걷어냈다.
	 * 이 의존은 `FocusReturnsToTrigger` 가드가 잠근다(RAC 가 바뀌면 그 가드가 깨진다).
	 */

	/**
	 * 키보드로 열 때는 커서 좌표가 없다 → 트리거 영역 안쪽을 앵커로 삼아 좌표 경로와 코드를
	 * 통합한다(경로가 갈리면 한쪽만 회귀해도 다른 쪽 가드가 통과한다).
	 */
	const openFromKeyboard = () => {
		const rect = triggerRef.current?.getBoundingClientRect();

		openAt((rect?.left ?? 0) + 8, (rect?.bottom ?? 0) - 8);
	};

	return (
		<>
			<div
				ref={triggerRef}
				className={twMerge(contextMenuTriggerCva(), triggerClassName)}
				// 키보드 경로의 전제 — 포커스를 받을 수 없으면 Shift+F10 이 이 요소로 오지 않는다.
				tabIndex={0}
				/*
				 * 도달 가능성과 **발견 가능성**은 다른 문제다. 키보드로 이 영역에 올 수 있어도 힌트가
				 * 없으면 스크린리더 사용자는 여기서 `Shift+F10` 을 눌러 볼 이유가 없다.
				 *
				 * `aria-expanded` 는 주지 않는다 — 이 트리거는 "펼침 상태를 가진 버튼"이 아니고
				 * 활성화(Enter)로 열리지도 않는다. 그걸 붙이면 보조기술에 없는 동작을 약속하게 된다.
				 */
				aria-haspopup="menu"
				onContextMenu={(event) => {
					if (isDisabled) return;

					// native 컨텍스트 메뉴를 억제하지 않으면 브라우저 메뉴가 우리 메뉴 위에 뜬다.
					event.preventDefault();
					openAt(event.clientX, event.clientY);
				}}
				onKeyDown={(event) => {
					if (isDisabled) return;

					/*
					 * 실측: `Shift+F10` 은 `key="F10" shiftKey=true` 로 오고 **`code` 는
					 * `"Unknown"`** 이다. `e.code` 로 판정하면 테스트에서 조용히 죽는다 — `key` 로 볼 것.
					 */
					const isContextRequest = event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey);
					if (!isContextRequest) return;

					event.preventDefault();
					openFromKeyboard();
				}}
			>
				{children}
			</div>

			{/*
			 * 좌표 앵커. RAC `Popover` 는 `triggerRef` 의 `getBoundingClientRect()` 로 위치를
			 * 잡으므로, 커서 좌표에 1px 요소를 두면 그것이 곧 앵커가 된다(가상 element 를
			 * 넘기는 우회가 불필요하다 — 타입도 `RefObject<Element>` 를 요구한다).
			 *
			 * 스크롤로 어긋나지 않는다: 메뉴가 열린 동안 modal Popover 가 `usePreventScroll` 로
			 * 페이지 스크롤을 잠그기 때문이다(`isNonModal` 을 주면 이 보증이 사라진다).
			 */}
			<span
				ref={anchorRef}
				aria-hidden="true"
				className="ui:pointer-events-none ui:fixed ui:size-px"
				style={{ left: point.x, top: point.y }}
			/>

			<AriaPopover
				{...scope}
				triggerRef={anchorRef}
				isOpen={isOpen}
				onOpenChange={changeOpen}
				placement={placement}
				offset={offset}
				aria-label={label}
				className={twMerge(menuPanelCva(), className)}
			>
				<AriaMenu aria-label={label} autoFocus="first" onClose={() => changeOpen(false)} className="ui:outline-none">
					{items}
				</AriaMenu>
			</AriaPopover>
		</>
	);
};

export { ContextMenu };

export type { ContextMenuProps };
