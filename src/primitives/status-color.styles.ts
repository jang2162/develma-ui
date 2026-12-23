import type { COLOR } from "../constant.ts";

/** 상태를 나르는 색. `default` 는 뜻이 없는 회색이다. */
type STATUS_COLOR = "default" | "danger" | "warn" | "success" | "info";

/** 옅은 바탕에 같은 색의 글자. 글자는 어느 바탕에서나 4.5:1 이 되게 풀려 있다. */
const STATUS_SOFT: Record<STATUS_COLOR, string> = {
	default: "ui:bg-track ui:text-fg",
	danger: "ui:bg-danger-soft ui:text-danger-text",
	warn: "ui:bg-warn-soft ui:text-warn-text",
	success: "ui:bg-success-soft ui:text-success-text",
	info: "ui:bg-info-soft ui:text-info-text",
};

/** 바탕 없는 글자와 아이콘의 색. */
const TONE_TEXT: Record<COLOR, string> = {
	primary: "ui:text-accent-text",
	danger: "ui:text-danger-text",
	warn: "ui:text-warn-text",
	success: "ui:text-success-text",
	info: "ui:text-info-text",
};

/** 숫자 배지, 점, 타임라인 표시처럼 작아서 옅은 바탕으로는 안 보이는 것. */
const TONE_FILL: Record<"default" | COLOR, string> = {
	default: "ui:bg-muted ui:text-card",
	primary: "ui:bg-accent ui:text-on-accent",
	danger: "ui:bg-danger-text ui:text-card",
	warn: "ui:bg-warn-text ui:text-card",
	success: "ui:bg-success-text ui:text-card",
	info: "ui:bg-info-text ui:text-card",
};

export { STATUS_SOFT, TONE_FILL, TONE_TEXT };
export type { STATUS_COLOR };
