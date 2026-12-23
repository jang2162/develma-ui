import { type ReactNode, useContext } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../constant.ts";
import { ControlSizeContext } from "../contexts.ts";
import type { HeadlessButtonProps } from "../headless/HeadlessButton.tsx";
import { useUIConfig } from "../UIConfigProvider.tsx";
import { defaultButtonStyle } from "./button.styles.ts";
import type { ButtonLookProps } from "./Button.tsx";
import { ButtonCore, type ButtonLinkProps } from "./ButtonCore.tsx";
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

const IconButton = ({ size, color, shape, buttonStyle, label, icon, tooltip, shortcut, ...props }: IconButtonProps) => {
	const groupSize = useContext(ControlSizeContext);
	const config = useUIConfig("IconButton");
	const isInsideTooltip = useIsInsideTooltip();

	const button = (
		<ButtonCore
			{...props}
			// `props` 에 딴 이름이 섞여 와도(react-aria 슬롯의 영문 기본값 등) `label` 이 이긴다.
			aria-label={label}
			keepsName={false}
			sizing="square"
			color={color ?? "neutral"}
			// 아이콘 단추는 여러 개가 붙어 있는 일이 많아, 색을 안 주면 테두리 없이 그린다.
			buttonStyle={buttonStyle ?? (color === undefined ? "plain" : defaultButtonStyle(color))}
			size={size ?? groupSize ?? config.size ?? "md"}
			shape={shape ?? config.shape ?? "rounded"}
		>
			{icon}
		</ButtonCore>
	);

	if (tooltip === false || tooltip === null || isInsideTooltip) return button;
	const content = tooltip ?? label;
	return (
		<Tooltip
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

export { IconButton };

export type { IconButtonLookProps, IconButtonOwnProps, IconButtonProps };
