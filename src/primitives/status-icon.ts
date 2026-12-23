import type { COLOR } from "../constant.ts";
import type { SYSTEM_ICON } from "../icons/SystemIcon.tsx";

/**
 * 상태마다의 기본 아이콘. `Alert`, `Toast`, `Banner`, `Result` 가 함께 쓴다.
 *
 * 색을 못 보는 사람에게는 아이콘이 뜻을 나른다(WCAG 1.4.1). 부품마다 다르면 같은 상태가 다른 뜻으로 읽힌다.
 */
const STATUS_GLYPH_MAP = {
	success: "success",
	danger: "error",
	warn: "warning",
	info: "info",
} as const satisfies Record<string, SYSTEM_ICON>;

type STATUS_GLYPH = (typeof STATUS_GLYPH_MAP)[keyof typeof STATUS_GLYPH_MAP];

/** 색으로 찾는 같은 표. 뜻이 없는 색(`default`, `primary`, `secondary`)은 아이콘이 없다. */
const DEFAULT_STATUS_ICON: Readonly<Partial<Record<"default" | COLOR, STATUS_GLYPH>>> = STATUS_GLYPH_MAP;

export { DEFAULT_STATUS_ICON, STATUS_GLYPH_MAP };

export type { STATUS_GLYPH };
