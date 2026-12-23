import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import { Menu as AriaMenu, Popover as AriaPopover } from "react-aria-components";

import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { menuPanelCva } from "../menu/menu.styles.ts";
import type { ContextMenuPoint } from "./contextMenuPoint.ts";

type ContextMenuPopupProps = {
	/** 메뉴를 띄울 화면 좌표. `null` 이면 닫혀 있다. `contextMenuPoint` 가 이벤트에서 뽑아 준다 */
	at: ContextMenuPoint | null;

	/** 닫힐 때 부른다. `at` 을 `null` 로 되돌린다 */
	onClose: () => void;

	/** `MenuItem` / `MenuSection` / `MenuSeparator` */
	children: ReactNode;

	/** 메뉴의 접근명. 무엇의 메뉴인지 적는다: 고른 줄의 이름 */
	label?: string;

	/** 배치. 화면 끝에서는 저절로 뒤집힌다 */
	placement?: "bottom start" | "bottom end" | "top start" | "top end";

	/** 좌표와의 거리(px) */
	offset?: number;

	/** 패널 className */
	className?: string;
};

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
			// 닫힌 메뉴는 다음 그림에서 포커스를 되돌린다. 그 뒤에 열어야 새 메뉴의 포커스를 빼앗지 않는다.
			requestAnimationFrame(() =>
				requestAnimationFrame(() =>
					document
						.elementFromPoint(clientX, clientY)
						?.dispatchEvent(
							new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2, clientX, clientY }),
						),
				),
			);
		};
		document.addEventListener("contextmenu", onContextMenu, true);
		return () => document.removeEventListener("contextmenu", onContextMenu, true);
	}, [isOpen, panel]);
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
 *   <MenuItem onAction={() => rename(menu.row)}>이름 바꾸기</MenuItem>
 * </ContextMenuPopup>
 * ```
 */
const ContextMenuPopup = ({
	at,
	onClose,
	children,
	label = "컨텍스트 메뉴",
	placement = "bottom start",
	offset = 0,
	className,
}: ContextMenuPopupProps) => {
	const scope = useScopeAttributes();
	const anchorRef = useRef<HTMLSpanElement>(null);
	const panelRef = useRef<HTMLElement>(null);
	useRightClickElsewhere(panelRef, at !== null, onClose);

	return (
		<>
			{/*
			 * 좌표 앵커. RAC `Popover` 는 `triggerRef` 의 `getBoundingClientRect()` 로 위치를 잡으므로, 좌표에 1px 요소를
			 * 두면 그것이 앵커가 된다. 메뉴가 열린 동안 화면 스크롤이 잠겨 어긋나지 않는다.
			 */}
			<span
				ref={anchorRef}
				aria-hidden="true"
				className="ui:pointer-events-none ui:fixed ui:size-px"
				style={{ left: at?.x ?? 0, top: at?.y ?? 0 }}
			/>

			<AriaPopover
				{...scope}
				ref={panelRef}
				triggerRef={anchorRef}
				isOpen={at !== null}
				onOpenChange={(isOpen) => {
					if (!isOpen) onClose();
				}}
				placement={placement}
				offset={offset}
				aria-label={label}
				className={twMerge(menuPanelCva(), className)}
			>
				<AriaMenu aria-label={label} autoFocus="first" onClose={onClose} className="ui:outline-none">
					{children}
				</AriaMenu>
			</AriaPopover>
		</>
	);
};

export { ContextMenuPopup };
export type { ContextMenuPopupProps };
