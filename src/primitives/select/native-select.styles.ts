import { cva } from "cva";

import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

/** 화살표를 CSS 로 그린다. `<select>` 안에는 아이콘을 넣을 수 없고 `data:` 그림은 엄격한 CSP 가 막는다. */
const nativeSelectCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:select-arrow ui:max-w-full ui:cursor-pointer ui:appearance-none ui:ps-(--ui-px) ui:pe-[calc(var(--ui-px)_+_var(--ui-icon)_+_6px)] ui:text-ellipsis",
		// 고대비 모드는 그려 넣은 화살표를 지운다. 브라우저의 것을 쓴다.
		"ui:forced-colors:appearance-auto",
		"ui:not-aria-invalid:focusvisible:border-focus ui:focusvisible:focus-ring",
	],

	variants: { size: INPUT_SHELL_SIZE, shape: INPUT_SHELL_SHAPE },
});

export { nativeSelectCva };
