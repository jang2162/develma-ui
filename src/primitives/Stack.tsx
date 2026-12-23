import { cva } from "cva";
import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../tw.ts";
import { GAP_CLASS, type LAYOUT_TAG } from "./layout/layout.styles.ts";

type StackProps = {
	/** 태그. 요소 고유 속성이 없는 것만 받는다 — `layout/layout.styles.ts` 참조 */
	as?: LAYOUT_TAG;

	/** 주축 방향 */
	direction?: "column" | "row";

	/** 아이템 간격 (네임드 스케일) */
	gap?: "none" | "xs" | "sm" | "md" | "lg" | "xl";

	/** 교차축 정렬 */
	align?: "start" | "center" | "end" | "stretch";

	/** 주축 정렬 */
	justify?: "start" | "center" | "end" | "between" | "around";

	/** 줄바꿈 */
	wrap?: boolean;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const stackCva = cva({
	base: "ui:flex",

	variants: {
		direction: {
			column: "ui:flex-col",
			row: "ui:flex-row",
		},

		gap: GAP_CLASS,

		align: {
			start: "ui:items-start",
			center: "ui:items-center",
			end: "ui:items-end",
			stretch: "ui:items-stretch",
		},

		justify: {
			start: "ui:justify-start",
			center: "ui:justify-center",
			end: "ui:justify-end",
			between: "ui:justify-between",
			around: "ui:justify-around",
		},

		wrap: {
			true: "ui:flex-wrap",
			false: "",
		},
	},
});

/**
 * flex 레이아웃 컨테이너.
 *
 * `as` 는 **유니온으로 좁힌 다형**이다. 요소 고유 속성이 없는 태그만 받으므로 props 가
 * `HTMLAttributes<HTMLElement>` 하나로 고정되고, 제네릭 다형이 부르는 추론 비용·prop 충돌이
 * 생기지 않는다. `asChild`(`cloneElement` 경로)는 도입하지 않는다 — ref 전달과 className 병합을
 * 우리가 재구현해야 한다.
 *
 * 시맨틱이 필요한 목록형은 전용 컴포넌트(`List`·`Timeline`·`DescriptionList`·`Sidebar`)를 먼저
 * 보라 — 그쪽은 자기 태그와 role 을 소유한다. `as="ul"` 은 그런 계약 없이 태그만 바꾼다.
 *
 * **`ref` 는 받지 않는다** — 넘기면 컴파일 에러(TS2322)다. 위 `asChild` 문단이 말하는 "ref 전달"
 * 은 아직 어느 쪽으로도 풀리지 않았다. 이월 근거는 `layout/layout.styles.ts` 참조.
 */
const Stack = ({
	as: Tag = "div",
	direction = "column",
	gap = "md",
	align,
	justify,
	wrap = false,
	className,
	children,
	...rest
}: StackProps) => {
	return (
		<Tag className={twMerge(stackCva({ direction, gap, align, justify, wrap }), className)} {...rest}>
			{children}
		</Tag>
	);
};

export { Stack };

export type { StackProps };
