import {
	type AnchorHTMLAttributes,
	createContext,
	type HTMLAttributes,
	type ReactNode,
	type Ref,
	useContext,
} from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, IconSizeContext } from "../../contexts.ts";
import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { SteadyText } from "../../primitives/SteadyText.tsx";
import { twMerge } from "../../tw.ts";
import { NAV_BAR_LIST, navBarItemCva } from "./nav-bar.styles.ts";

const NavBarSizeContext = createContext<CONTROL_SIZE>("md");

type NavBarProps = {
	/** 무엇의 메뉴인지: `주 메뉴`. 화면에 `<nav>` 가 여럿이면 낭독기가 이것으로 가른다. */
	"aria-label": string;

	/** `NavBarItem` 들 */
	children: ReactNode;

	size?: CONTROL_SIZE;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

/**
 * 가로로 놓는 화면 메뉴. `AppHeader` 의 가운데에 둔다. 세로 메뉴는 `Sidebar` 다.
 *
 * `Tabs` 와 다르다. 이것은 링크라 새 탭으로 열리고 낭독기도 링크로 읽는다. 한 화면 안에서 내용만 바꾸면 `Tabs` 를 쓴다.
 *
 * @example
 * ```tsx
 * <NavBar aria-label="주 메뉴">
 * 	<NavBarItem href="/projects" isCurrent={path === "/projects"}>프로젝트</NavBarItem>
 * 	<NavBarItem href="/files" isCurrent={path === "/files"}>파일</NavBarItem>
 * </NavBar>
 * ```
 */
const NavBar = ({ children, size = "md", className, ...rest }: NavBarProps) => (
	<NavBarSizeContext value={size}>
		<nav {...rest} className={twMerge("ui:min-w-0", className)}>
			<ul role="list" className={NAV_BAR_LIST}>
				{children}
			</ul>
		</nav>
	</NavBarSizeContext>
);

type NavBarItemProps = {
	/** 갈 곳. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
	href: string;

	/** 지금 보고 있는 화면. 한 메뉴에 하나다. */
	isCurrent?: boolean;

	/** 글 앞의 아이콘 */
	icon?: ReactNode;

	/** 메뉴의 글. 뒤에 `Badge` 로 개수를 붙일 수 있다. */
	children: ReactNode;

	ref?: Ref<HTMLAnchorElement>;

	className?: string;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "children" | "className" | "aria-current">;

const NavBarItem = ({ isCurrent = false, icon, children, className, ...rest }: NavBarItemProps) => {
	const size = useContext(NavBarSizeContext);

	return (
		<li className="ui:flex ui:max-w-full">
			<HeadlessLink
				{...rest}
				aria-current={isCurrent ? "page" : undefined}
				className={twMerge(navBarItemCva({ size }), isCurrent ? SELECTED_ITEM : HOVER_ITEM, className)}
			>
				{icon === undefined ? null : <IconSizeContext value={CONTROL_ICON_SIZE[size]}>{icon}</IconSizeContext>}
				<SteadyText>{children}</SteadyText>
			</HeadlessLink>
		</li>
	);
};

export { NavBar, NavBarItem };

export type { NavBarItemProps, NavBarProps };
