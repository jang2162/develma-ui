import { cva } from "cva";

import { HOVER_ITEM, SELECTED_STATE } from "../selected.styles.ts";

/**
 * 바깥 테두리 하나. 칸은 선으로 나눈다. 높이는 테두리까지 포함해 단추와 같다.
 *
 * `w-fit` 이 없으면 `Field` 처럼 세로로 쌓는 자리에서 끝까지 늘어나 빈 칸이 생긴다.
 */
const segmentedTrackCva = cva({
	base: "ui:inline-flex ui:w-fit ui:max-w-full ui:overflow-hidden ui:rounded ui:border ui:border-control ui:bg-card ui:isdisabled:border-disabled-bg",

	variants: {
		orientation: { horizontal: "ui:flex-row", vertical: "ui:flex-col" },
		equalWidth: { true: "ui:[&>*]:flex-1", false: "" },
		size: { sm: "", md: "" },
	},

	compoundVariants: [
		{ orientation: "horizontal", size: "md", className: "ui:h-(--ui-h)" },
		{ orientation: "horizontal", size: "sm", className: "ui:h-(--ui-h-sm)" },
	],

	defaultVariants: { orientation: "horizontal", equalWidth: false, size: "md" },
});

/** 칸. 바깥이 넘치는 것을 자르므로 포커스 링은 안쪽에 그린다. */
const segmentCva = cva({
	base: [
		"ui:inline-flex ui:cursor-pointer ui:items-center ui:justify-center ui:gap-1.5 ui:border-border ui:px-(--ui-px) ui:whitespace-nowrap",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		"ui:text-fg",
		HOVER_ITEM,
		SELECTED_STATE,
		"ui:isdisabled:text-disabled-fg ui:isdisabled:cursor-default ui:isdisabled:overlay-none ui:isselected:isdisabled:bg-disabled-bg",
	],

	variants: {
		orientation: { horizontal: "ui:not-first:border-l", vertical: "ui:not-first:border-t" },
		size: { sm: "ui:text-sub", md: "ui:text-base" },
	},

	compoundVariants: [
		{ orientation: "vertical", size: "md", className: "ui:min-h-(--ui-h)" },
		{ orientation: "vertical", size: "sm", className: "ui:min-h-(--ui-h-sm)" },
	],

	defaultVariants: { orientation: "horizontal", size: "md" },
});

export { segmentCva, segmentedTrackCva };
