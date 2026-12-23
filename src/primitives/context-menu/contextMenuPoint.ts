type ContextMenuPoint = {
	/** 화면 왼쪽에서의 거리(px) */
	x: number;

	/** 화면 위에서의 거리(px) */
	y: number;
};

/** React 이벤트와 네이티브 이벤트를 함께 받는다 */
type ContextMenuEvent = {
	type: string;
	currentTarget: EventTarget | null;
	clientX?: number;
	clientY?: number;
	key?: string;
	shiftKey?: boolean;
	preventDefault: () => void;
	stopPropagation: () => void;
};

/**
 * 메뉴를 여는 이벤트면 그 자리를, 아니면 `null` 을 준다. `ContextMenuPopup` 과 함께 쓴다.
 *
 * `onContextMenu` 와 `onKeyDown` 에 같은 함수를 건다. macOS 의 브라우저는 `Shift+F10` 을 `contextmenu` 로 바꿔 주지 않아서,
 * 오른쪽 클릭만 받으면 키보드로는 열 길이 없다. 연 이벤트는 바깥의 다른 메뉴가 또 열지 않게 여기서 멈춘다.
 *
 * @param row 키보드로 열 때 메뉴를 붙일 요소. 포커스는 트리에 있고 고른 줄이 따로 있으면(`aria-activedescendant`) 그 줄을 준다.
 *   안 주면 이벤트를 건 요소다.
 */
const contextMenuPoint = (event: ContextMenuEvent, row?: Element | null): ContextMenuPoint | null => {
	const isKey = event.type === "keydown";
	if (isKey ? !isContextMenuKey(event) : event.type !== "contextmenu") return null;

	event.preventDefault();
	event.stopPropagation();
	if (!isKey) return { x: event.clientX ?? 0, y: event.clientY ?? 0 };
	return pointInside(row ?? (event.currentTarget as Element | null));
};

/** `Shift+F10` 은 `code` 가 `"Unknown"` 으로 오는 브라우저가 있어 `key` 로 본다. */
const isContextMenuKey = ({ key, shiftKey }: { key?: string; shiftKey?: boolean }): boolean =>
	key === "ContextMenu" || (key === "F10" && shiftKey === true);

/** 커서가 없을 때의 자리. 요소의 왼쪽 아래 안쪽이고, 요소가 길어 화면 밖으로 나가면 화면 안으로 당긴다. */
const pointInside = (element: Element | null | undefined): ContextMenuPoint => {
	const rect = element?.getBoundingClientRect();
	const inside = (value: number, size: number) => Math.min(Math.max(value, 8), size - 8);
	return {
		x: inside((rect?.left ?? 0) + 8, window.innerWidth),
		y: inside((rect?.bottom ?? 0) - 8, window.innerHeight),
	};
};

export { contextMenuPoint, isContextMenuKey, pointInside };
export type { ContextMenuEvent, ContextMenuPoint };
