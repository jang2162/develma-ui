type ValueOf<T> = T[keyof T];

export const SEMANTIC_COLOR_MAP = {
	PRIMARY: "primary",

	DANGER: "danger",

	WARN: "warn",

	SUCCESS: "success",

	INFO: "info",
} as const;

export const BUTTON_STYLE_MAP = {
	SOLID: "solid",

	OUTLINE: "outline",

	PLAIN: "plain",
} as const;

export const BUTTON_SIZING_MAP = {
	NORMAL: "normal",
	SQUARE: "square",
	COMPACT: "compact",
} as const;

export type ELEMENT_STATE = "none" | "default" | "hover" | "active" | "focus" | "focus-visible" | "disabled";

export type COLOR = ValueOf<typeof SEMANTIC_COLOR_MAP>;

/** 부품의 크기. 실제 높이와 글자는 크기 3단계(`data-ui-density`)가 정한다. */
export type CONTROL_SIZE = "sm" | "md";

/** 규모가 뜻을 갖는 부품(`Avatar`, `Spinner` 등)과 아직 새로 맞추지 않은 부품의 크기. */
export type DEFAULT_SIZE = "sm" | "md" | "lg" | "xl";

/** `control` 둘은 크기 3단계를 따르는 단추와 입력 안의 아이콘이다. 나머지는 고정 px 다. */
export type ICON_SIZE = "xs" | DEFAULT_SIZE | "control" | "control-sm";

export type DEFAULT_SHAPE = "rounded" | "pill" | "sharp-corner";

export type BUTTON_STYLE = ValueOf<typeof BUTTON_STYLE_MAP>;

export type BUTTON_SIZING = ValueOf<typeof BUTTON_SIZING_MAP>;

export type INPUT_FIELD_STYLE = "default" | "plain";

export type TEXT_ALIGN = "left" | "center" | "right" | "start" | "end" | "justify";
