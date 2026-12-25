import { cva } from "cva";

import { INPUT_SHELL_BASE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

/** 태그 하나가 칸의 높이를 바꾸지 않을 만큼의 여백. 촘촘의 작은 칸에는 태그가 꽉 차 여백이 없다. */
const GAP = {
	sm: "ui:[--_ui-tag-gap:max(0px,calc((var(--ui-h-sm)_-_var(--_ui-chip-h))/2_-_1px))]",
	md: "ui:[--_ui-tag-gap:max(0px,calc((var(--ui-h)_-_var(--_ui-chip-h))/2_-_1px))]",
};

/** 껍데기는 글 입력과 같고, 태그와 입력칸이 한 줄로 흐르다 다음 줄로 내려간다. 포커스는 안쪽 `input` 이 받는다. */
const tagInputCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:relative ui:w-full ui:flex-wrap ui:gap-1 ui:rounded ui:p-(--_ui-tag-gap)",
		"ui:not-data-[invalid]:has-[input:focus]:border-focus ui:has-[input:focus]:focus-ring",
	],
	variants: {
		size: { sm: [INPUT_SHELL_SIZE.sm, GAP.sm], md: [INPUT_SHELL_SIZE.md, GAP.md] },
		disabled: { true: "", false: "ui:cursor-text" },
	},
});

/** 글은 다른 입력과 같은 자리에서 시작한다. */
const TAG_TEXT =
	"ui:h-(--_ui-chip-h) ui:min-w-16 ui:flex-1 ui:ps-[calc(var(--ui-px)_-_var(--_ui-tag-gap))] ui:[font-family:inherit] ui:outline-none";

/** 태그마다 입력칸과 같은 흐름에 놓이게 목록은 상자를 만들지 않는다. */
const TAG_FLOW = "ui:contents";

/** `Chip` 의 × 와 같은 자리와 크기다. 읽기 전용이면 × 가 없어 양쪽 여백이 같다. */
const TAG_WITH_REMOVE = "ui:gap-0 ui:pe-0";

export { TAG_FLOW, TAG_TEXT, TAG_WITH_REMOVE, tagInputCva };
