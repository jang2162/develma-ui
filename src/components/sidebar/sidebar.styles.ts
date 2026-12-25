import { cva } from "cva";

import { LIST_RESET } from "../../primitives/list-reset.styles.ts";

/** 접은 폭은 줄 하나(정사각)와 바깥 여백 8 × 2, 테두리 1 이다. */
const sidebarShellCva = cva({
	base: [
		"ui:bg-sunken ui:text-fg ui:border-border ui:flex ui:h-full ui:flex-col ui:overflow-hidden ui:border-e",
		"ui:transition-[width] ui:duration-[var(--ui-motion-sidebar)]",
	],
	variants: {
		collapsed: { true: "ui:w-[calc(var(--ui-h)_+_17px)]", false: "ui:w-64" },
	},
	defaultVariants: { collapsed: false },
});

/** 접어도 높이가 그대로여야 아래 목록이 안 움직인다. 펼치면 메뉴의 아이콘과 같은 자리에서 시작한다(목록의 8px + 항목의 여백). */
const sidebarHeaderCva = cva({
	base: "ui:flex ui:h-[calc(var(--ui-h)_+_20px)] ui:shrink-0 ui:items-center ui:overflow-hidden",
	variants: { collapsed: { true: "ui:px-2", false: "ui:ps-[calc(8px_+_var(--ui-px))] ui:pe-2" } },
	defaultVariants: { collapsed: false },
});

const sidebarFooterCva = cva({
	base: "ui:border-border ui:flex ui:shrink-0 ui:flex-col ui:overflow-hidden ui:border-t ui:p-2",
});

const sidebarNavCva = cva({ base: "ui:min-h-0 ui:flex-1 ui:overflow-y-auto ui:p-2" });

const sidebarListCva = cva({ base: ["ui:flex ui:flex-col ui:gap-0.5", LIST_RESET] });

const sidebarSectionLabelCva = cva({
	base: "ui:px-(--ui-px) ui:pt-3 ui:pb-1 ui:text-sub ui:font-semibold ui:text-muted",
});

/** 한 단은 아이콘과 그 옆 간격만큼이다. 네 단보다 깊으면 더 들이지 않는다. */
const LEVEL_INDENT = [
	"ui:ps-(--ui-px)",
	"ui:ps-[calc(var(--ui-px)_+_var(--ui-icon)_+_8px)]",
	"ui:ps-[calc(var(--ui-px)_+_(var(--ui-icon)_+_8px)*2)]",
	"ui:ps-[calc(var(--ui-px)_+_(var(--ui-icon)_+_8px)*3)]",
] as const;

const indentFor = (level: number): string => LEVEL_INDENT[Math.min(Math.max(level, 0), LEVEL_INDENT.length - 1)];

/** 항목과 묶음 머리가 함께 쓰는 줄. 고른 모양은 `selected.styles.ts` 가 정한다. */
const sidebarRowCva = cva({
	base: [
		"ui:relative ui:flex ui:min-h-(--ui-h) ui:w-full ui:cursor-pointer ui:items-center ui:gap-2 ui:rounded-sm ui:py-1 ui:text-start ui:text-base",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg ui:isdisabled:overlay-none",
	],
	variants: { collapsed: { true: "ui:justify-center ui:px-0", false: "ui:pe-(--ui-px)" } },
	defaultVariants: { collapsed: false },
});

/** 펼친 묶음 안에 지금 화면이 있다는 표시. 바탕까지 칠하면 고른 것이 둘로 보인다. */
const SIDEBAR_ACTIVE_GROUP = "ui:font-semibold ui:text-accent-text";

const sidebarGlyphCva = cva({
	base: "ui:flex ui:min-w-(--ui-icon) ui:shrink-0 ui:items-center ui:justify-center",
});

const sidebarPanelCva = cva({
	base: "ui:h-[var(--disclosure-panel-height)] ui:overflow-hidden ui:transition-[height] ui:duration-[var(--ui-motion-disclosure)]",
});

export {
	indentFor,
	LEVEL_INDENT,
	SIDEBAR_ACTIVE_GROUP,
	sidebarFooterCva,
	sidebarGlyphCva,
	sidebarHeaderCva,
	sidebarListCva,
	sidebarNavCva,
	sidebarPanelCva,
	sidebarRowCva,
	sidebarSectionLabelCva,
	sidebarShellCva,
};
