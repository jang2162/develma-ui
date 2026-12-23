import {
	type AnchorHTMLAttributes,
	createContext,
	type HTMLAttributes,
	type ReactNode,
	type Ref,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
} from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, IconSizeContext } from "../../contexts.ts";
import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { SteadyText } from "../../primitives/SteadyText.tsx";
import { twMerge } from "../../tw.ts";
import { NAV_BAR, NAV_BAR_LIST, navBarItemCva } from "./nav-bar.styles.ts";

const NavBarSizeContext = createContext<CONTROL_SIZE>("md");

type NavBarProps = {
	/** 무엇의 메뉴인지: `주 메뉴`. 화면에 `<nav>` 가 여럿이면 낭독기가 이것으로 가른다. */
	"aria-label": string;

	/** `NavBarItem` 들 */
	children: ReactNode;

	size?: CONTROL_SIZE;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const currentOf = (list: HTMLElement | null) => list?.querySelector('[aria-current="page"]')?.closest("li") ?? null;

/** `scrollIntoView` 는 메뉴를 담은 화면까지 함께 민다. */
const reveal = (list: HTMLElement, current: Element | null) => {
	if (current === null || list.scrollWidth <= list.clientWidth) return;
	const box = list.getBoundingClientRect();
	const item = current.getBoundingClientRect();
	list.scrollLeft += item.left + item.width / 2 - (box.left + box.width / 2);
};

/**
 * 한 줄로 미는 메뉴에서 지금 화면의 항목이 보이게 하고, 어느 쪽에 더 있는지 `data-more` 로 단다. 줄바꿈되는 메뉴에서는 넘치지
 * 않아 아무 일도 하지 않는다.
 */
const useScrollingList = () => {
	const ref = useRef<HTMLUListElement>(null);
	const shown = useRef<Element | null>(null);

	useLayoutEffect(() => {
		const list = ref.current;
		const current = currentOf(list);
		if (list === null || current === shown.current) return;
		shown.current = current;
		reveal(list, current);
	});

	useEffect(() => {
		const list = ref.current;
		if (list === null) return;
		const update = () => {
			// 확대한 화면에서는 끝까지 밀어도 1px 이 안 되게 남는다.
			const before = Math.abs(list.scrollLeft) > 1;
			const after = list.scrollWidth - list.clientWidth - Math.abs(list.scrollLeft) > 1;
			const more = before && after ? "both" : before ? "start" : after ? "end" : null;
			if (more === null) list.removeAttribute("data-more");
			else list.setAttribute("data-more", more);
		};
		// 자리의 폭이나 항목이 바뀌면 지금 항목을 다시 맞춘다. 그 밖에는 사람이 밀어 둔 자리를 빼앗지 않는다.
		let width = list.clientWidth;
		const observer = new ResizeObserver(() => {
			if (list.clientWidth !== width) {
				width = list.clientWidth;
				reveal(list, currentOf(list));
			}
			update();
		});
		const observeAll = () => {
			observer.disconnect();
			observer.observe(list);
			for (const item of list.children) observer.observe(item);
		};
		observeAll();
		const children = new MutationObserver(() => {
			observeAll();
			reveal(list, currentOf(list));
			update();
		});
		children.observe(list, { childList: true });
		list.addEventListener("scroll", update, { passive: true });
		return () => {
			observer.disconnect();
			children.disconnect();
			list.removeEventListener("scroll", update);
		};
	}, []);

	return ref;
};

/**
 * 가로로 놓는 화면 메뉴. `AppHeader` 의 가운데에 둔다. 세로 메뉴는 `Sidebar` 다.
 *
 * 좁은 `AppHeader` 에서 항목이 넷 이상이면 한 줄로 가로로 밀린다. 지금 화면의 항목이 보이게 놓이고, 더 있는 쪽은 흐려진다.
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
const NavBar = ({ children, size = "md", className, ...rest }: NavBarProps) => {
	const list = useScrollingList();

	return (
		<NavBarSizeContext value={size}>
			<nav {...rest} className={twMerge(NAV_BAR, className)}>
				<ul ref={list} role="list" className={NAV_BAR_LIST}>
					{children}
				</ul>
			</nav>
		</NavBarSizeContext>
	);
};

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
		<li className="ui:flex ui:max-w-full ui:shrink-0">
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
