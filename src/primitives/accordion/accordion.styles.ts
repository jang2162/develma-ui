import { cva } from "cva";

const accordionCva = cva({
	base: "ui:flex ui:flex-col ui:text-fg",
	variants: {
		variant: {
			box: "ui:rows ui:overflow-hidden ui:rounded-lg ui:border ui:border-border ui:bg-card",
			plain: "ui:gap-(--ui-gap)",
		},
	},
	defaultVariants: { variant: "box" },
});

const accordionItemCva = cva({ base: "ui:group/accordion-item ui:flex ui:flex-col" });

const accordionTriggerCva = cva({
	base: [
		"ui:flex ui:cursor-pointer ui:items-center ui:gap-2 ui:py-1 ui:text-start ui:text-base ui:font-semibold",
		"ui:hovered:overlay-hover ui:pressed:overlay-press",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg",
	],
	variants: {
		variant: {
			box: "ui:min-h-(--_ui-setting-h) ui:w-full ui:px-(--_ui-card-px)",
			// 화살표의 왼쪽이 아래 목록의 글과 나란하도록 여백만큼 밖으로 뺀다.
			plain: "ui:-mx-1 ui:min-h-(--ui-h-sm) ui:w-[calc(100%_+_8px)] ui:gap-1 ui:rounded-sm ui:px-1",
		},
	},
	defaultVariants: { variant: "box" },
});

/** 상자의 화살표는 오른쪽 끝에서 뒤집히고, 묶음 머리의 화살표는 앞에서 트리처럼 오른쪽과 아래를 본다. */
const accordionChevronCva = cva({
	base: "ui:shrink-0 ui:transition-transform ui:duration-[var(--ui-motion-disclosure)]",
	variants: {
		variant: {
			box: "ui:group-data-[expanded]/accordion-item:rotate-180",
			plain: "ui:-rotate-90 ui:group-data-[expanded]/accordion-item:rotate-0",
		},
		muted: { true: "", false: "" },
	},
	compoundVariants: [{ variant: "plain", muted: true, className: "ui:text-muted" }],
});

const accordionTitleCva = cva({ variants: { variant: { box: "ui:grow", plain: "ui:min-w-0 ui:truncate" } } });

const accordionCountCva = cva({
	base: "ui:shrink-0 ui:font-normal ui:tabular-nums",
	variants: { muted: { true: "ui:text-muted", false: "" } },
});

const accordionPanelCva = cva({
	base: "ui:h-[var(--disclosure-panel-height)] ui:transition-[height] ui:duration-[var(--ui-motion-disclosure)]",
	// 묶음 머리 아래의 줄은 바탕을 좌우 바깥까지 칠한다. 위아래만 자른다.
	variants: { variant: { box: "ui:overflow-hidden", plain: "ui:overflow-y-clip" } },
	defaultVariants: { variant: "box" },
});

const accordionBodyCva = cva({
	base: "ui:text-base",
	variants: { variant: { box: "ui:px-(--_ui-card-px) ui:pt-1 ui:pb-(--_ui-card-px)", plain: "" } },
	defaultVariants: { variant: "box" },
});

export {
	accordionBodyCva,
	accordionChevronCva,
	accordionCountCva,
	accordionCva,
	accordionItemCva,
	accordionPanelCva,
	accordionTitleCva,
	accordionTriggerCva,
};
