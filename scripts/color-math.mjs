/**
 * 순수 색 수학 — **node 와 브라우저가 함께 쓴다.**
 *
 * 색을 만드는 쪽(`src/theme/createTheme.ts`, `develma-ui theme`)과 재는 쪽(`Tests/ThemeContrast`)이 다른 구현을 쓰면
 * 맞췄다고 믿는 값이 화면에서 다르게 나온다. 그래서 한 파일이다.
 *
 * **node 내장 모듈을 import 하지 마라.** 브라우저 가드(`Tests/ColorMathParity` 등)가 이 파일을
 * 읽는데 `node:*` 가 들어가면 Vite 가 externalize 해 **가드가 통째로 로드에 실패한다**
 * (선례: `scripts/cli/issue-contract.mjs` ↔ `Tests/IssueLabelContract`).
 *
 * canvas 를 쓰는 `toPaintedSrgb` 는 여기 없다 — 그쪽은 브라우저 전용이라
 * `src/stories/test-utils/colorMetrics.ts` 에 남는다. 그 파일이 이 모듈을 재export 하므로
 * 브라우저 쪽 호출자는 지금까지처럼 `colorMetrics.ts` 하나만 보면 된다.
 *
 * **타입 선언은 `color-math.d.mts` 에 있다** — 이 파일은 소비처 CLI(`develma-ui theme`)가
 * 쓰는 순수 JS 라 TS 로 쓸 수 없고, 저장소 안에서는 가드가 import 하므로 선언이 필요하다.
 * export 를 더하거나 시그니처를 바꾸면 **그쪽도 함께 고쳐라.**
 */

// ---------------------------------------------------------------------------
// sRGB 읽기
// ---------------------------------------------------------------------------

/**
 * CSS 색 문자열을 sRGB 채널로 읽는다.
 *
 * 받는 표기는 **전부 sRGB 를 정확히 나타내는 것**뿐이다 —
 *
 * - `rgb()`/`rgba()` — 채널 0\~255. 브라우저의 보통 직렬화
 * - `color(srgb r g b / a)` — 채널 0\~1. **상대색 `rgb(from …)` 이 이 표기로 직렬화된다**
 *   (실측: `--color-focus-outline-ring` 이 지금 그 형태다 —
 *   `rgb(from var(--color-blue-50) r g b / 0.9)` → `color(srgb 0.00392 0.42353 1 / 0.9)`).
 *   0\~1 을 255 배해 같은 구조로 되돌리므로 정밀도 손실이 없다
 * - `#rgb`/`#rgba`/`#rrggbb`/`#rrggbbaa` — **원천 표기다.** `--ui-*` 색 변수가 hex 다
 *
 * 그 밖의 표기(`oklab()`·`oklch()`·`var(--x)`·빈 문자열 등)에는 **던진다** — 0 으로 폴백하면
 * 가드가 거짓 초록을 낸다. 이 저장소는 색 표면에 `bg-surface-3/40` 같은 알파 유틸리티도 쓰는데,
 * 그 경우 계산값이 `oklab(… / 0.4)` 로 나온다. 조용히 0 으로 읽고 "대비 21:1" 같은 거짓 초록을
 * 내지 않도록 하는 것이 이 함수가 던지는 이유다.
 *
 * **hex 를 받는 것이 그 이유를 훼손하지 않는다**. 넓힌 것은 "다른
 * 색공간을 근사로 읽는" 것이 아니라 **같은 sRGB 의 다른 표기**를 받는 것뿐이다 —
 * `color(srgb …)` 를 받은 것과 같은 부류다. 넓힌 이유는 node 쪽에 있다: 생성기에는 canvas 가
 * 없어 `toPaintedSrgb` 를 못 쓰는데 팔레트의 원천 표기가 hex 다. 안 받으면 hex → `rgb()`
 * 변환이 호출자마다 다시 쓰여, **이 파일이 없애려던 "두 벌" 이 그대로 생긴다.**
 *
 * **다만 "가드 쪽에는 새 경로가 안 열린다" 를 `getComputedStyle` 전체로 넓혀 읽지 마라**
 *. 갈리는 것은 **표준 프로퍼티냐 커스텀 프로퍼티냐**다.
 *
 * - **표준 프로퍼티는 hex 로 직렬화하지 않는다.** 색을 받는 표준 프로퍼티 31종에 3·4·6·8자리
 *   hex 를 넣고 훑어도 계산값에 hex 가 남는 것은 0건이고, 전부 `rgb()`/`rgba()`/색함수가 된다
 * - **커스텀 프로퍼티는 원문을 그대로 돌려준다.** `getPropertyValue("--x")` 는 `#6366f1` 도
 *   `#abc` 도 `#6366f180` 도 hex 그대로 내고, `var()` 체인을 거쳐도 마찬가지다(실측:
 *   `--color-primary` 가 지금 그 형태다). `@property` 로 등록한 것만 `rgb()` 로 굳는다
 * - **그러나 그 텍스트를 `parseSrgb` 로 직행시키는 호출자가 지금 없다.** 토큰 텍스트를 색으로
 *   읽는 자리는 `Tests/TintBalance` 하나뿐이고 그쪽은 `toPaintedSrgb`(canvas)를 탄다.
 *   `Tests/PresetContrast` 와 `scripts/smoke/run.ts` 는 문자열 비교만 한다
 *
 * **그래서 새 호출자를 만들 때 이 사실을 봐야 한다.** 토큰 텍스트를 여기로 직행시키면, 확장
 * 전에는 **요란하게 죽어서** `toPaintedSrgb` 로 유도됐을 것이 이제 조용히 통과한다. 6자리
 * hex 면 옳지만 **8자리 hex 면** `toLab`/`toOklch`/`colorDifference` 가 알파를 버려 **거짓
 * 초록**이 된다(같은 함정이 `rgba()` 에 이미 있으므로 새 종류는 아니고 **표기가 하나 늘었다**).
 * 합성이 걸린 값을 재려면 `toPaintedSrgb` 를 거칠 것.
 *
 * @param {string} color CSS 색 문자열
 * @returns {{ r: number, g: number, b: number, alpha: number }} 0\~255 채널 + 0\~1 알파
 */
export const parseSrgb = (color) => {
	const trimmed = color.trim();

	// hex — 3·4·6·8 자리. 짧은 형태는 각 자리를 배가한다(`#abc` → `#aabbcc`, CSS 정의 그대로).
	const hex = /^#([0-9a-fA-F]{3,8})$/.exec(trimmed);
	if (hex !== null) {
		const digits = hex[1];
		if (digits.length !== 3 && digits.length !== 4 && digits.length !== 6 && digits.length !== 8) {
			throw new Error(`hex 색의 자릿수가 3·4·6·8 이 아닙니다: ${JSON.stringify(color)}`);
		}

		const short = digits.length <= 4;
		const expanded = short ? [...digits].map((d) => d + d).join("") : digits;
		const channel = (index) => parseInt(expanded.slice(index * 2, index * 2 + 2), 16);

		return {
			r: channel(0),
			g: channel(1),
			b: channel(2),
			alpha: expanded.length === 8 ? channel(3) / 255 : 1,
		};
	}

	const srgbFunction = /^color\(srgb\s+([^)]+)\)$/.exec(trimmed);
	if (srgbFunction !== null) {
		const parts = srgbFunction[1].split(/[/\s]+/).filter((part) => part !== "");
		const [r, g, b, alpha = "1"] = parts;
		const numbers = [r, g, b, alpha].map(Number);

		if (numbers.some((value) => !Number.isFinite(value))) {
			throw new Error(`color(srgb …) 의 채널을 해석할 수 없습니다: ${JSON.stringify(color)}`);
		}

		return { r: numbers[0] * 255, g: numbers[1] * 255, b: numbers[2] * 255, alpha: numbers[3] };
	}

	const match = /^rgba?\(([^)]+)\)$/.exec(trimmed);
	if (match === null) {
		throw new Error(`색 문자열이 rgb()/rgba()/color(srgb …)/#hex 형태가 아닙니다: ${JSON.stringify(color)}`);
	}

	const parts = match[1].split(/[,/\s]+/).filter((part) => part !== "");
	const [r, g, b, alpha = "1"] = parts;
	const numbers = [r, g, b, alpha].map(Number);

	if (numbers.length !== 4 || numbers.some((value) => !Number.isFinite(value))) {
		throw new Error(`색 문자열의 채널을 해석할 수 없습니다: ${JSON.stringify(color)}`);
	}

	return { r: numbers[0], g: numbers[1], b: numbers[2], alpha: numbers[3] };
};

// ---------------------------------------------------------------------------
// sRGB <-> linear <-> OKLab
// ---------------------------------------------------------------------------

/**
 * 감마 sRGB 채널(0\~1) → 선형. 임계 0.04045 는 sRGB 규격이다.
 *
 * `relativeLuminance` 는 이것을 **쓰지 않는다** — WCAG 는 0.03928 을 쓰라고 못박고 있어
 * 미세하게 다르다. 그쪽 주석 참고.
 *
 * @param {number} c 0\~1
 * @returns {number}
 */
export const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/**
 * 선형 sRGB 채널(0\~1) → 감마.
 *
 * @param {number} c 0\~1
 * @returns {number}
 */
export const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * 선형 sRGB → OKLab. 계수는 Ottosson 정식화 그대로다.
 *
 * @param {number} r 선형 R(0\~1)
 * @param {number} g 선형 G(0\~1)
 * @param {number} b 선형 B(0\~1)
 * @returns {[number, number, number]} `[L, a, b]`
 */
export function linToOklab(r, g, b) {
	const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
	const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
	const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
	const l_ = Math.cbrt(l),
		m_ = Math.cbrt(m),
		s_ = Math.cbrt(s);
	return [
		0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
		1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
		0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
	];
}

/**
 * OKLab → 선형 sRGB. **게멋 밖 값을 그대로 돌려준다**(음수·1 초과 가능) — 클램프할지
 * 이진탐색으로 채도를 깎을지는 호출자가 정한다.
 *
 * @param {number} L
 * @param {number} a
 * @param {number} b
 * @returns {[number, number, number]} 선형 `[r, g, b]`
 */
export function oklabToLin(L, a, b) {
	const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
	const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
	const s_ = L - 0.0894841775 * a - 1.291485548 * b;
	const l = l_ ** 3,
		m = m_ ** 3,
		s = s_ ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

// ---------------------------------------------------------------------------
// 합성과 혼합
// ---------------------------------------------------------------------------

/**
 * 반투명 전경을 불투명 배경 위에 **프리멀티플라이드 8비트 source-over** 로 합성한다.
 *
 * 단순 산술 `a·fg + (1−a)·bg` 가 아니다. 브라우저는 알파를 8비트로 굳히고(`a8`), 전경 항을
 * `round(fg · a8 / 255)` 로, 목적지 항을 **256 스케일 정수 버림** `(bg · (256 − a8)) >> 8` 로
 * 각각 정수화한다(Skia 식). 채널마다 두 항이 **각각** 굳는 것이 핵심이라, "알파만 8비트로
 * 양자화하고 나머지는 실수" 로는 재현되지 않는다.
 *
 * **화면 픽셀로 판정했다**. 요소를 실제로 얹고 그 자리를 스크린샷으로 찍어
 * PNG 를 직접 디코드해 읽었다 — 전경·기준면 쌍 8종 × 알파 15종 = 120칸 · **360채널**.
 *
 * | 모델                                  | 화면과 어긋난 채널 |
 * | ------------------------------------- | ------------------ |
 * | canvas(`toPaintedSrgb(…, { over })`)  | **0 / 360**        |
 * | 이 함수(프리멀티플라이드 8비트)       | **0 / 360**        |
 * | "알파만 8비트로 양자화"               | 102 / 360          |
 * | 단순 산술 `a·fg + (1−a)·bg`           | 112 / 360          |
 *
 * **어긋나는 방향은 양방향이다**(위 112건 중 산술이 화면보다 큰 것 102건, 작은 것 10건).
 * 회색 기준면만 보면 한 방향으로 보인다 — 채널 셋이 같은 값이면 셋이 같은 방향으로 굳기
 * 때문이다. 유채색 쌍에서는 반대가 나온다: `rgb(3, 250, 128)` α0.85 on `rgb(251, 5, 200)`
 * → 화면·canvas R=**41**, 산술 40.
 *
 * **좁은 예외 하나**: α 를 유효숫자 16자리 이상의 소수로 적고 그 `α · 255` 가 정확히 `x.5` 로
 * 떨어지면 canvas 가 `a8` 을 1 낮게 굳어 화면과 갈린다(실측: α = k/34). 이 저장소가 쓰는
 * 알파는 전부 짧은 소수라(`/5`·`/10`·`/15`·`/20`·`/25`·`/30`·`/40`·`0.5`·`0.9`) 그 9종
 * 전수에서 화면 = canvas 였다. 가드가 닿는 범위 밖이다.
 *
 * ## 색역 밖 전경은 **8비트 경로가 아니다**
 *
 * 위 표는 **전부 색역 안**에서 잰 것이고, 그 구간에서는 지금도 0/360 이다. 그런데 채널이
 * `[0, 1]` 밖으로 나가면 브라우저가 전경을 8비트로 굳히지 **못해** float 로 합성하고 **한
 * 번만** 굳힌다 — 그러면 위 식이 채널 1 씩 어긋난다. 실측(전경 6종 × 기준면 4종
 * × 알파 7종 = 168칸) —
 *
 * | 전경 | 8비트 식(이 함수의 안쪽 가지) | float 식(바깥 가지) |
 * | --- | --- | --- |
 * | `rgb(99, 102, 241)` — 8비트 정수 | **0/28** | 16/28 |
 * | `color(srgb 0.6137 0.3391 0.11117)` — 색역 안·소수 | **0/28** | 18/28 |
 * | `color(srgb 0.2296 0.51841 0.99)` — 〃 | **0/28** | 18/28 |
 * | `color(srgb 0.2296 0.51841 1)` — 경계 | **0/28** | 20/28 |
 * | `color(srgb 0.2296 0.51841 1.00069)` — **색역 밖(+)** | 21/28 | **0/28** |
 * | `color(srgb 1.2 0.51841 0.3)` — 〃 크게 | 어긋남 | **0/28** |
 *
 * 그래서 이 함수는 **색역 위쪽 밖**에서만 float 가지로 갈라진다. 그 가지의 규칙 둘도 실측으로
 * 정했다 — **알파를 8비트로 양자화하지 않고**(양자화하면 28칸 중 7칸이 어긋난다), **1 을 넘는
 * 쪽을 합성 전에 자르지 않는다**(자르면 `color(srgb 1.2 …)` 가 217 이어야 할 자리에서 192 가
 * 된다). 두 가지 합쳐 **1,092칸**(전경 13종 × 기준면 6종 × 알파 14종)에서 canvas 와 어긋난
 * 칸이 **0** 이다.
 *
 * **음수 채널은 모델이 없어서 던진다.** 브라우저는 그쪽을 단순히 자르지 않고 **게멋 매핑**
 * 하는 것으로 보인다 — 음수인 채널만이 아니라 **나머지 채널도 함께** 움직인다(실측:
 * `color(srgb -0.01 0.51841 0.9 / 0.05)` 을 `rgb(4, 4, 5)` 위에 얹으면 초록 채널이 화면 11 ·
 * 자르기 모델 10). 자르기로 근사하면 84칸 중 30칸이 어긋나므로 **조용히 틀린 값을 내느니
 * 던진다** — 이 파일이 `parseSrgb` 에서 쓰는 것과 같은 원칙이다. 이 저장소가 지금 만드는
 * 색은 전부 색역 안이거나 위쪽 밖이라 닿지 않는다(`mixOklab` 은 출력을 클램프한다).
 *
 * **왜 오래 안 걸렸나 — 격자에 색역 밖 전경이 한 칸도 없었다.** `Tests/ColorMathParity` 의
 * `PAIRS` 5종이 전부 `rgb()` 8비트였고, 색역 밖 값을 이 저장소가 처음 들인 것이
 * 다크 포커스 링(`color-mix` 결과가 `color(srgb 0.2296 0.51841 1.00069 / 0.902)` — 파랑이
 * **0.00069 만큼** 색역을 넘는다)이다. 그 값이 들어왔을 때 `Tests/FocusRingContrast` 의
 * 기록값이 화면과 다크 세 칸 모두 갈렸다(4.8137 vs 화면 4.8714 등). 지금은 그 격자에
 * `NON_8BIT_PAIRS` 가 있어 두 가지를 함께 잰다.
 *
 * **화면 픽셀로 다시 판정했다**. 요소를 실제로 얹고 스크린샷 PNG 를 디코드해 읽으니
 * 8칸 전부 canvas 와 같았다 — canvas 가 화면의 오라클이라는 전제 자체는 그대로다.
 *
 * 브라우저에서 새로 재는 자리라면 canvas 경로(`toPaintedSrgb(…, { over })`)를 써도 된다 —
 * 두 경로는 위 표대로 같은 값을 낸다. 이 함수가 있는 이유는 **node 에 canvas 가 없어서**다.
 *
 * @param {string} foreground 반투명 색
 * @param {string} background 불투명 기준면
 * @returns {string} `"rgb(r, g, b)"`
 */
export const compositeSrgb8 = (foreground, background) => {
	const fg = parseSrgb(foreground);
	const bg = parseSrgb(background);
	if (bg.alpha !== 1) throw new Error(`배경이 불투명하지 않습니다(합성 기준면이 없습니다): ${background}`);

	// **음수 채널은 모델이 없다 — 던진다**(위 "색역 밖 전경" 절). 0 으로 잘라 넘기면 화면과
	// 다른 값을 조용히 돌려주게 되고, 그것이 이 파일이 막으려는 바로 그 형태다.
	if (fg.r < 0 || fg.g < 0 || fg.b < 0) {
		throw new Error(`전경 채널이 음수라 화면과 같은 값을 낼 수 없습니다(색역 밖): ${foreground}`);
	}

	// **색역 위쪽 밖이면 8비트 경로가 아니다.** 브라우저가 전경을 8비트로 굳히지 못하므로
	// float 로 합성한 뒤 **한 번만** 굳힌다. 알파도 양자화하지 않는다.
	if (fg.r > 255 || fg.g > 255 || fg.b > 255) {
		const wide = (f, b) => Math.min(255, Math.round(f * fg.alpha + Math.round(b) * (1 - fg.alpha)));

		return `rgb(${wide(fg.r, bg.r)}, ${wide(fg.g, bg.g)}, ${wide(fg.b, bg.b)})`;
	}

	const a8 = Math.round(fg.alpha * 255);
	// `Math.round(f)`·`Math.round(b)` 가 먼저 필요한 이유 — `color(srgb …)` 표기는 0~1 을
	// 255 배해 들어오므로 채널이 소수로 남는다. 브라우저는 **색역 안이면** 그 값을 8비트로
	// 굳힌 뒤 합성하므로 여기서도 먼저 굳혀야 화면과 맞는다.
	const ch = (f, b) => Math.round((Math.round(f) * a8) / 255) + ((Math.round(b) * (256 - a8)) >> 8);

	return `rgb(${ch(fg.r, bg.r)}, ${ch(fg.g, bg.g)}, ${ch(fg.b, bg.b)})`;
};

/** sRGB 문자열 → Oklab `[L, a, b]` */
const toOklabTriplet = (color) => {
	const { r, g, b } = parseSrgb(color);
	return linToOklab(toLinear(r / 255), toLinear(g / 255), toLinear(b / 255));
};

/**
 * Oklab `[L, a, b]` → `"rgb(r, g, b)"`.
 *
 * sRGB 밖은 **클램프한다** — canvas 와 같은 취급이다. CSS 는 원래 게멋 매핑(채도를 깎아
 * 되돌리기)을 요구하지만 canvas 는 클램프하므로, 화면 픽셀을 오라클로 삼는 이 저장소에서는
 * 클램프가 맞다. 두 항이 다 sRGB 안이어도 oklab 보간이 게멋을 살짝 벗어날 수 있으므로
 * **닿을 수 있는 자리**다 — 지금 재는 값은 전부 안쪽이라 실해가 없다.
 */
const fromOklabTriplet = (L, a, b) => {
	const lin = oklabToLin(L, a, b);
	const ch = (v) => Math.min(255, Math.max(0, Math.round(toGamma(v) * 255)));
	return `rgb(${ch(lin[0])}, ${ch(lin[1])}, ${ch(lin[2])})`;
};

/**
 * `color-mix(in oklab, a r%, b)` 와 같은 결과를 낸다. 두 항 모두 불투명이어야 한다.
 *
 * OKLab 은 선형 공간이라 보간이 성분별 가중평균이다 — `color-mix` 의 알파 프리멀티플라이
 * 단계는 두 항이 불투명일 때 항등이므로 여기서 생략한다(그래서 불투명을 **요구**한다).
 *
 * 브라우저와 정말 같은 값을 내는지는 `Tests/ColorMathParity` 의 `OklabMixMatchesBrowser` 가
 * 실제 `color-mix` 를 계산시켜 대조한다.
 *
 * @param {string} a 첫째 색
 * @param {string} b 둘째 색
 * @param {number} ratioPercent `a` 의 비율(%)
 * @returns {string} `"rgb(r, g, b)"`
 */
export const mixOklab = (a, b, ratioPercent) => {
	for (const [name, color] of [
		["첫째", a],
		["둘째", b],
	]) {
		if (parseSrgb(color).alpha !== 1) {
			throw new Error(`${name} 색이 불투명하지 않습니다(혼합 결과가 브라우저와 갈립니다): ${color}`);
		}
	}

	const t = ratioPercent / 100;
	const [la, aa, ba] = toOklabTriplet(a);
	const [lb, ab, bb] = toOklabTriplet(b);
	return fromOklabTriplet(la * t + lb * (1 - t), aa * t + ab * (1 - t), ba * t + bb * (1 - t));
};

// ---------------------------------------------------------------------------
// 대비(WCAG)
// ---------------------------------------------------------------------------

/**
 * WCAG 2.x 의 상대휘도.
 *
 * 임계 0.03928 은 **WCAG 정의 그대로**다(sRGB 규격의 0.04045 와 미세하게 다르다). 그래서
 * `toLinear` 를 쓰지 않는다 — 재는 것이 접근성 기준이면 그 기준의 숫자를 쓴다.
 *
 * @param {string} color
 * @returns {number} 0\~1
 */
export const relativeLuminance = (color) => {
	const { r, g, b } = parseSrgb(color);
	const [lr, lg, lb] = [r, g, b].map((channel) => {
		const c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});

	return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

/**
 * WCAG 대비비 — 1.00 \~ 21.00.
 *
 * **투명한 색은 받지 않는다.** 반투명 전경을 그대로 넣으면 실제 합성 결과보다 좋은 값이 나와
 * 가드가 느슨해진다. 호출자가 합성된 색(`compositeSrgb8` 의 결과나, 부모 배경이 깔린 요소의
 * 계산색)을 넘길 것.
 *
 * @param {string} foreground
 * @param {string} background
 * @returns {number}
 */
export const contrastRatio = (foreground, background) => {
	for (const [name, color] of [
		["전경", foreground],
		["배경", background],
	]) {
		if (parseSrgb(color).alpha !== 1) {
			throw new Error(`${name}색이 불투명하지 않습니다(합성 결과를 넘겨야 합니다): ${color}`);
		}
	}

	const light = Math.max(relativeLuminance(foreground), relativeLuminance(background));
	const dark = Math.min(relativeLuminance(foreground), relativeLuminance(background));

	return (light + 0.05) / (dark + 0.05);
};

// ---------------------------------------------------------------------------
// 지각 좌표계 — CIE Lab / OKLCh
// ---------------------------------------------------------------------------

/** D65 백색점(CIE 1931 2°) */
const D65 = [95.047, 100, 108.883];

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * 대립색 평면(a, b)의 각도를 0\~360° 로 낸다. **CIEDE2000 의 h′ 와 OKLCh 의 h 가 같은 계산**
 * 이라 두 곳이 이 하나를 공유한다. 원점(무채색)은 각도가 정의되지 않으므로 0 으로 못박는다 —
 * `Math.atan2(0, 0)` 이 0 을 내지만 그것에 기대지 않는다.
 */
const hueAngle = (b, a) => {
	if (a === 0 && b === 0) return 0;
	const angle = (Math.atan2(b, a) * 180) / Math.PI;
	return angle >= 0 ? angle : angle + 360;
};

/** L\*a\*b\* 변환의 비선형 함수 f(t) — 원점 부근은 선형 구간으로 대체한다(CIE 정의). */
const labF = (t) => (t > (6 / 29) ** 3 ? Math.cbrt(t) : t / (3 * (6 / 29) ** 2) + 4 / 29);

/**
 * sRGB → CIE XYZ(D65) → L\*a\*b\*.
 *
 * @param {string} color
 * @returns {[number, number, number]} `[L*, a*, b*]`
 */
export const toLab = (color) => {
	const { r, g, b } = parseSrgb(color);
	const [lr, lg, lb] = [r, g, b].map((channel) => toLinear(channel / 255));

	const xyz = [
		(0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) * 100,
		(0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb) * 100,
		(0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) * 100,
	];

	const [fx, fy, fz] = xyz.map((value, index) => labF(value / D65[index]));

	return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};

/**
 * sRGB → OKLab → **OKLCh**. 채도(`c`)를 재려고 있는 함수다.
 *
 * **왜 OKLCh 인가.** `createTheme` 이 그 좌표계에서 색을 만든다. **만든 좌표계와
 * 재는 좌표계가 갈리면** "앵커 크로마 0.2338" 같은 설계 수치와 가드가 잰 수치를 나란히 놓을
 * 수 없다. 그래서 변환은 위 `linToOklab` **그 자체**를 부른다 — 한때 이 함수가 계수를 옮겨
 * 적고 "공유하지 못하는 이유는 그쪽이 노드 스크립트라 브라우저 모드에서 로드되지 않기
 * 때문" 이라고 적고 있었는데, 이 파일이 생기면서 그 이유가 사라졌다.
 *
 * **왜 CIE Lab 의 크로마(`Math.hypot(a, b)`)로 대신하지 않는가.** Lab 은 파랑 구간에서
 * 색상이 크게 휘어(비균일) 같은 "쨍함"이 hue 마다 다른 값으로 나온다. 임계 하나로 잠글
 * 축에는 지각균일한 쪽을 쓴다.
 *
 * **알파는 보지 않는다.** 반투명을 그대로 넘기면 합성 전 원색의 크로마가 나와 실제보다 세게
 * 잰다 — 호출자가 합성 결과를 넘길 것(`contrastRatio` 와 같은 요구).
 *
 * @param {string} color
 * @returns {{ l: number, c: number, h: number }} `l` 명도(0\~1) · `c` 크로마(sRGB 안에서 0 \~ 약 0.32) · `h` 색상각(0\~360°)
 */
export const toOklch = (color) => {
	const { r, g, b } = parseSrgb(color);
	const [lightness, a, bAxis] = linToOklab(toLinear(r / 255), toLinear(g / 255), toLinear(b / 255));

	return { l: lightness, c: Math.hypot(a, bAxis), h: hueAngle(bAxis, a) };
};

/**
 * CIEDE2000 색차(ΔE00) — Sharma·Wu·Dalal(2005) 정식화 그대로.
 *
 * 가중치 k_L·k_C·k_H 는 전부 1(그래픽 아츠 기본). 두 색이 같으면 0 이고, 값이 클수록 멀다.
 * JND(겨우 구분됨)가 ≈2.3, "명확히 다름"이 ≈5 로 통용된다.
 *
 * @param {[number, number, number]} lab1
 * @param {[number, number, number]} lab2
 * @returns {number}
 */
export const deltaE00 = (lab1, lab2) => {
	const [l1, a1, b1] = lab1;
	const [l2, a2, b2] = lab2;

	const c1 = Math.hypot(a1, b1);
	const c2 = Math.hypot(a2, b2);
	const cBar = (c1 + c2) / 2;
	const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));

	const a1p = (1 + g) * a1;
	const a2p = (1 + g) * a2;
	const c1p = Math.hypot(a1p, b1);
	const c2p = Math.hypot(a2p, b2);
	const h1p = hueAngle(b1, a1p);
	const h2p = hueAngle(b2, a2p);

	const dLp = l2 - l1;
	const dCp = c2p - c1p;

	let dhp = 0;
	if (c1p * c2p !== 0) {
		const diff = h2p - h1p;
		dhp = Math.abs(diff) <= 180 ? diff : diff > 180 ? diff - 360 : diff + 360;
	}
	const dHp = 2 * Math.sqrt(c1p * c2p) * Math.sin(toRadians(dhp) / 2);

	const lBarP = (l1 + l2) / 2;
	const cBarP = (c1p + c2p) / 2;

	let hBarP = h1p + h2p;
	if (c1p * c2p !== 0) {
		const sum = h1p + h2p;
		hBarP = Math.abs(h1p - h2p) <= 180 ? sum / 2 : sum < 360 ? (sum + 360) / 2 : (sum - 360) / 2;
	}

	const t =
		1 -
		0.17 * Math.cos(toRadians(hBarP - 30)) +
		0.24 * Math.cos(toRadians(2 * hBarP)) +
		0.32 * Math.cos(toRadians(3 * hBarP + 6)) -
		0.2 * Math.cos(toRadians(4 * hBarP - 63));

	const dTheta = 30 * Math.exp(-(((hBarP - 275) / 25) ** 2));
	const rC = 2 * Math.sqrt(cBarP ** 7 / (cBarP ** 7 + 25 ** 7));
	const sL = 1 + (0.015 * (lBarP - 50) ** 2) / Math.sqrt(20 + (lBarP - 50) ** 2);
	const sC = 1 + 0.045 * cBarP;
	const sH = 1 + 0.015 * cBarP * t;
	const rT = -Math.sin(toRadians(2 * dTheta)) * rC;

	return Math.sqrt((dLp / sL) ** 2 + (dCp / sC) ** 2 + (dHp / sH) ** 2 + rT * (dCp / sC) * (dHp / sH));
};

/**
 * 두 CSS 색 문자열의 지각 색차(ΔE00).
 *
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export const colorDifference = (a, b) => deltaE00(toLab(a), toLab(b));

// ---------------------------------------------------------------------------
// 역산 — 목표 ΔE00 에서 비율·알파를 푼다
// ---------------------------------------------------------------------------

/**
 * 왜 **전수 주사**인가 — 이분법으로 바꾸지 마라.
 *
 * ΔE00 은 비율(또는 알파)에 대해 **단조가 아니고 계단 함수**다. 합성·혼합 결과가 8비트로
 * 굳으므로 이웃한 여러 입력이 **같은 픽셀**을 내고(평탄 구간), 굳는 방향이 채널마다 달라
 * **뒤로 되짚는 칸**도 생긴다. 실측(`#6366f1` on `#fbfcff`) —
 *
 * | a8  | 합성 결과            | ΔE00       |
 * | --- | -------------------- | ---------- |
 * | 21  | `rgb(238, 239, 254)` | 6.0114     |
 * | 22  | `rgb(238, 239, 254)` | 6.0114     |
 * | 31  | `rgb(232, 233, 253)` | 8.2716     |
 * | 32  | `rgb(231, 233, 253)` | **8.2079** |
 *
 * 이분법은 "목표보다 큰가/작은가" 로 구간을 반씩 버리는데, 위처럼 뒤집히는 칸이 있으면 버린
 * 쪽에 정답이 남는다. 그래서 **격자를 전부 훑고 |ΔE00 − target| 이 최소인 칸**을 고른다.
 *
 * **격자를 성능 때문에 거칠게 만들지 마라.** 42칸(틴트 전수)이 node 에서 **64ms**, 84칸(상태
 * 레이어 후보 전수)이 **20ms** 다 — 최적화할 것이 없다. 거칠게 하면 조용히 어긋난 비율이
 * 들어간다: 1% 격자로 틴트를 다시 풀면 42칸 중 **38칸**이 커밋된 값과 갈렸다.
 */
