/**
 * 색 측정 — **대비비(WCAG)** · **색차(CIEDE2000)** · **채도(OKLCh 크로마)** · **합성**.
 *
 * **계산 자체는 여기 없다 — `scripts/color-math.mjs` 에 있다**. 이 파일은
 * 그것을 그대로 재export 하고, **브라우저에만 있을 수 있는 것 하나**(`toPaintedSrgb` — canvas
 * 로 실제 칠해지는 픽셀을 읽는다)를 더한다. 옮긴 이유는 아래 "왜 계산이 여기 없나" 절에 있다.
 * 호출자 쪽 계약은 안 바뀐다 — 지금까지처럼 이 파일 하나만 import 하면 된다.
 *
 * 왜 필요한가
 * -----------
 * 색 가드는 대부분 참조 스와치와 `getComputedStyle` 절대 대조로 충분하다(매핑 스왑을 잡는다).
 * 그러나 **"두 상태가 사람 눈에 구분되는가"** 와 **"글자가 읽히는가"** 는 값이 같은지가 아니라
 * **얼마나 떨어져 있는지**의 문제라 대조만으로는 표현할 수 없다. 특히 다크 테마는 라이트와
 * 다른 램프를 쓰므로 라이트에서 잰 값이 아무것도 보장하지 못한다.
 *
 * 두 지표가 왜 **둘 다** 필요한가 (`Tree` 선택 행 실측)
 * ---------------------------------------------------------------
 * - **대비비**는 밝기(상대휘도)만 본다. 색상만 다르고 밝기가 같은 두 색은 대비비 **1.00:1** 이다.
 *   `Tree` 의 선택 배경 ↔ hover 배경이 정확히 그 경우다(7색 × 라이트/다크 전수에서 1.00~1.70).
 *   즉 배경끼리의 구분을 대비비로 단언하면 **어떤 임계값을 잡아도 지금 디자인이 실패한다.**
 * - **CIEDE2000 색차(ΔE00)**는 명도·채도·색상을 함께 보는 지각 거리라 색상이 나르는 구분을 잰다.
 *   JND(겨우 구분됨)가 ≈2.3, "명확히 다름"이 ≈5 로 통용된다.
 *
 * 그래서 **글자 가독성은 대비비(WCAG 1.4.3)**, **상태 간 구분은 ΔE00** 로 잰다.
 *
 * 셋째 축이 왜 또 필요한가 — **거리가 아니라 색 자체가 요구인 자리** (포커스 링)
 * -----------------------------------------------------------------------------------------
 * 위 둘은 **둘 다 배경과의 관계**다. "이 색이 그 자체로 쨍한가"는 어느 쪽도 답하지 못한다 —
 * 대비비는 명도만 보고, ΔE00 은 *배경과의 거리*라 **순회색 링도 배경과 멀면 크게 나온다.**
 * 실측(`Tests/FocusRingContrast` 에 대비 세 축만 있던 동안): 링 토큰에 `#6e6e6e`(크로마
 * **0.0000**, 완전한 순회색)를 넣어도 스위트가 **통과했다.** 채도가 요구인 자리에서는
 * 그 축을 **직접** 재야 한다 — 그래서 `toOklch` 가 있다.
 *
 * 같은 교훈이 틴트에서 먼저 나왔다(`.ruler/30-package.md`: *"명도차(ΔL)로 재지 마라"*).
 * 거기서는 ΔE00 이 답이었고, 여기서는 ΔE00 도 모자라 크로마가 답이다 — **재는 축은 요구를
 * 따라간다.**
 *
 * 왜 계산이 여기 없나 — **node 도 같은 수학을 써야 한다**
 * -------------------------------------------------------------------
 * 시멘틱 상태 레이어의 비율은 **node 쪽 생성기**가 목표 ΔE00 에서 역산하고, 그 결과는
 * **브라우저 가드**가 잰다. 두 쪽이 다른 구현을 쓰면 생성기가 목표를 맞췄다고 믿는 값이
 * 화면에서는 다른 세기로 나오고, **그 어긋남은 "가드가 실패한다" 로만 나타난다.** 그래서
 * 순수 함수를 node 내장이 없는 `.mjs` 로 빼서 양쪽이 같은 파일을 부른다.
 *
 * 남은 것은 `toPaintedSrgb` 하나다 — canvas 를 쓰므로 node 로 못 내려간다.
 *
 * 측정 수단 자체의 검증
 * ---------------------
 * 모든 함수가 **아무것도 못 읽는 상태에서 조용히 통과하면 안 된다.**
 * - `parseSrgb` 는 sRGB 를 정확히 나타내는 표기(`rgb()`/`rgba()`/`color(srgb …)`/`#hex`)만 받고
 *   그 밖에는 **던진다.** 이 저장소는 색 표면에 `bg-border/40` 같은 알파 유틸리티도 쓰는데,
 *   그 경우 계산값이 `oklab(… / 0.4)` 로 나온다 — 조용히 0 으로 읽고 "대비 21:1" 같은 거짓
 *   초록을 내지 않도록 한다.
 * - 소비하는 가드는 알려진 값으로 **함수 자체를 접지**할 것(흑↔백 = 21:1, 같은 색 = 1:1,
 *   ΔE00 은 Sharma 등의 공개 검증 데이터). `Tree > ColorsDarkContrast` 가 그 예다.
 * - `toOklch` 의 접지에는 **순회색이 0 으로 읽히는지**를 반드시 넣는다. 계산기가 "항상 큰
 *   값"으로 굳으면 그 축이 통째로 공허해지고, 그것이 정확히 위 `#6e6e6e` 가 새어 나간
 *   자리다. 유채색 쪽(sRGB 빨강 = 0.2577)과 **둘 다** 잡아야 양방향이 막힌다.
 * - `compositeSrgb8` 은 canvas(= 화면)와 격자로 대조된다 — `Tests/ColorMathParity`.
 */

import {
	colorDifference,
	compositeSrgb8,
	contrastRatio,
	deltaE00,
	parseSrgb,
	relativeLuminance,
	toLab,
	toOklch,
} from "../../../scripts/color-math.mjs";
import type { Lab, Oklch } from "../../../scripts/color-math.mjs";

/** canvas 는 한 번만 만들어 재사용한다 — 호출마다 만들면 가드가 느려진다. */
let paintCanvas: HTMLCanvasElement | undefined;

/**
 * 임의의 CSS 색 문자열을 **실제로 칠해지는 sRGB**(`rgb(r, g, b)`)로 환원한다.
 *
 * `parseSrgb` 는 `oklab()` 같은 다른 색공간 표기에 의도적으로 던지는데(위 참고), `color-mix`
 * 로 만든 토큰은 브라우저가 정확히 그 표기로 직렬화한다. 근사 파서를 손으로 더하는 대신
 * **브라우저에게 칠하게 하고 픽셀을 읽는다** — 화면에 실제로 닿는 값이므로 잴 대상으로 정확하고,
 * 색공간 변환을 우리가 유지할 필요가 없다.
 *
 * **해석 실패를 조용히 넘기지 않는다.** `fillStyle` 은 해석 못 하는 값을 무시하고 직전 값을
 * 유지하므로, 서로 다른 파수병 둘을 넣어 보고 결과가 갈리면 해석 실패로 판정한다.
 *
 * **반투명에도 던진다 — 기준면(`over`)을 주지 않았을 때는.** `colorDifference`·`contrastRatio`
 * 가 합성 결과를 요구하므로, 반투명을 받아 넘기면 실제보다 좋은 값이 나와 가드가 느슨해진다.
 *
 * ## `over` — 기준면 위에 합성해서 읽는 경로
 *
 * ```ts
 * toPaintedSrgb("rgba(0, 0, 0, 0.5)", { over: "rgb(255, 255, 255)" }); // "rgb(127, 127, 127)"
 * ```
 *
 * 반투명 자체가 재야 할 대상인 자리가 있다 — 버튼 상태 레이어(`before:bg-{c}/10`)·Toast
 * 테두리(`border-{c}/20`)·입력 글로우(`outline-focus`). 그 값들은 계산된 스타일에서
 * `rgba(…, 0.1)` 까지만 나오므로 **기준면을 알아야 잴 수 있다.**
 *
 * `over` 를 주면 canvas 에 기준면을 먼저 칠하고 그 위에 `color` 를 칠해 **합성된 픽셀**을
 * 읽는다. 브라우저의 `source-over` 를 그대로 쓰는 것이라 CSS 가 화면에서 하는 일과 같은 연산이다.
 *
 * - `over` 자신은 같은 함수로 먼저 환원한다 — **반투명이면 던진다**(기준면이 없는 것이다).
 * - `over` 없이 부르면 **현행 동작 그대로**다. 기존 호출자(`TintBalance`)의 계약은 안 바뀐다.
 * - 파수병(검정↔흰색 두 번 넣기)은 두 경로에서 똑같이 돈다 — 기준면을 칠한 **뒤에** 돌므로
 *   해석 실패는 여전히 던지고, 조용히 기준면 색만 돌려주지 않는다.
 *
 * **순수 `compositeSrgb8` 과 같은 값을 낸다** — 360채널 전수에서 어긋난 채널이 0 이고, 그
 * 동치를 `Tests/ColorMathParity` 가 격자로 잠근다. 그러니 브라우저 안에서는 어느 쪽을 써도
 * 되고, 갈리면 그 가드가 먼저 빨개진다. (한때 이 자리에 **산술** 합성기 `compositeOver` 가
 * 따로 있었고 그쪽이 화면과 채널 1 씩 어긋났다 — 걷어냈다.)
 *
 * **알파 0 은 던지지 않는다** — `over` 를 주면 완전 투명은 기준면 그 자체로 합성돼 조용히
 * 돌아온다(그것이 source-over 의 정답이다). "토큰이 없어서 투명" 인 경우를 잡아야 하면
 * 호출자가 계산값을 먼저 `rgba(0, 0, 0, 0)` 과 대조할 것 — `TintBalance` 의 `read()` 가 그 본이다.
 *
 * ## 조용히 틀린 값을 내는 입력 (headless chromium 30종 전수)
 *
 * 파수병(검정↔흰색 두 번 넣기)은 **브라우저가 해석하지 못한** 값만 거른다. 아래는 브라우저가
 * 해석은 하는데 **이 함수의 canvas 가 페이지와 다른 맥락**이라 값이 어긋나는 경우다.
 *
 * | 입력                                            | 결과                       | 왜                                                                       |
 * | ----------------------------------------------- | -------------------------- | ------------------------------------------------------------------------ |
 * | `currentColor`                                  | `rgb(0, 0, 0)` **(조용히)** | 문서에 붙지 않은 canvas 라 항상 불투명 검정이다. 파수병 둘이 같은 값을 낸다 |
 * | `canvastext` 등 시스템 색                       | `rgb(0, 0, 0)`             | 페이지의 실제 시스템 색과 무관하게 고정된다                             |
 * | `oklch(0.7 0.4 30)`·`display-p3`·`rec2020` 광색역 | 셋 다 `rgb(255, 0, 0)`     | canvas 의 기본 색공간이 srgb 라 **sRGB 밖이 클램프**된다                |
 *
 * 그래서 위의 "화면에 실제로 닿는 값" 은 **sRGB 디스플레이 전제**에서만 참이다. 광색역
 * 디스플레이에서는 브라우저가 클램프하지 않으므로 실제 픽셀과 갈린다. 지금 재는 값은 전부
 * sRGB 안(`color-mix(in oklab, …)` 의 두 항이 sRGB hex)이라 실해가 없다.
 *
 * 정상 동작 확인(참고) — `inherit`·`initial`·`unset`·`revert`·`var(--x)`·`light-dark(…)` 는
 * 전부 **던진다**. `transparent`·`rgba(…, 0.998)`·`#00000080` 도 던진다(알파 0.998 이 반올림으로
 * 새지 않는다). `willReadFrequently: true` 는 CPU 래스터를 강제해 오히려 결정성을 높인다.
 */
const toPaintedSrgb = (color: string, options?: { over?: string }): string => {
	const trimmed = color.trim();
	if (trimmed === "") throw new Error("빈 색 문자열입니다.");

	// 기준면도 같은 경로로 먼저 환원한다 — 반투명이면 여기서 던진다(기준면이 없는 것이다).
	// 재귀는 한 겹뿐이다: 이 호출에는 `over` 를 넘기지 않는다.
	const base = options?.over === undefined ? undefined : toPaintedSrgb(options.over);

	paintCanvas ??= document.createElement("canvas");
	paintCanvas.width = 1;
	paintCanvas.height = 1;

	const ctx = paintCanvas.getContext("2d", { willReadFrequently: true });
	if (ctx === null) throw new Error("canvas 2d 컨텍스트를 얻지 못했습니다.");

	// 이 함수가 모델로 삼는 것이 **sRGB source-over** 다(`.ruler/30-package.md`: `bg-X/25` 의
	// 결과는 OKLab 가중평균이 아니다). 기본값이지만 못박는다 — canvas 를 재사용하므로.
	ctx.globalCompositeOperation = "source-over";
	ctx.clearRect(0, 0, 1, 1);

	if (base !== undefined) {
		ctx.fillStyle = base;
		ctx.fillRect(0, 0, 1, 1);
	}

	ctx.fillStyle = "#000000";
	ctx.fillStyle = trimmed;
	const fromBlack = ctx.fillStyle;

	ctx.fillStyle = "#ffffff";
	ctx.fillStyle = trimmed;
	if (ctx.fillStyle !== fromBlack) {
		throw new Error(`브라우저가 해석하지 못한 색입니다: ${JSON.stringify(color)}`);
	}

	ctx.fillRect(0, 0, 1, 1);
	const [r, g, b, alpha] = ctx.getImageData(0, 0, 1, 1).data;

	if (alpha !== 255) {
		throw new Error(`불투명하지 않은 색입니다(합성 결과를 넘겨야 합니다): ${color}`);
	}

	return `rgb(${r}, ${g}, ${b})`;
};

export {
	colorDifference,
	compositeSrgb8,
	contrastRatio,
	deltaE00,
	parseSrgb,
	relativeLuminance,
	toLab,
	toOklch,
	toPaintedSrgb,
};

export type { Lab, Oklch };
