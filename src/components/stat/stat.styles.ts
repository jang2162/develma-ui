import { cva } from "cva";

import type { COLOR, ICON_SIZE } from "../../constant.ts";
import type { SYSTEM_ICON } from "../../icons/SystemIcon.tsx";
import { TONE_TEXT } from "../../primitives/status-color.styles.ts";

/**
 * 밀도 축. `DEFAULT_SIZE` 를 그대로 쓰지 않는다 — 쓰지 않을 `xl` 이 타입과 스토리 컨트롤에
 * 남는다(`EMPTY_STATE_SIZE` 와 같은 판단). 소비 지점이 실제로 세 밀도다: 조밀한 요약 행(sm) ·
 * 카드 타일(md) · 대시보드 히어로 지표(lg).
 */
type STAT_SIZE = "sm" | "md" | "lg";

/** 변화의 **방향**. 색은 정하지 않는다 — `STAT_TREND_COLOR` 가 따로 정한다. */
type STAT_TREND = "up" | "down" | "flat";

/** 변화 텍스트의 색. 기본 무채색. */
type STAT_TREND_COLOR = "default" | COLOR;

/**
 * size → 선행 아이콘 크기. `Button`·`EmptyState` 와 같이 `IconSizeContext` 로 슬롯 안 `Icon` 에
 * 주입한다(호출자가 크기를 맞출 필요 없다).
 */
const STAT_ICON_SIZE: Record<STAT_SIZE, ICON_SIZE> = { sm: "sm", md: "md", lg: "lg" };

/**
 * size → 트렌드 화살표 크기. 선행 아이콘과 램프가 다르다 — 이쪽은 **보조 줄 텍스트 옆에 붙는
 * 인라인 글리프**라 본문 크기를 따라가야 하고, 선행 아이콘은 타일의 시각 앵커라 값 크기를 따른다.
 */
const STAT_TREND_ICON_SIZE: Record<STAT_SIZE, ICON_SIZE> = { sm: "xs", md: "xs", lg: "sm" };

/** 방향 → 글리프. 색 없이 **모양만으로** 방향이 읽혀야 한다(WCAG 1.4.1). */
const STAT_TREND_GLYPH: Record<STAT_TREND, SYSTEM_ICON> = {
	up: "trendingUp",
	down: "trendingDown",
	flat: "trendingFlat",
};

/**
 * 방향 → 접근명(sr-only).
 *
 * 화살표 `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 이 되고 색도 접근성 트리에 없다. 즉 `trend`
 * 는 시각 채널 하나뿐이라 이 텍스트가 **유일한** 접근 경로다. 한국어 단일 로케일이므로 하드코딩하고
 * (저장소 전역 제약) 호출자는 `trendLabel` 로 덮는다.
 */
const STAT_TREND_LABEL: Record<STAT_TREND, string> = { up: "증가", down: "감소", flat: "변동 없음" };

/**
 * 변화 텍스트의 전경색.
 *
 * `typography.styles.ts` 의 `SHARED_COLOR_CLASS` 와 값이 겹치지만 **재사용할 수 없다** — 그 상수는
 * export 되지 않는다. 런타임 조립(`text-${color}`)도 불가능하다:
 * Tailwind 는 빌드타임 스캔이라 조립한 클래스는 존재하지 않고 조용히 무효가 된다(`TRUNCATE_CLASS`
 * 가 줄 수를 유니온으로 제한한 것과 같은 이유). 같은 표를 쓰는 지점이 현재 **둘**이라 rule-of-three
 * 미달 — 세 번째가 생기면 그때 공용으로 올린다. **새 토큰 0.**
 */
const STAT_TREND_COLOR_CLASS: Record<STAT_TREND_COLOR, string> = {
	default: "ui:text-muted",
	...TONE_TEXT,
};

/**
 * 타일 컨테이너.
 *
 * **표면(배경·테두리)을 갖지 않는다.** 1순위 소비가 `Card` 안이라 표면을 스스로 가지면 이중
 * 테두리가 된다(`EmptyState` 가 기본을 `plain` 으로 둔 것과 같은 판단). 표면이 필요하면 호출자가
 * `Card` 로 감싼다.
 *
 * 비인터랙티브 컨테이너이므로 outline 클래스를 두지 않는다 — `outline-none` 이 슬롯 안 버튼의
 * 포커스 링을 죽이는 함정을 애초에 만들지 않는다.
 *
 * `items-start` — 선행 아이콘은 라벨 줄에 맞춰 위에 붙는다. 값이 여러 줄이 되어도 아이콘이 가운데로
 * 내려가지 않는다.
 */
const statCva = cva({
	base: "ui:flex ui:items-start",

	variants: {
		size: { sm: "ui:gap-2", md: "ui:gap-3", lg: "ui:gap-4" },
	},

	defaultVariants: { size: "md" },
});

/**
 * 선행 슬롯.
 *
 * **`aria-hidden` 으로 감싸지 않는다** — `EmptyState` 와 갈리고 `ListItem` 을 따르는 지점이다.
 * 행 안 선행 슬롯이라 의미를 나르는 노드(`Avatar` 의 이름 라벨 등)가 들어올 수 있고, 통째로 감추면
 * 그 라벨이 사라진다. `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 이 되므로 기본 경로는 이미 장식이다.
 */
const statIconCva = cva({ base: "ui:flex ui:shrink-0 ui:items-center" });

/** 텍스트 스택. `min-w-0` 은 긴 값이 flex 자식의 기본 `min-width:auto` 로 타일을 밀어내지 않게 한다. */
const statStackCva = cva({
	base: "ui:flex ui:min-w-0 ui:flex-col",

	variants: {
		size: { sm: "ui:gap-0.5", md: "ui:gap-1", lg: "ui:gap-1" },
	},

	defaultVariants: { size: "md" },
});

/** 라벨 — 값의 이름. 위계는 굵기가 아니라 **색**으로 만든다(`LIST_SIZE_TOKENS` 와 같은 규율). */
const statLabelCva = cva({
	base: "ui:text-muted",

	variants: {
		size: { sm: "ui:text-sub", md: "ui:text-sub", lg: "ui:text-base" },
	},

	defaultVariants: { size: "md" },
});

/**
 * 값 — 타일의 본체.
 *
 * heading 태그를 강제하지 않는다(문서 계층은 호출자만 안다). 그래서 `Heading` 컴포넌트를 쓸 수
 * 없고 — `level` 이 필수다 — 역할 토큰을 직접 쓴다. `Text` 도 최대 18px 이라 이 범위를 못 낸다.
 */
const statValueCva = cva({
	base: "ui:text-fg",

	variants: {
		size: { sm: "ui:text-title", md: "ui:text-heading", lg: "ui:text-display" },
	},

	defaultVariants: { size: "md" },
});

/**
 * 보조 줄 — 변화와 설명이 **한 줄을 공유**한다(실제 KPI 타일이 "↑12.5% 지난달 대비" 한 줄이다).
 *
 * `items-center` 다. 변화 칩은 아이콘을 품어 텍스트보다 상자가 높은데, `items-baseline` 이면 설명이
 * 그만큼 아래로 밀려 보인다.
 */
const statSupportCva = cva({
	base: "ui:text-muted ui:flex ui:flex-wrap ui:items-center ui:gap-x-2 ui:gap-y-0.5",

	variants: {
		size: { sm: "ui:text-sub", md: "ui:text-sub", lg: "ui:text-base" },
	},

	defaultVariants: { size: "md" },
});

/** 변화 칩 — 화살표 + sr-only 방향 + 변화 텍스트. 색만 `trendColor` 가 정한다. */
const statChangeCva = cva({
	base: "ui:inline-flex ui:items-center ui:gap-0.5",

	variants: { trendColor: STAT_TREND_COLOR_CLASS },

	defaultVariants: { trendColor: "default" },
});

export {
	STAT_ICON_SIZE,
	STAT_TREND_COLOR_CLASS,
	STAT_TREND_GLYPH,
	STAT_TREND_ICON_SIZE,
	STAT_TREND_LABEL,
	statChangeCva,
	statCva,
	statIconCva,
	statLabelCva,
	statStackCva,
	statSupportCva,
	statValueCva,
};

export type { STAT_SIZE, STAT_TREND, STAT_TREND_COLOR };
