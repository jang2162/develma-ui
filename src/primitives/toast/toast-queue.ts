import { UNSTABLE_ToastQueue } from "react-aria-components";

import type { ToastContent, ToastShowOptions } from "./toaster.ts";

type Entry = {
	content: ToastContent;
	timeout: number | undefined;
	onClose: (() => void)[];
	/** 지금 화면에 있는가. 최대 개수에 밀려난 토스트의 시간은 흐르지 않는다. */
	isShown: boolean;
	timer?: Timer;
};

const staysOpen = ({ progress, color }: ToastContent) => progress !== undefined || color === "danger";

/** 멈췄다 이어 갈 수 있는 시계. */
class Timer {
	#callback: () => void;
	#remaining: number;
	#startedAt = 0;
	#handle: ReturnType<typeof setTimeout> | undefined;

	constructor(callback: () => void, delay: number) {
		this.#callback = callback;
		this.#remaining = delay;
	}

	pause() {
		if (this.#handle === undefined) return;
		clearTimeout(this.#handle);
		this.#handle = undefined;
		this.#remaining -= Date.now() - this.#startedAt;
	}

	resume() {
		if (this.#handle !== undefined) return;
		this.#startedAt = Date.now();
		this.#handle = setTimeout(this.#callback, Math.max(0, this.#remaining));
	}
}

/**
 * `clear()` 가 개별 `onClose` 를 건너뛰는 업스트림 비대칭을 메운다.
 *
 * `react-stately` 의 `close(key)` 는 `onClose?.()` 를 부르고 배열에서 빼지만, `clear()` 는
 * **배열을 통째로 버리기만 한다.** 그래서 `onClose` 에 정리 로직(타이머·구독·포커스 복원)을
 * 넣은 호출부는 `clear()` 에서 샜다. 세 닫힘 경로(`close(key)`·타임아웃·`clear()`)는 전부 그
 * toast 의 수명을 끝내므로 하나만 훅을 건너뛰면 "닫힘"을 신뢰할 수 없다.
 *
 * ### 왜 서브클래스인가
 *
 * - 전체 큐(`private queue`)는 타입상 읽을 수 없고, 공개된 `visibleToasts` 는
 *   `maxVisibleToasts` 로 **잘려 있다** — 그것만 훑으면 화면 밖 toast 의 `onClose` 를 조용히
 *   빠뜨린다(cap 2 에 3개를 넣어 재현했다).
 * - 키별 `close()` 반복은 `updateVisibleToasts('remove')` 를 N번 돌려 `wrapUpdate`(=View
 *   Transition)가 N번 뜬다 — `'clear'` 액션 한 번이라는 계약이 깨진다.
 * - `createToaster` 클로저에 장부를 두면 공개된 `queue` 로 직접 `add`/`clear` 하는 경로가
 *   빠져나간다(`queue` 는 `<ToastRegion queue={…}>` 때문에 반드시 공개된다). 서브클래스는
 *   두 경로가 같은 메서드로 모인다.
 * - RAC 내부는 `clear()` 를 부르지 않는다(`react-aria-components/dist/private/Toast.mjs` ·
 *   `react-aria/dist/private/toast/*.mjs` 전수 grep 0건) — 덮어도 업스트림 기대를 깨지 않는다.
 * - `close(key)` 는 반대로 **RAC 내부 경로에 있다**(닫기 버튼의 `onPress: () => state.close(key)`
 *   · 타임아웃 `Timer` 콜백의 `this.close(toastKey)`). 그래서 이 오버라이드는 분기 없이 항상
 *   `super.close(key)` 로 넘긴다 — 바뀌는 것은 우리 장부를 **먼저** 정리한다는 것뿐이고,
 *   업스트림이 뒤이어 부르는 우리 래퍼는 no-op 이 된다(아래 재진입 절).
 *
 * ### 계약
 *
 * `onClose` 는 toast 하나당 **정확히 한 번**, **인자 없이** 불린다. 세 경로가 서로 구별되지
 * 않는다 — 정리 로직은 닫힘 이유에 의존하지 않고, 타임아웃과 사용자 닫기는 둘 다 `close(key)`
 * 를 지나 원리적으로 구분할 수 없으므로 "clear 인가"만 알려주는 반쪽 인자는 호출자에게 잘못된
 * 기대를 심는다. 구분이 정말 필요하면 호출자가 `clear()` 직전에 자기 플래그를 세우면 된다.
 *
 * ### 재진입 — `onClose` 안에서 다시 부르는 경우
 *
 * `clear()` 가 `onClose` 를 부르게 된 이상 **`onClose` 는 재진입 지점**이다. 네 경로를 전부
 * 돌려 계약을 정했다. 두 `#fire` 순서(`close` 는 super **앞**, `clear` 는 super **뒤**)가
 * 그 결과다 — 뒤집으면 위 두 줄이 깨진다.
 *
 * | `onClose` 안에서        | 계약                                                          | 실측                             |
 * | ----------------------- | ------------------------------------------------------------- | -------------------------------- |
 * | `clear()` 중 `add()`   | 새 toast 는 **새 수명** — 살아서 화면에 뜨고 이번 clear 의 대상이 아니다 | `outer=1 inner=0 화면=[재진입]` |
 * | `close(k)` 중 `add()`  | 지정한 toast **만** 닫힌다(이웃도 새 toast 도 무사)           | `화면=[재진입,C,A] b=1 a=0`     |
 * | `clear()` 중 `clear()` | 남은 것을 안쪽이 먼저 끝낸다 — 순서·횟수 그대로               | `a=1 b=1 c=1 순서=[c,b,a]`      |
 * | `clear()` 중 `close(k)`| 그 toast 가 먼저 닫힐 뿐 횟수는 그대로                        | `a=1 b=1 c=1 순서=[c,a,b]`      |
 *
 * **정확히 한 번은 네 경로 모두에서 유지된다** — 장부에서 지운 뒤 부르기 때문이다.
 *
 * 남는 비용 하나: **재진입 `clear()` 는 `wrapUpdate` 를 `'clear'` 로 두 번 돌린다**(실측
 * `["clear","clear"]`, 평범한 `clear()` 는 `["clear"]`). 안쪽이 이미 빈 큐를 다시 비우기
 * 때문이다. 화면 결과는 같고 View Transition 이 한 번 더 뜰 뿐이라 플래그로 막지 않았다 —
 * 막으면 "clear 중에는 clear 가 무시된다"는 더 어려운 규칙이 하나 생긴다.
 */
class ManagedToastQueue extends UNSTABLE_ToastQueue<ToastContent> {
	/** 아직 닫히지 않은 toast. 삽입순(오래된 → 최신)이다. */
	#entries = new Map<string, Entry>();

	#contentListeners = new Set<() => void>();

	/** 장부에 오르기 전의 toast. `super.add` 가 구독자를 바로 부르면 key 를 받기 전에 화면에 나올 수 있다. */
	#incoming: Entry | undefined;

	/** 영역에 마우스나 포커스가 있다. */
	#isPaused = false;

	add(content: ToastContent, options: ToastShowOptions = {}): string {
		const existing = content.id === undefined ? undefined : this.#find(content.id);
		if (existing !== undefined) {
			const [key, entry] = existing;
			// 둘 다 같은 toast 의 수명에 묶인 약속이라 앞의 것도 버리지 않는다.
			if (options.onClose !== undefined) entry.onClose.push(options.onClose);
			this.#replace(key, content, options.timeout);
			return key;
		}

		// 시간은 우리가 잰다. 업스트림 타이머는 밖에서 새로 잴 수 없어 내용을 바꾼 뒤를 다룰 수 없다.
		// key 는 super.add 가 돌려주므로 클로저가 나중에 읽는데, onClose 는 close 시점에만 불리므로 안전하다.
		let key = "";
		const entry: Entry = {
			content,
			timeout: options.timeout,
			onClose: options.onClose === undefined ? [] : [options.onClose],
			isShown: false,
		};
		this.#incoming = entry;
		key = super.add(content, { onClose: () => this.#fire(key) });
		this.#incoming = undefined;
		if (!this.#entries.has(key)) this.#entries.set(key, entry);
		return key;
	}

	/** 바꿨으면 `true`. 이미 닫혔으면 아무것도 하지 않는다. */
	update(idOrKey: string, patch: Partial<ToastContent>, timeout?: number): boolean {
		const found = this.#find(idOrKey);
		if (found === undefined) return false;
		const [key, entry] = found;
		this.#replace(key, { ...entry.content, ...patch, id: entry.content.id }, timeout ?? entry.timeout);
		return true;
	}

	/** 바뀐 내용. 모르는 key 면 `undefined`. */
	contentOf(key: string): ToastContent | undefined {
		return this.#entries.get(key)?.content;
	}

	subscribeContent(listener: () => void): () => void {
		this.#contentListeners.add(listener);
		return () => this.#contentListeners.delete(listener);
	}

	/** 화면에 나오면 시간을 재기 시작한다. 돌려주는 함수는 화면에서 빠질 때 부른다. */
	show(key: string): () => void {
		if (this.#incoming !== undefined && !this.#entries.has(key)) this.#entries.set(key, this.#incoming);
		const entry = this.#entries.get(key);
		if (entry === undefined) return () => {};
		entry.isShown = true;
		this.#restart(key, entry);
		return () => {
			entry.isShown = false;
			entry.timer?.pause();
			// 마우스를 올린 채 마지막 토스트가 사라지면 영역도 사라져 「나갔다」는 소식이 안 온다.
			// 닫히자마자 새 토스트가 들어왔으면 영역이 그대로라 멈춤도 그대로다.
			if (![...this.#entries.values()].some(({ isShown }) => isShown))
				this.#isPaused = this.#entries.size > 0 && this.#isPaused;
		};
	}

	pauseAll(): void {
		this.#isPaused = true;
		for (const { timer } of this.#entries.values()) timer?.pause();
	}

	resumeAll(): void {
		this.#isPaused = false;
		for (const { timer, isShown } of this.#entries.values()) if (isShown) timer?.resume();
	}

	close(idOrKey: string): void {
		const key = this.#find(idOrKey)?.[0] ?? idOrKey;
		// **우리가 먼저 부르고 super 에 넘긴다.** 업스트림 close 는 `onClose()` 를 부른 **뒤**
		// 그 전에 찾아둔 인덱스로 splice 하는데, 그 사이 onClose 가 새 toast 를 띄우면
		// `queue.unshift` 로 배열이 밀려 **엉뚱한 toast 가 잘린다**(실측: [C,B,A] 에서 close(B)
		// 가 C 를 지웠다 · toast 가 하나뿐이면 방금 띄운 toast 자신이 잘린다). 먼저 부르면
		// 업스트림의 findIndex 가 add 이후 배열을 보므로 인덱스가 맞는다.
		// super 가 부르는 우리 래퍼는 장부에서 이미 지워져 no-op 이다.
		this.#fire(key);
		super.close(key);
	}

	clear(): void {
		// **큐를 먼저 비운다.** onClose 는 재진입 지점이라 그 안에서 새 toast 를 띄울 수 있는데,
		// 순서를 뒤집으면 그 toast 가 뒤이은 super.clear() 에 통째로 휩쓸린다 — 실측:
		// 화면에 뜨지도 못하고 사라지며 그 onClose 는 장부에 유령으로 남아 다음 clear() 까지
		// 안 불린다. 업스트림 clear() 는 배열을 버리기만 하므로 래퍼를 부르지 않는다 —
		// 먼저 불러도 정확히-한-번은 그대로다.
		// 업데이트도 한 번 — wrapUpdate 가 'clear' 로 한 번만 돈다.
		super.clear();

		// 최신 → 오래된. 큐 배열(unshift)·visibleToasts 인덱스·화면 순서(위→아래)가 모두 이 순서다.
		// Map 은 삽입순(오래된 → 최신)이라 뒤에서부터 훑는다(toReversed 는 lib ES2023 이라 못 쓴다).
		// 스냅샷은 super.clear() **뒤**에 뜬다 — 이 루프 중에 추가된 toast 는 새 수명이라
		// 이번 clear() 의 대상이 아니다.
		const keys = [...this.#entries.keys()];
		for (let index = keys.length - 1; index >= 0; index -= 1) this.#fire(keys[index]!);
	}

	#find(idOrKey: string): [string, Entry] | undefined {
		const entry = this.#entries.get(idOrKey);
		if (entry !== undefined) return [idOrKey, entry];
		return [...this.#entries].find(([, { content }]) => content.id === idOrKey);
	}

	#replace(key: string, content: ToastContent, timeout: number | undefined): void {
		const entry = this.#entries.get(key)!;
		entry.content = content;
		entry.timeout = timeout;
		if (entry.isShown) this.#restart(key, entry);
		for (const listener of this.#contentListeners) listener();
	}

	#restart(key: string, entry: Entry): void {
		entry.timer?.pause();
		entry.timer =
			staysOpen(entry.content) || !entry.timeout ? undefined : new Timer(() => this.close(key), entry.timeout);
		if (!this.#isPaused) entry.timer?.resume();
	}

	/** 장부에서 **지운 뒤** 부른다 — 어느 경로로 두 번 들어와도 두 번째는 no-op 이다. */
	#fire(key: string): void {
		const entry = this.#entries.get(key);
		if (entry === undefined) return;
		entry.timer?.pause();
		this.#entries.delete(key);
		for (const onClose of entry.onClose) onClose();
	}
}

export { ManagedToastQueue };
