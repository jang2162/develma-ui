import { useEffect, useRef } from "react";

/**
 * 상자 안에 두면 한글 조합을 취소하는 Escape 로 상자가 닫히지 않는다.
 *
 * react-aria 는 `isComposing` 만 본다. Safari 와 Tauri 의 화면은 조합이 끝났다고 먼저 알린 뒤에 그 키를 보내서 `isComposing` 이
 * 거짓이고, 남는 표시는 `keyCode` 229 뿐이다. 닫히면 적던 글이 사라진다. 잠금: `Tests/ComposingEscape`.
 */
const ComposingEscape = () => {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const box = marker.current?.parentElement;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && (event.isComposing || event.keyCode === 229)) event.stopPropagation();
		};
		// 입력이 받은 뒤, react-aria 가 받기 전이다. React 의 처리기는 화면의 뿌리에서 듣는다.
		box?.addEventListener("keydown", onKeyDown);
		return () => box?.removeEventListener("keydown", onKeyDown);
	}, []);

	return <span ref={marker} hidden />;
};

export { ComposingEscape };
