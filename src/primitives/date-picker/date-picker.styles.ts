import { cva } from "cva";

import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

const fieldCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:w-full ui:justify-between ui:gap-1 ui:ps-(--ui-px) ui:pe-1",
		"ui:not-data-[invalid]:focuswithin:border-focus ui:has-[[role=spinbutton]:focus-visible]:focus-ring",
	],
	variants: { size: INPUT_SHELL_SIZE, shape: INPUT_SHELL_SHAPE },
});

/** 고쳐 쓰는 칸(년, 월, 일). 포커스가 간 칸은 고른 항목과 같은 색이다. */
const segmentCva = cva({
	base: [
		"ui:whitespace-nowrap ui:rounded-sm ui:px-0.5 ui:tabular-nums ui:outline-none ui:data-[type=literal]:px-0 ui:data-[type=literal]:text-muted ui:data-[placeholder]:text-muted",
		"ui:focused:bg-accent-soft ui:focused:text-accent-text ui:forced-colors:focused:bg-[Highlight] ui:forced-colors:focused:text-[HighlightText] ui:forced-colors:focused:forced-color-adjust-none",
		"ui:isdisabled:text-disabled-fg",
	],
});

/** 날짜 한 칸. 오늘은 테두리, 고른 날은 고른 항목의 모양이다. */
const cellCva = cva({
	base: [
		"ui:flex ui:size-(--ui-h-sm) ui:cursor-pointer ui:items-center ui:justify-center ui:rounded ui:border ui:border-transparent ui:text-base ui:tabular-nums",
		"ui:outline-0 ui:focusvisible:focus-ring",
		"ui:hovered:overlay-hover ui:pressed:overlay-press",
		"ui:data-[today]:border-control",
		"ui:isselected:bg-accent-soft ui:isselected:text-accent-text ui:isselected:font-semibold ui:isselected:overlay-none ui:forced-colors:isselected:bg-[Highlight] ui:forced-colors:isselected:text-[HighlightText] ui:forced-colors:isselected:forced-color-adjust-none",
		"ui:data-[outside-month]:text-disabled-fg",
		"ui:data-[unavailable]:cursor-default ui:data-[unavailable]:text-disabled-fg ui:data-[unavailable]:line-through ui:data-[unavailable]:overlay-none",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg ui:isdisabled:overlay-none",
	],
});

const iconButtonCva = cva({
	base: [
		"ui:inline-flex ui:size-(--ui-h-sm) ui:shrink-0 ui:cursor-pointer ui:items-center ui:justify-center ui:rounded ui:text-muted",
		"ui:hovered:overlay-hover ui:pressed:overlay-press ui:outline-0 ui:focusvisible:focus-ring",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg ui:isdisabled:overlay-none",
	],
});

/** 요일 머리. 칸과 폭이 같아야 줄이 맞는다. */
const weekdayCva = cva({
	base: "ui:size-(--ui-h-sm) ui:text-center ui:align-middle ui:text-sub ui:font-normal ui:text-muted",
});

export { cellCva, fieldCva, iconButtonCva, segmentCva, weekdayCva };
