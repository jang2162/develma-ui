import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

const paginationNavCva = cva({ base: "ui:flex" });

const paginationListCva = cva({ base: ["ui:flex ui:flex-wrap ui:items-center ui:gap-1", LIST_RESET] });

const paginationEllipsisCva = cva({
	base: "ui:flex ui:size-(--ui-h-sm) ui:items-center ui:justify-center ui:text-muted",
});

const paginationSimpleCva = cva({
	base: "ui:flex ui:flex-wrap ui:items-center ui:justify-between ui:gap-x-4 ui:gap-y-2 ui:text-sub ui:text-muted",
});

export { paginationEllipsisCva, paginationListCva, paginationNavCva, paginationSimpleCva };
