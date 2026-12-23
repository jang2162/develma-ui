import { cva } from "cva";

import type { ICON_SIZE } from "../../constant.ts";
import { SURFACE_BASE } from "../../primitives/surface.styles.ts";

/**
 * 밀도 축. `DEFAULT_SIZE` 를 그대로 쓰지 않는다 — 쓰지 않을 `xl` 이 타입과
 * 스토리 컨트롤에 남는다. 소비 지점이 실제로 세 밀도다: 표/트리 행 안(sm) ·
 * 패널 안 영역(md) · 페이지 전체 빈 화면(lg).
 */
type EMPTY_STATE_SIZE = "sm" | "md" | "lg";

/** 표면 강도. 기본은 표면 없음 — 1순위 소비처가 이미 표면 안이라 이중 테두리가 된다. */
type EMPTY_STATE_VARIANT = "plain" | "outlined";

/**
 * size → 아이콘 크기. `Button` 의 `BUTTON_ICON_SIZE` 와 같은 방식으로
 * `IconSizeContext` 를 통해 슬롯 안 `Icon` 에 주입된다(호출자가 크기를 맞출 필요 없다).
 */
const EMPTY_STATE_ICON_SIZE: Record<EMPTY_STATE_SIZE, ICON_SIZE> = { sm: "md", md: "lg", lg: "xl" };

/**
 * 빈 상태 컨테이너.
 *
 * outlined 의 색·테두리는 `SURFACE_BASE`(primitives/surface.styles.ts)에서 소비한다 —
 * `Card`(outlined)와 같은 코어이고 둥글기만 여기서 덧붙인다.
 *
 * 비인터랙티브 컨테이너이므로 outline 클래스를 두지 않는다 — `outline-none` 이
 * 자식(액션 버튼)의 포커스 링을 죽이는 함정을 애초에 만들지 않는다.
 */
const emptyStateCva = cva({
	base: ["ui:flex ui:flex-col ui:items-center ui:justify-center ui:text-center"],

	variants: {
		size: {
			sm: "ui:gap-2 ui:px-4 ui:py-6",
			md: "ui:gap-3 ui:px-6 ui:py-10",
			lg: "ui:gap-4 ui:px-8 ui:py-16",
		},

		variant: {
			plain: "",
			outlined: `${SURFACE_BASE} ui:rounded-lg`,
		},
	},

	defaultVariants: { size: "md", variant: "plain" },
});

/** 아이콘 슬롯 — 장식이므로 톤을 캡션 색으로 죽인다. 크기는 IconSizeContext 가 준다. */
const emptyStateIconCva = cva({ base: "ui:text-muted ui:flex ui:items-center ui:justify-center" });

/** 제목 — 메시지 본체. heading 태그를 강제하지 않는다(문서 계층은 호출자만 안다). */
const emptyStateTitleCva = cva({
	base: "ui:text-fg",

	variants: {
		size: { sm: "ui:text-title", md: "ui:text-heading", lg: "ui:text-heading" },
	},

	defaultVariants: { size: "md" },
});

/** 설명 — 보조 문구. `max-w-prose` 로 긴 줄을 끊는다(중앙 정렬에서 가독성). */
const emptyStateDescriptionCva = cva({
	base: "ui:text-muted ui:max-w-prose",

	variants: {
		size: { sm: "ui:text-sub", md: "ui:text-base", lg: "ui:text-title ui:font-normal" },
	},

	defaultVariants: { size: "md" },
});

/** 액션 슬롯 — 버튼 1~2개. 좁은 폭에서 줄바꿈. 간격은 컨테이너 gap 이 담당한다. */
const emptyStateActionsCva = cva({ base: "ui:flex ui:flex-wrap ui:items-center ui:justify-center ui:gap-2" });

export {
	EMPTY_STATE_ICON_SIZE,
	emptyStateActionsCva,
	emptyStateCva,
	emptyStateDescriptionCva,
	emptyStateIconCva,
	emptyStateTitleCva,
};

export type { EMPTY_STATE_SIZE, EMPTY_STATE_VARIANT };
