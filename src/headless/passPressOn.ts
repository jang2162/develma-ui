import type { SyntheticEvent } from "react";

/**
 * 누르기 시작한 것을 바깥 줄까지 보낸다.
 *
 * react-aria 는 `pointerdown` 과 `mousedown` 의 전파를 늘 멈춘다. 바깥 줄에서 듣는 끌기 도구가 말없이 안 돈다. `mousedown` 에는
 * 물러서게 하는 길도 없어서, react-aria 보다 먼저 불리는 자리에서 그 이벤트의 `stopPropagation` 을 비운다. 앱의 처리기가 스스로
 * 멈춘 것은 그대로 멈춘다. 잠금: `Components/SidebarItem` 의 `RootProps`.
 */
const passPressOn =
	<T extends SyntheticEvent>(handler?: (event: T) => void) =>
	(event: T) => {
		handler?.(event);
		if (!event.isPropagationStopped()) event.stopPropagation = () => {};
	};

export { passPressOn };
