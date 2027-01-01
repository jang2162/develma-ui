import type { HTMLAttributes, ReactNode } from "react";

import type { DEFAULT_SHAPE } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { withEllipsis } from "../with-ellipsis.tsx";
import { type BADGE_COLOR, type BADGE_VARIANT, badgeCva } from "./badge.styles.ts";

type BadgeProps = {
	/** 색 — 기본은 무채색 */
	color?: BADGE_COLOR;

	/** `soft` 는 옅은 바탕, `outline` 은 테두리만 */
	variant?: BADGE_VARIANT;

	/** 모양(코너) */
	shape?: DEFAULT_SHAPE;

	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children">;

/**
 * 상태·분류를 나타내는 인라인 라벨.
 *
 * role 을 주지 않는다 — 배지는 콘텐츠지 랜드마크가 아니다. 배지 텍스트가
 * 의미를 가지면 그대로 읽히고, 장식이면 호출자가 aria-hidden 을 준다.
 *
 * 동작(제거·선택)이 필요하면 Badge 가 아니라 `Chip` 을 쓴다.
 */
const Badge = ({
	color = "default",
	variant = "soft",
	shape = "rounded",
	children,
	className,
	...rest
}: BadgeProps) => {
	return (
		<span {...rest} className={twMerge(badgeCva({ color, variant, shape }), className)}>
			{withEllipsis(children)}
		</span>
	);
};

export { Badge };

export type { BadgeProps };
