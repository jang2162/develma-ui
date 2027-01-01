import type { HTMLAttributes, ReactNode } from "react";

import type { DEFAULT_SHAPE } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { withEllipsis } from "../with-ellipsis.tsx";
import { type BADGE_COLOR, type BADGE_VARIANT, badgeCountCva, badgeCva } from "./badge.styles.ts";
import { countText } from "./count-text.ts";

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

/** 글 대신 수를 적는 배지 */
type BadgeCountProps = {
	/** 0 이면 그리지 않는다 */
	count: number;

	/** 이 수를 넘으면 「99+」 처럼 적는다. 기본 99 */
	max?: number;

	/** 낭독기가 수 대신 읽는 글. 무엇의 수인지까지 적는다: 「읽지 않은 글 3개」 */
	label: string;

	/** 0 일 때도 그린다 */
	showZero?: boolean;

	/** 색 — 기본은 무채색 */
	color?: BADGE_COLOR;

	/** `solid` 는 진한 바탕. 나를 부른 글처럼 얼른 봐야 하는 수에만 쓴다 */
	variant?: BADGE_VARIANT | "solid";

	/** 모양(코너). 기본은 `solid` 면 알약, 아니면 둥근 네모 */
	shape?: DEFAULT_SHAPE;

	children?: never;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children">;

const BadgeCount = ({
	count,
	max = 99,
	label,
	showZero = false,
	color = "default",
	variant = "soft",
	shape = variant === "solid" ? "pill" : "rounded",
	className,
	...rest
}: BadgeCountProps) => {
	if (count === 0 && !showZero) return null;
	const isSolid = variant === "solid";
	return (
		<span
			{...rest}
			className={twMerge(
				badgeCva({ color, variant: isSolid ? "soft" : variant, shape }),
				badgeCountCva({ solid: isSolid ? color : undefined, outline: variant === "outline" }),
				className,
			)}
		>
			<span aria-hidden="true">{countText(count, max)}</span>
			<span className="ui:sr-only">{label}</span>
		</span>
	);
};

/**
 * 상태·분류를 나타내는 인라인 라벨. `count` 를 주면 목록 줄 끝의 수다.
 *
 * role 을 주지 않는다 — 배지는 콘텐츠지 랜드마크가 아니다. 배지 텍스트가
 * 의미를 가지면 그대로 읽히고, 장식이면 호출자가 aria-hidden 을 준다.
 *
 * 동작(제거·선택)이 필요하면 Badge 가 아니라 `Chip` 을, 아이콘 위에 겹치는 수는 `BadgeWrapper` 를 쓴다.
 *
 * @example
 * ```tsx
 * <Badge color="warn">답 필요</Badge>
 * <Badge count={unread} color="danger" variant="solid" label={`읽지 않은 글 ${unread}개`} />
 * ```
 */
const Badge = (props: BadgeProps | BadgeCountProps) => {
	if ("count" in props && props.count !== undefined) return <BadgeCount {...props} />;
	const { color = "default", variant = "soft", shape = "rounded", children, className, ...rest } = props as BadgeProps;
	return (
		<span {...rest} className={twMerge(badgeCva({ color, variant, shape }), className)}>
			{withEllipsis(children)}
		</span>
	);
};

export { Badge };

export type { BadgeCountProps, BadgeProps };
