import { type HTMLAttributes, type ReactNode, useId } from "react";

import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { SidebarLevelContext, useSidebarContext } from "./context.ts";
import { sidebarListCva, sidebarNavCva, sidebarSectionLabelCva } from "./sidebar.styles.ts";

type SidebarNavProps = {
	/**
	 * 랜드마크 접근명. 앱에 nav 가 여럿이면 서로 구분되게 바꾼다.
	 * 기본값은 「주 메뉴」(`UIProvider` 의 `labels.mainMenu`)다.
	 */
	"aria-label"?: string;

	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children" | "aria-label">;

type SidebarSectionProps = {
	/** 섹션 제목. 버튼이 아니다 — 섹션은 접히지 않는다(접히는 것은 SidebarGroup) */
	title: ReactNode;

	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLLIElement>, "className" | "children" | "title">;

/**
 * 내비게이션 랜드마크. 셸에서 유일하게 스크롤되는 구간이다.
 *
 * 자식은 `<li>` 를 렌더하는 것들이어야 한다(SidebarItem·SidebarSection·SidebarGroup).
 */
const SidebarNav = ({ "aria-label": ariaLabel, children, className, ...rest }: SidebarNavProps) => {
	const labels = useLabels();
	return (
		<nav {...rest} aria-label={ariaLabel ?? labels.mainMenu} className={twMerge(sidebarNavCva(), className)}>
			<SidebarLevelContext value={0}>
				<ul className={sidebarListCva()}>{children}</ul>
			</SidebarLevelContext>
		</nav>
	);
};

/**
 * 접히지 않는 라벨 그룹("일반"·"관리" 같은 정적 구분).
 *
 * 접히는 그룹이 필요하면 SidebarGroup 을 쓴다 — 그쪽은 `<button aria-expanded>` 와
 * Disclosure 패널을 갖고, 이쪽은 라벨 + 목록뿐이라 DOM·키보드 계약이 다르다.
 *
 * depth 를 올리지 않는다 — 섹션 라벨은 들여쓰기 축이 아니라 분류 축이다.
 *
 * `className` 은 바깥 **`<li>`** 에 붙는다(`SidebarGroup` 과 같다) — 라벨이나 목록이 아니다.
 * 형제인 `SidebarItem` 은 컨트롤(`<a>`/`<button>`)에 붙으므로 부착 지점이 서로 다르다.
 */
const SidebarSection = ({ title, children, className, ...rest }: SidebarSectionProps) => {
	const labelId = useId();
	const { isCollapsed } = useSidebarContext();

	return (
		<li
			{...rest}
			className={twMerge(isCollapsed ? "ui:relative ui:border-border ui:mt-1 ui:border-t ui:pt-1" : "", className)}
		>
			{/*
			 * 레일에서도 라벨을 **제거하지 않는다** — 아래 aria-labelledby 가 이 id 를
			 * 가리키므로, 지우면 접근명 없는 목록이 남는다. 시각만 숨긴다.
			 * 회귀 가드: SectionLabelling(레일 상태에서도 name 으로 조회).
			 */}
			<div id={labelId} className={isCollapsed ? "ui:sr-only" : sidebarSectionLabelCva()}>
				{title}
			</div>

			<ul aria-labelledby={labelId} className={sidebarListCva()}>
				{children}
			</ul>
		</li>
	);
};

export { SidebarNav, SidebarSection };

export type { SidebarNavProps, SidebarSectionProps };
