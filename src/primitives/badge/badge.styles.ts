import { cva } from "cva";

import { STATUS_SOFT, type STATUS_COLOR, TONE_FILL } from "../status-color.styles.ts";

/** 배지가 받는 색 — 상태 넷과 회색, 강조색 */
type BADGE_COLOR = STATUS_COLOR | "primary";

type BADGE_VARIANT = "soft" | "outline";

const OUTLINE: Record<BADGE_COLOR, string> = {
	default: "ui:border-control ui:text-fg",
	primary: "ui:border-accent-text ui:text-accent-text",
	danger: "ui:border-danger-text ui:text-danger-text",
	warn: "ui:border-warn-text ui:text-warn-text",
	success: "ui:border-success-text ui:text-success-text",
	info: "ui:border-info-text ui:text-info-text",
};

const SOFT: Record<BADGE_COLOR, string> = { ...STATUS_SOFT, primary: "ui:bg-accent-soft ui:text-accent-text" };

const colors = Object.keys(OUTLINE) as BADGE_COLOR[];

/** `variant` × `color` 의 색. `Chip` 도 쓴다. */
const BADGE_TONES = [
	...colors.map((color) => ({ variant: "soft" as const, color, className: SOFT[color] })),
	...colors.map((color) => ({ variant: "outline" as const, color, className: OUTLINE[color] })),
];

const badgeCva = cva({
	base: "ui:inline-flex ui:h-(--_ui-badge-h) ui:max-w-full ui:shrink-0 ui:items-center ui:justify-center ui:gap-1 ui:px-(--_ui-badge-px) ui:text-sub ui:font-semibold ui:whitespace-nowrap",

	variants: {
		variant: { soft: "", outline: "ui:border" },
		color: { default: "", primary: "", danger: "", warn: "", success: "", info: "" },
		shape: { rounded: "ui:rounded-sm", pill: "ui:rounded-full", "sharp-corner": "" },
	},

	compoundVariants: BADGE_TONES,

	defaultVariants: { color: "default", variant: "soft", shape: "rounded" },
});

/** 수를 적는 배지. 여백을 숫자 폭에서 빼서 한 자리가 어느 크기에서나 정사각이다. 숫자가 바뀌어도 폭이 흔들리지 않는다. */
const badgeCountCva = cva({
	base: "ui:relative ui:min-w-(--_ui-badge-h) ui:px-[calc((var(--_ui-badge-h)_-_1ch)/2)] ui:tabular-nums",
	variants: {
		solid: TONE_FILL,
		outline: { true: "ui:px-[calc((var(--_ui-badge-h)_-_1ch)/2_-_1px)]" },
	},
});

/** 겹침 배지의 점 — 숫자 없이 존재만 알린다 */
const dotCva = cva({
	base: "ui:block ui:size-2 ui:rounded-full ui:forced-colors:bg-[CanvasText]",
	variants: { color: TONE_FILL },
	defaultVariants: { color: "danger" },
});

/** 아이콘 위에 겹치는 숫자. 옅은 바탕은 아이콘과 섞여 안 보인다. */
const countCva = cva({
	base: "ui:flex ui:h-(--_ui-badge-h) ui:min-w-(--_ui-badge-h) ui:items-center ui:justify-center ui:rounded-full ui:px-1 ui:text-sub ui:font-semibold ui:whitespace-nowrap ui:tabular-nums ui:forced-colors:border",
	variants: { color: TONE_FILL },
	defaultVariants: { color: "danger" },
});

/**
 * 겹침 배지의 위치.
 * translate 로 모서리 밖으로 절반쯤 빼서 대상 위에 걸치게 한다.
 *
 * **이 배치는 LTR 전용이다.** `start`/`end`(`inset-inline-*`)는 논리 속성이라 RTL 에서
 * 물리 방향이 뒤집히지만, 짝지어진 `translate-x-1/2` 는 **물리 변환**이라 뒤집히지
 * 않는다. 그래서 RTL 에서는 배지가 inline-end 모서리에 붙은 뒤 **오른쪽으로** 자기 폭의
 * 절반만큼 더 밀려 트리거의 가로 중앙에 온다 — 실측(트리거 36×36 · 배지 20)으로 LTR 은
 * 배지 중심 36 = 트리거 오른쪽 모서리, RTL 은 배지 중심 96 으로 트리거 중앙 94 에서 2px,
 * inline-end 모서리 76 에서 20px 떨어진 자리다.
 *
 * 이 저장소는 한국어 단일 로케일이라 실害가 없어 고치지 않는다 — RTL 은 명시적 비목표이고,
 * `rtl:` 변형으로 물리 translate 를 뒤집으면 아무 로케일도 실행하지 않고 아무 스토리도 재지
 * 않는 죽은 코드가 된다. RTL 을 지원하게 되면 네 placement 의 `translate-x-*` 부호를 `rtl:`
 * 변형으로 뒤집고 `BadgeWrapper.stories` 의 `Placements` 가드에 RTL 케이스를 추가해야 한다.
 */
const badgeWrapperPositionCva = cva({
	// pointer-events-none — 배지는 aria-hidden 장식이지만 기본 상태로는 여전히
	// 포인터 이벤트를 받는다. absolute 로 트리거 위에 겹치므로, 이게 없으면
	// 겹친 영역에서 elementFromPoint 가 트리거가 아니라 배지를 반환해 클릭이
	// 죽는다(트리거가 36×36 이면 겹침이 약 9%, 실측 ~114px² 데드존).
	base: "ui:pointer-events-none ui:absolute ui:z-10",

	variants: {
		placement: {
			"top-end": "ui:end-0 ui:top-0 ui:translate-x-1/2 ui:-translate-y-1/2",
			"top-start": "ui:start-0 ui:top-0 ui:-translate-x-1/2 ui:-translate-y-1/2",
			"bottom-end": "ui:end-0 ui:bottom-0 ui:translate-x-1/2 ui:translate-y-1/2",
			"bottom-start": "ui:start-0 ui:bottom-0 ui:-translate-x-1/2 ui:translate-y-1/2",
		},
	},

	defaultVariants: { placement: "top-end" },
});

/** `IconButton` 안의 배지. 아이콘의 오른쪽 위 귀퉁이를 조금만 가린다. */
const iconBadgePositionCva = cva({
	base: "ui:pointer-events-none ui:absolute ui:z-10",
	variants: {
		kind: { count: "ui:start-[calc(100%_-_6px)] ui:bottom-[calc(100%_-_6px)]", dot: "ui:-end-[3px] ui:-top-[3px]" },
	},
	defaultVariants: { kind: "count" },
});

export { BADGE_TONES, badgeCountCva, badgeCva, badgeWrapperPositionCva, countCva, dotCva, iconBadgePositionCva };

export type { BADGE_COLOR, BADGE_VARIANT };
