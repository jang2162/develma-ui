import type { ReactNode } from "react";
import { Label, ProgressBar as AriaProgressBar } from "react-aria-components";

import { StyledDiv } from "../../blocked-style.tsx";
import type { COLOR, DEFAULT_SIZE } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	progressBarCva,
	progressCircleBarCva,
	progressCircleCva,
	progressCircleTrackCva,
	progressTrackCva,
} from "./progress.styles.ts";

type ProgressBaseProps = {
	/** 현재 값 */
	value?: number;

	/** 최솟값 */
	minValue?: number;

	/** 최댓값 */
	maxValue?: number;

	/** 진행률을 알 수 없을 때 */
	isIndeterminate?: boolean;

	/** aria-valuetext 를 직접 지정한다. 없으면 formatOptions 로 자동 생성된다 */
	valueLabel?: ReactNode;

	/** 값 포맷 — 기본 {style:"percent"} */
	formatOptions?: Intl.NumberFormatOptions;

	/** 시각 표현 */
	variant?: "linear" | "circular";

	/** 원의 지름. 막대의 두께는 크기 3단계를 따르고, `sm` 만 언제나 4px 다. */
	size?: DEFAULT_SIZE;

	/** 채운 부분의 색. 기본은 진한 강조색 */
	color?: COLOR;

	/** 값 텍스트를 시각적으로도 노출한다 */
	showValue?: boolean;

	className?: string;
};

/**
 * 접근명이 될 수 있는 `ReactNode` — 빈 값 갈래를 걷어낸다.
 *
 * `ReactNode` 를 그대로 쓰면 `label={undefined}` · `label={null}` · `label={false}` 가 전부
 * 타입을 통과한다. 유니온이 막는 것은 `label` 을 **문법적으로 생략**한 경우뿐이라, 조건부 라벨의
 * 가장 흔한 패턴(`label={x ?? undefined}` · `label={cond ? x : undefined}`)이 그대로 새어
 * 무명 progressbar 를 만들었다.
 *
 * **`""` 는 여기서 못 막는다** — `Exclude<string, "">` 는 `string` 이라 빈 문자열이 `string` 에
 * 흡수된다. 애초에 `label={fileName}`(런타임에만 `""`)은 타입이 볼 수 없는 값이다. 그 칸은
 * 컴포넌트의 런타임 백스톱이 받는다.
 *
 * **`Meter` 에 같은 정의가 있다 — 합치지 않는 것이 현재 판정이다.** 이 라벨링 배선 전체
 * (`LabelNode` · `namesSomething` · 3갈래 유니온 · DEV 백스톱 · `aria-label` 삼항 · 조건부
 * `<Label>`)의 소비자는 `Progress`·`Meter` **둘**뿐이라 rule-of-three 미달이다. 재집계 결과와
 * 트리거 조건은 `Meter.tsx` 의 "공유 추출 판정" 절 한 곳에 적어 두었다(두 곳에 적으면 갈린다).
 */
type LabelNode = Exclude<ReactNode, undefined | null | boolean>;

/**
 * 접근명 출처는 **정확히 하나**여야 한다 — 타입으로 강제하고, 타입이 못 보는 칸은 런타임이 받는다.
 *
 * - `label` — `<Label>` 로 렌더되어 RAC 가 `aria-labelledby` 를 자동 배선한다. 시각적으로도 보인다.
 * - `aria-label` — 시각 라벨이 필요 없을 때.
 * - `aria-labelledby` — 라벨이 이미 화면 어딘가에 있을 때.
 *
 * 둘 이상 주면 RAC 가 `aria-labelledby` 에 **요소 자신의 id 까지** 병합해 접근명이 두 라벨의
 * 연결이 된다(실측: `label="업로드"` + `aria-label="에이리어 라벨"` → `"에이리어 라벨 업로드"`).
 * 하나도 안 주면 무명 progressbar 다(실측: `""`). JSDoc 으로만 적어 두면 둘 다 통과한다.
 *
 * 하이픈이 든 속성명은 TS 의 **미지-속성**(excess property) 검사에서 빠지지만
 * (`Omit<…, "aria-label">` 이 JSX 에서 무효였던 전례), 여기서는 `aria-label` 이 **선언된 prop**
 * 이라 JSX 속성 타입 검사가 그대로 적용된다 — 객체 리터럴·JSX 두 위치 모두에서 both/neither 가
 * `TS2322`(JSX 는 `TS2769`)로 막히는 것을 실측했다. 잠금은 `Progress.stories` 하단의
 * `@ts-expect-error` 지시들이다.
 *
 * **타입이 막는 범위는 여기까지다** — 값이 `""`(또는 공백뿐인 문자열)인 경우는 어느 위치에서도
 * 타입이 못 잡는다. 그래서 런타임 백스톱을 함께 둔다(`Progress` 본문 참조).
 */
type ProgressProps = ProgressBaseProps &
	(
		| { label: LabelNode; "aria-label"?: never; "aria-labelledby"?: never }
		| { label?: never; "aria-label": string; "aria-labelledby"?: never }
		| { label?: never; "aria-label"?: never; "aria-labelledby": string }
	);

/**
 * 이 값이 **접근명을 만들어 내는가**.
 *
 * 슬롯 판정(`hasContent`)보다 한 칸 엄격하다 — `hasContent` 는 `""` 를 "호출자가 의도한 값"으로
 * 보지만(빈 문자열도 렌더할 내용이다), **접근명 관점에서 `""` 는 무명과 같다.** 공백뿐인 문자열도
 * 접근명 계산에서 trim 되어 같은 결과다.
 *
 * 한계: `label={<span />}` 처럼 **텍스트가 없는 엘리먼트**는 여기서 "이름이 있다"로 본다. 값만
 * 보고는 렌더 결과의 텍스트를 알 수 없다. 실사용에서 나오는 갈래(조건부 `undefined`·빈 문자열)를
 * 덮는 것이 목적이다.
 */
const namesSomething = (node: ReactNode): boolean =>
	hasContent(node) && (typeof node !== "string" || node.trim() !== "");

/**
 * 접근명이 하나도 없을 때 마지막으로 붙는 이름.
 *
 * 무명 progressbar 는 스크린리더에서 "진행 표시줄" 이라고만 읽혀 **무엇의 진행인지** 알 수 없다.
 * 이름을 지어내는 것이 이상적이지는 않지만, 아무 이름도 없는 것보다는 낫다(WCAG 4.1.2).
 * 개발 중에는 아래 `console.error` 가 호출자에게 진짜 이름을 달라고 요구한다.
 */
const FALLBACK_ACCESSIBLE_NAME = "진행률";

/** SVG viewBox 기준 반지름 — 두께(strokeWidth)와 함께 viewBox 안에서 스케일된다 */
const CIRCLE_RADIUS = 20;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

/**
 * 진행 표시자 — **시간이 지나면 끝나는 작업**이 얼마나 됐는지 보여준다.
 *
 * ## `Meter` 와의 경계 (중요 — 고르기 전에 읽을 것)
 *
 * | 무엇을 나타내나                          | 컴포넌트   | role          |
 * | ---------------------------------------- | ---------- | ------------- |
 * | **진행 중인 작업**(업로드·저장·로딩)     | `Progress` | `progressbar` |
 * | **정적 측정값**(디스크 사용량·용량·점수) | `Meter`    | `meter`       |
 *
 * 판별식은 *"이 값이 저절로 100% 를 향해 가는가?"* 다 — 예면 `Progress`, 아니면 `Meter`.
 * 디스크 사용량 70% 는 저절로 100% 가 되지 않으므로 `Meter` 다. 화면은 거의 같아 보이지만
 * **role 이 다르고**(`progressbar` vs `meter`) 스크린리더가 다르게 읽는다.
 *
 * API 에도 경계의 증거가 양쪽으로 남아 있다.
 * - `Meter` 에는 `isIndeterminate` 가 **없다**(RAC `AriaMeterProps` 에도 없다) — "얼마나
 *   남았는지 모른다"는 진행 개념이라 측정값에는 성립하지 않는다.
 * - `Progress` 에는 `thresholds`(임계 색)가 **없다** — 진행률 40% 는 "주의"가 아니라 그냥 아직
 *   덜 된 것이다. 값이 좋고 나쁨을 갖는 것은 측정값 쪽 성질이다.
 *
 * 두 컴포넌트가 트랙·바 스타일을 **공유**하는 것은 의도된 것이다(`Meter` 가 이 파일의
 * `progressTrackCva`·`progressBarCva` 를 소비한다). 그래서 시각만으로는 구별되지 않고,
 * 한쪽이 다른 쪽 RAC 원시로 잘못 갈아끼워지면 화면은 그대로인 채 의미만 조용히 바뀐다 —
 * 그 회귀는 `Meter.stories` 의 `ProgressBoundary` 가드가 잡는다.
 *
 * ## 구현
 *
 * RAC `ProgressBar` 위에 얹는다 — role·aria-valuenow/min/max/valuetext 와
 * indeterminate 시 valuenow/valuetext 제거, 그리고 `<Label>` slot 배선을 전부 받는다.
 * RAC 는 껍데기와 render props 만 주므로 트랙·바 DOM 은 우리가 만든다.
 *
 * 값 변화에 transition 을 넣지 않는다 — 보간 중간값이 회귀 가드의 측정을 흔든다.
 */
const Progress = ({
	variant = "linear",
	size = "md",
	color = "primary",
	label,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	showValue = false,
	className,
	...rest
}: ProgressProps) => {
	// 세 이름 prop 은 갈래 전부에 선언돼 있어 구조분해가 성립한다(`never` 갈래에서는 undefined).
	const hasLabelSlot = namesSomething(label);
	const isLabelled = hasLabelSlot || namesSomething(ariaLabel) || namesSomething(ariaLabelledby);

	// 런타임 백스톱 — 타입이 못 보는 칸(값이 `""`·공백)에서 무명 progressbar 가 나가지 않게 한다.
	// 프로덕션 번들에서는 Vite 가 `import.meta.env.DEV` 를 `false` 로 치환해 통째로 사라진다.
	if (import.meta.env.DEV && !isLabelled) {
		console.error(
			`Progress: 접근명이 없습니다. label · aria-label · aria-labelledby 중 하나에 비어 있지 않은 값을 주세요. 임시로 "${FALLBACK_ACCESSIBLE_NAME}" 을 씁니다.`,
		);
	}

	return (
		<AriaProgressBar
			{...rest}
			// 라벨 슬롯이 이름을 못 만들면 `<Label>` 을 아예 렌더하지 않는다(아래). 빈 라벨을 그려 두면
			// RAC 가 `aria-labelledby` 에 **요소 자신의 id 까지** 묶어(위 JSDoc 참조) 접근명이
			// "폴백 + 빈 문자열"의 연결이 된다 — 실측으로 값은 같아도 이름 출처가 둘로 갈린다.
			aria-label={isLabelled ? ariaLabel : FALLBACK_ACCESSIBLE_NAME}
			aria-labelledby={ariaLabelledby}
			className={twMerge(
				variant === "circular"
					? "ui:flex ui:flex-col ui:items-center ui:gap-1"
					: "ui:grid ui:grid-cols-[minmax(0,1fr)_auto] ui:items-center ui:gap-x-2 ui:gap-y-1",
				className,
			)}
		>
			{({ percentage, valueText, isIndeterminate }) => {
				const mode = isIndeterminate ? "indeterminate" : "determinate";
				const hasValue = showValue && Boolean(valueText);

				return (
					<>
						{hasLabelSlot ? <Label className="ui:text-sub ui:font-semibold">{label}</Label> : null}

						{variant === "linear" ? (
							<div
								className={twMerge(
									progressTrackCva({ size }),
									// 숫자는 라벨이 있으면 그 줄 끝에, 없으면 막대 오른쪽에 놓인다.
									hasLabelSlot ? "ui:col-span-full ui:row-start-2" : !hasValue && "ui:col-span-full",
								)}
							>
								<StyledDiv
									className={progressBarCva({ color, mode })}
									// Tailwind 임의값 클래스는 빌드 타임 스캔이라 런타임 값에 쓸 수 없다.
									style={isIndeterminate ? undefined : { width: `${percentage ?? 0}%` }}
								/>
							</div>
						) : (
							<svg viewBox="0 0 48 48" aria-hidden="true" className={progressCircleCva({ size, mode })}>
								<circle cx="24" cy="24" r={CIRCLE_RADIUS} strokeWidth="4" className={progressCircleTrackCva()} />
								<circle
									cx="24"
									cy="24"
									r={CIRCLE_RADIUS}
									strokeWidth="4"
									strokeLinecap="round"
									className={progressCircleBarCva({ color })}
									strokeDasharray={
										isIndeterminate ? `${CIRCLE_CIRCUMFERENCE * 0.25} ${CIRCLE_CIRCUMFERENCE}` : CIRCLE_CIRCUMFERENCE
									}
									strokeDashoffset={isIndeterminate ? 0 : CIRCLE_CIRCUMFERENCE * (1 - (percentage ?? 0) / 100)}
								/>
							</svg>
						)}

						{hasValue ? (
							<span
								className={twMerge(
									"ui:text-sub ui:text-muted ui:tabular-nums",
									variant === "linear" && "ui:col-start-2 ui:row-start-1",
								)}
							>
								{valueText}
							</span>
						) : null}
					</>
				);
			}}
		</AriaProgressBar>
	);
};

export { Progress };

export type { ProgressBaseProps, ProgressProps };
