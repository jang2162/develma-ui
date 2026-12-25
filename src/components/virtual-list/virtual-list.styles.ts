import { cva } from "cva";

import { SMALL_ROW } from "../../primitives/list-item.styles.ts";
import { HOVER_ITEM, SELECTED_STATE } from "../../primitives/selected.styles.ts";

/** 안의 줄은 자리를 절대 좌표로 잡는다. 여백을 주면 그만큼 어긋난다. */
const VIRTUAL_LIST =
	"ui:relative ui:min-h-0 ui:overflow-auto ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2";

/** 줄. 높이와 고른 모양은 `ListItem` 과 같다. */
const virtualRowCva = cva({
	base: [
		"ui:flex ui:min-w-0 ui:items-center ui:gap-2 ui:rounded-sm ui:px-(--ui-px) ui:text-base ui:text-fg",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		HOVER_ITEM,
		SELECTED_STATE,
	],
	variants: {
		size: { sm: SMALL_ROW, md: "ui:min-h-(--ui-h) ui:py-1" },
		interactive: { true: "ui:cursor-pointer", false: "" },
		// 구역의 첫 줄로 올라가면 그 위의 머리까지 보인다.
		sectioned: { true: "ui:scroll-mt-(--ui-h-sm)", false: "" },
	},
	defaultVariants: { size: "md", interactive: false, sectioned: false },
});

/** 구역의 머리. 글은 메뉴의 묶음 이름과 같고, 높이는 작은 줄이다. */
const VIRTUAL_HEADING = "ui:flex ui:min-h-(--ui-h-sm) ui:items-end ui:px-(--ui-px) ui:pb-1 ui:text-sub ui:text-muted";

export { VIRTUAL_HEADING, VIRTUAL_LIST, virtualRowCva };
