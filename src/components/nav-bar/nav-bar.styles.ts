import { cva } from "cva";

import { LIST_RESET } from "../../primitives/list-reset.styles.ts";

/** 좁으면 항목이 다음 줄로 내려간다. */
const NAV_BAR_LIST = `${LIST_RESET} ui:flex ui:flex-wrap ui:items-center ui:gap-1`;

/** 항목이 화면보다 길 때만 글이 줄바꿈되고, 그때 높이가 늘어난다. 고른 모양은 `selected.styles.ts` 다. */
const navBarItemCva = cva({
	base: [
		"ui:inline-flex ui:max-w-full ui:cursor-pointer ui:items-center ui:gap-2 ui:rounded ui:px-(--ui-px) ui:text-fg",
		"ui:outline-0 ui:focusvisible:focus-ring",
	],
	variants: {
		size: { sm: "ui:min-h-(--ui-h-sm) ui:text-sub", md: "ui:min-h-(--ui-h) ui:text-base" },
	},
});

export { NAV_BAR_LIST, navBarItemCva };
