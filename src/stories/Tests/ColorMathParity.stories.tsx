import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { compositeSrgb8, mixOklab, parseSrgb } from "../../../scripts/color-math.mjs";
import { toPaintedSrgb } from "../test-utils/colorMetrics.ts";
import { engine } from "../test-utils/engine.ts";

/**
 * 회귀 가드 — **생성기와 가드가 같은 색 수학을 쓰는가.**
 *
 * ## 왜 필요한가
 *
 * 비율은 node 쪽 생성기가 목표 ΔE00 에서 역산하고, 그 결과는 브라우저 가드가 잰다. 두 쪽이
 * 다른 합성 모델을 쓰면 **생성기가 목표를 맞췄다고 믿는 값이 화면에서는 다른 세기로 나온다** —
 * 그리고 그 어긋남은 "가드가 실패한다" 로만 나타나 원인을 엉뚱한 곳에서 찾게 된다.
 *
 * 그래서 **화면이 실제로 칠하는 값**(`toPaintedSrgb`, canvas)과 **생성기가 쓰는 순수 함수**를
 * 격자로 대조한다.
 *
 * ## 왜 canvas 가 기준인가
 *
 * 실측 — 흰 배경 위 `rgba(0,0,0,α)` 를 실제 DOM 으로 얹고 스크린샷 픽셀을 읽은
 * 결과, canvas 는 360채널 중 **0채널** 어긋났고 단순 산술 `a·fg + (1−a)·bg` 는 **112채널**,
 * "알파만 8비트 양자화" 모델은 **102채널** 어긋났다. 어긋나는 방향은 **양방향**이다
 * (회색 표본만 보면 한 방향으로 보인다).
 *
 * ## 이 가드가 못 잡는 것
 *
 * - **광색역 디스플레이.** canvas 기본 색공간이 srgb 라 sRGB 밖은 클램프된다. 지금 재는 값은
 *   전부 sRGB 안이라 실해가 없다.
 * - **음수 채널 전경.** `compositeSrgb8` 이 **던지므로** 격자에 넣지 않았다. 브라우저는 그쪽을
 *   자르지 않고 게멋 매핑하는 것으로 보이고(음수인 채널만이 아니라 나머지도 함께 움직인다),
 *   자르기로 근사하면 84칸 중 30칸이 어긋난다 — 모델이 없어서 안 재는 것이 아니라 **모델을
 *   만들지 않기로 한 것**이다. 근거는 `compositeSrgb8` docblock. 이 저장소가 만드는 색은
 *   전부 색역 안이거나 위쪽 밖이라 지금은 닿지 않는다.
 * - **`mixOklab` 의 색공간 자체가 옳은지.** 여기서는 브라우저의 `color-mix(in oklab, …)` 와
 *   같은 결과를 내는지만 본다 — 브라우저가 틀리면 둘이 같이 틀린다.
 * - **비율 역산이 옳은지.** 그 축은 `Tests/RatioSolver` 가 잰다.
 * - **알파 8비트 양자화의 좁은 예외 — 이 구간에서 이 가드는 `거짓 빨강`을 낸다.**
 *   α 를 유효숫자 16자리 이상으로 적고 `α · 255` 가 정확히 `x.5` 로 떨어지면
 *   (α = k/34, k 홀수) **canvas 가 화면과 갈린다 — 순수 함수가 갈리는 것이 아니다.**
 *   실측(`#6366f1` 을 `#fbfcff` 위에 얹고 k = 1·3·…·23 의 12칸을 실제 DOM
 *   스크린샷 **픽셀**로 읽음): 화면과 일치한 것이 `compositeSrgb8` **12/12** · canvas
 *   **1/12**(α = 0.5 만). canvas 가 `a8` 을 1 낮게 굳기 때문이다.
 *
 *   이 가드는 **canvas 를 기준으로 순수 함수를 재므로**, 알파가 이 구간에 들어오면
 *   **옳은 쪽(순수 함수)이 빨개진다.** 아래 알파 목록은 이 저장소가 실제로 쓰는 짧은 소수뿐
 *   이라 지금은 닿지 않는다 — **알파를 더할 때 `α · 255` 가 `x.5` 인지 먼저 볼 것.** 닿았다면
 *   고칠 곳은 `compositeSrgb8` 이 아니라 이 목록이다.
 */
const meta: Meta = {};
export default meta;
type Story = StoryObj;

/** 전경·기준면 쌍. 회색만 쓰면 어긋나는 방향이 한쪽으로 보인다 — 유채색을 섞는다. */
const PAIRS = [
	{ fg: "rgb(0, 0, 0)", bg: "rgb(255, 255, 255)" },
	{ fg: "rgb(255, 255, 255)", bg: "rgb(0, 0, 0)" },
	{ fg: "rgb(99, 102, 241)", bg: "rgb(128, 128, 128)" },
	{ fg: "rgb(17, 200, 61)", bg: "rgb(240, 33, 120)" },
	{ fg: "rgb(10, 20, 30)", bg: "rgb(200, 210, 220)" },
] as const;

/**
 * **8비트 정수가 아닌 전경** — 위 `PAIRS` 는 전부 `rgb()` 8비트라 `compositeSrgb8` 의
 * **안쪽(8비트) 가지 하나만** 돈다. `color-mix` 결과에 알파를 실으면 계산값이
 * `color(srgb …)` 로 직렬화되고 채널이 소수로 남는데, 그 표기는 **색역 밖으로도 나갈 수 있고**
 * 그때 브라우저가 8비트 경로를 떠난다(`compositeSrgb8` docblock 의 "색역 밖 전경" 절).
 *
 * 네 칸이 그 두 갈래를 함께 덮는다 — 앞 둘은 **색역 밖**(다크 포커스 링
 * 실제 계산색. 파랑이 `1.00069` 로 `0.00069` 만큼 넘는다), 뒤 둘은 **색역 안·소수 채널**
 * (라이트 링의 경계값 `1`, 그리고 세 채널이 다 소수인 색). 뒤 둘이 있어야 "색역 안은 8비트로
 * 굳는다" 는 쪽도 함께 잠긴다 — 한쪽만 두면 가지를 통째로 float 로 바꿔도 통과한다.
 *
 * **이 목록이 없어서 실제로 샜다**. `compositeSrgb8` 은 전경을 **먼저**
 * `Math.round` 로 8비트에 굳히는데 색역 밖에서는 브라우저가 그러지 않는다 — 그 구간에서
 * 채널이 1씩 갈렸고, 정수 격자 60칸은 그것을 **원리적으로** 못 봤다. `Tests/FocusRingContrast`
 * 의 다크 세 칸이 화면과 다른 숫자로 기록돼 있던 것이 그 증상이다.
 */
const NON_8BIT_PAIRS = [
	{ fg: "color(srgb 0.2296 0.51841 1.00069)", bg: "rgb(4, 4, 5)" },
	{ fg: "color(srgb 0.2296 0.51841 1.00069)", bg: "rgb(52, 53, 56)" },
	{ fg: "color(srgb 0.00392157 0.423529 1)", bg: "rgb(251, 252, 255)" },
	{ fg: "color(srgb 0.6137 0.3391 0.11117)", bg: "rgb(200, 210, 220)" },
] as const;

const ALPHAS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 0.95] as const;

/** `rgb(…)` 는 `rgba(…, α)` 로, `color(srgb …)` 는 `color(srgb … / α)` 로 알파를 싣는다. */
const withAlpha = (color: string, alpha: number) =>
	color.startsWith("color(")
		? color.replace(/\)$/, ` / ${alpha})`)
		: color.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);

/** 겹친 색의 반올림은 엔진마다 2 까지 갈린다. 우리 식은 Chromium 의 것이다. */
const isSame = (painted: string, computed: string): boolean => {
	if (engine() === "chromium") return painted === computed;
	const [left, right] = [painted, computed].map((color) => color.match(/\d+/g)!.map(Number));
	return left!.every((value, index) => Math.abs(value - right![index]!) <= 2);
};

export const CompositingMatchesCanvas: Story = {
	parameters: { controls: { disable: true } },
	render: () => <p>순수 함수와 canvas 를 대조한다 — 렌더할 것이 없다.</p>,
	play: async () => {
		// ⓪ 케이스 수 — **이 접지가 없으면 배열이 비어도 초록이다.** 아래 루프가 0바퀴 돌고
		//    `toEqual([])` 가 빈 배열끼리 비교해 통과하기 때문이다(리팩터로 칸이 0이 되는 것을
		//    아무도 못 잡는다). 눈금을 늘리거나 줄이면 이 숫자를 **함께** 고칠 것.
		await expect(PAIRS.length, "전경·기준면 쌍이 줄었습니다").toBe(5);
		await expect(NON_8BIT_PAIRS.length, "8비트 아닌 전경 쌍이 줄었습니다 — 색역 밖 가지가 무방비가 됩니다").toBe(4);
		await expect(ALPHAS.length, "알파 눈금이 줄었습니다").toBe(12);

		const mismatches: string[] = [];

		for (const { fg, bg } of [...PAIRS, ...NON_8BIT_PAIRS]) {
			for (const alpha of ALPHAS) {
				const translucent = withAlpha(fg, alpha);
				const painted = toPaintedSrgb(translucent, { over: bg });
				const computed = compositeSrgb8(translucent, bg);
				if (!isSame(painted, computed))
					mismatches.push(`${fg}/${alpha} over ${bg}: canvas ${painted} ≠ 순수 ${computed}`);
			}
		}

		await expect(mismatches, "순수 합성 모델이 canvas(=화면)와 어긋납니다").toEqual([]);
	},
};

/** `color-mix(in oklab, a r%, b)` 를 브라우저에 실제로 계산시켜 순수 함수와 대조한다. */
const MIX_CASES = [
	{ a: "#dce2ff", b: "#fbfcff", ratio: 25 },
	{ a: "#a6ffb7", b: "#fbfcff", ratio: 5.9 },
	{ a: "#6366f1", b: "#dce2ff", ratio: 17.2 },
	{ a: "#000000", b: "#ffffff", ratio: 50 },
] as const;

export const OklabMixMatchesBrowser: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div>
			{MIX_CASES.map((c, i) => (
				<span key={i} data-mix={i} style={{ backgroundColor: `color-mix(in oklab, ${c.a} ${c.ratio}%, ${c.b})` }} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		// ⓪ 케이스 수 — 위 스토리와 같은 이유다. 비면 루프가 0바퀴 돌고 조용히 통과한다.
		await expect(MIX_CASES.length, "혼합 케이스가 줄었습니다").toBe(4);

		const mismatches: string[] = [];

		for (const [i, c] of MIX_CASES.entries()) {
			const el = canvasElement.querySelector(`[data-mix="${i}"]`);
			await expect(el, `스와치 ${i} 를 찾지 못했습니다`).not.toBeNull();
			const browser = toPaintedSrgb(getComputedStyle(el!).backgroundColor);
			const pure = mixOklab(c.a, c.b, c.ratio);
			if (browser !== pure) mismatches.push(`${c.a} ${c.ratio}% ${c.b}: 브라우저 ${browser} ≠ 순수 ${pure}`);
		}

		await expect(mismatches, "순수 oklab 혼합이 브라우저 color-mix 와 어긋납니다").toEqual([]);
	},
};

/**
 * 회귀 가드 — **`parseSrgb` 가 받는 표기가 CSS 정의대로 읽히는가.**
 *
 * 위 두 스토리는 `rgb()` 표기만 통과시킨다. `color(srgb …)` 와 hex 3·4·8자리는 나중에
 * 넓힌 자리인데, 넓힌 직후 **전체 스위트 어디에서도 안 잡혔다** — 배율 255→256 · hex 8자리
 * 알파 무시 · hex 3자리 배가 안 함, 셋 다 흔들어도 **추가 실패 0** 이었다(856 테스트 실측).
 *
 * 사각지대로 둘 수 없는 이유는 `color(srgb …)` 가 **포커스 링 토큰의 실제 직렬화 형태**이기
 * 때문이다 — `rgb(from var(--color-blue-50) r g b / 0.9)` 가 그 표기로 계산된다. 배율이 틀리면
 * `Tests/FocusRingContrast` 가 재는 대비가 통째로 어긋나는데, 그 가드는 같은 함수로 읽으므로
 * 스스로는 못 알아챈다.
 *
 * **브라우저를 오라클로 삼지 않는다.** 계산값은 `rgb()` 로 반올림돼 `127.5` 같은 소수 채널을
 * 잃는다 — 여기서 재려는 정밀도가 바로 그것이다. 그래서 값은 CSS 정의에서 바로 적는다.
 */
export const ParseSrgbReadsNotations: Story = {
	parameters: { controls: { disable: true } },
	render: () => <p>순수 함수를 검증한다 — 렌더할 것이 없다.</p>,
	play: async () => {
		// `color(srgb …)` — 채널이 0~1 이라 255 배한다. 256 이면 여기서 갈린다.
		const srgb = parseSrgb("color(srgb 1 0.5 0 / 0.5)");
		await expect(srgb.r, "color(srgb …) 의 배율이 255 가 아닙니다").toBe(255);
		await expect(srgb.g, "color(srgb …) 가 소수 채널을 반올림으로 잃었습니다").toBe(127.5);
		await expect(srgb.b).toBe(0);
		await expect(srgb.alpha, "color(srgb …) 의 알파를 못 읽었습니다").toBe(0.5);
		await expect(parseSrgb("color(srgb 0 0 1)").alpha, "알파 생략은 불투명입니다").toBe(1);

		// hex 3·4자리 — CSS 정의대로 **각 자리를 배가**한다(`#abc` === `#aabbcc`).
		//   자리를 0 으로 채우는 구현이면 `#abc` 가 `#0a0b0c` 로 읽혀 여기서 갈린다.
		await expect(parseSrgb("#abc"), "hex 3자리의 자리 배가가 깨졌습니다").toEqual({
			r: 170,
			g: 187,
			b: 204,
			alpha: 1,
		});
		await expect(parseSrgb("#abc"), "#abc 와 #aabbcc 가 다르게 읽힙니다").toEqual(parseSrgb("#aabbcc"));
		await expect(parseSrgb("#abc8").alpha, "hex 4자리 알파의 자리 배가가 깨졌습니다").toBe(0x88 / 255);

		// hex 8자리 — 넷째 바이트가 알파다. **버리면 불투명(1)** 으로 읽혀, 반투명한 색이
		//   `contrastRatio` 의 알파 검사를 빠져나가고 실제보다 좋은 대비가 나온다(거짓 초록).
		await expect(parseSrgb("#00000080").alpha, "hex 8자리 알파를 버렸습니다").toBe(0x80 / 255);
		await expect(parseSrgb("#aabbcc").alpha, "알파 없는 6자리는 불투명입니다").toBe(1);
		await expect(parseSrgb("#aabbccff"), "#aabbccff 는 #aabbcc 와 같아야 합니다").toEqual(parseSrgb("#aabbcc"));

		// 정의역 밖은 **던진다** — 0 으로 폴백하면 가드가 거짓 초록을 낸다.
		const REJECTED = ["#12345", "#gggggg", "oklch(0.5 0.1 240)", "var(--x)", "transparent", ""];
		await expect(REJECTED.length, "거부 목록이 줄었습니다").toBe(6); // 비면 아래 루프가 0바퀴 돈다
		for (const bad of REJECTED) {
			await expect(() => parseSrgb(bad), `${JSON.stringify(bad)} 를 조용히 받았습니다`).toThrow();
		}
	},
};
