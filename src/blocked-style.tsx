import {
	type CSSProperties,
	type HTMLAttributes,
	type Ref,
	type RefCallback,
	useCallback,
	useLayoutEffect,
	useMemo,
	useState,
} from "react";
import { mergeRefs } from "react-aria";

/**
 * 엄격한 CSP 는 서버가 그린 HTML 의 `style` 속성을 막고, 이어받는 React 는 값이 그대로라 다시 넣지 않는다. 그러면 40% 막대가
 * 끝까지 비거나 찬다. React 가 넣는 것은 CSSOM 이라 막히지 않는다.
 *
 * 막혔는지는 속성은 있는데 읽힌 선언이 없는 것으로 안다. Firefox 는 속성의 글자까지 지우므로 거기서 값을 되읽을 수 없다.
 */
const isBlocked = (element: Element) =>
	element instanceof HTMLElement && element.hasAttribute("style") && element.style.length === 0;

/** 막혔으면 `style` 을 한 번 비웠다가 다시 준다. 그래야 React 가 값을 넣는다. 앱이 준 `ref` 도 함께 부른다. */
const useUnblockedStyle = (
	style: CSSProperties | undefined,
	appRef?: Ref<HTMLElement>,
): { ref: RefCallback<HTMLElement>; style: CSSProperties | undefined } => {
	const [isCleared, setIsCleared] = useState(false);
	const check = useCallback((element: HTMLElement | null) => {
		if (element !== null && isBlocked(element)) setIsCleared(true);
	}, []);
	const ref = useMemo(() => (appRef ? (mergeRefs(check, appRef) as RefCallback<HTMLElement>) : check), [check, appRef]);
	useLayoutEffect(() => {
		if (isCleared) setIsCleared(false);
	}, [isCleared]);
	return { ref, style: isCleared ? undefined : style };
};

/** 막힐 수 있는 `style` 을 받는 `<div>` */
const StyledDiv = ({ style, ref, ...rest }: HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLElement> }) => (
	<div {...rest} {...useUnblockedStyle(style, ref)} />
);

/**
 * react-aria 가 안쪽에 `style` 을 직접 다는 부품에 쓴다. 막혔으면 `key` 가 바뀌어 부품을 브라우저에서 새로 그린다. 앱의 내용이
 * 안에 없는 부품에만 쓴다. 새로 그리면 그 안의 상태가 사라진다.
 */
const useRedrawWhenBlocked = (): { key: string; ref: RefCallback<HTMLElement> } => {
	const [isRedrawn, setIsRedrawn] = useState(false);
	const ref = useCallback((root: HTMLElement | null) => {
		if (root !== null && [root, ...root.querySelectorAll("[style]")].some(isBlocked)) setIsRedrawn(true);
	}, []);
	return { key: isRedrawn ? "redrawn" : "first", ref };
};

export { StyledDiv, useRedrawWhenBlocked, useUnblockedStyle };
