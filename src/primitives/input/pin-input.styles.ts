import { cva } from "cva";

/**
 * 셀 폭. `InputBox` 의 `min-h-*`(sm 32 / md 36 / lg 40 / xl 56) 와 **같은 눈금**이라
 * 각 칸이 정사각이 된다. 높이·색·테두리·포커스 링은 전부 `InputBox` 소유다 — 여기서는 폭만 준다.
 */
const pinCellCva = cva({
	base: "ui:shrink-0 ui:[--_ui-input-px:0px]",

	variants: {
		size: { sm: "ui:w-(--ui-h-sm)", md: "ui:w-(--ui-h)" },
	},
});

/** 칸 사이 간격. */
const pinRowCva = cva({
	base: "ui:inline-flex ui:items-center",

	variants: {
		size: { sm: "ui:gap-2", md: "ui:gap-2" },
	},
});

export { pinCellCva, pinRowCva };
