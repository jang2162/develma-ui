import { cva } from "cva";

import { OVERFLOW_ENDS } from "../../overflow-ends.ts";

/**
 * 탭 띠. 넘치면 가로로 민다. 막대는 띠 높이가 막대만큼 늘었다 줄었다 해서 숨기고, 더 있는 쪽의 끝을 흐린다.
 *
 * 밑줄은 테두리가 아니라 바탕으로 깐다. 넘침을 자르는 상자에서는 안의 탭이 테두리 위로 나올 수 없어 고른 탭의 밑줄과 두 겹이 된다.
 */
const DOC_TAB_LIST = [
	"ui:relative ui:flex ui:min-w-0 ui:overflow-x-auto ui:overflow-y-hidden",
	OVERFLOW_ENDS,
	"ui:bg-[linear-gradient(var(--ui-border)_0_0)] ui:bg-[position:0_100%] ui:bg-[size:100%_1px] ui:bg-no-repeat",
	"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
].join(" ");

/**
 * 탭과 닫기 단추를 함께 담는 칸. 고른 모양은 밑줄형 `Tabs` 와 같다.
 *
 * 올림을 탭이 아니라 여기 그린다. 단추 위로 옮겨 가도 칸 전체가 그대로 올라와 있다.
 */
const docTabCva = cva({
	base: [
		"ui:relative ui:flex ui:max-w-[16em] ui:shrink-0 ui:border-b-2 ui:border-transparent ui:text-fg ui:hovered:overlay-hover",
		"ui:isselected:border-accent-text ui:isselected:font-semibold ui:isselected:text-accent-text ui:isselected:overlay-none",
		"ui:forced-colors:border-[Canvas] ui:forced-colors:isselected:border-[Highlight]",
	],
	variants: {
		size: { sm: "ui:h-(--ui-h-sm) ui:text-sub", md: "ui:h-(--ui-h) ui:text-base" },
		dragging: { true: "ui:text-muted", false: "" },
		/** 끌려 가는 탭. 다른 탭 위로 지나가므로 바탕이 비치면 안 된다. */
		held: { true: "ui:z-10 ui:bg-popover ui:outline-1 ui:-outline-offset-1 ui:outline-control", false: "" },
	},
	defaultVariants: { size: "md", dragging: false, held: false },
});

/** `role="tab"`. 오른쪽을 비워 두고 그 위에 닫기 단추를 겹친다. 그래야 이름의 옆자리를 눌러도 탭이 골라진다. */
const docTabLabelCva = cva({
	base: [
		"ui:flex ui:min-w-0 ui:grow ui:cursor-pointer ui:items-center ui:gap-1.5 ui:ps-(--ui-px) ui:whitespace-nowrap",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	],
	variants: {
		size: {
			sm: "ui:pe-[calc(var(--ui-h-sm)_-_2px)]",
			md: "ui:pe-[calc(var(--ui-h)_-_2px)]",
		},
	},
	defaultVariants: { size: "md" },
});

const DOC_TAB_CLOSE = "ui:absolute ui:inset-y-0 ui:end-1 ui:my-auto";

/** 줄어드는 이름. 고르면 굵어져도 폭이 그대로이게 굵은 글자를 보이지 않게 겹친다(`SteadyText` 는 말줄임이 안 된다). */
const DOC_TAB_NAME =
	"ui:block ui:min-w-0 ui:truncate ui:after:invisible ui:after:block ui:after:h-0 ui:after:overflow-hidden ui:after:font-semibold ui:after:content-[attr(data-text)/'']";

const DOC_TAB_UNSAVED = "ui:size-1.5 ui:shrink-0 ui:rounded-full ui:bg-current ui:forced-colors:bg-[CanvasText]";

/** 놓일 자리. 칸 안에 겹쳐 그려 끄는 동안 띠가 흔들리지 않는다. */
const docTabDropCva = cva({
	base: "ui:pointer-events-none ui:absolute ui:inset-y-0 ui:z-10 ui:w-0.5 ui:outline-0",
	variants: {
		edge: { before: "ui:start-0", after: "ui:end-0" },
		active: { true: "ui:bg-focus ui:forced-colors:bg-[Highlight]", false: "" },
	},
});

/** 탭이 하나도 없는 띠의 놓일 자리 */
const DOC_TAB_LANDING = "ui:pointer-events-none ui:h-(--ui-h) ui:w-0.5 ui:bg-focus ui:forced-colors:bg-[Highlight]";

export {
	DOC_TAB_CLOSE,
	DOC_TAB_LANDING,
	DOC_TAB_LIST,
	DOC_TAB_NAME,
	DOC_TAB_UNSAVED,
	docTabCva,
	docTabDropCva,
	docTabLabelCva,
};
