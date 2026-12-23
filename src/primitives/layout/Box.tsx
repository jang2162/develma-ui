import { cva } from "cva";
import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import { type LAYOUT_TAG, PADDING_CLASS, type SPACING } from "./layout.styles.ts";

/** 반경 램프. Tailwind v4 기본 `--radius-*` 를 그대로 쓰고 **선택지만** 좁힌다. */
const BOX_RADIUS_KEYS = ["none", "sm", "md", "lg", "full"] as const;

type BOX_RADIUS = (typeof BOX_RADIUS_KEYS)[number];

type BoxProps = {
	/** 태그. 요소 고유 속성이 없는 것만 받는다 — `layout.styles.ts` 참조 */
	as?: LAYOUT_TAG;

	/** 사방 안쪽 여백 (네임드 스케일). 기본값 없음 */
	padding?: SPACING;

	/** 모서리 반경. 기본값 없음 */
	radius?: BOX_RADIUS;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const boxCva = cva({
	variants: {
		padding: PADDING_CLASS,

		radius: {
			none: "ui:rounded-none",
			sm: "ui:rounded-sm",
			md: "ui:rounded-md",
			lg: "ui:rounded-lg",
			full: "ui:rounded-full",
		},
	},
});

/**
 * 시각적 의견이 없는 상자. **기하는 강제하고 색은 강제하지 않는다.**
 *
 * **강제하는 것** — 간격 램프(`padding`, `Stack.gap` 과 같은 6단계) · 반경 램프(`radius`) ·
 * 태그 유니온(`as`) · `className` 이 우리를 이긴다는 계약.
 *
 * **강제하지 않는 것** — 배경·테두리·그림자·글자색. `SURFACE_BASE` 를 흡수하지 않는다.
 * 표면이 붙는 순간 이것은 범용 상자가 아니라 **특정 조합**이고, 그 조합에 이름이 필요해지면
 * 만들 것은 `Box` 의 prop 이 아니라 `Panel` 같은 **이름 있는 컴포넌트**다. 회귀 가드:
 * `Box.stories` 의 `NoSurface`.
 *
 * 너비·높이·마진·반응형도 받지 않는다. `sm:p-6`·`hover:*`·임의값은 `className` 이 그대로 하고
 * (`twMerge(ours, className)` 라 호출자가 이긴다), prop 으로 옮기면 **표현력만 잃는다.**
 *
 * `padding`·`radius` 에 기본값을 두지 않는 이유 — `p-0`·`rounded-none` 의 계산값은 클래스가
 * 하나도 없는 `<div>` 와 같아서, 기본값으로 방출하면 그것을 재는 가드가 **원리적으로 장식**이 된다.
 * 무 prop `<Box>` 는 클래스를 하나도 방출하지 않는 `<div>` 다.
 *
 * **`ref` 는 받지 않는다** — 넘기면 컴파일 에러(TS2322)다. 이월 근거는 `layout.styles.ts` 참조.
 */
const Box = ({ as: Tag = "div", padding, radius, className, children, ...rest }: BoxProps) => {
	return (
		<Tag className={twMerge(boxCva({ padding, radius }), className)} {...rest}>
			{children}
		</Tag>
	);
};

export { Box, BOX_RADIUS_KEYS };

export type { BOX_RADIUS, BoxProps };
