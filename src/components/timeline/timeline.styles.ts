import { cva } from "cva";

import type { COLOR, CONTROL_SIZE, ICON_SIZE } from "../../constant.ts";
import { LIST_RESET } from "../../primitives/list-reset.styles.ts";
import { TONE_FILL } from "../../primitives/status-color.styles.ts";

type TIMELINE_SIZE = CONTROL_SIZE;

type TIMELINE_COLOR = "default" | COLOR;

type TimelineSizeToken = {
	/** 표시 열의 폭과, 아이콘을 넣었을 때 동그라미의 지름 */
	marker: string;
	dot: string;
	icon: ICON_SIZE;
	row: string;
	/** 위 여백이 첫 줄을 동그라미와 가운데로 맞춘다 */
	content: string;
};

const TIMELINE_SIZE_TOKENS: Record<TIMELINE_SIZE, TimelineSizeToken> = {
	sm: {
		marker: "ui:size-[calc(var(--ui-icon-sm)_+_8px)]",
		dot: "ui:size-2",
		icon: "control-sm",
		row: "ui:gap-2",
		content: "ui:pt-[calc((var(--ui-icon-sm)_+_8px_-_1.5em)/2)] ui:pb-(--ui-gap)",
	},
	md: {
		marker: "ui:size-[calc(var(--ui-icon)_+_12px)]",
		dot: "ui:size-2.5",
		icon: "control",
		row: "ui:gap-(--ui-gap)",
		content: "ui:pt-[calc((var(--ui-icon)_+_12px_-_1.5em)/2)] ui:pb-[calc(var(--ui-gap)_+_4px)]",
	},
};

const TIMELINE_MARKER_COLOR: Record<TIMELINE_COLOR, string> = {
	...TONE_FILL,
	default: "ui:bg-control ui:text-card",
};

const timelineCva = cva({ base: ["ui:flex ui:flex-col", LIST_RESET] });

/**
 * 항목(`<li>`).
 *
 * 마지막 항목의 연결선·꼬리 여백은 CSS(`li:last-child>…`)로 지운다. Tailwind 의 `group-last:` 는 쓰지 않는다. `:is()` 안에 자리가 들어가
 * WebKit 에서 화면 전체를 다시 계산하게 한다(`scripts/css-cost.mjs`). `Steps` 처럼
 * `Children.toArray` 로 `isLast` 를 계산하지 않는 이유는 Fragment·`map` 결과가 섞여도 깨지지 않게
 * 하기 위해서다(타임라인은 번호도 상태 파생도 없어 런타임 순회가 필요 없다).
 */
const timelineItemCva = cva({ base: "ui:flex" });

/** 마커 열 — 폭 고정, 마커는 가운데. 통째로 `aria-hidden` 이다(장식). */
const timelineMarkerColumnCva = cva({ base: "ui:flex ui:shrink-0 ui:flex-col ui:items-center" });

/** 마커 자리 — 지름만큼의 고정 상자. 점 마커도 이 상자 가운데에 놓여 열끼리 정렬된다. */
const timelineMarkerSlotCva = cva({ base: "ui:flex ui:shrink-0 ui:items-center ui:justify-center" });

/** 마커 — 색을 가진 요소. 아이콘이 있으면 원, 없으면 점이다. */
const timelineMarkerCva = cva({
	base: "ui:flex ui:shrink-0 ui:items-center ui:justify-center ui:rounded-full ui:forced-colors:bg-[CanvasText] ui:forced-colors:text-[Canvas] ui:forced-colors:forced-color-adjust-none",
});

/**
 * 연결선(장식).
 *
 * `flex-1` 로 마커 아래 남는 높이를 전부 채운다. 마지막 항목에서는 사라진다.
 */
const timelineConnectorCva = cva({
	base: "ui:bg-border ui:forced-colors:bg-[CanvasText] ui:w-px ui:flex-1 ui:[li:last-child>*>&]:hidden",
});

/**
 * 콘텐츠 열.
 *
 * 꼬리 여백(`pb-*`)이 다음 행까지의 거리이자 연결선이 흐를 높이다. 마지막 항목에서는
 * 0 으로 떨어져 목록 아래가 뜨지 않는다. `min-w-0` 은 긴 제목이 flex 자식의 기본
 * `min-width:auto` 로 행을 밀어내지 않게 한다.
 */
const timelineContentCva = cva({ base: "ui:min-w-0 ui:flex-1 ui:text-base ui:[li:last-child>&]:pb-0" });

/**
 * 시각.
 *
 * `block` 을 명시한다 — `<time>`/`<span>` 은 인라인이라 그대로 두면 제목과 같은 줄에 붙는다.
 * (콘텐츠 열이 블록 컨테이너라 blockify 가 일어나지 않는다.)
 */
const timelineTimeCva = cva({ base: "ui:block ui:text-sub ui:text-muted ui:tabular-nums" });

/**
 * 제목.
 *
 * `<div>` 다 — `<li>` 의 콘텐츠 모델이 flow content 라 가능하고, 호출자가 `<Heading>` 을 넣어도
 * 유효하다. `ListItem` 이 `<span>` 을 쓴 것은 행 컨트롤이 `<button>` 일 수 있어서였고 여기엔 그
 * 제약이 없다.
 */
const timelineTitleCva = cva({ base: "ui:text-base ui:font-semibold ui:text-fg" });

/** 설명. */
const timelineDescriptionCva = cva({ base: "ui:text-base ui:text-muted" });

export {
	TIMELINE_MARKER_COLOR,
	TIMELINE_SIZE_TOKENS,
	timelineConnectorCva,
	timelineContentCva,
	timelineCva,
	timelineDescriptionCva,
	timelineItemCva,
	timelineMarkerColumnCva,
	timelineMarkerCva,
	timelineMarkerSlotCva,
	timelineTimeCva,
	timelineTitleCva,
};

export type { TIMELINE_COLOR, TIMELINE_SIZE, TimelineSizeToken };
