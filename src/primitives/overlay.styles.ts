/**
 * 떠 있는 창 — 메뉴, 선택 목록, 팝오버, 대화상자, 토스트. 그림자를 갖는 것은 이것뿐이다.
 *
 * `body` 아래에 그려지므로 글자색과 크기를 물려받지 못한다. 여기서 직접 정한다.
 */
const OVERLAY_SURFACE_BASE =
	"ui:bg-popover ui:text-fg ui:border-border ui:border ui:rounded-lg ui:shadow-overlay ui:text-base ui:font-normal ui:outline-none";

/**
 * 화면이 낮으면 상자 안이 스크롤된다. react-aria 는 상자에 최대 높이만 주고 넘친 것은 그대로 내보낸다. 잠금: `Tests/LowScreen`.
 *
 * 목록은 여백을 상자에 두고 안의 목록만 스크롤한다. `max-h-[inherit]` 로는 여백과 테두리만큼 상자 밖으로 나간다. 앱의 글을 담는
 * 상자는 스스로 스크롤한다. 안쪽에 두면 끝에 놓인 단추의 포커스 링이 잘린다.
 */
const OVERLAY_LIST_PANEL = `${OVERLAY_SURFACE_BASE} ui:flex ui:flex-col ui:p-1`;
const OVERLAY_LIST = "ui:min-h-0 ui:overflow-auto ui:overscroll-contain ui:outline-none";
/**
 * 고르는 칸의 목록은 적어도 칸만큼 넓다. 칸이 화면 양 끝에 닿으면 react-aria 가 띄우는 여백(12px 씩)만큼 좁힌다. 안 그러면 문서가 옆으로
 * 넘치고, Firefox 는 그때 목록을 닫는다.
 */
const OVERLAY_FIELD_LIST_PANEL = `${OVERLAY_LIST_PANEL} ui:min-w-[min(var(--trigger-width),calc(100%_-_24px))]`;
const OVERLAY_CONTENT_PANEL = `${OVERLAY_SURFACE_BASE} ui:overflow-auto ui:overscroll-contain ui:p-(--ui-gap)`;

export { OVERLAY_CONTENT_PANEL, OVERLAY_FIELD_LIST_PANEL, OVERLAY_LIST, OVERLAY_LIST_PANEL, OVERLAY_SURFACE_BASE };
