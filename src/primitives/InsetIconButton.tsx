import type { ReactNode } from "react";

import type { DEFAULT_SHAPE } from "../constant.ts";
import type { HeadlessButtonProps } from "../headless/HeadlessButton.tsx";
import { twMerge } from "../tw.ts";
import { TOUCH_REACH } from "./button.styles.ts";
import { ButtonCore } from "./ButtonCore.tsx";

type InsetIconButtonProps = {
	/** 접근명 */
	label: string;

	icon: ReactNode;

	/** 감싸는 것의 크기. `mini` 는 칩과 목록 안의 16px 단추다 */
	size?: "sm" | "md" | "mini";

	shape?: DEFAULT_SHAPE;
} & Omit<HeadlessButtonProps, "children" | "aria-label">;

/**
 * 입력창, 머리글, 칩 안의 작은 단추. 공개하지 않는다.
 *
 * 툴팁을 띄우지 않는다 — 닫기, 지우기처럼 자리로 뜻이 분명한 것에만 쓴다.
 */
const InsetIconButton = ({ label, icon, size = "md", shape = "rounded", className, ...rest }: InsetIconButtonProps) => (
	<ButtonCore
		{...rest}
		// `rest` 에 딴 이름이 섞여 와도(react-aria 슬롯의 영문 기본값) `label` 이 이긴다.
		aria-label={label}
		keepsName={false}
		size={size === "md" ? "inset" : "inset-sm"}
		sizing="square"
		color="neutral"
		buttonStyle="plain"
		shape={shape}
		className={twMerge("ui:text-muted", size === "mini" ? "ui:size-4 ui:rounded-sm" : TOUCH_REACH, className)}
	>
		{icon}
	</ButtonCore>
);

export { InsetIconButton };
export type { InsetIconButtonProps };
