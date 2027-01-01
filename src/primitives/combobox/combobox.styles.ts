import { cva } from "cva";

import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

/** 껍데기는 `AriaComboBox` 자신이고 포커스는 안쪽 `input` 이 받는다. */
const comboboxCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:w-full ui:ps-(--ui-px)",
		"ui:focused:border-focus ui:has-[input:focus-visible]:focus-ring",
	],

	variants: { size: INPUT_SHELL_SIZE, shape: INPUT_SHELL_SHAPE },
});

export { comboboxCva };
