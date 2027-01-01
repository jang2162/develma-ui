import { cva } from "cva";

import type { BADGE_COLOR } from "../badge/badge.styles.ts";

/** 글의 크기와 색은 둘레를 따른다. 표, 목록, 상태 줄마다 다르기 때문이다. */
const statusDotCva = cva({ base: "ui:relative ui:inline-flex ui:min-w-0 ui:max-w-full ui:items-center ui:gap-1.5" });

const statusDotGlyphCva = cva({
	base: "ui:block ui:size-2.5 ui:shrink-0 ui:overflow-visible ui:forced-colors:text-[CanvasText]",
	variants: {
		color: {
			default: "ui:text-muted",
			// 진한 강조색은 떠 있는 창과 고른 줄 위에서 3:1 이 안 되는 앱이 있다.
			primary: "ui:text-accent-text",
			danger: "ui:text-danger-text",
			warn: "ui:text-warn-text",
			success: "ui:text-success-text",
			info: "ui:text-info-text",
		} satisfies Record<BADGE_COLOR, string>,
	},
});

export { statusDotCva, statusDotGlyphCva };
