/**
 * 고른 항목과 올린 항목의 모양. 목록, 탭, 트리, 표, 전환 단추가 모두 이것을 쓴다.
 *
 * 고른 항목에는 올림과 누름을 겹치지 않는다. 겹치면 옅은 강조색과 올림 색의 차이가 사라진다.
 * 고대비 모드는 바탕색을 지우므로 시스템의 고름 색을 쓴다. 브라우저가 글자 뒤에 대는 `Canvas` 판은
 * `forced-color-adjust: none` 으로 끈다. 두면 판과 `HighlightText` 가 같은 색이라 글자가 사라진다.
 *
 * 예외 둘: 밑줄형 탭은 바탕이 없고, 표의 줄은 글자색을 바꾸지 않는다.
 */
const SELECTED_ITEM =
	"ui:bg-accent-soft ui:text-accent-text ui:font-semibold ui:forced-colors:bg-[Highlight] ui:forced-colors:text-[HighlightText] ui:forced-colors:forced-color-adjust-none";

/** 고르지 않은 항목의 올림과 누름. 바탕을 갈지 않고 위에 겹친다. */
const HOVER_ITEM = "ui:hovered:overlay-hover ui:pressed:overlay-press";

/** `SELECTED_ITEM` 을 상태로 쓴 꼴. 고름을 속성으로 아는 자리(선택 목록, 순수 CSS)에서 쓴다. */
const SELECTED_STATE =
	"ui:isselected:bg-accent-soft ui:isselected:text-accent-text ui:isselected:font-semibold ui:isselected:overlay-none ui:forced-colors:isselected:bg-[Highlight] ui:forced-colors:isselected:text-[HighlightText] ui:forced-colors:isselected:forced-color-adjust-none";

export { HOVER_ITEM, SELECTED_ITEM, SELECTED_STATE };
