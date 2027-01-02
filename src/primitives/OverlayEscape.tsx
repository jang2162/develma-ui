import { useContext, useEffect, useLayoutEffect, useRef } from "react";
import { OverlayTriggerStateContext } from "react-aria-components";

import { isComposingKey } from "../composing.ts";

const DIALOG = '[role="dialog"], [role="alertdialog"]';

const LEAVING = "[data-exiting]";

/** 마지막으로 상자가 닫히기 시작한 때. `event.timeStamp` 와 같은 시계다. */
let lastLeftAt = Number.NEGATIVE_INFINITY;

/** 토스트도 `alertdialog` 다. 창 위에 떠 있어도 창을 가로막는 것은 아니다. */
const isToast = (element: Element) => element.closest("[data-react-aria-top-layer]") !== null;

/** 열려 있는 것 가운데 맨 위의 상자. 사라지는 중인 것은 세지 않는다. */
const topDialog = () =>
	[...document.querySelectorAll(DIALOG)].filter((each) => !isToast(each) && each.closest(LEAVING) === null).pop();

const isPlainEscape = (event: KeyboardEvent) =>
	event.key === "Escape" &&
	!event.ctrlKey &&
	!event.metaKey &&
	!event.altKey &&
	!event.shiftKey &&
	!isComposingKey(event);

/**
 * 상자 안에 두면, react-aria 가 못 받는 Escape 를 받아 상자를 닫는다. 맨 위에 열려 있는 상자일 때만 한다. 잠금: `Tests/DialogEscape`.
 *
 * - **위에 띄운 창이 사라지는 동안.** 포커스가 아직 그 안에 있는데, react-aria 는 닫히는 창에서도 Escape 를 받아 없앤다. 빠르게 두 번
 *   눌러 창 둘을 닫으려던 사람은 아래 창이 안 닫힌 것을 본다. 그래서 그 창에 닿기 전에, 문서의 붙잡는 단계에서 받는다.
 * - **포커스가 `body` 로 떨어져 있을 때**(`withoutFocus`). 포커스를 쥔 단추가 꺼지거나 사라지면, 그리고 위에 띄운 목록이나 상자가 닫히면
 *   react-aria 가 다음 그림에서야 되돌린다.
 */
const OverlayEscape = ({ close, withoutFocus = false }: { close: () => void; withoutFocus?: boolean }) => {
	const marker = useRef<HTMLSpanElement>(null);
	const latest = useRef(close);
	useEffect(() => {
		latest.current = close;
	});

	const isOpen = useContext(OverlayTriggerStateContext)?.isOpen ?? true;
	useLayoutEffect(() => {
		if (!isOpen) lastLeftAt = performance.now();
	}, [isOpen]);

	useEffect(() => {
		const take = (event: KeyboardEvent) => {
			// 누르고 있는 Escape 하나가 창 둘을 닫지 않는다.
			if (!isPlainEscape(event) || event.repeat || event.defaultPrevented) return false;
			// 이 키로 이미 하나가 닫혔다. 앱이 `window` 에서 먼저 받아 스스로 닫은 것이다. 그 아래 창까지 닫지 않는다.
			if (lastLeftAt > event.timeStamp) return false;
			if (!topDialog()?.contains(marker.current)) return false;
			event.preventDefault();
			latest.current();
			return true;
		};
		const onCapture = (event: KeyboardEvent) => {
			if (document.activeElement?.closest(LEAVING) && take(event)) event.stopPropagation();
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (document.activeElement === null || document.activeElement === document.body) take(event);
		};
		document.addEventListener("keydown", onCapture, true);
		if (withoutFocus) document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("keydown", onCapture, true);
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [withoutFocus]);

	return <span ref={marker} hidden />;
};

export { OverlayEscape };
