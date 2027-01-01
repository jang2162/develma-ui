/** 흐린 끝의 폭(px). 아래 클래스의 32px, `scroll-px-8` 과 같다. */
const FADE = 32;

/** 가로로 미는 줄에서 더 있는 쪽의 끝을 흐린다. 어느 쪽인지는 `watchOverflowEnds` 가 `data-more` 로 단다. */
const OVERFLOW_ENDS = [
	"ui:scroll-px-8 ui:[scrollbar-width:none]",
	"ui:data-[more=end]:mask-r-from-[calc(100%_-_32px)] ui:data-[more=start]:mask-l-from-[calc(100%_-_32px)]",
	"ui:data-[more=both]:mask-x-from-[calc(100%_-_32px)]",
].join(" ");

/** 밀거나, 줄의 폭이나 항목이 바뀔 때마다 더 있는 쪽을 단다. 돌려주는 함수를 부르면 그만둔다. */
const watchOverflowEnds = (strip: HTMLElement): (() => void) => {
	const update = () => {
		// 확대한 화면에서는 끝까지 밀어도 1px 이 안 되게 남는다.
		const before = Math.abs(strip.scrollLeft) > 1;
		const after = strip.scrollWidth - strip.clientWidth - Math.abs(strip.scrollLeft) > 1;
		const more = before && after ? "both" : before ? "start" : after ? "end" : null;
		if (more === null) strip.removeAttribute("data-more");
		else strip.setAttribute("data-more", more);
	};
	// 앱의 시험이 도는 jsdom 에는 이것이 없다.
	const sizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(update);
	const observeAll = () => {
		sizes?.disconnect();
		sizes?.observe(strip);
		for (const item of strip.children) sizes?.observe(item);
	};
	const items = new MutationObserver(() => {
		observeAll();
		update();
	});
	observeAll();
	items.observe(strip, { childList: true });
	strip.addEventListener("scroll", update, { passive: true });
	return () => {
		sizes?.disconnect();
		items.disconnect();
		strip.removeEventListener("scroll", update);
	};
};

/**
 * 항목이 흐린 자리의 안쪽에 다 보이게 민다. 줄보다 넓은 항목은 앞을 보인다. `scrollIntoView` 는 줄을 담은 화면까지 함께 밀어 쓰지
 * 않는다.
 */
const revealInStrip = (strip: HTMLElement, item: Element): void => {
	const box = strip.getBoundingClientRect();
	const { left, right } = item.getBoundingClientRect();
	const toStart = left - FADE - box.left;
	const toEnd = right + FADE - box.right;
	if (toStart < 0) strip.scrollLeft += toStart;
	else if (toEnd > 0) strip.scrollLeft += Math.min(toEnd, toStart);
};

export { OVERFLOW_ENDS, revealInStrip, watchOverflowEnds };
