import {
	INPUT_SHELL_BASE,
	INPUT_SHELL_SHAPE,
	INPUT_SHELL_SIZE,
	NATIVE_INPUT_KINDS,
} from "../primitives/input-shell.styles.ts";
import { LIST_RESET } from "../primitives/list-reset.styles.ts";

/**
 * React 짝이 없거나, 네이티브 요소 하나로 줄어들어 부품과 구조가 다른 것.
 *
 * 나머지는 부품의 `cva` 를 그대로 쓴다. 여기 있는 것은 `Tests/CssParity` 의 `Samples` 가 대비를, `UnpairedSizes` 가 크기를 잰다.
 */

/** 부품은 껍데기와 `input` 이 따로지만 여기서는 `input` 하나가 둘을 겸한다. */
const NATIVE_INPUT = [
	INPUT_SHELL_BASE,
	INPUT_SHELL_SHAPE.rounded,
	"ui:inline-block ui:max-w-full ui:px-(--ui-px)",
	"ui:not-aria-invalid:focusvisible:border-focus ui:focusvisible:focus-ring",
	"ui:file:me-2 ui:file:h-[calc(var(--ui-h)_-_12px)] ui:file:rounded-sm ui:file:border-0 ui:file:bg-track ui:file:px-2 ui:file:text-sub ui:file:font-semibold ui:file:text-fg",
	"ui:[&[type=file]]:px-1 ui:[&[type=file]]:py-[5px]",
].join(" ");

const NATIVE_TEXTAREA = `${NATIVE_INPUT} ui:block ui:w-full ui:resize-y ui:py-(--_ui-textarea-py)`;

const NATIVE_INPUT_SIZE = {
	...INPUT_SHELL_SIZE,
	sm: `${INPUT_SHELL_SIZE.sm} ui:file:h-[calc(var(--ui-h-sm)_-_12px)]`,
};

/** 안의 네이티브 입력이 막혔을 때의 글. */
const LABEL_DISABLED = "ui:has-[input:disabled]:cursor-default ui:has-[input:disabled]:text-disabled-fg";

const TOOLBAR = "ui:flex ui:flex-wrap ui:items-center ui:gap-2";

const TOOLBAR_SPACER = "ui:flex-1";

/**
 * 줄이 바뀌어도 함께 움직이는 묶음(날짜 ~ 날짜). 화면보다 넓으면 안의 입력이 조금 줄어든다.
 * 안에 폼이 든 묶음(이전, 날짜와 보기, 다음)은 줄일 것이 날짜 하나뿐이라 연도만 남는다. 그때는 줄을 바꾼다.
 */
const TOOLBAR_GROUP =
	"ui:inline-flex ui:max-w-full ui:items-center ui:gap-1 ui:has-[>form,>.ui-toolbar\\_\\_group]:flex-wrap";

/** 세로로 쌓는다. `p`, `h2` 의 브라우저 여백을 지워 간격이 한 곳에서만 나온다. */
const STACK = "ui:grid ui:grid-cols-[minmax(0,1fr)] ui:gap-(--ui-gap)";

const NAV = "ui:flex ui:flex-col ui:gap-0.5 ui:text-base ui:text-fg";

const NAV_LIST = `${LIST_RESET} ui:flex ui:flex-col ui:gap-0.5`;

const BREADCRUMB_ITEM = "ui:flex ui:items-center ui:gap-1";

const BREADCRUMB_SEPARATOR = "ui:not-first:before:text-muted ui:not-first:before:content-['›']";

/** 부품의 `loader` 그림과 같은 크기의 고리. SVG 를 못 넣는 자리에서도 돈다. */
const SPINNER =
	"ui:inline-block ui:size-(--ui-icon) ui:shrink-0 ui:animate-spinner ui:rounded-full ui:border-2 ui:border-current ui:border-r-transparent ui:forced-colors:text-[CanvasText] ui:forced-colors:forced-color-adjust-none";

/** 네이티브 `<progress>`. 폭을 `style` 로 적지 않아도 되어 엄격한 CSP 에서도 스크립트 없이 그려진다. */
const NATIVE_PROGRESS = "ui:block ui:appearance-none ui:[&::-webkit-progress-bar]:bg-transparent";

const nativeProgressBar = (color: string) =>
	[
		"ui:[&::-webkit-progress-value]:rounded-full ui:[&::-moz-progress-bar]:rounded-full",
		`ui:[&::-webkit-progress-value]:bg-${color} ui:[&::-moz-progress-bar]:bg-${color}`,
		"ui:forced-colors:[&::-webkit-progress-value]:bg-[Highlight] ui:forced-colors:[&::-moz-progress-bar]:bg-[Highlight]",
	].join(" ");

/** 네이티브 `<dialog>` 는 닫혀 있을 때 `display: none` 이어야 한다. `div` 로 쓰면 언제나 보인다. */
const DIALOG_DISPLAY = "ui:[&:not(dialog:not([open]))]:flex ui:m-auto ui:backdrop:bg-scrim";

/** 부품은 앞뒤에 머리와 단추 줄이 있는지 알고 여백을 준다. 여기서는 자리로 안다. */
const DIALOG_BODY_EDGES = "ui:first:pt-(--_ui-dialog-p) ui:last:pb-(--_ui-dialog-p)";

const DETAILS = "ui:rounded-lg ui:border ui:border-border ui:bg-card ui:text-base ui:text-fg";

const DETAILS_SUMMARY =
	"ui:select-arrow ui:flex ui:min-h-(--_ui-setting-h) ui:cursor-pointer ui:items-center ui:gap-2 ui:rounded-lg ui:px-(--_ui-card-px) ui:py-1 ui:font-semibold ui:outline-0 ui:focusvisible:focus-ring ui:forced-colors:text-[CanvasText] ui:forced-colors:forced-color-adjust-none ui:forced-colors:[--_ui-arrow:CanvasText]";

const DETAILS_BODY = "ui:px-(--_ui-card-px) ui:pt-1 ui:pb-(--_ui-card-px)";

const ICON = "ui:inline-block ui:size-(--ui-icon) ui:shrink-0";

const MUTED = "ui:text-sub ui:text-muted";

export {
	BREADCRUMB_ITEM,
	BREADCRUMB_SEPARATOR,
	DETAILS,
	DETAILS_BODY,
	DETAILS_SUMMARY,
	DIALOG_BODY_EDGES,
	DIALOG_DISPLAY,
	ICON,
	LABEL_DISABLED,
	MUTED,
	NATIVE_INPUT,
	NATIVE_INPUT_KINDS,
	NATIVE_INPUT_SIZE,
	NATIVE_PROGRESS,
	NATIVE_TEXTAREA,
	nativeProgressBar,
	NAV,
	NAV_LIST,
	SPINNER,
	STACK,
	TOOLBAR,
	TOOLBAR_GROUP,
	TOOLBAR_SPACER,
};
