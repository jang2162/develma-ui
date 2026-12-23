import { type HTMLAttributes, type ReactNode, useCallback, useMemo, useState, useContext } from "react";

import { twMerge } from "../../tw.ts";
import { SidebarContext } from "./context.ts";
import { sidebarFooterCva, sidebarHeaderCva, sidebarShellCva } from "./sidebar.styles.ts";

type SidebarProps = {
	/** 제어 — 레일(접힘) 여부 */
	isCollapsed?: boolean;

	/** 비제어 초기값 */
	defaultCollapsed?: boolean;

	/** 제어·비제어 양쪽에서 호출된다 */
	onCollapsedChange?: (collapsed: boolean) => void;

	children: ReactNode;

	className?: string;
	// HTMLAttributes 의 deprecated `color`(string) 와 우리 color 가 충돌하므로 뺀다.
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children" | "color">;

type SidebarSlotProps = {
	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * 앱 주 내비게이션 셸.
 *
 * **랜드마크를 만들지 않는다(`<div>` 다).** `<aside>` 는 complementary =
 * "부수적 콘텐츠"를 뜻하는데 주 내비게이션은 부수적이지 않고, 셸에는 로고·유저가
 * 함께 들어가 전체를 `<nav>` 로 감쌀 수도 없다. 의미가 확실한 랜드마크는
 * SidebarNav 의 `<nav>` 하나뿐이다. complementary 가 맞는 배치면 소비자가 감싼다.
 *
 * 모바일 오버레이가 필요하면 이 컴포넌트를 기존 `Drawer` 안에 넣는다 —
 * 포커스 트랩·스크롤 락·dismiss 는 그쪽이 이미 갖고 있다.
 */
const Sidebar = ({
	isCollapsed,
	defaultCollapsed = false,
	onCollapsedChange,
	children,
	className,
	...rest
}: SidebarProps) => {
	const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState(defaultCollapsed);
	const isControlled = isCollapsed !== undefined;
	const collapsed = isCollapsed ?? uncontrolledCollapsed;

	const expand = useCallback(() => {
		// 제어 모드에서는 콜백만 부른다. 소비자가 반영하지 않으면 펼쳐지지 않는 것이 맞다 —
		// 라이브러리가 제어의 단일 출처를 깨지 않는다.
		if (!isControlled) setUncontrolledCollapsed(false);
		onCollapsedChange?.(false);
	}, [isControlled, onCollapsedChange]);

	const ctx = useMemo(() => ({ isCollapsed: collapsed, expand }), [collapsed, expand]);

	return (
		<SidebarContext value={ctx}>
			<div
				{...rest}
				// 소비자가 셸 상태로 자기 스타일을 걸 수 있게 노출한다(가드도 이걸 읽지 않는다 —
				// 가드는 실제 기하를 잰다).
				data-collapsed={collapsed || undefined}
				className={twMerge(sidebarShellCva({ collapsed }), className)}
			>
				{children}
			</div>
		</SidebarContext>
	);
};

/** 셸 상단 고정 영역(로고 등). 스크롤되지 않는다. */
const SidebarHeader = ({ children, className, ...rest }: SidebarSlotProps) => {
	const collapsed = useContext(SidebarContext)?.isCollapsed ?? false;

	return (
		<div {...rest} className={twMerge(sidebarHeaderCva({ collapsed }), className)}>
			{children}
		</div>
	);
};

/** 셸 하단 고정 영역(사용자·로그아웃 등). 스크롤되지 않는다. */
const SidebarFooter = ({ children, className, ...rest }: SidebarSlotProps) => (
	<div {...rest} className={twMerge(sidebarFooterCva(), className)}>
		{children}
	</div>
);

export { Sidebar, SidebarFooter, SidebarHeader };

export type { SidebarProps, SidebarSlotProps };
