/** `SettingsGroup`, `SettingsRow` 의 조각. */
const SETTINGS_GROUP = "ui:flex ui:flex-col ui:gap-2 ui:text-base ui:text-fg";

const SETTINGS_TITLE = "ui:font-semibold";

const SETTINGS_LABEL = "ui:text-fg";

/** 이름, 상태, 되돌리기 */
const SETTINGS_HEAD = "ui:flex ui:flex-wrap ui:items-baseline ui:gap-x-2";

/** 값 옆에 두면 값을 바꾸는 순간 자리가 모자라 줄이 둘로 접힌다. 위아래를 당겨 줄도 높이지 않고, 앞을 당겨 아이콘이 글의 간격에 선다. */
const SETTINGS_RESET = "ui:-my-2 ui:-ms-2 ui:self-center";

const SETTINGS_DESCRIPTION = "ui:text-sub ui:text-muted";

const SETTINGS_BOX = "ui:rows ui:rounded-lg ui:border ui:border-border ui:bg-card";

const SETTINGS_ROW =
	"ui:flex ui:min-h-(--_ui-setting-h) ui:flex-wrap ui:items-center ui:gap-x-(--ui-gap) ui:gap-y-1 ui:px-(--_ui-setting-px) ui:py-(--_ui-setting-py)";

/** 라벨과 설명. 이 폭보다 좁아지면 값이 아래로 내려간다. */
const SETTINGS_TEXT = "ui:min-w-0 ui:flex-1 ui:basis-48";

const SETTINGS_CONTROL = "ui:flex ui:max-w-full ui:items-center ui:gap-2";

const SETTINGS_ERROR = "ui:basis-full ui:text-sub ui:text-danger-text";

export {
	SETTINGS_BOX,
	SETTINGS_CONTROL,
	SETTINGS_DESCRIPTION,
	SETTINGS_ERROR,
	SETTINGS_GROUP,
	SETTINGS_HEAD,
	SETTINGS_LABEL,
	SETTINGS_RESET,
	SETTINGS_ROW,
	SETTINGS_TEXT,
	SETTINGS_TITLE,
};
