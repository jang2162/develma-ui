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

/** 줄 끝의 표시 */
const SIDEBAR_END = "ui:relative ui:ms-auto ui:flex ui:shrink-0 ui:items-center ui:gap-1.5 ui:ps-1";

const SIDEBAR_ITEM_ROOT = "ui:group/sidebar-item ui:relative ui:rounded-sm";

/** 메뉴 단추가 설 자리를 비워 둔다. 올릴 때마다 표시가 비켜나면 눈이 따라간다. */
const SIDEBAR_MENU_ROOM = "ui:pe-[calc(var(--ui-h-sm)_+_8px)]";

/** 메뉴 단추는 줄 위에 겹친 형제라, 그리로 가면 줄 자신은 올린 것이 아니게 된다. 바깥 줄을 보아 깜빡이지 않게 한다. */
const SIDEBAR_MENU_HOVER = "ui:group-hover/sidebar-item:overlay-hover";

const SIDEBAR_MENU =
	"ui:absolute ui:inset-y-0 ui:end-0.5 ui:flex ui:items-center ui:opacity-0 ui:group-hover/sidebar-item:opacity-100 ui:has-focus-visible:opacity-100 ui:has-aria-expanded:opacity-100 ui:pointer-coarse:opacity-100";

const sidebarPanelCva = cva({
	base: "ui:h-[var(--disclosure-panel-height)] ui:overflow-hidden ui:transition-[height] ui:duration-[var(--ui-motion-disclosure)]",
});

export {
	indentFor,
	LEVEL_INDENT,
	SIDEBAR_ACTIVE_GROUP,
	SIDEBAR_END,
	SIDEBAR_ITEM_ROOT,
	SIDEBAR_MENU,
	SIDEBAR_MENU_HOVER,
	SIDEBAR_MENU_ROOM,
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
