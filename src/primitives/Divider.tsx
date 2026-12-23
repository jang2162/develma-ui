import { cva } from "cva";
import type { HTMLAttributes } from "react";

import { twMerge } from "../tw.ts";

type DividerProps = {
	/** 방향 */
	orientation?: "horizontal" | "vertical";

	/** className */
	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "role" | "aria-orientation">;

const dividerCva = cva({
	base: "ui:bg-border",

	variants: {
		orientation: {
			horizontal: "ui:h-px ui:w-full",
			vertical: "ui:w-px ui:self-stretch",
		},
	},
});

const Divider = ({ orientation = "horizontal", className, ...rest }: DividerProps) => {
	return (
		<div
			role="separator"
			// ARIA 암묵적 기본값이 "horizontal"이므로 vertical 일 때만 명시한다.
			aria-orientation={orientation === "vertical" ? "vertical" : undefined}
			className={twMerge(dividerCva({ orientation }), className)}
			{...rest}
		/>
	);
};

export { Divider };

export type { DividerProps };
