import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

const stepsListCva = cva({
	base: ["ui:flex", LIST_RESET],
	variants: { orientation: { horizontal: "ui:flex-row ui:items-start", vertical: "ui:flex-col" } },
	defaultVariants: { orientation: "horizontal" },
});

/** 지금 단계만 고른 항목과 같은 모양이다. 나머지는 회색이고, 끝난 것은 체크 표시가 구별한다. */
const stepIndicatorCva = cva({
	base: "ui:flex ui:size-(--ui-h-sm) ui:shrink-0 ui:items-center ui:justify-center ui:rounded-full ui:border ui:text-sub ui:font-semibold ui:tabular-nums",
	variants: {
		status: {
			complete: "ui:border-track ui:bg-track ui:text-fg",
			current:
				"ui:border-accent-text ui:bg-accent-soft ui:text-accent-text ui:forced-colors:bg-[Highlight] ui:forced-colors:text-[HighlightText] ui:forced-colors:forced-color-adjust-none",
			pending: "ui:border-control ui:bg-card ui:text-muted",
			error: "ui:border-danger-text ui:bg-danger-soft ui:text-danger-text",
		},
	},
});

const stepLabelCva = cva({
	base: "ui:text-base",
	variants: {
		status: {
			complete: "ui:text-fg",
			current: "ui:font-semibold ui:text-accent-text",
			pending: "ui:text-muted",
			error: "ui:font-semibold ui:text-danger-text",
		},
	},
});

const stepDescriptionCva = cva({ base: "ui:text-sub ui:text-muted" });

const stepConnectorCva = cva({
	base: "ui:shrink-0 ui:forced-colors:bg-[CanvasText]",
	variants: {
		orientation: {
			horizontal: "ui:mx-2 ui:h-px ui:w-full ui:flex-1",
			vertical: "ui:ms-[calc(var(--ui-h-sm)/2)] ui:min-h-4 ui:w-px ui:flex-1",
		},
		done: { true: "ui:bg-control", false: "ui:bg-border" },
	},
	defaultVariants: { orientation: "horizontal", done: false },
});

export { stepConnectorCva, stepDescriptionCva, stepIndicatorCva, stepLabelCva, stepsListCva };
