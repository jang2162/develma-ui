/**
 * 시험이 도는 엔진. `pnpm test` 는 Chromium, `pnpm test:webkit` 과 `pnpm test:firefox` 는 나머지다.
 *
 * 이것으로 시험을 건너뛰는 자리는 `.ruler/30-package.md` 의 「엔진 셋」 표에 까닭과 함께 적는다.
 */
type Engine = "chromium" | "firefox" | "webkit";

const engine = (): Engine => {
	const agent = navigator.userAgent;
	if (agent.includes("Firefox/")) return "firefox";
	return agent.includes("Chrome/") ? "chromium" : "webkit";
};

/**
 * 계산된 값의 표기를 엔진과 무관하게 맞춘다.
 *
 * - 끝까지 둥근 모서리는 엔진마다 다른 큰 수로 적힌다. 「끝없음」 으로 친다.
 * - 소수는 엔진마다 다른 자리에서 잘린다(`36.4px` 와 `36.399998px`). 1/100px 까지만 본다.
 */
const plainValue = (value: string): string =>
	value.replace(/(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)px/g, (_, number: string) => {
		const size = Number(number);
		return size > 1e6 ? "끝없음" : `${Math.round(size * 100) / 100}px`;
	});

export { engine, plainValue };
