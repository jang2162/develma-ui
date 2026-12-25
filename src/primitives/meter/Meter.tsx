import { type ReactNode, useId } from "react";
import { Label, Meter as AriaMeter } from "react-aria-components";

import { StyledDiv } from "../../blocked-style.tsx";
import type { COLOR } from "../../constant.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { progressBarCva, progressTrackCva } from "../progress/progress.styles.ts";
import { type METER_ZONE, THRESHOLD_TICK, ZONE_COLOR, ZONE_PATTERN } from "./meter.styles.ts";

/**
 * 임계 경계 — HTML `<meter>` 의 `low`·`high`·`optimum` 과 **같은 의미**다.
 *
 * 값은 전부 `minValue`~`maxValue` **같은 축의 좌표**다(백분율이 아니다). 생략하면 명세의
 * 기본값을 쓴다 — `low`=`minValue` · `high`=`maxValue` · `optimum`=중점. 명세 기본값은
 * 짐작이 아니라 실측이다(Chromium, `<meter min=0 max=100>` 의 IDL 게터가 그대로 돌려준다):
 *
 * ```
 * <meter min=0 max=100 value=50>            → low 0   high 100 optimum 50
 * <meter min=20 max=80 value=50>            → low 20  high 80  optimum 50
 * <meter … low=-10>                         → low 0        (min 으로 클램프)
 * <meter … high=200>                        → high 100     (max 로 클램프)
 * <meter … low=80 high=20>                  → high 80      (low 아래로 못 내려간다)
 * <meter … optimum=500>                     → optimum 100  (max 로 클램프)
 * ```
 *
 * **"같은 의미다"는 경계까지 포함한다.** 경계값(`value === low` / `value === high`)이 어느
 * 구간으로 가는지는 `optimum` 의 위치에 따라 세 갈래로 갈리는데, 그 세 갈래를 전부 재현했다
 * (`resolveMeterZone` 의 실측표. 네이티브 54칸 전수 대조 불일치 0). 이 문장이 계약이므로
 * 한 갈래라도 어긋나면 계약 위반이다 — 실제로 앞선 구현이 한 갈래만 맞았다.
 *
 * `thresholds` 를 주면 바 색이 **값에서 계산**되므로 `color` 를 함께 줄 수 없다(타입으로 막는다).
 */
type MeterThresholds = {
	/** 낮은 쪽 경계. 생략하면 `minValue` */
	low?: number;

	/** 높은 쪽 경계. 생략하면 `maxValue`(그리고 `low` 아래로는 내려가지 않는다) */
	high?: number;

	/** 이상적인 값이 있는 지점. 생략하면 `minValue`~`maxValue` 의 중점 */
	optimum?: number;
};

type MeterBaseProps = {
	/** 현재 측정값 */
	value?: number;

	/** 최솟값 */
	minValue?: number;

	/** 최댓값 */
	maxValue?: number;

	/** `aria-valuetext` 를 직접 지정한다. 없으면 `formatOptions` 로 자동 생성된다 */
	valueLabel?: ReactNode;

	/** 값 포맷 — 기본 `{style:"percent"}`. 용량 게이지라면 `{style:"unit", unit:"gigabyte"}` 등 */
	formatOptions?: Intl.NumberFormatOptions;

	/** 값 텍스트를 시각적으로도 노출한다 */
	showValue?: boolean;

	/**
	 * 추가 설명 요소의 id. `thresholds` 를 쓰면 컴포넌트가 만드는 구간 설명 id 와 **함께** 배선된다
	 * (덮어쓰지 않는다) — 선언하지 않으면 우리 값이 호출자 것을 조용히 지운다.
	 */
	"aria-describedby"?: string;

	className?: string;
};

/**
 * 색은 **하나의 출처**에서만 온다 — 호출자가 정하거나(`color`), 값에서 계산되거나(`thresholds`).
 *
 * ## 왜 우선순위가 아니라 상호배타인가 (API 설계 결정)
 *
 * 바는 색이 하나다. 둘을 다 받으면 반드시 한쪽이 진다.
 *
 * - **"`color` 가 이긴다"** 로 두면 `thresholds` 가 조용히 죽는다. 게다가 `color` 는 기본값이
 *   있어서(`primary`) *명시적으로 준 primary* 와 *기본값 primary* 를 런타임에 구별할 수 없다 —
 *   기본값을 `undefined` 로 바꾸는 우회는 `Progress` 와 기본색이 갈리는 대가를 부른다.
 * - **"`thresholds` 가 이긴다"** 로 두면 호출자가 준 `color` 가 조용히 죽는다. "왜 내 색이 안
 *   먹지"는 이 저장소가 반복해 잡아 온 **조용한 무시** 계열 결함이다.
 * - **상호배타**면 그 선택을 **컴파일 단계에서** 하게 만든다. 둘 다 주는 것은 모순된 요구이지
 *   합리적인 조합이 아니다. 라벨 3갈래 유니온·`ToggleButton` 판별 유니온과 같은 기법이다.
 *
 * 구간 → 색 매핑(`optimal`=success · `suboptimal`=warn · `least-good`=danger)은 고정이다.
 * 팔레트를 바꾸고 싶으면 `thresholds` 를 쓰지 말고 `color` 를 값에 따라 직접 계산해 넘기면 된다.
 */
type MeterColorProps = { color?: COLOR; thresholds?: never } | { color?: never; thresholds: MeterThresholds };

/**
 * 접근명이 될 수 있는 `ReactNode` — 빈 값 갈래를 걷어낸다.
 *
 * `Progress` 의 `LabelNode` 와 **글자까지 같은 정의**다(주석을 걷어낸 코드 대조로 확인). 합치지
 * 않는 이유는 `rule-of-three` 다 — 이 배선의 소비자는 `Progress`·`Meter` **둘**뿐이다. 근거와
 * 트리거는 아래 컴포넌트 JSDoc 의 "공유 추출 판정" 절에 적었다.
 */
type LabelNode = Exclude<ReactNode, undefined | null | boolean>;

/**
 * 접근명 출처는 **정확히 하나**여야 한다 — 타입으로 강제하고, 타입이 못 보는 칸은 런타임이 받는다.
 *
 * `Progress` 와 같은 계약을 **의도적으로 그대로** 적용한다. 무명 meter 는 무명 progressbar 와
 * 정확히 같은 문제이고(스크린리더가 "무엇의 측정값인지" 모른다), RAC 실측에서도 라벨을 하나도
 * 주지 않으면 `aria-label`·`aria-labelledby` 가 **둘 다 붙지 않아** 접근명이 `""` 였다.
 * 둘 이상 주면 RAC 가 `aria-labelledby` 에 **요소 자신의 id 까지** 병합해 접근명이 두 라벨의
 * 연결이 된다(실측: `aria-label="에이리어 라벨"` + `<Label>슬롯 라벨</Label>` →
 * `aria-labelledby="자기id 라벨id"` → 접근명 `"에이리어 라벨 슬롯 라벨"`).
 *
 * 타입이 막는 범위도 같다 — `label=""` 은 어느 위치에서도 막히지 않으므로 런타임 백스톱을 둔다.
 */
type MeterProps = MeterBaseProps &
	MeterColorProps &
	(
		| { label: LabelNode; "aria-label"?: never; "aria-labelledby"?: never }
		| { label?: never; "aria-label": string; "aria-labelledby"?: never }
		| { label?: never; "aria-label"?: never; "aria-labelledby": string }
	);

/**
 * 이 값이 **접근명을 만들어 내는가**.
 *
 * 슬롯 판정(`hasContent`)보다 한 칸 엄격하다 — 접근명 관점에서 `""` 와 공백뿐인 문자열은 무명이다.
 * `Progress` 의 동명 함수와 글자까지 같은 정의다(위 `LabelNode` 와 같은 이유로 합치지 않는다).
 */
const namesSomething = (node: ReactNode): boolean =>
	hasContent(node) && (typeof node !== "string" || node.trim() !== "");

/**
 * 값 축 좌표 → 0~100 백분율.
 *
 * 임계 경계를 **트랙 폭과 같은 축**으로 옮겨 둔다 — 그래야 눈금 위치와 바 끝이 어긋날 수 없다.
 * `maxValue <= minValue` 나 비유한 값은 0 으로 접는다(RAC 는 이 경우 `percentage` 가 NaN 이 되지만,
 * 우리 계산이 거기서 `NaN%` 좌표를 만들어 눈금을 화면 밖으로 보내지는 않게 한다).
 */
const toPercent = (value: number, minValue: number, maxValue: number): number => {
	const span = maxValue - minValue;
	if (!Number.isFinite(span) || span <= 0) return 0;

	return Math.min(100, Math.max(0, ((value - minValue) / span) * 100));
};

/**
 * 임계 경계를 백분율로 정규화한다 — HTML `<meter>` 의 클램프 규칙 그대로(위 실측표).
 *
 * `high` 가 `low` 아래로 내려가지 않는 것은 명세 규칙이고, 그 결과 `low === high` 면 가운데
 * 구간이 한 점으로 붕괴한다(실측에서도 `[50,50)` 이 비어 값 50 이 높은 쪽으로 갔다).
 */
const normalizeThresholds = (thresholds: MeterThresholds, minValue: number, maxValue: number) => {
	const lowPercent = toPercent(thresholds.low ?? minValue, minValue, maxValue);
	const highPercent = Math.max(lowPercent, toPercent(thresholds.high ?? maxValue, minValue, maxValue));
	const optimumPercent = toPercent(thresholds.optimum ?? (minValue + maxValue) / 2, minValue, maxValue);

	return { lowPercent, highPercent, optimumPercent };
};

/**
 * 값이 어느 등급인가 — **HTML `<meter>` 의 렌더 규칙을 실측으로 재현한 것**이다.
 *
 * ## 뒤집힘 (Chromium, `<meter min=0 max=100 low=30 high=70>`)
 *
 * | optimum  | value=15 | value=50 | value=85 |
 * | -------- | -------- | -------- | -------- |
 * | 10       | 초록     | 노랑     | **빨강** |
 * | 50       | 노랑     | 초록     | 노랑     |
 * | 90       | **빨강** | 노랑     | 초록     |
 * | (생략=50) | 노랑     | 초록     | 노랑     |
 *
 * **좋음/나쁨이 뒤집힌다** — value=15 는 `optimum=10` 에서 최적이고 `optimum=90` 에서 최악이다.
 * 짐작으로 "값이 크면 위험"이라 구현하면 절반의 경우에 정확히 반대로 칠한다.
 *
 * ## 경계 귀속 — **`optimum` 의 위치에 따라 세 갈래로 갈린다**
 *
 * 경계값은 **언제나 `optimum` 에 가까운(= 더 좋은) 쪽 구간에 귀속된다.** 그래서 `<` 와 `<=` 의
 * 자리가 갈래마다 다르다. 아래는 같은 `low=30 high=70` 에서 경계 6칸을 픽셀로 읽은 값이다
 * (의사요소 `getComputedStyle` 은 Chromium 이 노출하지 않아 전부 `rgba(0,0,0,0)` 이 나온다 —
 * 세 값 의사요소에 순색을 주고 스크린샷 픽셀을 디코드했다. 54칸 전수 불일치 0):
 *
 * | value | `optimum=10` (< low) | `optimum` 생략·30·50·70 (가운데) | `optimum=90` (> high) |
 * | ----- | -------------------- | -------------------------------- | --------------------- |
 * | 29.9  | 초록                 | 노랑                             | 빨강                  |
 * | **30**(=low)  | **초록**     | **초록**                         | **노랑**              |
 * | 30.1  | 노랑                 | 초록                             | 노랑                  |
 * | 69.9  | 노랑                 | 초록                             | 노랑                  |
 * | **70**(=high) | **노랑**     | **초록**                         | **초록**              |
 * | 70.1  | 빨강                 | 노랑                             | 초록                  |
 *
 * 앞선 구현은 이 표를 `[min, low)` · `[low, high)` · `[high, max]` **한 갈래로 통일**했다.
 * 그 규칙은 `optimum > high` 열에서만 맞고 나머지 두 열에서는 경계가 한 칸씩 어긋난다 —
 * 특히 **`optimum` 을 생략한 기본 모드**에서 `value === high` 가 정상(초록)이어야 하는데
 * 주의(노랑)로 칠해졌다(가장 흔한 입력이다).
 *
 * ## 규칙
 *
 * 1. `optimum < low` → **낮은 쪽이 최적**. 경계는 아래쪽으로 붙는다: `[min, low]` ·
 *    `(low, high]` · `(high, max]`
 * 2. `optimum > high` → **높은 쪽이 최적**. 경계는 위쪽으로 붙는다: `[high, max]` ·
 *    `[low, high)` · `[min, low)`
 * 3. 그 사이(`low ≤ optimum ≤ high`) → **가운데가 최적**이고 양끝 경계를 **둘 다 포함**한다
 *    (`[low, high]`). 이 갈래에서는 `least-good` 가 **도달 불가**다 — 바깥은 전부 `suboptimal`
 *    이라 빨강이 아예 안 나온다(`optimum` 이 정확히 `low`/`high` 위인 경우도 여기다).
 *
 * `low` 만 주면(`high` 는 `max` 기본) 높은 쪽 구간이 한 점으로 줄어 사실상 빨강이 안 나온다 —
 * 세 색을 다 쓰려면 `low`·`high` 를 **둘 다** 안쪽에 두고 `optimum` 을 바깥 구간에 둬야 한다.
 *
 * 가드 `ThresholdBoundaries` 가 세 갈래 × `value === low`/`value === high` 를 전부 깐다.
 * 한 갈래의 부등호만 되돌리는 변이는 **그 갈래의 칸만** FAIL 한다(변이 3건으로 확인).
 */
const resolveMeterZone = (
	percent: number,
	{ lowPercent, highPercent, optimumPercent }: ReturnType<typeof normalizeThresholds>,
): METER_ZONE => {
	if (optimumPercent < lowPercent) {
		return percent <= lowPercent ? "optimal" : percent <= highPercent ? "suboptimal" : "least-good";
	}

	if (optimumPercent > highPercent) {
		return percent >= highPercent ? "optimal" : percent >= lowPercent ? "suboptimal" : "least-good";
	}

	return percent < lowPercent || percent > highPercent ? "suboptimal" : "optimal";
};

/**
 * 정적 수치 게이지 — 알려진 범위 안의 **측정값**을 보여준다.
 *
 * ## `Progress` 와의 경계 (중요)
 *
 * | 무엇을 나타내나                          | 컴포넌트   | role          |
 * | ---------------------------------------- | ---------- | ------------- |
 * | **진행 중인 작업**(업로드·저장·로딩)     | `Progress` | `progressbar` |
 * | **정적 측정값**(디스크 사용량·용량·점수) | `Meter`    | `meter`       |
 *
 * 판별식은 *"이 값이 저절로 100% 를 향해 가는가?"* 다 — 예면 `Progress`, 아니면 `Meter`.
 * `Meter` 에 `isIndeterminate` 가 **없는 것**이 이 경계의 API 상 증거다(RAC `AriaMeterProps`
 * 에도 없다): "얼마나 남았는지 모른다"는 진행 개념이고 측정값에는 성립하지 않는다.
 * 반대로 `Progress` 에 `thresholds` 가 없는 것도 같은 경계다 — 진행률 40% 는 "주의"가 아니라
 * 그냥 아직 덜 된 것이다.
 *
 * ## RAC 실측 (react-aria-components)
 *
 * - `Meter`·`MeterContext` 는 **stable** 이다(`UNSTABLE_` 접두사 없음).
 * - `useMeter` 는 `useProgressBar` 를 그대로 부르고 **`role` 만 갈아끼운다** →
 *   DOM 은 `<div role="meter" aria-valuenow/min/max aria-valuetext>` 다(1.23.0 부터. 1.19.0 은
 *   `"meter progressbar"` 라는 ARIA **폴백 role 목록**이었다).
 *   어느 쪽이든 테스트 질의는 첫 토큰만 본다 — **`getByRole("progressbar")` 로는 찾을 수 없다.**
 * - 범위 밖 값은 clamp 된다(`value=999`, `max=100` → `aria-valuenow="100"`).
 * - `<Label>` 은 `<span>` 으로 렌더되고 `aria-labelledby` 가 자동 배선된다.
 * - **임계 계산은 RAC 가 해 주지 않는다**(dist 소스 확인) — `Meter` 는 `clamp` 와 `percentage`
 *   까지만 하고 `low`/`high`/`optimum` 개념 자체가 없다. 위 `resolveMeterZone` 이 우리 것이다.
 * - `aria-describedby` 는 통과한다 — RAC `Meter` 자신의 `filterDOMProps(props, {global:true})`
 *   는 라벨 계열을 막지만, `useProgressBar` 가 `filterDOMProps(props, {labelable:true})` 로
 *   따로 받아 `progressBarProps` 에 병합하기 때문이다(가드 `ThresholdDescription` 이 실측한다).
 *
 * ## 임계 색 (`thresholds`)
 *
 * `low`/`high`/`optimum` 의 의미와 뒤집힘 규칙은 `resolveMeterZone` 의 실측표에 있다.
 * 색은 **새 토큰 없이** 기존 semantic 셋(success/warn/danger)에 앉혔다(`meter.styles.ts`).
 *
 * **`aria-valuetext` 에는 구간 이름을 섞지 않는다.** 두 가지 이유다.
 * ① `valueLabel` 이 이미 그 자리다 — RAC 는 `valueLabel` 이 있으면 포맷을 **통째로 대체**하므로
 *    (`useProgressBar` 실측: `if (!isIndeterminate && !valueLabel)`), 우리가 구간을 덧붙이려면
 *    `formatOptions.style === "percent" ? percentage : value` 라는 **업스트림 분기를 복제**해야
 *    한다. 규칙 복제는 이 저장소가 pytest `-rA` 오탐에서 값비싸게 배운 드리프트 원인이다.
 * ② 값 텍스트는 값이어야 한다. 구간은 값에 대한 **해석**이라 설명(`aria-describedby`)이 맞다.
 *
 * 그래서 채널을 **셋**으로 나눈다.
 *
 * | 채널                    | 무엇을 나르나                    | 어디에                    |
 * | ----------------------- | -------------------------------- | ------------------------- |
 * | 바 색                   | 등급                             | `ZONE_COLOR`              |
 * | **바 무늬**             | **등급**(색을 지워도 남는다)     | `ZONE_PATTERN`            |
 * | 눈금                    | 경계 위치(등급 아님)             | `THRESHOLD_TICK`          |
 * | `aria-describedby`      | 등급(sr-only 구간 이름)          | `labels.meterOptimal` 들    |
 *
 * WCAG 1.4.1 을 지는 것은 **무늬**다. 앞선 구현은 눈금이 그 역할을 한다고 적었는데 실측이
 * 뒤집었다 — `low`/`high`/`value` 가 같고 `optimum` 만 반대인 두 게이지는 눈금 위치·바 폭·트랙
 * 높이가 **전부 같고 색만 다르다**. 등급을 정하는 `optimum` 이 화면에 표시되지 않기 때문이다.
 * 근거와 대체 설계는 `meter.styles.ts` 의 `ZONE_PATTERN` JSDoc 에 있다.
 *
 * ## 원형 다이얼 — **이번에도 만들지 않는다** (근거는 "사용처 0"이 아니다)
 *
 * `Progress` 의 원형을 그대로 복사하면 **기하가 답을 못 준다.**
 * ① 등급의 비-색 채널이 **얹힐 자리가 없다.** linear 에서 무늬는 바의 `background-image` 라
 *    폭(값)과 축이 갈려 공존한다. circular 의 바는 `<circle>` 의 **stroke** 이고, 그 결을
 *    나눌 유일한 축인 `strokeDasharray`/`strokeDashoffset` 은 이미 **값 자체를 그리는 데**
 *    쓰이고 있다(`Progress.tsx` 의 circular 갈래). 즉 무늬를 넣으려면 값 표시 기구를 다시
 *    설계해야 한다. 덤으로 `progressCircleCva` 는 **꽉 찬 원**(`strokeDasharray` = 전체 둘레
 *    + `-rotate-90`)이라 0%와 100%가 같은 자리에 놓여 값 읽기 자체가 끝에서 모호하다 —
 *    다이얼 관용구가 전제하는 부분 스윕(예: 270°) 축은 `Progress` 에도 없다.
 *    (눈금 자체는 걸림돌이 아니다. 끝점 눈금은 어차피 걷어내고 `low`/`high` 의 **내부** 눈금만
 *    그리므로 꽉 찬 원에서도 서로 다른 각에 놓인다 — 예: 30%→108°, 70%→252°.)
 * ② 무늬 없이 색만 옮기면 `thresholds` 가 **circular 에서만** 1.4.1 비-색 채널을 잃는다.
 *    "한쪽 갈래에서만 조용히 죽는 접근성"은 이 저장소가 이미 당한 실패 형태다(긴 본문 Dialog 의
 *    `max-h-full` 이 Drawer 에서는 무사해 스토리가 못 잡았다).
 * ③ 그렇다고 색만 옮기면 남는 것은 `Progress(circular)` 와 **role 만 다른 쌍둥이**다.
 *    그래서 원형은 두지 않는다.
 *
 * **트리거**: 부분 스윕 다이얼 기하가 실제로 필요해지는 순간. 그때 스윕 각은 `Progress` 에도
 * 없는 축이므로 `Meter` 안에서 결정하지 말고 **공유 게이지 기하**로 설계할 것.
 *
 * ## `Progress` 와 나눠 쓰는 것
 *
 * 트랙과 바의 스타일은 `progress.styles.ts` 를 그대로 import 한다. 라벨을 잇는 코드는 `Progress` 와 거의 같지만 폴백
 * 문구와 오류 앞머리가 다르고 쓰는 곳이 둘뿐이라 따로 둔다. 같은 코드를 쓰는 부품이 하나 더 생기면 그때 한 곳으로 올린다.
 *
 * 값 변화에 transition 을 넣지 않는다 — 보간 중간값이 회귀 가드의 측정을 흔든다(`Progress` 동일).
 */
const Meter = ({
	color = "primary",
	thresholds,
	minValue = 0,
	maxValue = 100,
	label,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledby,
	"aria-describedby": ariaDescribedby,
	showValue = false,
	className,
	...rest
}: MeterProps) => {
	const labels = useLabels();
	// `aria-valuetext` 에 섞지 않는 까닭은 위의 "임계 색" 절에 적었다.
	const zoneTexts = {
		optimal: labels.meterOptimal,
		suboptimal: labels.meterSuboptimal,
		"least-good": labels.meterPoor,
	};
	// 세 이름 prop 은 갈래 전부에 선언돼 있어 구조분해가 성립한다(`never` 갈래에서는 undefined).
	const hasLabelSlot = namesSomething(label);
	const isLabelled = hasLabelSlot || namesSomething(ariaLabel) || namesSomething(ariaLabelledby);

	// 구간 설명의 id 는 값과 무관하게 고정이다 — 값에 따라 바뀌는 것은 **내용**뿐이라
	// `aria-describedby` 를 렌더 프롭 밖(요소 자신)에서 배선할 수 있다.
	const zoneDescriptionId = useId();
	const describedBy = [ariaDescribedby, thresholds ? zoneDescriptionId : undefined].filter(Boolean).join(" ");

	// 런타임 백스톱 — 타입이 못 보는 칸(값이 `""`·공백)에서 무명 meter 가 나가지 않게 한다.
	// 프로덕션 번들에서는 Vite 가 `import.meta.env.DEV` 를 `false` 로 치환해 통째로 사라진다.
	if (import.meta.env.DEV && !isLabelled) {
		console.error(
			`Meter: 접근명이 없습니다. label · aria-label · aria-labelledby 중 하나에 비어 있지 않은 값을 주세요. 임시로 "${labels.meter}" 을 씁니다.`,
		);
	}

	// `minValue`/`maxValue` 는 RAC 에 **우리가 명시해서** 넘긴다. 임계 백분율을 같은 두 수로
	// 계산하므로 RAC 의 기본값을 추측할 필요가 없다(추측하면 업스트림이 바뀔 때 조용히 갈린다).
	const bounds = thresholds ? normalizeThresholds(thresholds, minValue, maxValue) : null;

	return (
		<AriaMeter
			{...rest}
			minValue={minValue}
			maxValue={maxValue}
			// 빈 라벨을 그려 두면 RAC 가 `aria-labelledby` 에 요소 자신의 id 까지 묶어 접근명이
			// "폴백 + 빈 문자열"의 연결이 된다 — 이름을 못 만드는 슬롯은 아예 렌더하지 않는다.
			aria-label={isLabelled ? ariaLabel : labels.meter}
			aria-labelledby={ariaLabelledby}
			aria-describedby={describedBy === "" ? undefined : describedBy}
			className={twMerge(
				"ui:relative ui:grid ui:grid-cols-[minmax(0,1fr)_auto] ui:items-center ui:gap-x-2 ui:gap-y-1",
				className,
			)}
		>
			{({ percentage, valueText }) => {
				const hasValue = showValue && Boolean(valueText);
				const zone = bounds ? resolveMeterZone(percentage, bounds) : null;

				return (
					<>
						{hasLabelSlot ? <Label className="ui:text-sub ui:font-semibold ui:text-fg">{label}</Label> : null}

						<div
							className={twMerge(
								progressTrackCva(),
								bounds && "ui:relative",
								// 숫자의 자리는 `Progress` 와 같다: 라벨 줄 끝, 라벨이 없으면 막대 오른쪽.
								hasLabelSlot ? "ui:col-span-full ui:row-start-2" : !hasValue && "ui:col-span-full",
							)}
						>
							<StyledDiv
								className={progressBarCva({ color: zone === null ? color : ZONE_COLOR[zone] })}
								// Tailwind 임의값 클래스는 빌드 타임 스캔이라 런타임 값에 쓸 수 없다.
								// 무늬(등급의 비-색 채널)도 여기서 얹는다 — 바의 `background-color` 는
								// `progressBarCva` 소유이고 무늬는 그 **위**에 오는 `background-image` 라 축이 다르다.
								style={{ width: `${percentage}%`, backgroundImage: zone === null ? undefined : ZONE_PATTERN[zone] }}
							/>

							{/* 눈금은 바 **뒤에** 그린다 — 같은 스택 안에서 나중 형제가 위에 깔린다.
							    트랙의 첫 자식이 바라는 전제를 유지해야 기존 기하 가드가 계속 성립한다.
							    양 끝(0%·100%)에 걸리는 눈금은 트랙 테두리와 겹쳐 정보가 되지 않으므로 뺀다.
							    `low === high` 면 두 경계가 같은 좌표라 눈금 하나로 접는다 — 겹쳐 그려도 화면은
							    똑같아 정보가 늘지 않는데, 개수를 세는 가드는 "둘"을 보고 안심한다. */}
							{bounds === null
								? null
								: (
										[
											["low", bounds.lowPercent],
											["high", bounds.highPercent],
										] as const
									)
										.filter(
											([edge, percent]) =>
												percent > 0 && percent < 100 && !(edge === "high" && percent === bounds.lowPercent),
										)
										.map(([edge, percent]) => (
											<StyledDiv
												key={edge}
												data-meter-tick={edge}
												aria-hidden="true"
												className={THRESHOLD_TICK}
												style={{ left: `${percent}%` }}
											/>
										))}
						</div>

						{hasValue ? (
							<span className="ui:col-start-2 ui:row-start-1 ui:text-sub ui:text-muted ui:tabular-nums">
								{valueText}
							</span>
						) : null}

						{zone === null ? null : (
							<span id={zoneDescriptionId} className="ui:sr-only">
								{zoneTexts[zone]}
							</span>
						)}
					</>
				);
			}}
		</AriaMeter>
	);
};

export { Meter };

export type { MeterBaseProps, MeterColorProps, MeterProps, MeterThresholds };
