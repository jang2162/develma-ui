import type { COLOR } from "../../constant.ts";

/**
 * 임계 구간 — HTML `<meter>` 의 세 등급을 그대로 옮긴다.
 *
 * 이름은 명세 용어다(`optimum`/`suboptimum`/`even less good`). "좋음/보통/나쁨"이 아니라
 * **최적점에서 얼마나 먼가**를 뜻한다 — `optimum` 이 어디에 있느냐에 따라 같은 값이
 * `optimal` 도 `least-good` 도 된다(`Meter.tsx` 의 `resolveMeterZone` 실측표).
 */
type METER_ZONE = "optimal" | "suboptimal" | "least-good";

/**
 * 구간 → 바 색. **새 토큰을 만들지 않는다** — 기존 semantic 6색 중 셋을 쓴다.
 *
 * `color-surface.styles.ts` 가 색 표면 3단계를 만들며 세운 방침("새 토큰을 만들지 않는다")과
 * 같은 판단이다. 여기서 필요한 것은 "정상/주의/위험"이라는 **의미 축**이고 그 축은 이미
 * `success`/`warn`/`danger` 로 존재한다. 색을 새로 뽑으면 같은 의미의 두 번째 팔레트가 생긴다.
 *
 * 다크 대비 실측(`scripts` 없이 팔레트 hex 로 CIEDE2000 직접 계산 + 스토리에서
 * `getComputedStyle` 재측정)은 `Meter.stories` 의 `ThresholdColorContrast` 가 잠근다.
 * 배경끼리는 대비비를 게이트로 쓸 수 없으므로(이 팔레트 전수 1.00~1.70) ΔE00 을 쓴다.
 */
const ZONE_COLOR: Record<METER_ZONE, COLOR> = {
	optimal: "success",
	suboptimal: "warn",
	"least-good": "danger",
};

/**
 * 구간의 접근명 표기 — `aria-describedby` 로만 나간다(화면 쪽 채널은 `ZONE_PATTERN` 이 진다).
 *
 * `aria-valuetext` 에 섞지 않는 이유는 `Meter.tsx` 의 "임계 색" 절에 적었다.
 * 한국어 하드코딩은 이 저장소의 단일 로케일 정책대로다.
 */
const ZONE_DESCRIPTION: Record<METER_ZONE, string> = {
	optimal: "정상 범위",
	suboptimal: "주의 범위",
	"least-good": "위험 범위",
};

/**
 * 구간 → **바 무늬**. WCAG 1.4.1 의 비-색 채널을 **여기서** 진다.
 *
 * ## 왜 눈금이 아니라 무늬인가
 *
 * 앞선 구현은 `low`·`high` 눈금을 1.4.1 의 비-색 채널이라고 적었다. **실측하면 아니다** —
 * 색이 나르는 정보는 **등급**(정상/주의/위험)이고 등급은 `optimum` 이 정하는데, `optimum` 은
 * 화면에 아무 표시가 없다. `low`·`high`·`value` 가 같고 `optimum` 만 반대인 두 게이지를 재면
 * 눈금 위치·바 폭·트랙 높이가 **전부 같고 색만 다르다**. 즉 눈금은 "값이 어느 구간인가"(위치)
 * 만 나르지 "그 구간이 좋은가 나쁜가"를 나르지 못한다.
 *
 * 그래서 등급을 **무늬 밀도**라는 별도 축에 얹는다. 색을 흑백으로 만들어도 세 등급이 남는다.
 *
 * | 구간         | 무늬            | 읽히는 방식              |
 * | ------------ | --------------- | ------------------------ |
 * | `optimal`    | 없음(민무늬)    | 깨끗한 바 = 정상         |
 * | `suboptimal` | 45° 빗금        | 결이 하나 = 주의         |
 * | `least-good` | 45°+135° 교차빗금 | 결이 둘(격자) = 위험     |
 *
 * 밀도가 등급과 **단조**라 순서 자체가 정보다(민무늬 → 빗금 → 격자).
 *
 * ## 색과 구현
 *
 * 무늬 색은 눈금과 **같은 `outline` 토큰**이다 — 아래 `THRESHOLD_TICK` 이 적은 실측 근거
 * (트랙·세 존 전부와 가장 고르게 떨어진다)가 그대로 적용된다. 다만 눈금은 Tailwind 클래스로,
 * 무늬는 **인라인 `background-image`** 로 얹는다. 바의 `background-color` 는 `progressBarCva`
 * 소유이고 무늬는 그 **위에** 그려져야 하므로 축이 다르다(`background-image` 가 색 위에 온다).
 *
 * 하드 스톱(`0 2px` · `2px 6px`)이라 보간 구간이 없다 — `transparent` 로 인한 검은 프린지가
 * 생기지 않는다. `least-good` 는 같은 빗금 둘을 각도만 바꿔 겹친다(위 레이어의 투명 칸으로
 * 아래 레이어가 비친다).
 *
 * `Meter.stories` 의 `ThresholdPattern` 이 잠근다 — 세 값이 서로 다른지, 무늬 색이 자기 바
 * 색과 ΔE00 ≥ 3 으로 떨어지는지, 그리고 **`optimum` 만 반대인 두 게이지가 무늬로 갈리는지**.
 */
const ZONE_PATTERN: Record<METER_ZONE, string | undefined> = {
	optimal: undefined,
	suboptimal: "repeating-linear-gradient(45deg, var(--ui-control) 0 2px, transparent 2px 6px)",
	"least-good":
		"repeating-linear-gradient(45deg, var(--ui-control) 0 2px, transparent 2px 6px), repeating-linear-gradient(135deg, var(--ui-control) 0 2px, transparent 2px 6px)",
};

/**
 * 임계 눈금 — 트랙 위에서 `low`·`high` 가 어디인지 보여주는 **1px 세로선**.
 *
 * ## 무엇을 나르고, 무엇을 나르지 않는가 (과장하지 않는다)
 *
 * 눈금이 나르는 것은 **경계의 위치**뿐이다 — "바 끝이 `low`/`high` 중 어디를 넘었는가".
 * **등급(정상/주의/위험)은 나르지 않는다.** 등급은 `optimum` 이 정하고 `optimum` 은 화면에
 * 표시가 없기 때문이다(위 `ZONE_PATTERN` 의 실측). 1.4.1 을 지는 채널은 무늬이고, 눈금은
 * "왜 저 지점에서 색이 바뀌었나"를 읽게 해 주는 **보조 단서**다.
 *
 * 색은 `outline` — 경계선용 토큰이라 의미가 맞고, 실측에서도 트랙·세 존 색 **전부**와
 * 가장 고르게 떨어진다(최솟값 ΔE00 라이트 29.68 · 다크 27.44. 후보 중 `surface-0` 은
 * 트랙과 라이트 5.68 까지 붙는다).
 *
 * 트랙의 `overflow-hidden` 이 둥근 끝 밖으로 삐져나가는 것을 잘라 준다.
 *
 * **기하 자체가 가드 대상이다.** 폭 0 · 높이 0 · 투명은 전부 "눈금이 안 보인다"인데 위치만
 * 재는 가드는 셋 다 통과시킨다(`getBoundingClientRect().left` 는 폭·높이가 0 이어도 그대로
 * 나오고, ΔE00 경로는 알파를 버려 투명을 검정으로 읽는다). `ThresholdTicks` 가 폭·높이·알파를
 * 절대값으로 잠근다.
 */
const THRESHOLD_TICK = "ui:absolute ui:inset-y-0 ui:w-px ui:bg-control";

export { THRESHOLD_TICK, ZONE_COLOR, ZONE_DESCRIPTION, ZONE_PATTERN };

export type { METER_ZONE };
