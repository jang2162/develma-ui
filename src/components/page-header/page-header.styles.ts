/**
 * 경로, 제목 줄, 설명. 단추는 제목과 한 줄에 서지만 문서에서는 설명 뒤다. 제목을 읽고 무엇인지 들은 다음에 단추로 간다.
 *
 * 제목이 `basis` 만큼도 못 차지하면 단추가 제목 아래로 내려간다.
 */
const PAGE_HEADER =
	"ui:flex ui:flex-wrap ui:items-start ui:justify-between ui:gap-x-4 ui:gap-y-1 ui:text-base ui:text-fg";

const PAGE_HEADER_PATH = "ui:min-w-0 ui:basis-full";

const PAGE_HEADER_TITLE = "ui:flex ui:min-w-0 ui:flex-1 ui:basis-48 ui:flex-wrap ui:items-center ui:gap-2";

/** 제목이 여러 줄이어도 단추가 첫 줄의 가운데에 선다: (단추 높이 - 글 한 줄) / 2. 단추가 내려갔을 때는 둘 사이가 된다. */
const PAGE_HEADER_TITLE_WITH_END = "ui:py-[max(0px,calc((var(--ui-h)_-_1.3*var(--ui-text-heading))/2))]";

const PAGE_HEADER_TEXT = "ui:order-2 ui:flex ui:min-w-0 ui:basis-full ui:flex-col ui:gap-1";

/** 작은 단추만 있어도 보통 단추의 높이를 차지해 제목의 첫 줄과 맞는다. */
const PAGE_HEADER_END = "ui:order-1 ui:flex ui:min-h-(--ui-h) ui:max-w-full ui:flex-wrap ui:items-center ui:gap-2";

export {
	PAGE_HEADER,
	PAGE_HEADER_END,
	PAGE_HEADER_PATH,
	PAGE_HEADER_TEXT,
	PAGE_HEADER_TITLE,
	PAGE_HEADER_TITLE_WITH_END,
};
