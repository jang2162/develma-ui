import { type AnchorHTMLAttributes, type Ref, useContext } from "react";

import { isClientNavigation, NavigateContext } from "./navigate.ts";

type HeadlessLinkProps = {
	isDisabled?: boolean;
	ref?: Ref<HTMLAnchorElement>;
} & AnchorHTMLAttributes<HTMLAnchorElement>;

/**
 * 모양 없는 링크. `UIProvider navigate` 가 있으면 새로 고치지 않고 이동한다.
 *
 * react-aria 의 `Link` 와 `useLink` 를 쓰지 않는다. 누르는 동안 글자 선택을 막고 `title` 같은 속성을 버린다.
 */
const HeadlessLink = ({ isDisabled = false, href, onClick, ...rest }: HeadlessLinkProps) => {
	const navigate = useContext(NavigateContext);

	if (isDisabled) return <a role="link" {...rest} aria-disabled="true" />;

	return (
		<a
			{...rest}
			href={href}
			onClick={(event) => {
				onClick?.(event);
				if (navigate === null || href === undefined || !isClientNavigation(event)) return;
				event.preventDefault();
				navigate(href);
			}}
		/>
	);
};

export { HeadlessLink };
export type { HeadlessLinkProps };
