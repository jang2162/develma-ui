import type { HTMLAttributes, ReactNode, Ref } from "react";

import { IconSizeContext } from "../../contexts.ts";
import { HeadlessButton, type HeadlessButtonProps } from "../../headless/HeadlessButton.tsx";
import { useLabels } from "../../labels.ts";
import type { STATUS_COLOR } from "../../primitives/status-color.styles.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { STATUS_BAR, STATUS_BAR_END, STATUS_BAR_START, statusBarItemCva } from "./status-bar.styles.ts";

type StatusBarProps = {
	/** 띠의 이름. 낭독기가 자리로 찾아갈 때 읽는다. */
	label?: string;

	/** 왼쪽에 놓는 `StatusBarItem`, `StatusBarButton` */
	children?: ReactNode;

	/** 오른쪽 끝에 놓는 것 */
	end?: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "aria-label" | "children" | "className">;

/**
 * 창 맨 아래의 낮은 띠. 저장 상태, 커서 자리, 글자 수처럼 곁눈으로 보는 값을 둔다.
 *
 * - **바뀌어도 읽어 주지 않는다.** 커서를 옮길 때마다 말하면 아무것도 못 듣는다. 꼭 알려야 하는 한 자리에만 `isLive` 를 준다.
 * - 좁으면 긴 글부터 말줄임하고, 그래도 모자라면 다음 줄로 내려간다. 누르는 항목이 숨지 않는다.
 *
 * @example
 * ```tsx
 * <StatusBar end={<StatusBarButton onClick={pickLanguage}>마크다운</StatusBarButton>}>
 *   <StatusBarItem isLive>{message}</StatusBarItem>
 *   <StatusBarItem>줄 12, 열 5</StatusBarItem>
 * </StatusBar>
 * ```
 */
const StatusBar = ({ label, children, end, className, ...rest }: StatusBarProps) => {
	const labels = useLabels();
	return (
		<footer {...rest} aria-label={label ?? labels.statusBar} className={twMerge(STATUS_BAR, className)}>
			<IconSizeContext value="control-sm">
				<div className={STATUS_BAR_START}>{children}</div>
				{hasContent(end) ? <div className={STATUS_BAR_END}>{end}</div> : null}
			</IconSizeContext>
		</footer>
	);
};

type StatusBarItemOwnProps = {
	icon?: ReactNode;

	/** 상태의 색. 색만으로는 뜻이 전해지지 않으니 글이나 아이콘을 함께 둔다. */
	color?: STATUS_COLOR;

	children?: ReactNode;
	className?: string;
};

const itemContent = (icon: ReactNode, children: ReactNode) => (
	<>
		{hasContent(icon) ? <span className="ui:inline-flex ui:shrink-0">{icon}</span> : null}
		{hasContent(children) && children !== "" ? <span className="ui:truncate">{children}</span> : null}
	</>
);

type StatusBarItemProps = {
	/**
	 * 바뀌면 낭독기가 읽는다. 저장 결과나 연결 끊김처럼 드물게 바뀌는 것에만 준다.
	 *
	 * 알릴 글이 없을 때도 항목은 그려 두고 글만 비운다. 글과 함께 나타난 자리는 읽지 않는 낭독기가 있다.
	 */
	isLive?: boolean;

	ref?: Ref<HTMLSpanElement>;
} & StatusBarItemOwnProps &
	Omit<HTMLAttributes<HTMLSpanElement>, "role" | "color" | "children" | "className">;

/** 보기만 하는 항목 */
const StatusBarItem = ({
	icon,
	color = "default",
	isLive = false,
	children,
	className,
	...rest
}: StatusBarItemProps) => (
	<span
		{...rest}
		role={isLive ? "status" : undefined}
		className={twMerge(statusBarItemCva({ color, kind: "text" }), className)}
	>
		{itemContent(icon, children)}
	</span>
);

type StatusBarButtonProps = StatusBarItemOwnProps & Omit<HeadlessButtonProps, "color" | "children" | "className">;

/** 누르는 항목. `Menu` 의 `trigger` 로도 쓴다. */
const StatusBarButton = ({ icon, color = "default", children, className, ...rest }: StatusBarButtonProps) => (
	<HeadlessButton type="button" {...rest} className={twMerge(statusBarItemCva({ color, kind: "button" }), className)}>
		{itemContent(icon, children)}
	</HeadlessButton>
);

export { StatusBar, StatusBarButton, StatusBarItem };
export type { StatusBarButtonProps, StatusBarItemOwnProps, StatusBarItemProps, StatusBarProps };
