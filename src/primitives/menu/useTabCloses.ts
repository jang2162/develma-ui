import { type RefObject, useEffect, useRef } from "react";

/**
 * 메뉴 안에서 Tab 을 누르면 닫는다. 포커스는 메뉴를 연 자리로 돌아가고, 거기서 다음 Tab 이 이어진다.
 *
 * react-aria 는 메뉴를 모달처럼 띄워 Tab 을 안에서 돌린다. Escape 를 모르면 나갈 길이 없다. react-aria 의 처리기는 문서에서 들으므로
 * 메뉴 요소에서 먼저 받아 멈춘다. 잠금: `Primitives/Overlays/Menu` 의 `TabLeaves`.
 */
const useTabCloses = (menu: RefObject<HTMLElement | null>, onClose: () => void) => {
	const close = useRef(onClose);
	useEffect(() => {
		close.current = onClose;
	});

	useEffect(() => {
		const element = menu.current;
		if (element === null) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
			event.preventDefault();
			event.stopPropagation();
			close.current();
		};
		element.addEventListener("keydown", onKeyDown);
		return () => element.removeEventListener("keydown", onKeyDown);
	}, [menu]);
};

export { useTabCloses };
