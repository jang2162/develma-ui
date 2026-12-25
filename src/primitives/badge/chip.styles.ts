import { cva } from "cva";

import { type BADGE_COLOR, type BADGE_VARIANT, BADGE_TONES } from "./badge.styles.ts";

type CHIP_COLOR = BADGE_COLOR;
type CHIP_VARIANT = BADGE_VARIANT;

/** 색과 모양은 `Badge` 와 같다. 누르거나 지울 수 있어서 높이만 더 크다. */
const chipCva = cva({
	base: [
		"ui:inline-flex ui:h-(--_ui-chip-h) ui:max-w-full ui:shrink-0 ui:items-center ui:justify-center ui:gap-1 ui:border ui:border-transparent ui:px-2 ui:text-sub ui:whitespace-nowrap",
		"ui:isdisabled:border-disabled-bg ui:isdisabled:bg-disabled-bg ui:isdisabled:text-disabled-fg",
	],
	variants: {
		variant: { soft: "", outline: "" },
		color: { default: "", primary: "", danger: "", warn: "", success: "", info: "" },
		shape: { rounded: "ui:rounded-sm", pill: "ui:rounded-full", "sharp-corner": "" },
		interactive: {
			true: "ui:cursor-pointer ui:transition-focus ui:outline-0 ui:outline-offset-0 ui:outline-transparent ui:focusvisible:focus-ring ui:isdisabled:cursor-default ui:isdisabled:overlay-none",
			false: "",
		},
	},
	compoundVariants: BADGE_TONES,
	defaultVariants: { color: "default", variant: "soft", shape: "rounded", interactive: false },
});

/** 칩 높이를 다 쓴다. 가장 작은 칩에서도 누르는 자리가 24px 이다(WCAG 2.5.8). */
const CHIP_REMOVE = "ui:-m-px ui:size-(--_ui-chip-h) ui:text-current";

export { CHIP_REMOVE, chipCva };

export type { CHIP_COLOR, CHIP_VARIANT };
