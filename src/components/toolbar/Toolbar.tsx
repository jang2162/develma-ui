import { type HTMLAttributes, type KeyboardEvent, type ReactNode, useRef } from "react";
import { useToolbar } from "react-aria";

import type { CONTROL_SIZE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { twMerge } from "../../tw.ts";

type ToolbarProps = {
	/** 무엇의 도구인지. 낭독기가 읽는다: `문서 도구` */
	label: string;

	/** 안의 단추와 입력의 크기. 각자 준 것이 이긴다. */
	size?: CONTROL_SIZE;

	orientation?: "horizontal" | "vertical";
	className?: string;
	children: ReactNode;
};

/**
 * 화살표를 스스로 쓰는 것. 글자 입력의 좌우, 날짜와 숫자, 슬라이더와 라디오가 여기 든다.
 * react-aria 의 도구 막대는 이것까지 가로채서 입력창 안에서 커서를 못 옮긴다.
 */
const usesArrows = (target: EventTarget): boolean =>
	target instanceof HTMLElement &&
	(target.isContentEditable ||
		target.matches(
			'textarea, select, input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"]), [role="spinbutton"], [role="slider"]',
		));

/**
 * 단추와 입력을 한 줄에 모은 도구 막대. 좁으면 줄을 바꾼다.
 *
 * 키보드로는 하나의 자리다. Tab 으로 들어와 화살표로 옮긴다. 입력창 안에서는 화살표가 글자 사이를 움직이고 Tab 이 다음
 * 도구로 간다. 묶음 사이의 선은 `Divider`, 뒤로 미는 빈칸은 `Spacer` 다.
 */
const Toolbar = ({ label, size, orientation = "horizontal", className, children }: ToolbarProps) => {
	const ref = useRef<HTMLDivElement>(null);
	const { toolbarProps } = useToolbar({ "aria-label": label, orientation }, ref);
	const { onKeyDownCapture } = toolbarProps;

	return (
		<div
			{...toolbarProps}
			ref={ref}
			onKeyDownCapture={(event: KeyboardEvent<HTMLDivElement>) => {
				if (!usesArrows(event.target)) onKeyDownCapture?.(event);
			}}
			className={twMerge(
				"ui:flex ui:flex-wrap ui:items-center ui:gap-2",
				orientation === "vertical" && "ui:flex-col ui:flex-nowrap",
				className,
			)}
		>
			<ControlSizeContext value={size ?? null}>{children}</ControlSizeContext>
		</div>
	);
};

type ToolbarGroupProps = {
	/** 묶음의 이름. 주면 낭독기가 묶음으로 읽는다. */
	label?: string;
	children: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "role" | "aria-label">;

/** 줄이 바뀌어도 함께 움직이는 묶음 */
const ToolbarGroup = ({ label, className, children, ...rest }: ToolbarGroupProps) => (
	<div
		{...rest}
		role={label === undefined ? undefined : "group"}
		aria-label={label}
		className={twMerge("ui:inline-flex ui:max-w-full ui:min-w-0 ui:items-center ui:gap-1", className)}
	>
		{children}
	</div>
);

export { Toolbar, ToolbarGroup };
export type { ToolbarGroupProps, ToolbarProps };
