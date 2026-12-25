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
 * | `div:last-child .y`. `.y` 가 화면에 있을 때 | 30ms | WebKit |
 * | `[class^="x"]::placeholder`. `body` 의 클래스를 바꿀 때 | 32ms | Chromium |
 * | `.x > :not(:last-child)`, `.x > :last-child`. **창 위에 창을 띄우거나 명령 창을 한 번 연 뒤** | 24ms | WebKit |
 * | `.x > :not(:first-child)`, `.x > :first-child`, `.x > div:first-child:has(…)`. **같은 때 `body` 의 맨 앞에 넣으면** | 48ms | WebKit |
 * | `.x > :nth-last-child(n+2)`, `.x > :nth-child(n+2)`, `.x > :not(:nth-child(n+2))` | 0 | |
 * | `:where(.x) > :where(:nth-last-child(n+2))` | 0 | |
 *
 * 마지막이 아닌 자식은 `:nth-last-child(n+2)` 로 짚는다. `:not(:last-child)` 와 뜻도 세기도 같다. 새로 연 화면에서는 둘 다 0 이라
 * 견줄 때는 창을 열고 닫은 뒤에 잰다(`Tests/OverlayCost`). 첫째가 아닌 자식은 `:nth-child(n+2)`, 첫째는 `:not(:nth-child(n+2))` 다.
 *
 * 형제의 자리(`:last-child`, `+`)나 `:has()` 는 **꾸밀 요소 자신**에만 두거나, 꾸밀 요소를 클래스나 속성으로 짚는다.
 * 결합자가 있는 것을 `:is()`, `:where()`, `:not()` 안에 넣지 않는다. 자리를 묻는 조상은 클래스로 짚거나, 앱의 뿌리가 될 수 없는
 * 태그(`li`, `tr`)로 짚는다.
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
const alternatives = (compound, functions = /:(?:is|where)\(/g) => {
	const found = [];
	for (const match of compound.matchAll(functions)) {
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

/** 첫째나 마지막인지를 묻는 것. 꾸밀 요소를 짚지 않으면 WebKit 이 앱의 뿌리에도 묻는 것으로 보인다. */
const ASKS_EDGE = /:(?:first-child|last-child|only-child|nth-(?:last-)?child\(\s*1\s*\))/;

/** `<body>` 의 자식이 될 수 없는 태그. 창이 붙을 때 자리가 바뀌는 것은 `<body>` 의 자식이다. */
const NEVER_ROOT = /^(?:li|tr|td|th|dt|dd|tbody|thead|option)(?![\w-])/;

const compounds = (selector) => split(selector, (char) => /[\s>+~]/.test(char));

const isCostly = (selector) => {
	const parts = compounds(selector);
	const subject = parts.at(-1) ?? "";
	// `:is()` 안에 결합자와 자리가 함께 있으면, 꾸밀 요소를 클래스로 짚어도 비싸다. `:not()` 안에서는 요소 자신의 자리를 묻는 `+` 만 둔다.
	if (
		parts.some(
			(part) =>
				alternatives(part).some((each) => each.some((inner) => POSITION.test(part) && compounds(inner).length > 1)) ||
				alternatives(part, /:not\(/g).some((each) =>
					each.some((inner) => POSITION.test(inner) && /[\s>]/.test(inner.replace(/\s*[+~]\s*/g, "+"))),
				),
		)
	)
		return true;
	if (/\[class[*^$~|]?=/.test(subject) && subject.includes("::placeholder")) return true;
	// 자리를 묻는 조상이 앱의 뿌리일 수 있다. `#root` 의 `[id]` 는 이름으로 치지 않는다.
	if (
		parts
			.slice(0, -1)
			.some((each) => POSITION.test(each) && !NEVER_ROOT.test(each) && !isNamed(each.replace("[id]", "")))
	)
		return true;
	// 앱의 뿌리는 창이 붙기 전에는 마지막 자식이고, 앞에 무엇이 들어오기 전에는 첫 자식이다. `[class]` 와 `[id]` 는 앱의 뿌리에도 걸리니 이름으로 치지 않는다.
	if (ASKS_EDGE.test(subject) && !NEVER_ROOT.test(subject) && !isNamed(subject.replace(/\[(?:class|id)\]/g, "")))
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
