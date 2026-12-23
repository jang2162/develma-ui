import { cva } from "cva";

import { STATUS_SOFT, type STATUS_COLOR } from "../status-color.styles.ts";

type ALERT_COLOR = STATUS_COLOR;

/** 인라인 상태/메시지 패널. */
const alertCva = cva({
	base: "ui:flex ui:items-start ui:gap-2 ui:rounded ui:px-(--_ui-alert-px) ui:py-(--_ui-alert-py) ui:text-base",
	variants: { color: STATUS_SOFT },
	defaultVariants: { color: "default" },
});

/**
 * 첫 줄의 높이. 아이콘과 닫기 단추를 여기 가운데 맞춘다.
 *
 * 할 일 단추가 있으면 첫 줄이 그 단추만큼 커진다. 글, 아이콘, 단추가 한 줄로 맞는다.
 */
const alertLineCva = cva({
	base: "ui:flex ui:shrink-0 ui:items-center",
	variants: { action: { true: "ui:h-(--ui-h-sm)", false: "ui:h-[1.5em]" } },
});

const alertTextCva = cva({
	base: "ui:min-w-0 ui:flex-1",
	variants: { action: { true: "ui:py-[calc((var(--ui-h-sm)_-_1.5em)/2)]", false: "" } },
});

export { alertCva, alertLineCva, alertTextCva };
export type { ALERT_COLOR };
