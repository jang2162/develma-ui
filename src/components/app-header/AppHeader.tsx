import type { HTMLAttributes, ReactNode } from "react";
import { Link as AriaLink } from "react-aria-components";

import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { APP_HEADER, APP_HEADER_BRAND, APP_HEADER_END } from "./app-header.styles.ts";

type AppHeaderProps = {
	/** 로고나 앱 이름 */
	brand?: ReactNode;

	/** 로고를 누르면 갈 곳. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
	brandHref?: string;

	/** 가운데의 메뉴 */
	children?: ReactNode;

	/** 오른쪽 끝의 자리. 사용자, 설정, 로그아웃 */
	end?: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

/**
 * 앱 맨 위의 줄 — 로고, 메뉴, 오른쪽 자리.
 *
 * 화면에 붙여 두려면(`sticky`) 앱이 `className` 으로 준다. 스크롤되는 상자가 앱마다 다르다.
 */
const AppHeader = ({ brand, brandHref, children, end, className, ...rest }: AppHeaderProps) => (
	<header {...rest} className={twMerge(APP_HEADER, className)}>
		{!hasContent(brand) ? null : brandHref === undefined ? (
			<span className={APP_HEADER_BRAND}>{brand}</span>
		) : (
			<AriaLink href={brandHref} className={APP_HEADER_BRAND}>
				{brand}
			</AriaLink>
		)}
		{children}
		{hasContent(end) ? <div className={APP_HEADER_END}>{end}</div> : null}
	</header>
);

export { AppHeader };

export type { AppHeaderProps };
