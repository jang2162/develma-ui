import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFocusVisible } from "react-aria";
import { Menu as AriaMenu, Popover as AriaPopover } from "react-aria-components";
import { createPortal } from "react-dom";

import { HideOutside } from "../../hide-outside.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { AfterClose, afterFocusReturn } from "../after-close.tsx";
import { menuPanelCva } from "../menu/menu.styles.ts";
import { useTabCloses } from "../menu/useTabCloses.ts";
import { OVERLAY_LIST } from "../overlay.styles.ts";
import type { ContextMenuPoint } from "./contextMenuPoint.ts";

type ContextMenuPopupProps = {
	/** 메뉴를 띄울 화면 좌표. `null` 이면 닫혀 있다. `contextMenuPoint` 가 이벤트에서 뽑아 준다 */
	at: ContextMenuPoint | null;

	/** 닫힐 때 부른다. `at` 을 `null` 로 되돌린다 */
	onClose: () => void;

	/** 메뉴가 화면에서 사라지고 포커스가 돌아간 뒤에 부른다. 고른 일이 창을 열거나 다른 곳에 포커스를 주면 여기서 한다 */
	onAfterClose?: () => void;

	/** `MenuItem` / `MenuSection` / `MenuSeparator` */
	children: ReactNode;

	/** 메뉴의 접근명. 무엇의 메뉴인지 적는다: 고른 줄의 이름 */
	label?: string;

	/** 배치. 화면 끝에서는 저절로 뒤집힌다 */
	placement?: "bottom start" | "bottom end" | "top start" | "top end";

	/** 좌표와의 거리(px) */
	offset?: number;

	/**
	 * 닫힐 때 메뉴를 연 자리가 없으면 포커스가 갈 곳. 메뉴로 그 줄을 지우는 화면이면 목록이나 화면 제목을 준다.
	 *
	 * 닫힌 뒤에 목록을 다시 읽어 줄이 사라지는 화면에서는 앱이 옮긴다. 닫힐 때는 아직 그 자리가 있다.
	 */
	fallbackFocusRef?: RefObject<HTMLElement | null>;

	/** 패널 className */
	className?: string;
};

const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex]";

/**
 * 열린 채 다른 곳을 오른쪽으로 누르면 닫고, 그 자리의 메뉴를 연다. 트리에서 줄을 옮겨 가며 누르는 일이 잦다.
 *
 * react-aria 는 바깥의 오른쪽 클릭으로 닫지 않고, 누른 것도 화면을 덮은 막이라 브라우저의 메뉴가 뜬다. 막이 걷힌 뒤 그 자리에
 * 같은 이벤트를 다시 보낸다.
 */
const useRightClickElsewhere = (panel: RefObject<HTMLElement | null>, isOpen: boolean, onClose: () => void) => {
	const close = useRef(onClose);
	useEffect(() => {
		close.current = onClose;
	});

	useEffect(() => {
		if (!isOpen) return;
		const onContextMenu = (event: MouseEvent) => {
			event.preventDefault();
			event.stopPropagation();
			if (panel.current?.contains(event.target as Node)) return;

			close.current();
			const { clientX, clientY } = event;
			afterFocusReturn(() => {
				const target = document.elementFromPoint(clientX, clientY);
				// 막을 누른 것이라 그 줄은 포커스를 받은 적이 없다. 안 주면 새 메뉴를 닫을 때 앞의 줄로 돌아간다.
				target?.closest<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
				target?.dispatchEvent(
					new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX, clientY }),
				);
			});
		};
		document.addEventListener("contextmenu", onContextMenu, true);
		return () => document.removeEventListener("contextmenu", onContextMenu, true);
	}, [isOpen, panel]);
};

type ContextMenuBodyProps = { label: string; onClose: () => void; children: ReactNode };

/** 상자가 열릴 때만 그려진다. */
const ContextMenuBody = ({ label, onClose, children }: ContextMenuBodyProps) => {
	const menu = useRef<HTMLDivElement>(null);
	useTabCloses(menu, onClose);
	// 마우스로 열었으면 `Menu` 처럼 아무 항목도 칠하지 않는다. 화살표를 누르면 첫 항목으로 간다.
	const { isFocusVisible } = useFocusVisible();
	const [isByPointer] = useState(!isFocusVisible);
	useEffect(() => {
		if (isByPointer) return;
		// 낭독기로 열면 react-aria 가 항목에 줄 포커스를 미루고, 그 사이 상자가 먼저 가져간다.
		const frame = afterFocusReturn(() => {
			const active = document.activeElement;
			if (active?.contains(menu.current)) menu.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
		});
		return () => cancelAnimationFrame(frame);
	}, [isByPointer]);
	return (
		<AriaMenu
			ref={menu}
			aria-label={label}
			autoFocus={isByPointer ? true : "first"}
			onClose={onClose}
			className={OVERLAY_LIST}
		>
			{children}
		</AriaMenu>
	);
};

/**
 * 화면의 좌표에 여는 메뉴. 줄이 많은 트리나 표에서 줄마다 감싸지 않고 하나만 둔다.
 *
 * 이미 단추가 있으면 `Menu`, 영역 하나를 통째로 감쌀 수 있으면 `ContextMenu` 가 낫다.
 *
 * @example
 * ```tsx
 * const [menu, setMenu] = useState<{ at: ContextMenuPoint; row: Row } | null>(null);
 * const open = (row: Row) => (event: MouseEvent | KeyboardEvent) => {
 *   const at = contextMenuPoint(event);
 *   if (at) setMenu({ at, row });
 * };
 *
 * <li tabIndex={0} onContextMenu={open(row)} onKeyDown={open(row)}>…</li>
 *
 * <ContextMenuPopup at={menu?.at ?? null} onClose={() => setMenu(null)} label={menu?.row.name}>
 *   <MenuItem onAction={() => menu && rename(menu.row)}>이름 바꾸기</MenuItem>
 * </ContextMenuPopup>
 * ```
 */
const ContextMenuPopup = ({
	at,
	onClose,
	onAfterClose,
	children,
	label: labelProp,
	placement = "bottom start",
	offset = 0,
	fallbackFocusRef,
	className,
}: ContextMenuPopupProps) => {
	const labels = useLabels();
	const label = labelProp ?? labels.contextMenu;
	const scope = useScopeAttributes();
	const anchorRef = useRef<HTMLSpanElement>(null);
	const panelRef = useRef<HTMLElement>(null);
	const isOpen = at !== null;
	useRightClickElsewhere(panelRef, isOpen, onClose);

	// 메뉴가 포커스를 가져가기 전에 본다.
	useLayoutEffect(() => {
		if (!isOpen) return;
		const opener = document.activeElement;
		return () => {
			afterFocusReturn(() => {
				// 연 자리가 있으면 그리로 돌아간다. 느린 기계에서는 아직 안 돌아왔을 수 있다.
				if (opener !== null && opener !== document.body && opener.isConnected) return;
				const active = document.activeElement;
				if (active === null || active === document.body) fallbackFocusRef?.current?.focus();
			});
		};
	}, [isOpen, fallbackFocusRef]);

	return (
		<>
			{/*
			 * 좌표 앵커. RAC `Popover` 는 `triggerRef` 의 `getBoundingClientRect()` 로 위치를 잡으므로, 좌표에 1px 요소를
			 * 두면 그것이 앵커가 된다. 메뉴가 열린 동안 화면 스크롤이 잠겨 어긋나지 않는다. `transform` 이 있는 조상 안에서는
			 * `fixed` 가 화면이 아니라 그 조상을 기준으로 삼으므로 `body` 에 둔다.
			 */}
			{at === null
				? null
				: createPortal(
						<span
							ref={anchorRef}
							aria-hidden="true"
							className="ui:pointer-events-none ui:fixed ui:size-px"
							style={{ left: at.x, top: at.y }}
						/>,
						document.body,
					)}

			<AriaPopover
				{...scope}
				ref={panelRef}
				triggerRef={anchorRef}
				isOpen={isOpen}
				onOpenChange={(next) => {
					if (!next) onClose();
				}}
				placement={placement}
				offset={offset}
				aria-label={label}
				className={twMerge(menuPanelCva(), className)}
			>
				<HideOutside />
				<AfterClose run={onAfterClose} />
				<ContextMenuBody label={label} onClose={onClose}>
					{children}
				</ContextMenuBody>
			</AriaPopover>
		</>
	);
};

export { ContextMenuPopup };
export type { ContextMenuPopupProps };
