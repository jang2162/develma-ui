import { type ReactElement, isValidElement, useInsertionEffect, useState } from "react";

const HANDLER = /^on[A-Z]/;

/** 툴팁이 감싼 단추의 아이콘과 그 안의 선까지가 여섯 겹이다. 그보다 깊으면 견주는 값이 그리는 값에 가까워진다. */
const MAX_DEPTH = 6;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;

const isSameRecord = (
	a: Record<string, unknown>,
	b: Record<string, unknown>,
	isSame: (key: string, a: unknown, b: unknown) => boolean,
): boolean => {
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => key in b && isSame(key, a[key], b[key]));
};

/**
 * 보통 객체는 `style` 만 내용으로 견준다. ref 객체도 보통 객체라, 둘 다 비었을 때 같다고 치면 앞의 것을 계속 쥔다.
 */
const isSameStyle = (key: string, a: unknown, b: unknown): boolean =>
	key === "style" && isPlainObject(a) && isPlainObject(b) && isSameRecord(a, b, (_, x, y) => Object.is(x, y));

/** 그려도 같은 것이 나오는 두 노드인가. 처리기처럼 함수가 들었으면 같은 함수일 때만 같다. */
const isSameNode = (a: unknown, b: unknown, depth: number): boolean => {
	if (Object.is(a, b)) return true;
	if (depth === 0) return false;
	if (Array.isArray(a))
		return Array.isArray(b) && a.length === b.length && a.every((each, i) => isSameNode(each, b[i], depth - 1));
	if (isValidElement(a) && isValidElement(b)) {
		const [one, two] = [a, b] as ReactElement<Record<string, unknown>>[];
		return (
			one!.type === two!.type &&
			one!.key === two!.key &&
			isSameRecord(one!.props, two!.props, (key, x, y) => isSameStyle(key, x, y) || isSameNode(x, y, depth - 1))
		);
	}
	return false;
};

const isSameProp = (key: string, a: unknown, b: unknown): boolean =>
	(HANDLER.test(key) && typeof a === "function" && typeof b === "function") ||
	isSameStyle(key, a, b) ||
	isSameNode(a, b, MAX_DEPTH);

type Held<P> = { props: P; steady: P; proxies: Record<string, (...args: unknown[]) => unknown>; latest: P };

/**
 * 내용이 그대로면 앞에 준 것과 같은 객체를 준다. 그것으로 만든 요소를 `useMemo` 로 쥐면, 부모가 다시 그려져도 안쪽은 그리지 않는다.
 *
 * 앱은 `onClick` 과 `icon` 을 그릴 때마다 새로 만든다. 그래서 `memo` 로는 걸러지지 않는다. 처리기는 최신 것을 부르는 함수로 한 번만
 * 바꿔 두고, 요소는 내용으로 견준다. 단추 하나에 react-aria 의 훅이 수십 개 돌아서, 단추가 수백 개인 화면을 끌면서 다시 그리면 이것이
 * 대부분의 시간이었다.
 *
 * `memo` 와 같은 한계가 있다. 단추 안에 둔 앱의 부품이 컨텍스트나 상태가 아닌 바깥 값(전역 변수, 제자리에서 고친 객체)을 읽으면 부모를
 * 다시 그려도 따라오지 않는다. 잠금: `Tests/SteadyButtons`.
 */
const useSteadyProps = <P extends object>(props: P): P => {
	const [held] = useState<Held<P>>(() => ({ props: {} as P, steady: {} as P, proxies: {}, latest: props }));

	// 그리는 동안 바꾸면, 버려진 그리기의 처리기가 불릴 수 있다.
	useInsertionEffect(() => {
		held.latest = props;
	});

	if (
		held.props !== props &&
		!isSameRecord(held.props as Record<string, unknown>, props as Record<string, unknown>, isSameProp)
	) {
		const steady = { ...props } as Record<string, unknown>;
		for (const [key, value] of Object.entries(props)) {
			if (!HANDLER.test(key) || typeof value !== "function") continue;
			steady[key] = held.proxies[key] ??= (...args) =>
				((held.latest as Record<string, unknown>)[key] as ((...values: unknown[]) => unknown) | undefined)?.(...args);
		}
		held.steady = steady as P;
	}
	held.props = props;
	return held.steady;
};

export { useSteadyProps };
