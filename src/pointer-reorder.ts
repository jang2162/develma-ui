import { type RefObject, useEffect, useRef, useState } from "react";

/**
 * 마우스와 펜으로 끌어 순서를 바꾼다. `ReorderList` 와 `DocTabList` 가 함께 쓴다.
 *
 * HTML5 의 끌기를 쓰지 않는다. 파일 놓기를 받는 Tauri 창(`dragDropEnabled`, 기본값)은 그 끌기를 창이 가져가서 순서가 안 바뀐다.
 * 키보드와 낭독기로 옮기는 것은 react-aria 의 것 그대로다.
 *
 * 자리는 끌기를 시작할 때 한 번 잰다. 끄는 것은 포인터를 따라가고 나머지는 놓일 자리만큼 비켜 준다. `transform` 으로만 움직이므로
 * DOM 의 순서와 낭독기가 읽는 순서는 놓을 때까지 그대로다.
 */

/** 이만큼(px) 움직여야 끌기다. 그보다 작으면 누름이다. */
const START_PX = 4;
/** 구르는 상자의 끝에서 이 안에 들면 민다. */
const EDGE_PX = 32;
/** 끝에 닿았을 때 미는 빠르기(px/초) */
const EDGE_SPEED = 900;

type Slot = { start: number; size: number };

/** 끄는 것의 앞 가장자리가 이웃의 가운데를 넘으면 자리를 바꾼다. `others` 가운데 몇 번째의 앞인지 돌려준다. */
const landingOf = (slots: readonly Slot[], grabbed: number, others: readonly number[], offset: number): number => {
	const start = slots[grabbed]!.start + offset;
	const end = start + slots[grabbed]!.size;
	return others.filter((index) => {
		const center = slots[index]!.start + slots[index]!.size / 2;
		return index < grabbed ? center <= start : center < end;
	}).length;
};

/** `order` 의 차례로 놓았을 때 저마다 옮겨 갈 거리. 사이의 간격은 자리에 딸린 것으로 본다. */
const shiftsOf = (slots: readonly Slot[], order: readonly number[]): number[] => {
	const shifts = slots.map(() => 0);
	let at = slots[0]!.start;
	order.forEach((index, place) => {
		const slot = slots[index]!;
		shifts[index] = at - slot.start;
		const next = slots[place + 1];
		const gap = next ? next.start - slots[place]!.start - slots[place]!.size : 0;
		at += slot.size + gap;
	});
	return shifts;
};

/** `next` 에서 붙박이를 원래 자리로 되돌린다. 나머지는 `next` 의 차례를 지킨다. */
const keepFixed = <T>(items: readonly T[], next: readonly T[], isFixed: (item: T) => boolean): T[] => {
	const moving = next.filter((item) => !isFixed(item));
	return items.map((item) => (isFixed(item) ? item : moving.shift()!));
};

const canScroll = (element: Element, axis: "x" | "y") => {
	const style = getComputedStyle(element);
	const overflow = axis === "x" ? style.overflowX : style.overflowY;
	if (!/auto|scroll/.test(overflow)) return false;
	return axis === "x" ? element.scrollWidth > element.clientWidth : element.scrollHeight > element.clientHeight;
};

/** 이 축으로 구르는 가장 가까운 상자. 없으면 화면이다. 창이 떠 있어 화면의 스크롤이 잠겼으면 없다. */
const scrollerOf = (element: Element, axis: "x" | "y"): Element | null => {
	for (let each: Element | null = element; each !== null && each !== document.body; each = each.parentElement) {
		if (canScroll(each, axis)) return each;
	}
	const page = document.scrollingElement;
	return page !== null && getComputedStyle(page).overflowY !== "hidden" ? page : null;
};

/** 띠 밖에서의 포인터 */
type OutsidePoint = Pick<PointerEvent, "clientX" | "clientY" | "screenX" | "screenY"> & {
	/** 끄는 것의 왼쪽 위에서 누른 자리까지 */
	offsetX: number;
	offsetY: number;
	/** 끄는 것의 폭 */
	width: number;
};

type PointerReorderOptions = {
	axis: "x" | "y";
	/** 순서를 바꿀 요소들. 누를 때가 아니라 끌기를 시작할 때 읽는다. */
	getElements: (container: HTMLElement) => HTMLElement[];
	/** 누르면 끌 수 있는 자리 */
	handle: string;
	/** 손가락으로도 끄는가. 그러려면 `handle` 에 `touch-action: none` 이 있어야 한다. */
	allowsTouch?: boolean;
	isDisabled?: boolean;
	/** 거짓이면 띠 안에서는 자리를 안 바꾼다. 밖으로만 끈다. */
	canReorder?: boolean;
	/** 이 자리의 것은 못 옮기고, 다른 것이 밀어내지도 못한다. */
	isFixed?: (index: number) => boolean;
	/** 함께 옮길 것들. 누른 것도 넣는다. */
	getGroup?: (elements: readonly HTMLElement[], grabbed: number) => number[];
	/** 가로지르는 쪽으로 이만큼(px) 벗어나도 안이다. 손은 곧게 움직이지 않는다. */
	slack: number;
	/** 안에 든 자리라도 밖으로 칠 것인가. 옆 띠의 위가 그렇다. */
	isElsewhere?: (x: number, y: number) => boolean;
	/** 놓일 차례가 바뀌었다. 누른 때의 자리 번호들이다. 끝나면 `null` 이다. */
	onArrange?: (order: number[] | null) => void;
	/** 놓았다. 차례가 그대로면 부르지 않는다. */
	onDrop: (order: number[]) => void;
	/** 주면 밖으로도 끌린다. `return` 뒤에는 놓아도 옮겨지지 않는다. */
	onOutside?: (type: "move" | "return" | "drop", index: number, point: OutsidePoint) => void;
};

type PointerDrag = { index: number; isOutside: boolean };

/** 끌기 하나. 끝내는 함수를 돌려준다. */
const follow = (
	down: PointerEvent,
	container: HTMLElement,
	handle: Element,
	getOptions: () => PointerReorderOptions,
	onChange: (drag: PointerDrag | null) => void,
): (() => void) => {
	const { axis } = getOptions();
	const isX = axis === "x";
	const sign = isX && getComputedStyle(container).direction === "rtl" ? -1 : 1;
	const listening = new AbortController();
	const listen = { signal: listening.signal, capture: true };

	let last = down;
	let elements: HTMLElement[] = [];
	let slots: Slot[] = [];
	let grabbed = -1;
	let group: number[] = [];
	let others: number[] = [];
	let order: number[] = [];
	let press = { offsetX: 0, offsetY: 0, width: 0 };
	let scroller: Element | null = null;
	let frame = 0;
	let isDragging = false;
	let isOutside = false;
	let hasTold = false;

	/** 안의 내용을 기준으로 한 포인터의 자리. 상자가 구르거나 화면이 밀려도 맞는다. */
	const contentAt = (event: MouseEvent) => {
		const box = container.getBoundingClientRect();
		return isX ? event.clientX - box.left + container.scrollLeft : event.clientY - box.top + container.scrollTop;
	};

	// 누르는 순간의 자리다. 탭은 누르면 골라지고, 고른 탭이 보이게 띠가 밀릴 수 있다.
	const startAt = contentAt(down);

	const measure = () => {
		const box = container.getBoundingClientRect();
		return elements.map((element): Slot => {
			const { left, right, top, width, height } = element.getBoundingClientRect();
			if (!isX) return { start: top - box.top + container.scrollTop, size: height };
			return { start: sign * ((sign > 0 ? left : right) - box.left + container.scrollLeft), size: width };
		});
	};

	const isInside = ({ clientX: x, clientY: y }: MouseEvent) => {
		const { slack, isElsewhere } = getOptions();
		const box = container.getBoundingClientRect();
		const isNear = isX
			? x >= box.left - slack && x < box.right + slack && y >= box.top - slack && y < box.bottom + slack
			: x >= box.left - slack && x < box.right + slack;
		return isNear && !isElsewhere?.(x, y);
	};

	const pointOf = ({ clientX, clientY, screenX, screenY }: PointerEvent): OutsidePoint => ({
		clientX,
		clientY,
		screenX,
		screenY,
		...press,
	});

	const draw = () => {
		const { canReorder = true, isFixed, onArrange, onOutside } = getOptions();
		const wasOutside = isOutside;
		isOutside = !isInside(last);

		const free = slots.map((_, index) => index).filter((index) => !isFixed?.(index));
		const first = slots[free[0]!]!.start;
		const end = slots[free[free.length - 1]!]!;
		const own = slots[grabbed]!;
		const moved = sign * (contentAt(last) - startAt);
		const isHome = isOutside || !canReorder;
		const offset = isHome
			? 0
			: Math.min(end.start + end.size - own.size - own.start, Math.max(first - own.start, moved));

		const at = landingOf(slots, grabbed, others, offset);
		const isPut = isHome || at === others.filter((index) => index < grabbed).length;
		const every = slots.map((_, index) => index);
		const next = isPut
			? every
			: keepFixed(every, [...others.slice(0, at), ...group, ...others.slice(at)], (index) => isFixed?.(index) === true);
		if (next.some((index, place) => index !== order[place])) {
			order = next;
			onArrange?.(order);
		}
		const shifts = shiftsOf(slots, order);
		elements.forEach((element, index) => {
			const isHeld = index === grabbed && !isHome;
			const shift = sign * (isHeld ? offset : shifts[index]!);
			element.style.transition = isHeld ? "none" : "transform var(--ui-motion-focus) ease-out";
			element.style.transform = shift === 0 ? "" : `translate${axis.toUpperCase()}(${shift}px)`;
		});

		if (isOutside !== wasOutside) onChange({ index: grabbed, isOutside });
		if (onOutside === undefined) return;
		if (isOutside) {
			hasTold = true;
			onOutside("move", grabbed, pointOf(last));
		} else if (hasTold) {
			hasTold = false;
			onOutside("return", grabbed, pointOf(last));
		}
	};

	/** 끝에 대고 있으면 민다. 목록보다 화면이 짧으면 보이는 끝을 본다. */
	const scrollAtEdge = (before: number) => (now: number) => {
		frame = requestAnimationFrame(scrollAtEdge(now));
		if (isOutside || scroller === null) return;
		const isPage = scroller === document.scrollingElement;
		const box = isPage ? null : scroller.getBoundingClientRect();
		const low = Math.max(0, box === null ? 0 : isX ? box.left : box.top);
		const high = Math.min(isX ? innerWidth : innerHeight, box === null ? Infinity : isX ? box.right : box.bottom);
		const at = isX ? last.clientX : last.clientY;
		const depth = at < low + EDGE_PX ? at - low - EDGE_PX : at > high - EDGE_PX ? at - high + EDGE_PX : 0;
		if (depth === 0) return;
		// 탭이 숨었다 돌아오면 사이가 길다. 한 번에 다 밀지 않는다.
		const seconds = Math.min(now - before, 50) / 1000;
		const step = Math.max(-1, Math.min(1, depth / EDGE_PX)) * EDGE_SPEED * seconds;
		const property = isX ? "scrollLeft" : "scrollTop";
		const was = scroller[property];
		scroller[property] += step;
		if (scroller[property] !== was) draw();
	};

	const start = () => {
		const { getElements, getGroup, isFixed } = getOptions();
		elements = getElements(container);
		grabbed = elements.findIndex((element) => element.contains(handle));
		if (grabbed < 0 || isFixed?.(grabbed)) return finish();
		slots = measure();
		order = slots.map((_, index) => index);
		group = (getGroup?.(elements, grabbed) ?? [grabbed]).filter((index) => !isFixed?.(index));
		others = order.filter((index) => !group.includes(index) && !isFixed?.(index));
		const { left, top, width } = elements[grabbed]!.getBoundingClientRect();
		const pressedX = isX ? startAt + container.getBoundingClientRect().left - container.scrollLeft : down.clientX;
		press = { offsetX: pressedX - left, offsetY: down.clientY - top, width };
		scroller = scrollerOf(container, axis);
		isDragging = true;

		try {
			// 창 밖과 `<iframe>` 위에서도 움직임을 받는다. 끄는 요소는 다시 그려질 수 있어 바깥 상자가 잡는다. 잡으면 react-aria 는 포인터가
			// 단추를 떠난 것으로 보고 누름을 그만둔다.
			container.setPointerCapture(down.pointerId);
		} catch {
			// 이미 뗀 포인터다. 곧 끝난다.
		}
		container.style.cursor = "grabbing";
		onChange({ index: grabbed, isOutside: false });
		frame = requestAnimationFrame(scrollAtEdge(performance.now()));
	};

	/** 놓지 않고 끝내면 `return` 을 알린다. */
	const finish = (type: "drop" | "return" = "return") => {
		listening.abort();
		cancelAnimationFrame(frame);
		if (!isDragging) return;
		isDragging = false;
		container.style.cursor = "";
		for (const element of elements) {
			element.style.transition = "";
			element.style.transform = "";
		}
		onChange(null);
		const { onArrange, onOutside, onDrop } = getOptions();
		onArrange?.(null);
		if (hasTold) onOutside?.(type, grabbed, pointOf(last));
		if (type === "drop" && order.some((index, place) => index !== place)) onDrop(order);
	};

	/** 놓은 자리의 `click` 은 누른 것이 아니다. `window` 에서 끊으면 react-aria 가 못 보고 스스로 다시 누른다. */
	const swallowClick = () => {
		const swallow = (event: MouseEvent) => {
			if (!event.isTrusted) return;
			event.preventDefault();
			event.stopPropagation();
		};
		document.addEventListener("click", swallow, { capture: true, once: true });
		setTimeout(() => document.removeEventListener("click", swallow, true));
	};

	const isOurs = (event: PointerEvent) => event.pointerId === down.pointerId;

	window.addEventListener(
		"pointermove",
		(event) => {
			if (!isOurs(event)) return;
			// 창 밖에서 뗀 것을 못 받았다.
			if (event.buttons === 0) return finish();
			if (!isDragging) {
				if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < START_PX) return;
				start();
				if (!isDragging) return;
			}
			last = event;
			draw();
		},
		listen,
	);
	window.addEventListener(
		"pointerup",
		(event) => {
			if (!isOurs(event)) return;
			if (isDragging) {
				last = event;
				draw();
				swallowClick();
			}
			finish("drop");
		},
		listen,
	);
	window.addEventListener("pointercancel", (event) => isOurs(event) && finish(), listen);
	window.addEventListener("blur", (event) => event.target === window && finish(), listen);
	window.addEventListener(
		"keydown",
		(event) => {
			if (event.key !== "Escape" || !isDragging) return;
			// 목록을 담은 창까지 닫히지 않게 한다.
			event.preventDefault();
			event.stopPropagation();
			finish();
			// 그만둔 뒤 손을 뗄 때 오는 `click` 도 누른 것이 아니다. 떼는 것을 못 받았으면 다음 누름까지 삼키지 않는다.
			const released = new AbortController();
			const once = { signal: released.signal, capture: true, once: true };
			window.addEventListener("pointerup", swallowClick, once);
			window.addEventListener("pointerdown", () => released.abort(), once);
		},
		listen,
	);
	document.addEventListener("selectstart", (event) => isDragging && event.preventDefault(), listen);

	return () => finish();
};

const REORDERS = "data-ui-reorder";

/** 이 상자의 손잡이인가. 줄 안에 또 목록이 있으면 안쪽 것의 손잡이로 바깥 줄까지 끌리면 안 된다. */
const handleIn = (container: HTMLElement, target: Element, handle: string) => {
	const pressed = target.closest(handle);
	return pressed?.closest(`[${REORDERS}]`) === container ? pressed : null;
};

/**
 * `container` 안의 순서를 끌어서 바꾼다. 끄는 것과 밖에 나갔는지를 돌려준다.
 *
 * `itemsKey` 가 바뀌면 끌던 것을 그만둔다. 재어 둔 자리가 더는 맞지 않는다.
 */
const usePointerReorder = (
	container: RefObject<HTMLElement | null>,
	itemsKey: string,
	options: PointerReorderOptions,
): PointerDrag | null => {
	const [drag, setDrag] = useState<PointerDrag | null>(null);
	const latest = useRef(options);
	useEffect(() => {
		latest.current = options;
	});

	useEffect(() => {
		const element = container.current;
		if (!element) return;
		let stop: (() => void) | undefined;
		let pointerType = "";

		const onPointerDown = (event: PointerEvent) => {
			({ pointerType } = event);
			const { handle, allowsTouch, isDisabled } = latest.current;
			const pressed = handleIn(element, event.target as Element, handle);
			// macOS 의 Control+누름은 오른쪽 단추다.
			if (isDisabled || !pressed || event.button !== 0 || !event.isPrimary || event.ctrlKey) return;
			if (pointerType === "touch" && !allowsTouch) return;
			stop?.();
			stop = follow(event, element, pressed, () => latest.current, setDrag);
		};
		// 브라우저의 끌기가 시작되면 포인터가 끊긴다. 손가락으로 길게 누르는 끌기는 우리가 안 맡는 부품에서만 남긴다.
		const onDragStart = (event: DragEvent) => {
			const { handle, allowsTouch } = latest.current;
			if (!(event.target instanceof Node)) return;
			const from = event.target instanceof Element ? event.target : event.target.parentElement;
			if (!from || !handleIn(element, from, handle) || (pointerType === "touch" && !allowsTouch)) return;
			event.preventDefault();
			event.stopPropagation();
		};
		element.setAttribute(REORDERS, "");
		element.addEventListener("pointerdown", onPointerDown, true);
		element.addEventListener("dragstart", onDragStart, true);
		return () => {
			stop?.();
			element.removeEventListener("pointerdown", onPointerDown, true);
			element.removeEventListener("dragstart", onDragStart, true);
		};
	}, [container, itemsKey]);

	return drag;
};

export { keepFixed, usePointerReorder };
export type { PointerDrag };
