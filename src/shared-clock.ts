import { useEffect, useReducer, useSyncExternalStore } from "react";

type Watcher = { due: number; wake: () => void };

const watchers = new Set<Watcher>();
let timer: ReturnType<typeof setTimeout> | undefined;
let ringsAt = Number.POSITIVE_INFINITY;

/** 이보다 오래 재우지 않는다. 컴퓨터가 잠든 동안 타이머도 멈춰서, 깨어난 뒤에 그만큼 늦게 울린다. */
const LONGEST_SLEEP = 60_000;

const ring = () => {
	ringsAt = Number.POSITIVE_INFINITY;
	const now = Date.now();
	let next = Number.POSITIVE_INFINITY;
	for (const { due, wake } of watchers) {
		if (due <= now) wake();
		else next = Math.min(next, due);
	}
	schedule(next);
};

const schedule = (due: number) => {
	if (due >= ringsAt) return;
	clearTimeout(timer);
	ringsAt = due;
	timer = setTimeout(ring, Math.min(Math.max(due - Date.now(), 0), LONGEST_SLEEP));
};

/**
 * `due` 가 되면 한 번 다시 그린다. `null` 이면 기다리지 않는다.
 *
 * 흐르는 시각을 보이는 부품이 몇 개든 타이머는 하나이고, 때가 된 것만 다시 그린다. 저마다 초마다 도는 타이머를 두면 긴 목록이 늘 바쁘고,
 * 같은 것을 두 곳에 보일 때 1초씩 어긋난다.
 */
const useWakeAt = (due: number | null) => {
	const [, wake] = useReducer((count: number) => count + 1, 0);
	useEffect(() => {
		if (due === null) return;
		const watcher = { due, wake };
		watchers.add(watcher);
		schedule(due);
		return () => {
			watchers.delete(watcher);
			if (watchers.size > 0) return;
			clearTimeout(timer);
			ringsAt = Number.POSITIVE_INFINITY;
		};
	}, [due]);
};

const subscribe = () => () => {};

/** 지금. 서버에서 그릴 때와 그것을 이어받는 첫 그림에서는 `null` 이다. 서버의 지금은 브라우저의 지금이 아니다. */
const useNow = (): number | null => {
	const isInBrowser = useSyncExternalStore(
		subscribe,
		() => true,
		() => false,
	);
	return isInBrowser ? Date.now() : null;
};

export { useNow, useWakeAt };
