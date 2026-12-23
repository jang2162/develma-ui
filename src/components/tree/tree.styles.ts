import { cva } from "cva";

import type { CONTROL_SIZE, ICON_SIZE } from "../../constant.ts";
import { SMALL_ROW } from "../../primitives/list-item.styles.ts";

const TREE_SIZE_TOKENS: Record<CONTROL_SIZE, { row: string; icon: ICON_SIZE }> = {
	sm: { row: SMALL_ROW, icon: "control-sm" },
	md: { row: "ui:min-h-(--ui-h)", icon: "control" },
};

/** 펼침 단추 한 칸. 자식이 없는 줄도 같은 폭을 비워 글이 나란히 선다. */
const TREE_EXPANDER_SIZE = "ui:size-[calc(var(--ui-h-sm)_-_8px)]";

const treeCva = cva({ base: "ui:flex ui:w-full ui:flex-col ui:outline-none" });

/** 한 단마다 20px 들인다. `--tree-item-level` 은 react-aria 가 단다. */
const treeRowCva = cva({
	base: [
		// 칸의 `display: contents` 도 react-aria 가 인라인 `style` 로 준다. 서버가 그린 HTML 에서는 엄격한 CSP 가 막는다.
		"ui:[&>[role=gridcell]]:contents",
		"ui:flex ui:cursor-pointer ui:items-center ui:gap-1.5 ui:rounded-sm ui:py-1 ui:pe-(--ui-px) ui:text-base ui:text-fg",
		"ui:ps-[calc(4px_+_(var(--tree-item-level)_-_1)*20px)]",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg ui:isdisabled:overlay-none",
	],
});

const treeEmptyCva = cva({ base: "ui:px-(--ui-px) ui:py-6 ui:text-center ui:text-base ui:text-muted" });

const treeChevronCva = cva({
	base: "ui:transition-[rotate] ui:duration-[var(--ui-motion-disclosure)]",
	variants: { isExpanded: { true: "ui:rotate-180", false: "" } },
	defaultVariants: { isExpanded: false },
});

export { TREE_EXPANDER_SIZE, TREE_SIZE_TOKENS, treeChevronCva, treeCva, treeEmptyCva, treeRowCva };
