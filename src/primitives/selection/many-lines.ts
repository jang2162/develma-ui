/** 눈에 보이는 글의 상자들. 낭독기만 읽는 글은 1px 상자 안에 있다. */
const textBoxes = (text: Element) => {
	const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	const boxes: DOMRect[] = [];
	for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
		if (node.textContent?.trim() === "" || node.parentElement!.getBoundingClientRect().width <= 1) continue;
		range.selectNodeContents(node);
		boxes.push(...range.getClientRects());
	}
	return boxes;
};

const middleOf = ({ top, height }: DOMRect) => top + height / 2;

/** 글의 높이로 정한다. 줄의 높이로 정하면 여백을 줬다 뺐다 되풀이한다. */
const linesOf = (text: Element) => {
	// `getBoundingClientRect` 는 창이 커지며 나타나는 동안 작게 나온다.
	const { height, lineHeight } = getComputedStyle(text);
	const spare = Number.parseFloat(height) - Number.parseFloat(lineHeight);
	// 화면에 없으면 높이가 `auto` 다. 보일 때 정한다.
	if (Number.isNaN(spare)) return null;
	// 대개는 여기서 끝난다. `FIRST_LINE` 과 같은 기준이다.
	if (spare < 12) return "one";
	// 큰 그림이나 큰 글자가 든 한 줄도 높다. 글이 정말 아래로 이어지는지 본다.
	const [first, ...rest] = textBoxes(text);
	return rest.some((box) => Math.abs(middleOf(box) - middleOf(first!)) > first!.height / 2) ? "many" : "one";
};

/** 모아서 한 번에 잰다. 다 읽고 나서 쓴다. 번갈아 하면 항목마다 화면을 다시 계산한다. */
const batch = (schedule: (run: () => void) => void) => {
	const waiting = new Set<Element>();
	const run = () => {
		const found = [...waiting].map((text) => [text.parentElement, linesOf(text)] as const);
		waiting.clear();
		for (const [label, lines] of found)
			if (lines !== null && label?.getAttribute("data-ui-lines") !== lines) label?.setAttribute("data-ui-lines", lines);
	};
	return {
		add: (text: Element) => {
			if (waiting.size === 0) schedule(run);
			waiting.add(text);
		},
		delete: (text: Element) => waiting.delete(text),
	};
};

/** 처음 나타난 것은 그리기 전에 잰다. 그린 뒤에 여백이 생기면 아래가 밀린다. */
const appeared = batch((run) => queueMicrotask(run));

/**
 * 폭이 바뀐 것은 다음 그림에 잰다. `ResizeObserver` 안에서 높이를 바꾸면, 항목을 담은 상자를 지켜보던 앱의 것이 「loop completed with
 * undelivered notifications」 오류를 낸다.
 */
const resized = batch((run) => requestAnimationFrame(run));

let observer: ResizeObserver | undefined;

/**
 * 체크박스, 라디오, 스위치의 글이 여러 줄인지를 `label` 의 `data-ui-lines` 에 적고, 바뀌는 것을 지켜본다. 돌려주는 함수를 부르면
 * 그만둔다.
 *
 * CSS 로는 못 한다. 여백은 줄의 높이를 바꾸는데, 높이를 보고 높이를 정하는 길이 없다. 늘 두고 남는 높이에서 빼면 배지나 아이콘이 든
 * 한 줄이 높아진다. 얼마나 높아지는지도 글꼴마다 다르다.
 */
const watchLines = (text: Element): (() => void) => {
	appeared.add(text);
	// 앱의 시험이 도는 jsdom 에는 이것이 없다.
	if (typeof ResizeObserver !== "undefined")
		observer ??= new ResizeObserver((entries) => {
			for (const { target } of entries) resized.add(target);
		});
	observer?.observe(text);
	return () => {
		appeared.delete(text);
		resized.delete(text);
		observer?.unobserve(text);
	};
};

export { watchLines };
