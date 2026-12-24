import { type ComponentProps, type ReactNode, useContext, useMemo } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../constant.ts";
import { ControlSizeContext } from "../contexts.ts";
import type { HeadlessButtonProps } from "../headless/HeadlessButton.tsx";
import { useSteadyProps } from "../steady-props.ts";
import { twMerge } from "../tw.ts";
import { useUIConfig } from "../UIConfigProvider.tsx";
import { type BADGE_COLOR, countCva, dotCva, iconBadgePositionCva } from "./badge/badge.styles.ts";
import { defaultButtonStyle } from "./button.styles.ts";
import type { ButtonLookProps } from "./Button.tsx";
import { ButtonCore, type ButtonLinkProps } from "./ButtonCore.tsx";
import { SELECTED_ITEM } from "./selected.styles.ts";
import { Tooltip, useIsInsideTooltip } from "./tooltip/Tooltip.tsx";
import { Kbd } from "./typography/Kbd.tsx";

type IconButtonOwnProps = {
	/** 접근명. 툴팁의 글이기도 하다 */
	label: string;

	/** 아이콘 */
	icon: ReactNode;

	size?: CONTROL_SIZE;

	/** 모서리 */
	shape?: DEFAULT_SHAPE;

	/** 진행 중 — 스피너를 보이고 막는다 */
	loading?: boolean;

	/** 올리거나 키보드로 왔을 때의 설명. 기본은 `label`, 끄려면 `false` */
	tooltip?: ReactNode;

	/** 툴팁에 함께 보일 단축키. 예: `⌘K` */
	shortcut?: string;

	/** 툴팁이 뜨는 쪽. 세로로 늘어선 단추는 옆(`end`)으로 띄운다 */
	tooltipPlacement?: ComponentProps<typeof Tooltip>["placement"];

	/** 아이콘 귀퉁이의 개수. 0 이면 안 보이고 99 를 넘으면 `99+` 다. 읽히지 않으므로 `label` 에도 적는다: `알림 3개` */
	count?: number;

	/** 개수 없이 새것이 있다는 점만 보인다. 무엇이 있는지는 `label` 에 적는다: `설정, 새 버전 있음` */
	dot?: boolean;

	/** 개수와 점의 색 */
	badgeColor?: BADGE_COLOR;
};

type IconButtonLookProps =
	| ButtonLookProps
	| {
			/** 색. 기본 `neutral` */
			color?: undefined;

			/** 모양. 색을 안 주면 `plain` 이 기본이다 */
			buttonStyle?: "outline" | "plain";
	  };

type IconButtonProps = IconButtonOwnProps &
	IconButtonLookProps &
	ButtonLinkProps &
	Omit<HeadlessButtonProps, "children" | "aria-label">;

/** 다시 그리는 값이 비싼 안쪽. `useSteadyProps` 가 내용이 바뀐 때만 부른다. */
const IconButtonBody = ({
	size,
	color,
	shape,
	buttonStyle,
	label,
	icon,
	tooltip,
	shortcut,
	tooltipPlacement,
	count = 0,
	dot = false,
	badgeColor = "danger",
	className,
	...props
}: IconButtonProps) => {
	const groupSize = useContext(ControlSizeContext);
	const config = useUIConfig("IconButton");
	const isInsideTooltip = useIsInsideTooltip();

	const isPressed = props["aria-pressed"] === true || props["aria-pressed"] === "true";
	const hasBadge = dot || count > 0;

	const button = (
		<ButtonCore
			{...props}
			// `props` 에 딴 이름이 섞여 와도(react-aria 슬롯의 영문 기본값 등) `label` 이 이긴다.
			aria-label={label}
			keepsName={false}
			sizing="square"
			// 켜진 단추는 제 색을 벗는다. 채운 바탕의 올림 색이나 빨간 테두리가 남으면 고른 모양과 섞인다.
			color={isPressed ? "neutral" : (color ?? "neutral")}
			// 아이콘 단추는 여러 개가 붙어 있는 일이 많아, 색을 안 주면 테두리 없이 그린다.
			buttonStyle={buttonStyle ?? (color === undefined ? "plain" : defaultButtonStyle(color))}
			size={size ?? groupSize ?? config.size ?? "md"}
			shape={shape ?? config.shape ?? "rounded"}
			className={twMerge(
				isPressed && [SELECTED_ITEM, "ui:hovered:overlay-none ui:pressed:overlay-none"],
				hasBadge && "ui:overflow-visible",
				className,
			)}
		>
			{hasBadge ? (
				// 단추의 모서리가 아니라 아이콘에 붙인다. 테두리 없는 단추에서는 모서리가 안 보여 배지가 떠 있게 된다.
				<span className="ui:relative ui:inline-flex">
					{icon}
					<span aria-hidden="true" className={iconBadgePositionCva({ kind: dot ? "dot" : "count" })}>
						<span className={dot ? dotCva({ color: badgeColor }) : countCva({ color: badgeColor })}>
							{dot ? null : count > 99 ? "99+" : count}
						</span>
					</span>
				</span>
			) : (
				icon
			)}
		</ButtonCore>
	);

	if (tooltip === false || tooltip === null || isInsideTooltip) return button;
	const content = tooltip ?? label;
	return (
		<Tooltip
			placement={tooltipPlacement}
			content={
				shortcut === undefined ? (
					content
				) : (
					<span className="ui:inline-flex ui:items-center ui:gap-1.5">
						{content} <Kbd size="sm">{shortcut}</Kbd>
					</span>
				)
			}
		>
			{button}
		</Tooltip>
	);
};

/**
 * 아이콘만 있는 단추.
 *
 * 켜고 끄는 단추면 `aria-pressed` 를 준다. 켜진 동안 고른 항목의 모양이 된다. 상태를 부품이 쥐게 하려면 `ToggleButton` 을 쓴다.
 */
const IconButton = (props: IconButtonProps) => {
	const steady = useSteadyProps(props);
	return useMemo(() => <IconButtonBody {...steady} />, [steady]);
};

export { IconButton };

export type { IconButtonLookProps, IconButtonOwnProps, IconButtonProps };
