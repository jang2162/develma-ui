import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

/**
 * `@container` 는 내용의 폭을 0 으로 친다. 내용에 맞춰 줄어드는 상자(`inline-block`, 가운데로 모은 flex)에 두면 통째로 사라지므로,
 * 지금 단계의 글까지 보이는 폭을 제 폭이라고 알려 준다. 최소 폭이 아니라서 더 좁은 자리에서는 줄어든다.
 */
const FIT_WIDTH = "ui:[contain-intrinsic-inline-size:260px] ui:min-w-0";

const stepsListCva = cva({
	base: ["ui:flex", LIST_RESET],
	variants: {
		orientation: {
			horizontal: ["ui:@container/steps ui:w-full ui:flex-row ui:items-center", FIT_WIDTH],
			vertical: "ui:flex-col",
		},
	},
	defaultVariants: { orientation: "horizontal" },
});

/**
 * 가로로 다 적을 자리가 없으면 지금 단계의 글만 보인다. 나머지는 동그라미만 남고 글은 낭독기에만 들린다.
 *
 * 한 단계에 128px 쯤 든다. 그보다 좁으면 글이 한 글자씩 세로로 접힌다. 클래스는 빌드할 때 찾으므로 폭을 셈하지 않고 적는다.
 */
const stepTextCva = cva({
	base: "ui:flex ui:min-w-0 ui:flex-col ui:text-start ui:wrap-break-word",
	variants: {
		collapse: {
			never: "",
			384: "ui:@max-[384px]/steps:sr-only",
			512: "ui:@max-[512px]/steps:sr-only",
			640: "ui:@max-[640px]/steps:sr-only",
			768: "ui:@max-[768px]/steps:sr-only",
		},
	},
});

/** 글이 접힌 단계는 동그라미와 짧은 선만 차지하고 줄어들지 않는다. 남은 폭은 지금 단계의 글이 쓴다. */
const stepItemCva = cva({
	variants: {
		orientation: {
			horizontal: "ui:relative ui:flex ui:min-w-0 ui:flex-1 ui:items-center ui:gap-2 ui:last:flex-initial",
			vertical: "ui:relative ui:flex ui:flex-col ui:items-stretch ui:gap-2",
		},
		collapse: {
			never: "",
			384: "ui:@max-[384px]/steps:not-last:flex-auto ui:@max-[384px]/steps:not-aria-[current=step]:shrink-0",
			512: "ui:@max-[512px]/steps:not-last:flex-auto ui:@max-[512px]/steps:not-aria-[current=step]:shrink-0",
			640: "ui:@max-[640px]/steps:not-last:flex-auto ui:@max-[640px]/steps:not-aria-[current=step]:shrink-0",
			768: "ui:@max-[768px]/steps:not-last:flex-auto ui:@max-[768px]/steps:not-aria-[current=step]:shrink-0",
		},
	},
});

const COLLAPSE_AT = [384, 512, 640, 768] as const;
type STEP_COLLAPSE = "never" | (typeof COLLAPSE_AT)[number];

/** 단계 수로 접힐 폭을 정한다. 세 단계까지는 384px 다. */
const collapseWidth = (count: number): STEP_COLLAPSE => COLLAPSE_AT[Math.min(Math.max(count - 3, 0), 3)] ?? "never";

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
			horizontal: "ui:h-px ui:min-w-2 ui:flex-1 ui:me-2",
			vertical: "ui:ms-[calc(var(--ui-h-sm)/2)] ui:min-h-4 ui:w-px ui:flex-1",
		},
		done: { true: "ui:bg-control", false: "ui:bg-border" },
	},
	defaultVariants: { orientation: "horizontal", done: false },
});

export {
	collapseWidth,
	stepConnectorCva,
	stepDescriptionCva,
	stepIndicatorCva,
	stepItemCva,
	stepLabelCva,
	stepsListCva,
	stepTextCva,
};
export type { STEP_COLLAPSE };
