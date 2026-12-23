import { cva } from "cva";

import { INPUT_SHELL_BASE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

/** 링은 키를 받는 단추에 포커스가 있을 때와 받는 동안 내내 켠다. 마우스로 시작해도 받는 중인 것이 보여야 한다. */
const shortcutShellCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:relative ui:max-w-full ui:rounded",
		"ui:has-[[data-shortcut-keys]:focus-visible]:focus-ring ui:data-[recording]:focus-ring",
		"ui:not-data-[invalid]:data-[recording]:border-focus",
	],
	variants: { size: INPUT_SHELL_SIZE },
});

/** 폭을 글자 수로 붙들어 둔다. 받는 동안과 받은 뒤에 칸이 늘었다 줄지 않는다. */
const SHORTCUT_KEYS =
	"ui:flex ui:min-w-[15em] ui:grow ui:cursor-pointer ui:items-center ui:self-stretch ui:px-(--ui-px) ui:py-px ui:text-start ui:outline-none ui:isdisabled:cursor-default";

/** 지우기 단추가 뜨는 자리를 비운다. */
const SHORTCUT_KEYS_CLEARABLE = "ui:pe-(--ui-h)";

/** 키캡은 제 글자색을 갖는다. 키가 하나면 이 클래스가 붙는 것이 곧 키캡이다. */
const SHORTCUT_CAPS_DISABLED = "ui:text-disabled-fg ui:[&_kbd]:text-disabled-fg";

const SHORTCUT_CLEAR = "ui:absolute ui:inset-y-0 ui:end-[3px] ui:flex ui:items-center";

export { SHORTCUT_CAPS_DISABLED, SHORTCUT_CLEAR, SHORTCUT_KEYS, SHORTCUT_KEYS_CLEARABLE, shortcutShellCva };
