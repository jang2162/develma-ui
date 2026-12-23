import { cva } from "cva";

import type { COLOR } from "../../constant.ts";

/**
 * determinate / indeterminate 를 boolean variant 대신 문자열로 둔다 —
 * 이 저장소의 cva 사용례가 전부 문자열 variant 라 관례를 따른다.
 */
type PROGRESS_MODE = "determinate" | "indeterminate";

/**
 * 색은 semantic 6색만 받는다.
 *
 * 무채색(`"default"`)을 제공하지 않는 이유: 진행 표시자는 트랙(surface-2)과
 * 구분되는 강조색이 본질이고, 중립색 바는 트랙에 시각적으로 붙어버린다.
 * `Switch`·`Checkbox`·`RadioGroup` 과 같은 형태다(무채색이 필요 없는 컴포넌트).
 */
/** linear 바의 모드별 클래스. Record 로 타입을 걸어 PROGRESS_MODE 가 바뀌면 컴파일 에러가 난다. */
const BAR_MODE: Record<PROGRESS_MODE, string> = {
	// 폭은 인라인 `style` 이 준다. 그것이 막힌 동안 가득 찬 막대로 보이지 않게 0 에서 시작한다.
	determinate: "ui:w-0",
	indeterminate: "ui:animate-progress-indeterminate ui:w-[var(--ui-motion-progress-width)]",
};

/** circular 컨테이너의 모드별 클래스. determinate 는 12시 시작을 위해 회전시키고,
 * indeterminate 는 Spinner 와 같은 토큰으로 통째로 돈다. */
const CIRCLE_MODE: Record<PROGRESS_MODE, string> = {
	determinate: "ui:-rotate-90",
	indeterminate: "ui:animate-spinner",
};

const BAR_COLOR: Record<COLOR, string> = {
	primary: "ui:bg-accent",
	danger: "ui:bg-danger-text",
	warn: "ui:bg-warn-text",
	success: "ui:bg-success-text",
	info: "ui:bg-info-text",
};

const STROKE_COLOR: Record<COLOR, string> = {
	primary: "ui:stroke-accent",
	danger: "ui:stroke-danger-text",
	warn: "ui:stroke-warn-text",
	success: "ui:stroke-success-text",
	info: "ui:stroke-info-text",
};

/**
 * linear 트랙.
 *
 * size 는 **두께**다. circular 에서 size 가 **지름**인 것과 다른 축이라
 * Progress 의 JSDoc 에 명시한다(단일 컴포넌트 + variant 를 택한 실제 비용).
 */
const progressTrackCva = cva({
	// 고대비 모드는 바탕색을 지운다. 빈 부분은 테두리로, 채운 부분은 시스템 색으로 보인다.
	base: "ui:bg-track ui:w-full ui:overflow-hidden ui:rounded-full ui:forced-colors:outline ui:forced-colors:outline-[CanvasText]",

	variants: {
		size: {
			sm: "ui:h-1",
			md: "ui:h-(--_ui-bar)",
			lg: "ui:h-(--_ui-bar)",
			xl: "ui:h-(--_ui-bar)",
		},
	},

	defaultVariants: { size: "md" },
});

/**
 * linear 바.
 *
 * determinate 는 width 를 인라인 style 로 받는다 — Tailwind 임의값 클래스는
 * 빌드 타임 스캔이라 런타임 값에 쓸 수 없다.
 *
 * indeterminate 는 폭을 --motion-progress-indeterminate-width 로 받아 스윕한다(평상시 40%).
 * reduced-motion 에서는 교체 keyframes(progress-fade)가 transform 을 건드리지 않으므로
 * 폭 토큰이 100% 로 뒤집혀 트랙을 채우고 밝기만 맥동한다 — 정지한 40% 바는 불확정 표시자인데
 * "40% 에서 멈춤"이라는 **확정값**으로 읽히기 때문이다.
 *
 * 리터럴 폭(w-2/5)으로 되돌리면 토큰 값 가드는 통과하고 소비-경로 가드만 FAIL 한다:
 * stories/Tests/ReducedMotionConsumption 의 ProgressIndeterminateBarFlips.
 */
const progressBarCva = cva({
	base: "ui:h-full ui:rounded-full ui:forced-colors:bg-[Highlight]",

	variants: {
		color: BAR_COLOR,

		mode: BAR_MODE,
	},

	defaultVariants: { color: "primary", mode: "determinate" },
});

/**
 * circular 컨테이너(SVG).
 *
 * determinate 는 12시 방향에서 시작하도록 -90도 회전한다.
 * indeterminate 는 회전 애니메이션이 transform 을 점유하므로 정적 회전을 걸면
 * 애니메이션이 덮어써 무의미하다 — 그래서 두 모드가 배타적이다.
 *
 * indeterminate 는 --animate-progress-indeterminate(linear 전용, translateX)가
 * 아니라 --animate-spinner(회전)를 재사용한다. reduced-motion 교체가 자동으로 따라온다.
 */
const progressCircleCva = cva({
	base: "",

	variants: {
		size: {
			sm: "ui:size-8",
			md: "ui:size-12",
			lg: "ui:size-16",
			xl: "ui:size-24",
		},

		mode: CIRCLE_MODE,
	},

	defaultVariants: { size: "md", mode: "determinate" },
});

/** circular 트랙 원 */
const progressCircleTrackCva = cva({
	base: "ui:stroke-track ui:fill-none",
});

/** circular 진행 원 */
const progressCircleBarCva = cva({
	base: "ui:fill-none",

	variants: {
		color: STROKE_COLOR,
	},

	defaultVariants: { color: "primary" },
});

export { progressBarCva, progressCircleBarCva, progressCircleCva, progressCircleTrackCva, progressTrackCva };

export type { PROGRESS_MODE };
