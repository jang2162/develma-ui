import { cva } from "cva";

/**
 * 잡는 자리는 9px(손가락은 17px), 보이는 선은 1px, 차지하는 자리도 1px 이다. 나머지는 음수 여백으로 두 칸 위에 겹친다.
 * 선은 `::before` 다.
 */
const resizeHandleCva = cva({
	base: [
		"ui:relative ui:z-10 ui:shrink-0 ui:touch-none ui:select-none",
		"ui:focusvisible:focus-ring ui:outline-0",
		"ui:before:absolute ui:before:bg-border ui:before:content-['']",
		"ui:forced-colors:before:bg-[CanvasText]",
	],
	variants: {
		orientation: {
			vertical: [
				"ui:-mx-1 ui:w-[9px] ui:self-stretch ui:pointer-coarse:-mx-2 ui:pointer-coarse:w-[17px]",
				"ui:before:inset-y-0 ui:before:left-1/2 ui:before:w-px ui:before:-translate-x-1/2",
			],
			horizontal: [
				"ui:-my-1 ui:h-[9px] ui:self-stretch ui:pointer-coarse:-my-2 ui:pointer-coarse:h-[17px]",
				"ui:before:inset-x-0 ui:before:top-1/2 ui:before:h-px ui:before:-translate-y-1/2",
			],
		},
		isDisabled: { true: "", false: "ui:hovered:before:bg-control" },
		isDragging: { true: "ui:before:bg-focus ui:hovered:before:bg-focus", false: "" },
	},
	compoundVariants: [
		{ orientation: "vertical", isDisabled: false, className: "ui:cursor-col-resize" },
		{ orientation: "horizontal", isDisabled: false, className: "ui:cursor-row-resize" },
		{ orientation: "vertical", isDragging: true, className: "ui:before:w-[3px]" },
		{ orientation: "horizontal", isDragging: true, className: "ui:before:h-[3px]" },
	],
	defaultVariants: { orientation: "vertical", isDisabled: false, isDragging: false },
});

export { resizeHandleCva };
