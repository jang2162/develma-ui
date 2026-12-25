import { cva } from "cva";

/** 끌어다 놓는 자리. 놓을 수 있을 때만 강조색이 된다. */
const dropzoneCva = cva({
	base: [
		// react-aria 가 인라인 `style` 로 숨기는 끌어 놓기 단추와 파일 입력. 까닭은 `selectionLabelCva` 와 같다.
		"ui:[&>div:not(:nth-child(n+2)):has(>button)]:sr-only ui:[&>input[type=file]]:hidden",
		"ui:relative ui:rounded-lg ui:border ui:border-dashed ui:border-control ui:bg-card ui:transition-focus ui:outline-0 ui:focusvisible:focus-ring",
		"ui:data-drop-target:border-accent-text ui:data-drop-target:bg-accent-soft",
		"ui:isdisabled:border-disabled-bg ui:isdisabled:bg-disabled-bg",
	],
});

const dropzoneTriggerCva = cva({
	base: [
		"ui:flex ui:w-full ui:cursor-pointer ui:flex-col ui:items-center ui:justify-center ui:gap-1 ui:rounded-lg ui:px-(--_ui-card-px) ui:text-center ui:text-base ui:text-fg",
		"ui:hovered:overlay-hover ui:pressed:overlay-press ui:outline-0 ui:focusvisible:focus-ring",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg",
	],
	variants: { size: { sm: "ui:py-(--ui-h-sm)", md: "ui:py-(--ui-h)" } },
	defaultVariants: { size: "md" },
});

const dropzoneHintCva = cva({
	base: "ui:text-sub",
	variants: { disabled: { true: "", false: "ui:text-muted" } },
});

const fileRowCva = cva({
	base: "ui:flex ui:min-h-(--ui-h) ui:items-center ui:gap-2 ui:rounded ui:border ui:border-border ui:bg-card ui:px-(--ui-px) ui:py-1 ui:text-base ui:text-fg",
});

export { dropzoneCva, dropzoneHintCva, dropzoneTriggerCva, fileRowCva };
