import { useEffect } from "react";

type Press = { time: number; x: number; y: number };

/** 두 번 누르기로 보는 사이. 운영체제의 기본값과 같다. */
const REPEAT_MS = 500;

/** 같은 자리로 보는 거리(px). 손가락은 두 번째에 조금 옆을 두드린다. */
const SAME_SPOT = 24;

/** 뗀 뒤 이보다 늦게 온 `click` 은 그 누름의 것이 아니다. react-aria 는 80ms 뒤에 부르고, 느린 기계는 더 늦는다. */
const LATE_CLICK_MS = 1000;

let releasedAt = 0;
let previous: Press | null = null;
let latest: Press | null = null;
let users = 0;

const onPointerDown = ({ isTrusted, timeStamp, clientX, clientY }: PointerEvent) => {
	// 시험 도구가 만든 누름은 자리가 모두 (0, 0) 이라 어디를 눌러도 되풀이로 보인다.
	if (!isTrusted) return;
	previous = latest;
	latest = { time: timeStamp, x: clientX, y: clientY };
};
const onPointerEnd = ({ isTrusted }: PointerEvent) => {
	// `timeStamp` 가 아니라 지금이다. 화면이 멈춘 동안 뗀 것은 한참 뒤에 처리되고, 이어지는 `click` 도 그때 온다.
	if (isTrusted) releasedAt = performance.now();
};
// 키로 누른 것을 앞의 포인터와 견주지 않게 비운다.
const onKeyDown = () => {
	previous = null;
	latest = null;
};

/** 최근의 누름 둘을 적어 둔다. `isRepeatOfPressBefore` 를 쓰는 부품과 `UIProvider` 가 부른다. */
const useRecentPresses = () =>
	useEffect(() => {
		users += 1;
		if (users === 1) {
			document.addEventListener("pointerdown", onPointerDown, true);
			document.addEventListener("pointerup", onPointerEnd, true);
			document.addEventListener("pointercancel", onPointerEnd, true);
			document.addEventListener("keydown", onKeyDown, true);
		}
		return () => {
			users -= 1;
			if (users > 0) return;
			document.removeEventListener("pointerdown", onPointerDown, true);
			document.removeEventListener("pointerup", onPointerEnd, true);
			document.removeEventListener("pointercancel", onPointerEnd, true);
			document.removeEventListener("keydown", onKeyDown, true);
			onKeyDown();
		};
	}, []);

/**
 * 마지막 누름이, `openedAt` 앞에 같은 자리를 누른 것을 빠르게 되풀이한 것인가. 창을 연 누름의 둘째를 가린다.
 *
 * `click` 의 `detail` 만으로는 모른다. 휴대폰은 두 번 두드려도 1 이고, 브라우저나 앱이 둘째 `click` 을 없애면 react-aria 가 80ms 뒤에
 * 대신 부르는 `click()` 은 키보드처럼 0 이다. 그래서 누르기 시작한 때와 자리를 본다.
 */
const isRepeatOfPressBefore = (openedAt: number): boolean =>
	previous !== null &&
	latest !== null &&
	previous.time < openedAt &&
	performance.now() - releasedAt <= LATE_CLICK_MS &&
	latest.time - previous.time <= REPEAT_MS &&
	Math.hypot(latest.x - previous.x, latest.y - previous.y) <= SAME_SPOT;

export { isRepeatOfPressBefore, useRecentPresses };
