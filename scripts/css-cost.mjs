/**
 * 앱 전체를 느리게 하는 선택자를 찾는다. 브라우저에서도 읽는다(`Tests/SelectorCost`). node 모듈을 import 하지 않는다.
 *
 * 부품의 CSS 는 한 파일이라, 규칙 하나가 비싸면 그 부품을 안 쓰는 화면도 값을 치른다. `body` 끝에 툴팁이나 창이 붙으면 앱의 뿌리가
 * 마지막 자식이 아니게 되고, 아래 두 모양의 규칙이 있으면 브라우저가 그 밑을 모두 다시 계산한다. 요소 1만 3천 개에서 잰 값이다.
 *
 * | 모양 | 붙이고 떼는 데 | 엔진 |
 * | --- | --- | --- |
 * | `.x > :not(:last-child) > *` | 13ms | Chromium |
 * | `:where(.x > :not(:last-child))`(Tailwind 의 `divide-*`) | 39ms | WebKit |
 * | `:is(.x:last-child .y)`(Tailwind 의 `group-last:`). `.y` 가 화면에 있을 때 | 25ms | WebKit |
 * | `.x > :not(:last-child)` | 0 | |
 * | `:where(.x) > :where(:not(:last-child))` | 0 | |
 *
 * 형제의 자리(`:last-child`, `+`)나 `:has()` 는 **꾸밀 요소 자신**에만 두거나, 꾸밀 요소를 클래스나 속성으로 짚는다.
 * 결합자가 있는 것을 `:is()` 나 `:where()` 안에 넣지 않는다.
 */

const POSITION = /:(?:first|last|only|nth)-|:nth-last|:empty|:has\(/;

/** 괄호와 이스케이프를 건너뛰며 바깥의 구분자로 나눈다. */
const split = (text, isSeparator) => {
	const parts = [""];
	let depth = 0;
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (char === "\\") {
			// 클래스 이름 안의 `\:not\(` 가 가상 클래스로 읽히지 않게 지운다.
			parts[parts.length - 1] += "_";
			i++;
			continue;
		}
		if (char === "(" || char === "[") depth++;
		if (char === ")" || char === "]") depth--;
		if (depth === 0 && isSeparator(char)) parts.push("");
		else parts[parts.length - 1] += char;
	}
	return parts.map((each) => each.trim()).filter((each) => each !== "");
};

const list = (selector) => split(selector, (char) => char === ",");

/** `:is(…)` 와 `:where(…)` 의 안쪽. 요소를 고르는 데 쓰이는 것만 본다(`:not()` 과 `:has()` 는 고르지 않는다). */
const alternatives = (compound) => {
	const found = [];
	for (const match of compound.matchAll(/:(?:is|where)\(/g)) {
		let depth = 1;
		let end = match.index + match[0].length;
		const start = end;
		while (end < compound.length && depth > 0) {
			if (compound[end] === "(") depth++;
			if (compound[end] === ")") depth--;
			end++;
		}
		found.push(list(compound.slice(start, end - 1)));
	}
	return found;
};

/** `:not(…)`, `:has(…)` 처럼 괄호가 있는 것을 걷어 내고 요소를 짚는 이름만 남긴다. */
const bare = (compound) => {
	let text = compound;
	for (let before = ""; before !== text;) {
		before = text;
		text = text.replace(/:[\w-]+\([^()]*\)/g, "");
	}
	return text;
};

const isNamed = (compound) =>
	/[.#[]/.test(bare(compound)) ||
	alternatives(compound).some((each) => each.every((selector) => isNamed(compounds(selector).at(-1) ?? "")));

const compounds = (selector) => split(selector, (char) => /[\s>+~]/.test(char));

const isCostly = (selector) => {
	const parts = compounds(selector);
	const subject = parts.at(-1) ?? "";
	// `:is()` 안에 결합자와 자리가 함께 있으면, 꾸밀 요소를 클래스로 짚어도 비싸다.
	if (
		POSITION.test(selector) &&
		parts.some((part) => alternatives(part).some((each) => each.some((inner) => compounds(inner).length > 1)))
	)
		return true;
	if (isNamed(subject)) return false;
	const hasSibling = split(selector, (char) => char === "+" || char === "~").length > 1;
	// 꾸밀 요소의 앞에 자리가 있다. 형제 결합자는 바로 앞이면 꾸밀 요소 자신의 자리다.
	if (parts.slice(0, -1).some((each) => POSITION.test(each))) return true;
	return hasSibling && !/[+~]\s*$/.test(selector.slice(0, selector.lastIndexOf(subject)));
};

/** 선택자 목록에서 앱 전체를 느리게 하는 것만 돌려준다. */
const costlySelectors = (selectors) => selectors.filter((selector) => list(selector).some(isCostly));

/** 컴파일된 CSS 의 선택자. 중첩되지 않은 CSS 만 읽는다. */
const selectorsOf = (css) =>
	[...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{/g)]
		.map((match) => match[1].trim())
		.filter((selector) => selector !== "" && !selector.startsWith("@") && !/^(?:from|to|[\d.]+%)/.test(selector));

export { costlySelectors, selectorsOf };
