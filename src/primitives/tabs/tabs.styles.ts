import { cva } from "cva";

import { HOVER_ITEM, SELECTED_STATE } from "../selected.styles.ts";

type TABS_VARIANT = "underline" | "pill";
type TABS_ORIENTATION = "horizontal" | "vertical";

/** Tabs 루트 — TabList/TabPanel 배치 방향. horizontal: 세로로 쌓임(TabList 위/TabPanel 아래). vertical: 가로로 나란히(TabList 좌/TabPanel 우). */
const tabsRootCva = cva({
	base: "ui:flex",
	variants: {
		orientation: {
			horizontal: "ui:flex-col ui:gap-(--ui-gap)",
			vertical: "ui:flex-row ui:items-start ui:gap-(--ui-gap)",
		},
	},
	defaultVariants: { orientation: "horizontal" },
});

/** TabList 컨테이너 — underline 은 기준선(border)을 깐다, pill 은 기준선 없이 gap 만. */
const tabListCva = cva({
	base: "ui:flex ui:gap-1 ui:border-border",
	variants: {
		orientation: {
			horizontal: "ui:flex-row ui:items-center",
			vertical: "ui:flex-col ui:items-stretch",
		},
		variant: { underline: "", pill: "ui:flex-wrap" },
	},
	compoundVariants: [
		{ variant: "underline", orientation: "horizontal", className: "ui:border-b" },
		{ variant: "underline", orientation: "vertical", className: "ui:border-r" },
	],
	defaultVariants: { orientation: "horizontal", variant: "underline" },
});

/**
 * 개별 Tab. `pill` 의 고른 모양은 `selected.styles.ts` 다.
 *
 * `underline` 은 바탕 없이 글자색과 밑줄로만 나타낸다 (고른 항목 규칙의 예외). 색만으로 구별되지 않게
 * 밑줄을 빼지 않는다.
 */
/** 고름은 속성(`data-selected`, `aria-selected`, `aria-current`)으로 안다. 순수 CSS 판도 이 줄을 쓴다. */
const tabCva = cva({
	base: [
		"ui:inline-flex ui:cursor-pointer ui:items-center ui:justify-center ui:gap-1.5 ui:px-(--ui-px) ui:whitespace-nowrap ui:text-fg",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		HOVER_ITEM,
		"ui:isdisabled:pointer-events-none ui:isdisabled:text-disabled-fg",
	],
	variants: {
		size: { sm: "ui:h-(--ui-h-sm) ui:text-sub", md: "ui:h-(--ui-h) ui:text-base" },
		// 밑줄형은 바탕을 칠하지 않는다. 색만으로 구별되지 않게 밑줄과 굵기가 함께 바뀐다.
		variant: {
			underline: [
				"ui:border-transparent ui:forced-colors:border-[Canvas]",
				"ui:isselected:border-accent-text ui:isselected:font-semibold ui:isselected:text-accent-text ui:isselected:overlay-none ui:forced-colors:isselected:border-[Highlight]",
				"ui:isselected:isdisabled:border-disabled-fg",
			],
			pill: ["ui:rounded-full", SELECTED_STATE],
		},
		orientation: { horizontal: "", vertical: "" },
	},
	compoundVariants: [
		{ variant: "underline", orientation: "horizontal", className: "ui:-mb-px ui:border-b-2" },
		{ variant: "underline", orientation: "vertical", className: "ui:-mr-px ui:border-r-2" },
	],
	defaultVariants: { size: "md", variant: "underline", orientation: "horizontal" },
});

export { tabCva, tabListCva, tabsRootCva };
export type { TABS_ORIENTATION, TABS_VARIANT };
