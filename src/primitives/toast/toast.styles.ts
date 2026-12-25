import { cva } from "cva";

import { STATUS_SOFT, type STATUS_COLOR } from "../status-color.styles.ts";

type TOAST_COLOR = STATUS_COLOR;

const toastRegionCva = cva({
	// 폭 360 은 안의 토스트 기준이다. 바깥 여백 16 × 2 를 더한다.
	base: "ui:pointer-events-none ui:fixed ui:z-50 ui:flex ui:w-full ui:max-w-[min(100vw,392px)] ui:flex-col ui:gap-2 ui:p-4 ui:outline-none",
	variants: {
		placement: {
			"top-start": "ui:start-0 ui:top-0 ui:pt-[max(16px,var(--ui-inset-top))]",
			top: "ui:top-0 ui:left-1/2 ui:-translate-x-1/2 ui:pt-[max(16px,var(--ui-inset-top))]",
			"top-end": "ui:end-0 ui:top-0 ui:pt-[max(16px,var(--ui-inset-top))]",
			"bottom-start": "ui:start-0 ui:bottom-0",
			bottom: "ui:bottom-0 ui:left-1/2 ui:-translate-x-1/2",
			"bottom-end": "ui:end-0 ui:bottom-0",
		},
	},
	defaultVariants: { placement: "bottom-end" },
});

const toastCva = cva({
	base: [
		"ui:pointer-events-auto ui:flex ui:w-full ui:items-start ui:gap-2 ui:rounded-lg ui:border ui:border-border ui:px-(--_ui-toast-px) ui:py-(--_ui-toast-py) ui:text-base ui:shadow-overlay",
		"ui:focusvisible:focus-ring ui:outline-0",
	],
	variants: {
		color: { ...STATUS_SOFT, default: "ui:bg-popover ui:text-fg" },
		enter: { top: "ui:animate-toast-in-top", bottom: "ui:animate-toast-in-bottom" },
	},
	defaultVariants: { color: "default", enter: "bottom" },
});

const toastTitleCva = cva({ base: "ui:block ui:font-semibold" });

const toastDescriptionCva = cva({
	base: "ui:block",
	variants: { color: { default: "ui:text-muted", danger: "", warn: "", success: "", info: "" } },
	defaultVariants: { color: "default" },
});

export { toastCva, toastDescriptionCva, toastRegionCva, toastTitleCva };

export type { TOAST_COLOR };
