/**
 * CSS 변수를 못 읽는 그림(ECharts, Mermaid, xterm)이 화면의 색과 모드를 따라가게 한다.
 *
 * 다른 것을 import 하지 않는다. `theme-watch.js` 한 파일로도 나간다.
 */
const modeOf = (target: Element): "light" | "dark" =>
	getComputedStyle(target).colorScheme === "dark" ? "dark" : "light";

/**
 * 모드를 알려 준다. 부르는 즉시 지금 모드로 한 번, 그 뒤로는 바뀔 때만 부른다.
 *
 * @returns 그만 듣는 함수
 */
const watchMode = (
	callback: (mode: "light" | "dark") => void,
	target: Element = document.documentElement,
): (() => void) => {
	let current = modeOf(target);
	const check = () => {
		const next = modeOf(target);
		if (next === current) return;
		current = next;
		callback(next);
	};
	const media = window.matchMedia("(prefers-color-scheme: dark)");
	const observer = new MutationObserver(check);
	media.addEventListener("change", check);
	observer.observe(document.documentElement, { attributeFilter: ["data-ui-theme"], subtree: true });
	callback(current);
	return () => {
		media.removeEventListener("change", check);
		observer.disconnect();
	};
};

/**
 * CSS 변수의 색을 `rgb()` 로 읽는다. 투명하면 `rgba()` 다.
 *
 * `getPropertyValue` 는 적힌 글자를 그대로 주어 `oklch(…)` 나 `color-mix(…)` 를 모르는 라이브러리에 못 넘긴다.
 * 자기 자신과 섞으면 브라우저가 어떤 표기든 `color(srgb …)` 로 계산해 준다. 캔버스에 칠해 읽지 않는 까닭은
 * Firefox 의 지문 방지가 캔버스에서 가짜 색을 돌려주기 때문이다.
 *
 * @throws 변수가 없거나 색이 아닐 때. 그대로 두면 글자색이 대신 나와 틀린 것을 알기 어렵다.
 */
const readColor = (name: `--${string}`, target: Element = document.documentElement): string => {
	const written = getComputedStyle(target).getPropertyValue(name).trim();
	if (written === "") throw new Error(`${name} 이라는 CSS 변수가 없다.`);
	if (!CSS.supports("color", written)) throw new Error(`${name} 은 이 브라우저가 아는 색이 아니다: ${written}`);

	const probe = document.createElement("span");
	probe.style.color = `color-mix(in srgb, var(${name}), var(${name}))`;
	// 그림자 뿌리가 있는 요소의 자식은 그려지지 않아 계산된 색이 없다.
	(target.shadowRoot ?? target).append(probe);
	const { color } = getComputedStyle(probe);
	probe.remove();

	// `color(srgb r g b / a)`. 값은 0~1 이고, sRGB 밖의 색은 넘칠 수 있다. `none` 은 0 이다.
	const [red, green, blue, alpha = 1] = color
		.slice("color(srgb ".length, -1)
		.split(/[\s/]+/)
		.map((part) => Math.min(Math.max(Number(part) || 0, 0), 1));
	const channels = [red, green, blue].map((channel) => Math.round(channel! * 255)).join(", ");
	return alpha === 1 ? `rgb(${channels})` : `rgba(${channels}, ${alpha})`;
};

export { readColor, watchMode };
