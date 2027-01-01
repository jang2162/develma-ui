import { cva } from "cva";

import { OVERFLOW_ENDS } from "../../overflow-ends.ts";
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

/**
 * TabList 컨테이너. `underline` 은 기준선을 깔고, `pill` 은 좁으면 다음 줄로 내려간다.
 *
 * 가로 `underline` 은 좁으면 안에서 민다. 구르는 상자는 테두리 밖으로 나간 것을 자르므로, 고른 탭의 밑줄이 기준선을 덮게 기준선을
 * 테두리가 아니라 안쪽 그림자로 그린다. 위로 조금 나오는 배지는 안쪽 여백 4px 에 담고, 같은 만큼 당겨 자리는 그대로다. 그림자는 고대비 모드에서 사라져 그때만 테두리를 쓴다.
 */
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
		{
			variant: "underline",
			orientation: "horizontal",
			className: [
				"ui:-mt-1 ui:overflow-x-auto ui:overflow-y-hidden ui:pt-1 ui:shadow-[inset_0_-1px_0_var(--ui-border)] ui:forced-colors:border-b",
				OVERFLOW_ENDS,
			],
		},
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
/** 고름은 속성(`data-selected`, `aria-selected`, `aria-current`)으로 안다. */
const tabCva = cva({
	base: [
		"ui:relative ui:inline-flex ui:cursor-pointer ui:items-center ui:justify-center ui:gap-1.5 ui:px-(--ui-px) ui:whitespace-nowrap ui:text-fg",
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
		{ variant: "underline", orientation: "horizontal", className: "ui:shrink-0 ui:border-b-2" },
		{ variant: "underline", orientation: "vertical", className: "ui:-mr-px ui:border-r-2" },
	],
	defaultVariants: { size: "md", variant: "underline", orientation: "horizontal" },
});

export { tabCva, tabListCva, tabsRootCva };
export type { TABS_ORIENTATION, TABS_VARIANT };
