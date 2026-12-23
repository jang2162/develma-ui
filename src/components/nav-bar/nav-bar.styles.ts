import { cva } from "cva";

import { LIST_RESET } from "../../primitives/list-reset.styles.ts";

/**
 * 좁은 `AppHeader` 안에서 항목이 넷 이상이면 메뉴가 한 줄을 통째로 쓴다. 셋까지는 로고 옆에 들어가는 일이 많아 그대로 둔다.
 *
 * 화면에서는 오른쪽 자리보다 아래에 놓이지만 문서의 순서는 그대로다. Tab 은 로고, 메뉴, 오른쪽 자리로 간다.
 */
const NAV_BAR = [
	"ui:min-w-0",
	"ui:@max-[640px]/app-header:has-[li:nth-child(4)]:order-1 ui:@max-[640px]/app-header:has-[li:nth-child(4)]:basis-full",
].join(" ");

/**
 * 좁으면 항목이 다음 줄로 내려간다. 좁은 `AppHeader` 안에서 넷 이상이면 줄을 늘리지 않고 가로로 민다.
 *
 * 넘친 쪽의 끝을 흐려 더 있다고 알린다. 포커스 링이 잘리지 않게 둘레에 3px 를 두고 그만큼 바깥으로 뺀다.
 */
const NAV_BAR_LIST = [
	LIST_RESET,
	"ui:flex ui:flex-wrap ui:items-center ui:gap-1",
	"ui:@max-[640px]/app-header:has-[>li:nth-child(4)]:-m-[3px] ui:@max-[640px]/app-header:has-[>li:nth-child(4)]:flex-nowrap",
	"ui:@max-[640px]/app-header:has-[>li:nth-child(4)]:overflow-x-auto ui:@max-[640px]/app-header:has-[>li:nth-child(4)]:p-[3px]",
	"ui:scroll-px-8 ui:[scrollbar-width:none]",
	"ui:data-[more=end]:mask-r-from-[calc(100%_-_32px)] ui:data-[more=start]:mask-l-from-[calc(100%_-_32px)]",
	"ui:data-[more=both]:mask-x-from-[calc(100%_-_32px)]",
].join(" ");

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

export { NAV_BAR, NAV_BAR_LIST, navBarItemCva };
