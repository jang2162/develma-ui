import { cva } from "cva";

import { OVERLAY_CONTENT_PANEL } from "../overlay.styles.ts";

/**
 * 카드 패널.
 *
 * 밀도는 `Tooltip`(caption 타이포·`px-2 py-1`)이 아니라 **`Popover` 쪽**을 따른다 — 카드는
 * 문단과 링크를 담으므로 본문 타이포와 넉넉한 패딩이 맞다. 이 차이가 두 컴포넌트를 갈라놓는
 * 시각적 근거이기도 하다.
 *
 * 색·테두리·본문색은 `OVERLAY_CONTENT_PANEL` 을 소비한다(7번째 소비자). 인라인 복제 금지.
 */
const hoverCardPanelCva = cva({
	base: [OVERLAY_CONTENT_PANEL, "ui:max-w-80 ui:min-w-56"],
});

export { hoverCardPanelCva };
