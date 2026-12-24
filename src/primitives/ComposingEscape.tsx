import { useEffect, useRef } from "react";

import { isComposingKey } from "../composing.ts";

/**
 * 상자 안에 두면 한글 조합을 취소하는 Escape 로 상자가 닫히지 않는다. 닫히면 적던 글이 사라진다.
 *
 * react-aria 는 `isComposing` 만 보는데 Safari 에서는 거짓이다(`isComposingKey`). 전파를 멈추지 않고 그 값을 바로잡는다. 멈추면 안의
 * 입력에 준 앱의 `onKeyDown` 까지 못 받는다. React 의 처리기는 화면의 뿌리에서 듣는다. 잠금: `Tests/OverlayEscape`.
 *
 * 누르고 있는 Escape(`repeat`)도 같은 방법으로 못 닫게 한다. 위의 창이나 메뉴를 닫은 키가 이어져 이 상자까지 닫는다. react-aria 3.54 는
 * 스스로 거르지만 우리가 받는 가장 낮은 판(3.50)은 거르지 않는다. 잠금: `Tests/DialogEscape`.
 */
const ComposingEscape = () => {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const box = marker.current?.parentElement;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !event.isComposing && (event.repeat || isComposingKey(event)))
				Object.defineProperty(event, "isComposing", { value: true });
		};
		box?.addEventListener("keydown", onKeyDown, true);
		return () => box?.removeEventListener("keydown", onKeyDown, true);
	}, []);

	return <span ref={marker} hidden />;
};

export { ComposingEscape };
