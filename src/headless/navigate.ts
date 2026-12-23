import { createContext, type MouseEvent } from "react";

/** `UIProvider navigate` 가 준 이동 함수. */
const NavigateContext = createContext<((path: string) => void) | null>(null);

/** 라우터에 맡겨도 되는 누름인가. 새 창, 내려받기, 다른 사이트, 보조 키를 누른 것은 브라우저가 한다. */
const isClientNavigation = (event: MouseEvent<HTMLAnchorElement>): boolean => {
	const link = event.currentTarget;
	// `link.target` 이 아니다. Firefox 는 iframe 안에서 안 적은 값을 `_parent` 로 돌려준다.
	const target = link.getAttribute("target");
	return (
		!event.defaultPrevented &&
		event.button === 0 &&
		!event.metaKey &&
		!event.ctrlKey &&
		!event.shiftKey &&
		!event.altKey &&
		(!target || target === "_self") &&
		!link.hasAttribute("download") &&
		link.origin === window.location.origin
	);
};

export { isClientNavigation, NavigateContext };
