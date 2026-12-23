import type { KeyboardEventHandler } from "react";

/**
 * 앱이 준 키 처리기를 받아도 그 키가 바깥까지 가게 한다.
 *
 * react-aria 는 처리기를 받으면 모든 키의 전파를 멈춘다. 단추에 `onKeyDown` 하나를 준 것만으로 앱의 단축키가 말없이 안 듣는다.
 * React 의 보통 이벤트처럼 두고, 멈추는 것은 처리기의 `stopPropagation()` 에 맡긴다. 누름으로 쓰인 Enter 와 Space 는 여전히
 * react-aria 가 멈춘다. 잠금: `Tests/ButtonKeys`.
 */
const passKeysOn = <T extends Element>(
	handler: KeyboardEventHandler<T> | undefined,
): KeyboardEventHandler<T> | undefined =>
	handler &&
	((event) => {
		(event as { continuePropagation?: () => void }).continuePropagation?.();
		handler(event);
	});

export { passKeysOn };
