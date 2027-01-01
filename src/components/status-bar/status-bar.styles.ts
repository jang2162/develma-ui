import { cva } from "cva";

import type { STATUS_COLOR } from "../../primitives/status-color.styles.ts";
import { TONE_TEXT } from "../../primitives/status-color.styles.ts";

/** 숫자가 바뀔 때마다 옆 항목이 밀리지 않게 숫자의 폭을 맞춘다. */
const STATUS_BAR =
	"ui:flex ui:flex-wrap ui:items-center ui:border-t ui:border-border ui:bg-sunken ui:px-1 ui:text-sub ui:text-muted ui:tabular-nums";

/** 묶음은 상자를 만들지 않는다. 항목이 모두 한 줄의 형제여야 자리가 모자랄 때 함께 줄어든다. */
const STATUS_BAR_START = "ui:contents";
/**
 * 앞의 빈 칸(`::before`)이 남는 자리를 먹어 오른쪽 끝으로 민다. 첫 항목의 여백만으로 밀면 앱이 첫 항목을 감췄을 때 안 밀린다.
 * 다음 줄로 내려가면 그 줄에는 빈 칸이 없어 첫 항목의 여백이 민다.
 */
const STATUS_BAR_END = "ui:contents ui:before:grow ui:before:content-[''] ui:[&>:not(:nth-child(n+2))]:ms-auto";

/**
 * 자리가 넉넉하면 제 글만큼, 모자라면 여덟 글자까지 줄이고, 그래도 모자라면 다음 줄로 간다. `basis` 가 줄일 수 있는 끝이고
 * `max-w-max` 가 제 글의 폭이다. `grow` 가 큰 것은 위의 빈 칸보다 먼저 자리를 받으려는 것이다.
 */
const statusBarItemCva = cva({
	base: "ui:inline-flex ui:min-h-(--_ui-chip-h) ui:max-w-max ui:min-w-0 ui:grow-999 ui:basis-[8em] ui:items-center ui:gap-1 ui:px-2 ui:text-start",
	variants: {
		color: { default: "", ...TONE_TEXT } satisfies Record<STATUS_COLOR, string>,
		kind: {
			// 알리는 항목은 글이 없어도 자리에 있다. 그때 여백이 보이지 않게 한다.
			text: "ui:empty:px-0",
			// 창의 맨 아래에 붙으므로 링을 안쪽에 그린다. 밖에 그리면 잘린다.
			button:
				"ui:cursor-pointer ui:rounded-sm ui:outline-0 ui:-outline-offset-2 ui:outline-focus ui:hovered:overlay-hover ui:pressed:overlay-press ui:focusvisible:outline-2 ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg",
		},
	},
	compoundVariants: [{ color: "default", kind: "button", className: "ui:text-fg" }],
});

export { STATUS_BAR, STATUS_BAR_END, STATUS_BAR_START, statusBarItemCva };
