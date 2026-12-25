import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../constant.ts";

/**
 * 입력창의 껍데기 — `InputBox`, `Select`, `NativeSelect`, `Combobox`, `DatePicker`, `TimeInput` 이 함께 쓴다.
 *
 * 포커스 링을 켜는 선택자만 부품마다 다르다. 포커스를 받는 요소가 껍데기 자신이기도 하고 안쪽 입력이기도 해서다.
 *
 * 테두리 색의 순서: 포커스 < 오류 < 비활성. 오류인 칸에 포커스가 와도 테두리는 빨갛고 링이 포커스를 알린다.
 */
const INPUT_SHELL_BASE = [
	"ui:bg-card ui:border ui:border-control ui:text-fg ui:font-normal ui:inline-flex ui:items-center",
	"ui:transition-focus ui:outline-0 ui:outline-offset-0 ui:outline-transparent",
	"ui:isinvalid:border-danger-text",
	"ui:isdisabled:bg-disabled-bg ui:isdisabled:border-disabled-bg ui:isdisabled:text-disabled-fg ui:isdisabled:cursor-default",
].join(" ");

const INPUT_SHELL_SIZE: Record<CONTROL_SIZE, string> = {
	sm: "ui:text-sub ui:min-h-(--ui-h-sm)",
	md: "ui:text-base ui:min-h-(--ui-h)",
};

const INPUT_SHELL_SHAPE: Record<DEFAULT_SHAPE, string> = {
	rounded: "ui:rounded",
	pill: "ui:rounded-full",
	"sharp-corner": "ui:rounded-none",
};

/**
 * 브라우저가 안을 그리는 입력. 엔진마다 다르게 어긋난다(`Tests/NativeInputs`).
 *
 * - 날짜와 시각: WebKit 은 글자보다 큰 상자에서 글자를 위에 붙인다. flex 로 가운데에 둔다.
 * - 색: 글자 입력의 좌우 여백이 폭보다 커서 색이 안 보인다. 여백을 줄이고 폭을 준다.
 */
const NATIVE_INPUT_KINDS = [
	"ui:[&:is([type=date],[type=time],[type=datetime-local],[type=month],[type=week])]:inline-flex",
	"ui:[&:is([type=date],[type=time],[type=datetime-local],[type=month],[type=week])]:items-center",
	"ui:[&[type=color]]:w-14 ui:[&[type=color]]:cursor-pointer ui:[&[type=color]]:p-1",
	"ui:[&::-webkit-color-swatch-wrapper]:p-0",
	"ui:[&::-webkit-color-swatch]:rounded-sm ui:[&::-webkit-color-swatch]:border-0",
	"ui:[&::-moz-color-swatch]:rounded-sm ui:[&::-moz-color-swatch]:border-0",
].join(" ");

/** `InputBox` 안의 입력 요소가 함께 쓰는 클래스. 좌우 여백은 `InputBox` 가 준다. */
/** 글꼴은 상자를 따른다. 코드나 키를 적는 칸에 앱이 `className="font-mono"` 를 주면 안의 글자까지 바뀐다. */
const INPUT_ELEMENT = "ui:w-full ui:min-w-0 ui:[font-family:inherit] ui:outline-none";

export { INPUT_ELEMENT, INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE, NATIVE_INPUT_KINDS };
