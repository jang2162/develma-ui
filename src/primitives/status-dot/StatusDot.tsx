import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import type { BADGE_COLOR } from "../badge/badge.styles.ts";
import { statusDotCva, statusDotGlyphCva } from "./status-dot.styles.ts";

/** 점의 모양. 색을 못 가리는 사람은 모양으로 안다. */
type STATUS_DOT_SHAPE = "dot" | "ring" | "triangle";

/** 비어 있지 않은 글. 조건이 거짓이라 아무것도 안 그리는 것은 글이 아니다. */
type StatusText = Exclude<ReactNode, boolean | null | undefined>;

type StatusDotBaseProps = {
	/** 상태의 색. 기본은 회색(꺼짐, 모름) */
	color?: BADGE_COLOR;

	/** 점의 모양. 기본은 색이 정한다: 회색은 빈 동그라미, 주의와 위험은 세모, 나머지는 찬 동그라미 */
	shape?: STATUS_DOT_SHAPE;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children" | "aria-label">;

/** 색만으로는 뜻을 모른다. 보이는 글이나 낭독기가 읽을 이름 가운데 하나를 꼭 준다. */
type StatusDotProps = StatusDotBaseProps &
	(
		| {
				/** 점 옆에 보이는 상태 이름 */
				children: StatusText;
				"aria-label"?: never;
		  }
		| {
				children?: never;
				/** 점만 둘 때 낭독기가 읽는 상태 이름 */
				"aria-label": string;
		  }
	);

const SHAPE_OF: Record<BADGE_COLOR, STATUS_DOT_SHAPE> = {
	default: "ring",
	primary: "dot",
	success: "dot",
	info: "dot",
	warn: "triangle",
	danger: "triangle",
};

const GLYPH: Record<STATUS_DOT_SHAPE, ReactNode> = {
	dot: <circle cx="5" cy="5" r="4" fill="currentColor" />,
	ring: <circle cx="5" cy="5" r="3.25" fill="none" stroke="currentColor" strokeWidth="1.5" />,
	triangle: (
		<path d="M5 1.4 9 8.4H1Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
	),
};

/** 상태를 나타내는 작은 점과 그 이름. */
const StatusDot = ({
	color = "default",
	shape = SHAPE_OF[color],
	className,
	children,
	"aria-label": label,
	...rest
}: StatusDotProps) => (
	<span
		{...rest}
		{...(label === undefined ? {} : { role: "img", "aria-label": label })}
		className={twMerge(statusDotCva(), className)}
	>
		<svg aria-hidden="true" viewBox="0 0 10 10" className={statusDotGlyphCva({ color })}>
			{GLYPH[shape]}
		</svg>
		{children === undefined ? null : <span className="ui:truncate">{children}</span>}
	</span>
);

export { StatusDot };
export type { STATUS_DOT_SHAPE, StatusDotProps };
