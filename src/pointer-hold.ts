import { useEffect, useState } from "react";

/**
 * 마우스를 누르고 있는 동안 화면을 밀지 않게 한다.
 *
 * 칸을 떠날 때 오류 글이 생기거나 사라지면 아래의 단추가 움직인다. 칸을 떠나는 것은 단추를 **누르는** 순간이라, 뗄 때는 단추가 그
 * 자리에 없어 클릭이 빗나간다. 그래서 「보내기」 를 두 번 눌러야 했다. 떼고 클릭이 끝난 뒤에 바꾼다.
 */
let isHeld = false;
let users = 0;
const waiting = new Set<() => void>();

const release = () => {
	isHeld = false;
	const callbacks = [...waiting];
	waiting.clear();
	for (const callback of callbacks) callback();
};
const onDown = () => {
	isHeld = true;
};
// 클릭은 떼는 사건과 같은 차례에 온다. 그다음 차례로 미룬다.
const onUp = () => {
	if (isHeld) setTimeout(release);
};
// 창 밖에서 떼면 떼는 사건이 안 온다.
const onMove = (event: PointerEvent) => {
	if (event.buttons === 0) onUp();
};

const listen = () => {
	users += 1;
	if (users === 1) {
		document.addEventListener("pointerdown", onDown, true);
		document.addEventListener("pointermove", onMove, true);
		for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, onUp, true);
	}
	return () => {
		users -= 1;
		if (users > 0) return;
		document.removeEventListener("pointerdown", onDown, true);
		document.removeEventListener("pointermove", onMove, true);
		for (const type of ["pointerup", "pointercancel"]) document.removeEventListener(type, onUp, true);
		release();
	};
};

/** 누르고 있지 않으면 바로, 누르고 있으면 클릭이 끝난 뒤에 부른다. 돌려주는 것을 부르면 취소한다. */
const afterPointerHold = (callback: () => void): (() => void) => {
	if (!isHeld) {
		callback();
		return () => {};
	}
	waiting.add(callback);
	return () => waiting.delete(callback);
};

/** 누르기를 지켜본다. `afterPointerHold` 를 쓰는 부품이 부른다. */
const usePointerHold = () => useEffect(listen, []);

/** 누르고 있는 동안에는 앞의 값을 준다. */
const useHeldBack = <T>(value: T): T => {
	const [shown, setShown] = useState(value);
	usePointerHold();
	useEffect(() => afterPointerHold(() => setShown(() => value)), [value]);
	return shown;
};

export { afterPointerHold, useHeldBack, usePointerHold };
