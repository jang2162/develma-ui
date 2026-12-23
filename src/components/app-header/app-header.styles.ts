/** 앱 맨 위의 줄. 좁으면 메뉴와 오른쪽 자리가 아래로 내려간다. 메뉴가 많을 때의 모양은 `NavBar` 가 이 상자의 폭을 보고 정한다. */
const APP_HEADER =
	"ui:@container/app-header ui:flex ui:flex-wrap ui:items-center ui:gap-x-4 ui:gap-y-2 ui:border-b ui:border-border ui:bg-card ui:px-(--ui-px) ui:py-2 ui:text-base ui:text-fg";

const APP_HEADER_BRAND =
	"ui:inline-flex ui:items-center ui:gap-2 ui:rounded-sm ui:text-title ui:outline-0 ui:focusvisible:focus-ring";

const APP_HEADER_END = "ui:ms-auto ui:flex ui:items-center ui:gap-2";

export { APP_HEADER, APP_HEADER_BRAND, APP_HEADER_END };
