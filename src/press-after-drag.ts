import { useEffect } from "react";

/**
 * WebKit 은 끌어 놓은 뒤 처음 누를 때 `pointerdown` 을 보내지 않는다. react-aria 는 그것으로 누름을 시작하므로 첫 클릭이
 * 무시된다. 네이티브 단추는 `click` 만 보아 괜찮다. 끌기를 시작한 뒤 첫 `mousedown` 이 `pointerdown` 없이 오면 채워 준다.
 * `dragend` 를 기다리지 않는 것은, 놓는 순간 끌던 요소가 사라지면 그것이 오지 않기 때문이다.
 *
 * 끌기 뒤 한 번만 보고, 진짜 `pointerdown` 이 오는 엔진에서는 아무 일도 하지 않는다.
 */
const usePressAfterDrag = () => {
	useEffect(() => {
		let isWaiting = false;
		const onDragStart = () => {
			isWaiting = true;
		};
		const onPointerDown = () => {
			isWaiting = false;
		};
		const onMouseDown = (event: MouseEvent) => {
			if (!isWaiting) return;
			isWaiting = false;
			event.target?.dispatchEvent(
				new PointerEvent("pointerdown", {
					bubbles: true,
					cancelable: true,
					composed: true,
					pointerId: 1,
					pointerType: "mouse",
					isPrimary: true,
					// 크기와 압력이 없으면 react-aria 가 낭독기의 누름으로 본다.
					width: 1,
					height: 1,
					pressure: 0.5,
					button: event.button,
					buttons: event.buttons,
					clientX: event.clientX,
					clientY: event.clientY,
					screenX: event.screenX,
					screenY: event.screenY,
					ctrlKey: event.ctrlKey,
					metaKey: event.metaKey,
					shiftKey: event.shiftKey,
					altKey: event.altKey,
				}),
			);
		};
		document.addEventListener("dragstart", onDragStart, true);
		document.addEventListener("pointerdown", onPointerDown, true);
		document.addEventListener("mousedown", onMouseDown, true);
		return () => {
			document.removeEventListener("dragstart", onDragStart, true);
			document.removeEventListener("pointerdown", onPointerDown, true);
			document.removeEventListener("mousedown", onMouseDown, true);
		};
	}, []);
};

export { usePressAfterDrag };
