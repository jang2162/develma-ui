import { createContext, useEffect } from "react";

type Press = {
	time: number;
	x: number;
	y: number;
	/** 앞의 누름을 빠르게 되풀이한 것이면, 이어 누른 것의 첫 누름이 시작한 때 */
	repeats: number | null;
};

/** 두 번 누르기로 보는 사이. 운영체제의 기본값과 같다. */
const REPEAT_MS = 500;

/** 같은 자리로 보는 거리(px). 손가락은 두 번째에 조금 옆을 두드린다. */
const SAME_SPOT = 24;

/** 뗀 뒤 이보다 늦게 온 `click` 은 그 누름의 것이 아니다. react-aria 는 80ms 뒤에 부르고, 느린 기계는 더 늦는다. */
const LATE_CLICK_MS = 1000;

let releasedAt = 0;
let latest: Press | null = null;
let users = 0;

const onPointerDown = ({ isTrusted, timeStamp: time, clientX: x, clientY: y }: MouseEvent) => {
	// 시험 도구가 만든 누름은 자리가 모두 (0, 0) 이라 어디를 눌러도 되풀이로 보인다.
	if (!isTrusted) return;
	const isRepeat =
		latest !== null && time - latest.time <= REPEAT_MS && Math.hypot(x - latest.x, y - latest.y) <= SAME_SPOT;
	latest = { time, x, y, repeats: isRepeat ? (latest!.repeats ?? latest!.time) : null };
};
const onPointerEnd = ({ isTrusted }: PointerEvent) => {
	// `timeStamp` 가 아니라 지금이다. 화면이 멈춘 동안 뗀 것은 한참 뒤에 처리되고, 이어지는 `click` 도 그때 온다.
	if (isTrusted) releasedAt = performance.now();
};
// 키로 누른 것을 앞의 포인터와 견주지 않게 비운다.
const onKeyDown = () => {
	latest = null;
};

/** 마지막 누름과, 그것이 이어진 누름의 시작을 적어 둔다. `isRepeatOfPressBefore` 를 쓰는 부품과 `UIProvider` 가 부른다. */
const useRecentPresses = () =>
	useEffect(() => {
		users += 1;
		if (users === 1) {
			document.addEventListener("pointerdown", onPointerDown, true);
			document.addEventListener("pointerup", onPointerEnd, true);
			document.addEventListener("pointercancel", onPointerEnd, true);
			document.addEventListener("keydown", onKeyDown, true);
			// 누르는 순간 처음 붙은 창은 저를 연 누름을 못 보았다. 지금 처리 중인 이벤트가 그 누름이다. 키보드의 `click` 은 `detail` 이 0 이다.
			const { event } = window;
			if (event instanceof MouseEvent && event.detail > 0) onPointerDown(event);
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
 * 마지막 누름이, `openedAt` 앞에 같은 자리를 누른 것을 빠르게 되풀이한 것인가. 창을 연 누름에 이어진 것이면 몇 번째든 가린다.
 *
 * `click` 의 `detail` 만으로는 모른다. 휴대폰은 두 번 두드려도 1 이고, 브라우저나 앱이 둘째 `click` 을 없애면 react-aria 가 80ms 뒤에
 * 대신 부르는 `click()` 은 키보드처럼 0 이다. 그래서 누르기 시작한 때와 자리를 본다.
 */
const isRepeatOfPressBefore = (openedAt: number): boolean =>
	latest !== null &&
	latest.repeats !== null &&
	latest.repeats < openedAt &&
	performance.now() - releasedAt <= LATE_CLICK_MS;

/** 마지막 누름. 창이 뜰 때 적어 두었다가 그 뒤의 누름과 가른다. */
const lastPress = (): Press | null => latest;

/**
 * 창이 뜬 뒤 `within` ms 안에 시작한 포인터의 누름인가. `opener` 는 창을 연 누름이다. 키보드, 낭독기, 시험 도구의 누름은 아니다.
 *
 * 누르기 시작한 때로 잰다. `click` 은 react-aria 가 80ms 뒤에 대신 부르기도 한다.
 */
const isPressWithin = (openedAt: number, within: number, opener: Press | null): boolean =>
	latest !== null &&
	latest !== opener &&
	latest.time - openedAt <= within &&
	performance.now() - releasedAt <= LATE_CLICK_MS;

/** 확인 창이 뜬 직후 이만큼(ms)의 누름을 버린다. `UIProvider` 의 `confirmIgnorePressFor` 다. */
const IgnorePressContext = createContext(0);

export { IgnorePressContext, isPressWithin, isRepeatOfPressBefore, lastPress, useRecentPresses };
