import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

const breadcrumbListCva = cva({
	base: ["ui:flex ui:min-h-(--ui-h-sm) ui:flex-wrap ui:items-center ui:gap-1 ui:text-base", LIST_RESET],
});

const breadcrumbSeparatorCva = cva({ base: "ui:flex ui:items-center ui:text-muted" });

const breadcrumbLinkCva = cva({
	base: "ui:rounded-sm ui:text-muted ui:underline-offset-2 ui:outline-0 ui:hovered:text-fg ui:hovered:underline ui:focusvisible:focus-ring",
});

const breadcrumbCurrentCva = cva({ base: "ui:font-semibold ui:text-fg" });

export { breadcrumbCurrentCva, breadcrumbLinkCva, breadcrumbListCva, breadcrumbSeparatorCva };
