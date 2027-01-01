import { cva } from "cva";

import { SURFACE_BASE } from "../../primitives/surface.styles.ts";

const APPROVAL = [
	SURFACE_BASE,
	"ui:relative ui:flex ui:flex-col ui:gap-2 ui:rounded-lg ui:px-(--_ui-card-px) ui:py-(--_ui-card-py) ui:text-base ui:outline-0 ui:focusvisible:focus-ring",
].join(" ");

const APPROVAL_HEAD = "ui:flex ui:items-start ui:gap-2";
/** 제목의 첫 줄 가운데에 선다. */
const APPROVAL_ICON = "ui:flex ui:h-[1.5em] ui:shrink-0 ui:items-center";
const APPROVAL_TITLE = "ui:font-semibold ui:break-keep ui:wrap-anywhere";
const APPROVAL_DESCRIPTION = "ui:text-sub ui:break-keep ui:text-muted ui:wrap-anywhere";

const approvalTimeCva = cva({
	base: "ui:ms-auto ui:shrink-0 ui:ps-2 ui:text-sub ui:leading-[calc(var(--ui-text)_*_1.5)] ui:whitespace-nowrap ui:tabular-nums",
	variants: { soon: { true: "ui:font-semibold ui:text-warn-text", false: "ui:text-muted" } },
});

const APPROVAL_COMMAND = "ui:flex ui:flex-col ui:rounded ui:bg-sunken ui:px-2 ui:py-1.5";
/** 안에서 굴리지 않는다. 끝이 더 있는 것을 못 보고 허용한다. */
const APPROVAL_CODE = "ui:block ui:font-mono ui:text-sub ui:wrap-anywhere ui:whitespace-pre-wrap ui:text-fg";
/** 명령에 글자 그대로 적힌 `\\u{202E}` 와 가른다. */
const APPROVAL_HIDDEN_LETTER = "ui:rounded-xs ui:bg-warn-soft ui:px-0.5 ui:text-warn-text";
const APPROVAL_MORE =
	"ui:my-1 ui:flex ui:min-h-(--ui-h-sm) ui:w-full ui:cursor-pointer ui:items-center ui:gap-1.5 ui:rounded-sm ui:border-y ui:border-dashed ui:border-border ui:text-start ui:text-sub ui:text-muted ui:outline-0 ui:outline-focus ui:hovered:overlay-hover ui:pressed:overlay-press ui:focusvisible:outline-2";
const APPROVAL_CUT = "ui:mt-1 ui:flex ui:flex-wrap ui:items-center ui:gap-x-2 ui:text-sub ui:text-muted";

const APPROVAL_ANSWERS = "ui:flex ui:flex-wrap ui:gap-2";
/** 거부와 첫 허용은 폭이 같다. 어느 쪽도 권하지 않는다. */
const APPROVAL_PAIR = "ui:inline-grid ui:max-w-full ui:auto-cols-fr ui:grid-flow-col ui:gap-2";

const APPROVAL_RESULT = "ui:flex ui:min-h-(--ui-h-sm) ui:items-center ui:gap-1.5";
const APPROVAL_NOTE = "ui:text-sub ui:break-keep ui:text-muted ui:wrap-anywhere";
const APPROVAL_ERROR = "ui:text-sub ui:text-danger-text";

export {
	APPROVAL,
	APPROVAL_ANSWERS,
	APPROVAL_CODE,
	APPROVAL_COMMAND,
	APPROVAL_CUT,
	APPROVAL_DESCRIPTION,
	APPROVAL_ERROR,
	APPROVAL_HEAD,
	APPROVAL_HIDDEN_LETTER,
	APPROVAL_ICON,
	APPROVAL_MORE,
	APPROVAL_NOTE,
	APPROVAL_PAIR,
	APPROVAL_RESULT,
	APPROVAL_TITLE,
	approvalTimeCva,
};
