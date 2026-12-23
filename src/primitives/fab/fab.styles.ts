import { cva } from "cva";

import type { CONTROL_SIZE, ICON_SIZE } from "../../constant.ts";

const FAB_ICON_SIZE: Record<CONTROL_SIZE, ICON_SIZE> = { sm: "control", md: "md" };

/** 화면 위에 떠 있는 유일한 단추라 그림자를 둔다. 나머지 모양은 `Button` 이 정한다. */
const fabCva = cva({
	base: "ui:shadow-overlay",
	variants: {
		size: { sm: "ui:h-(--ui-h)", md: "ui:h-(--_ui-fab-h)" },
		extended: { true: "ui:px-(--ui-px-button)", false: "" },
	},
	compoundVariants: [
		{ extended: false, size: "sm", className: "ui:w-(--ui-h)" },
		{ extended: false, size: "md", className: "ui:w-(--_ui-fab-h)" },
	],
	defaultVariants: { size: "md", extended: false },
});

export { FAB_ICON_SIZE, fabCva };
