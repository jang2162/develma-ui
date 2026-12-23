import { SELECTED_STATE } from "./selected.styles.ts";

/**
 * 메뉴와 선택 목록의 항목 — `Menu`, `Select`, `Combobox`, `CommandPalette` 가 함께 쓴다.
 *
 * react-aria 는 마우스가 올라간 항목에도 포커스를 옮긴다. 그래서 `focused` 하나가 올림과 키보드 위치를 다 나른다.
 * 키보드로 왔을 때는 안쪽 링을 더한다. 이미 고른 항목에는 올림을 겹치지 않으므로 링이 없으면 위치를 모른다.
 */
const LIST_ITEM_BASE = [
	"ui:flex ui:min-h-(--ui-h-sm) ui:cursor-pointer ui:items-center ui:gap-2 ui:rounded-sm ui:px-(--ui-px) ui:text-base",
	// 위아래 4px. 촘촘에서는 한 줄이 높이를 넘지 않을 만큼만 준다.
	"ui:py-[min(4px,calc((var(--ui-h-sm)_-_1.5em)/2))]",
	"ui:focused:overlay-hover ui:pressed:overlay-press",
	"ui:focusvisible:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	"ui:isdisabled:text-disabled-fg ui:isdisabled:cursor-default ui:isdisabled:overlay-none",
].join(" ");

/** 고를 수 있는 목록의 항목. 고른 모양은 `selected.styles.ts` 와 같고 상태로 켠다. */
const SELECTABLE_ITEM = [LIST_ITEM_BASE, "ui:justify-between ui:text-fg", SELECTED_STATE].join(" ");

/** 작은 줄. 위아래 4px 를 다 주면 촘촘에서 글이 줄 높이를 넘어서 늘어난다. */
const SMALL_ROW = "ui:min-h-(--ui-h-sm) ui:py-[min(4px,calc((var(--ui-h-sm)_-_1.5em)/2))]";

export { LIST_ITEM_BASE, SELECTABLE_ITEM, SMALL_ROW };
