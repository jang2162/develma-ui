import { cva } from "cva";

const accordionCva = cva({
	base: "ui:flex ui:flex-col ui:divide-y ui:divide-border ui:overflow-hidden ui:rounded-lg ui:border ui:border-border ui:bg-card ui:text-fg",
});

const accordionItemCva = cva({ base: "ui:group/accordion-item ui:flex ui:flex-col" });

const accordionTriggerCva = cva({
	base: [
		"ui:flex ui:min-h-(--_ui-setting-h) ui:w-full ui:cursor-pointer ui:items-center ui:gap-2 ui:px-(--_ui-card-px) ui:py-1 ui:text-start ui:text-base ui:font-semibold",
		"ui:hovered:overlay-hover ui:pressed:overlay-press",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
		"ui:isdisabled:cursor-default ui:isdisabled:text-disabled-fg",
	],
});

const accordionPanelCva = cva({
	base: "ui:h-[var(--disclosure-panel-height)] ui:overflow-hidden ui:transition-[height] ui:duration-[var(--ui-motion-disclosure)]",
});

const accordionBodyCva = cva({ base: "ui:px-(--_ui-card-px) ui:pt-1 ui:pb-(--_ui-card-px) ui:text-base" });

export { accordionBodyCva, accordionCva, accordionItemCva, accordionPanelCva, accordionTriggerCva };
