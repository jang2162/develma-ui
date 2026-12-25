import { createContext, type RefObject, use, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
	type Key,
	AutocompleteStateContext,
	MenuStateContext,
	SelectableCollectionContext,
} from "react-aria-components";

import { isComposingKey } from "../../composing.ts";

type PickState = {
	/** 포인터와 키보드로 고르는 줄이 진짜 포커스가 아니라 표시만 받는가. 휴대폰의 낭독기에서는 진짜 포커스라 건드리지 않는다. */
	isVirtual: boolean;
	input: RefObject<HTMLInputElement | null>;
	startKey: Key | undefined;

	/** 열었거나 글이 비어서 처음 줄로 가야 한다. */
	isAtStart: RefObject<boolean>;

	/** 줄마다 이 일을 하면 서로의 것을 되돌린다. 하나만 한다. */
	worker: RefObject<symbol | null>;
};

const PickContext = createContext<PickState | null>(null);

/**
 * 명령 창에 늘 고른 줄이 있게 한다. 줄이 있으면 Enter 가 언제나 듣는다.
 *
 * react-aria 는 글자를 새로 칠 때만 첫 줄을 고르고, 바꿔 넣기, 지우기, 붙여넣기에서는 고른 줄을 비운다. macOS 의 WKWebView 는 한글의
 * 마지막 글자를 조합 이벤트 없이 바꿔 넣어(`insertReplacementText`) 「회의」 를 치고 나면 고른 줄이 없다. 그래서 어떤 고침이든 글자를 새로
 * 친 것으로 알린다. 그러면 고른 줄을 낭독기에 0.5초 뒤에 알려, 방금 지운 글자를 읽는 것을 끊지 않는다. 글이 바뀌는 일은 그대로다.
 *
 * 글자를 확정하는 Enter 도 여기서 거른다. Safari 에서는 `isComposing` 이 거짓이라 react-aria 가 줄을 실행한다.
 */
const usePick = (startKey: Key | undefined) => {
	const input = useRef<HTMLInputElement>(null);
	const isAtStart = useRef(true);
	const worker = useRef<symbol | null>(null);
	const text = use(AutocompleteStateContext)?.inputValue ?? "";
	const collection = use(SelectableCollectionContext) as { shouldUseVirtualFocus?: boolean } | null;

	useLayoutEffect(() => {
		isAtStart.current = text === "";
	}, [text]);

	useEffect(() => {
		// react-aria 는 입력에서 듣는다. 그보다 먼저 받아야 한다.
		const row = input.current?.parentElement;
		// `Reflect` 는 못 바꿔도 던지지 않는다. `user-event` 가 만든 이벤트는 값을 굳혀 놓는다. 그때는 아래 `KeepPick` 만으로 고른다.
		const onBeforeInput = (event: InputEvent) => {
			Reflect.defineProperty(event, "inputType", { value: "insertText" });
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Enter" && !event.isComposing && isComposingKey(event))
				Reflect.defineProperty(event, "isComposing", { value: true });
		};
		row?.addEventListener("beforeinput", onBeforeInput, true);
		row?.addEventListener("keydown", onKeyDown, true);
		return () => {
			row?.removeEventListener("beforeinput", onBeforeInput, true);
			row?.removeEventListener("keydown", onKeyDown, true);
		};
	}, []);

	const isVirtual = collection?.shouldUseVirtualFocus === true;
	return useMemo<PickState>(() => ({ input, isAtStart, isVirtual, startKey, worker }), [isVirtual, startKey]);
};

/** 줄 안에 둔다. 목록의 상태는 그 안에서만 읽을 수 있다. */
const KeepPick = () => {
	const state = use(MenuStateContext);
	const pick = use(PickContext);
	const me = useRef(Symbol());

	useEffect(() => {
		const worker = pick?.worker;
		const mine = me.current;
		return () => {
			if (worker?.current === mine) worker.current = null;
		};
	}, [pick?.worker]);

	useEffect(() => {
		if (state === null || pick === null || !pick.isVirtual) return;
		pick.worker.current ??= me.current;
		if (pick.worker.current !== me.current) return;
		// 창이 닫히며 포커스가 돌아간 뒤에 고르면 react-aria 가 입력으로 포커스를 도로 가져온다.
		if (document.activeElement !== pick.input.current) return;

		const { collection, selectionManager: manager } = state;
		const isPickable = (key: Key) => collection.getItem(key)?.type === "item" && !manager.isDisabled(key);
		const goTo = (key: Key | null) => {
			if (key === null) return;
			manager.setFocused(true);
			manager.setFocusedKey(key);
		};
		const first = () => {
			let key = collection.getFirstKey();
			while (key !== null && !isPickable(key)) key = collection.getKeyAfter(key);
			return key;
		};

		if (pick.isAtStart.current) {
			const start = pick.startKey !== undefined && isPickable(pick.startKey) ? pick.startKey : first();
			// react-aria 도 같은 때에 첫 줄을 고른다. 정한 줄에 선 것을 본 뒤에 끝낸다.
			if (manager.isFocused && manager.focusedKey === start) pick.isAtStart.current = false;
			else goTo(start);
			return;
		}
		// 입력칸을 누르거나 ←, → 로 커서를 옮기면 react-aria 가 표시만 거둔다. 그때는 고르던 줄로 돌아간다.
		if (manager.focusedKey === null) goTo(first());
		else if (!manager.isFocused) manager.setFocused(true);
	});

	return null;
};

export { KeepPick, PickContext, usePick };
