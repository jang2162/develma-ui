import { useContext, useEffect } from "react";
import { useFocusManager } from "react-aria";
import { OverlayTriggerStateContext } from "react-aria-components";

const native = () => Object.getOwnPropertyDescriptor(HTMLElement.prototype, "inert");

/** 우리가 끼어든 요소와 끼어든 것. StrictMode 는 풀었다가 다시 거는데, 앞의 것이 뒤의 것을 치우면 안 된다. */
const covered = new WeakMap<Element, symbol>();

/**
 * 이 요소에 처음 거는 `inert` 를 `aria-hidden` 으로 바꾼다. 풀면 원래대로 되돌리고 손을 뗀다.
 *
 * 돌려주는 것은 「아무도 안 걸었으면 손을 뗀다」 다.
 */
const cover = (element: HTMLElement): (() => void) => {
	const { get, set } = native()!;
	const readNative = () => get!.call(element) as boolean;
	let before: string | null = null;
	let isHidden = false;
	const mine = Symbol();
	/**
	 * 가려진 곳에 온 포커스를 놓는다. `inert` 면 처음부터 못 온다. 상자 안의 포커스는 react-aria 가 되가져가지만, 되가져갈 자리가 방금
	 * 사라졌으면(메뉴를 연 줄을 지웠을 때) 그대로 두고, 스스로 가려진 바깥의 단추로 보내기도 한다.
	 */
	const letGo = () =>
		queueMicrotask(() => {
			const { activeElement } = document;
			if (isHidden && activeElement instanceof HTMLElement && element.contains(activeElement)) activeElement.blur();
		});
	const leave = () => {
		if (covered.get(element) !== mine) return;
		covered.delete(element);
		delete (element as { inert?: boolean }).inert;
	};
	covered.set(element, mine);
	Object.defineProperty(element, "inert", {
		configurable: true,
		get: () => isHidden || readNative(),
		set: (value: boolean) => {
			if (value && !isHidden) {
				isHidden = true;
				before = element.getAttribute("aria-hidden");
				element.setAttribute("aria-hidden", "true");
				element.addEventListener("focusin", letGo);
				return;
			}
			// 이미 가렸는데 또 거는 것은 앱이다. 앱의 것은 그대로 둔다.
			set!.call(element, value);
			if (value) return;
			if (isHidden) {
				if (before === null) element.removeAttribute("aria-hidden");
				else element.setAttribute("aria-hidden", before);
			}
			isHidden = false;
			element.removeEventListener("focusin", letGo);
			leave();
		},
	});
	return () => {
		if (!isHidden) leave();
	};
};

/** 떠 있는 상자들. 맨 뒤의 것이 맨 위다. */
const boxes: symbol[] = [];

/** 상자 뒤에 가려졌나. 위의 `cover` 가 가린 것도 `inert` 로 읽힌다. */
const isBehind = (element: Element) => {
	let top = element;
	while (top.parentElement !== null && top.parentElement !== document.body) top = top.parentElement;
	return top instanceof HTMLElement && top.inert;
};

let hasTakenBack = false;

/**
 * 뒤에 있는 iframe 이 가져간 포커스를 곧바로 되찾는다. `inert` 면 처음부터 못 가져간다. 잠금: `Tests/FrameFocus`.
 *
 * iframe 은 다른 문서라 이 문서에는 `focusin` 이 오지 않고, 창이 `blur` 를 받을 뿐이다. react-aria 는 다음 그림에서야 되찾아 그 사이의
 * Escape 가 iframe 으로 간다. 목록이 포커스를 잡기 전에 뺏기면 아예 되찾지 않는다.
 */
const useTakeBack = (isOpen: boolean) => {
	const focusManager = useFocusManager();
	useEffect(() => {
		if (!isOpen) return;
		const mine = Symbol();
		boxes.push(mine);
		let last: EventTarget | null = null;
		const remember = ({ target }: FocusEvent) => {
			last = target;
		};
		const takeBack = () => {
			const { activeElement } = document;
			if (hasTakenBack || boxes[boxes.length - 1] !== mine) return;
			if (!(activeElement instanceof HTMLIFrameElement) || !isBehind(activeElement)) return;
			// 뺏기자마자 다시 가져가는 문서도 있다. 한 그림에 한 번만 되찾는다. 그다음은 react-aria 가 그림마다 되찾는다.
			hasTakenBack = true;
			requestAnimationFrame(() => {
				hasTakenBack = false;
			});
			if (last instanceof HTMLElement && last.isConnected && !isBehind(last)) last.focus({ preventScroll: true });
			else focusManager?.focusFirst({ tabbable: true });
		};
		// `blur` 가 온 때에는 포커스가 아직 옮겨 가는 중이다.
		const onBlur = () => queueMicrotask(takeBack);
		document.addEventListener("focusout", remember);
		window.addEventListener("blur", onBlur);
		return () => {
			boxes.splice(boxes.indexOf(mine), 1);
			document.removeEventListener("focusout", remember);
			window.removeEventListener("blur", onBlur);
		};
	}, [isOpen, focusManager]);
};

/**
 * 메뉴와 창 안에 두면, 그것이 떠 있는 동안 바깥을 `inert` 가 아니라 `aria-hidden` 으로 가린다. 잠금: `Tests/HideOutside`.
 *
 * react-aria 는 메뉴나 창을 띄우면서 앱의 뿌리에 `inert` 를 건다. 브라우저는 그 아래 모든 요소의 스타일을 다시 계산한다. 요소가
 * 1만 개면 걸 때와 풀 때마다 WebKit 48ms, Firefox 25ms, Chromium 17ms 다. `aria-hidden` 은 스타일에 영향이 없어 0 이다.
 *
 * `inert` 가 하던 나머지는 이미 있다. 누르기는 화면을 덮은 막이 받고, 포커스는 react-aria 가 상자 안에 가두고(iframe 만 위의
 * `useTakeBack` 이 맡는다), 낭독기는 `aria-hidden` 을 따른다. react-aria 도 전에는 `aria-hidden` 만 썼고 `Combobox` 는 지금도 그렇다.
 *
 * react-aria 에 고르는 옵션이 없어, 그것이 `inert` 를 거는 순간에 끼어든다. 부모의 effect 보다 자식의 effect 가 먼저 돈다. 안 걸면
 * 바로 손을 뗀다. react-aria 가 바뀌어 `inert` 를 안 쓰게 되면 아무 일도 하지 않는다.
 */
const HideOutside = () => {
	// 사라지는 중에 다시 열면 react-aria 도 다시 건다.
	const isOpen = useContext(OverlayTriggerStateContext)?.isOpen;
	useTakeBack(isOpen !== false);
	useEffect(() => {
		// jsdom 과 옛 브라우저에는 `inert` 가 없고, 그때는 react-aria 도 `aria-hidden` 을 쓴다.
		if (native()?.set === undefined) return;
		const leaves = [...document.body.children].map((element) =>
			element instanceof HTMLElement && !element.inert && !covered.has(element) ? cover(element) : undefined,
		);
		queueMicrotask(() => {
			for (const leave of leaves) leave?.();
		});
	}, [isOpen]);
	return null;
};

export { HideOutside };
