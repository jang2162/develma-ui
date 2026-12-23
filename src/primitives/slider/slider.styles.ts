import { cva } from "cva";

/** 막대는 진행 막대와 같은 두께, 손잡이는 체크박스 상자와 같은 크기다. */
const sliderTrackCva = cva({
	base: "ui:relative ui:rounded-full ui:bg-track ui:isdisabled:bg-disabled-bg ui:forced-colors:outline ui:forced-colors:outline-[CanvasText]",
	variants: {
		orientation: { horizontal: "ui:h-(--_ui-bar) ui:w-full", vertical: "ui:h-40 ui:w-(--_ui-bar)" },
	},
	defaultVariants: { orientation: "horizontal" },
});

const sliderFillCva = cva({
	base: "ui:rounded-full ui:bg-accent ui:forced-colors:bg-[Highlight]",
	variants: { disabled: { true: "ui:bg-disabled-fg", false: "" } },
	defaultVariants: { disabled: false },
});

const sliderThumbCva = cva({
	base: [
		// 안에는 react-aria 가 인라인 `style` 로 숨기는 `<input>` 뿐이다. 까닭은 `selectionLabelCva` 와 같다.
		"ui:*:sr-only",
		"ui:size-(--_ui-box) ui:cursor-grab ui:rounded-full ui:border-2 ui:border-accent ui:bg-card ui:data-dragging:cursor-grabbing",
		"ui:transition-focus ui:outline-0 ui:outline-offset-0 ui:outline-transparent ui:focusvisible:focus-ring",
		"ui:isdisabled:cursor-default ui:isdisabled:border-disabled-fg ui:isdisabled:bg-disabled-bg",
	],
	variants: {
		orientation: { horizontal: "ui:top-1/2", vertical: "ui:left-1/2" },
		invalid: { true: "ui:border-danger-text", false: "" },
	},
	defaultVariants: { orientation: "horizontal", invalid: false },
});

export { sliderFillCva, sliderThumbCva, sliderTrackCva };
