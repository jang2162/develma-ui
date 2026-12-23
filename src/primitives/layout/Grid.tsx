import { cva } from "cva";
import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import { GAP_CLASS, type LAYOUT_TAG, type SPACING } from "./layout.styles.ts";

type GridProps = {
	/** 태그. 요소 고유 속성이 없는 것만 받는다 — `layout.styles.ts` 참조 */
	as?: LAYOUT_TAG;

	/** 열 수 */
	cols?: 1 | 2 | 3 | 4 | 5 | 6;

	/**
	 * 칸의 최소 폭. 주면 `cols` 대신 들어가는 만큼 칸을 놓고, 좁아지면 칸 수가 준다. 200px · 260px · 320px.
	 *
	 * 화면 폭이 아니라 놓인 자리의 폭을 따른다.
	 */
	minColWidth?: "sm" | "md" | "lg";

	/** 아이템 간격 (네임드 스케일) */
	gap?: SPACING;

	/** 교차축 정렬 — `align-items` */
	align?: "start" | "center" | "end" | "stretch";

	/**
	 * 셀 안 가로 정렬 — **`justify-items`** 다(`justify-content` 가 아니다).
	 *
	 * 그리드에서 `justify-content` 는 트랙이 컨테이너를 다 채우지 않을 때만 보이는 드문 축이라,
	 * `1fr` 트랙을 쓰는 이 컴포넌트에서는 사실상 아무 일도 하지 않는다. 실제로 쓰는 축은
	 * 셀 안 정렬이다. `Stack.justify`(주축 정렬 = `justify-content`)와 이름이 같고 의미가
	 * 다른 것은 그 때문이다.
	 */
	justify?: "start" | "center" | "end" | "stretch";

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const gridCva = cva({
	base: "ui:grid",

	variants: {
		cols: {
			1: "ui:grid-cols-1",
			2: "ui:grid-cols-2",
			3: "ui:grid-cols-3",
			4: "ui:grid-cols-4",
			5: "ui:grid-cols-5",
			6: "ui:grid-cols-6",
		},

		// 자리가 최소 폭보다 좁으면 한 칸이 자리만큼 준다. 안 그러면 넘친다.
		minColWidth: {
			sm: "ui:grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))]",
			md: "ui:grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))]",
			lg: "ui:grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))]",
		},

		gap: GAP_CLASS,

		align: {
			start: "ui:items-start",
			center: "ui:items-center",
			end: "ui:items-end",
			stretch: "ui:items-stretch",
		},

		justify: {
			start: "ui:justify-items-start",
			center: "ui:justify-items-center",
			end: "ui:justify-items-end",
			stretch: "ui:justify-items-stretch",
		},
	},

	defaultVariants: { gap: "md" },
});

/**
 * 동일 폭 열을 가진 grid 컨테이너.
 *
 * **`cols` 는 흔한 경우의 축약이지 표현력의 상한이 아니다.** `twMerge(ours, className)` 라
 * 호출자가 언제든 이긴다 — 임의 트랙(`className="grid-cols-[16rem_1fr]"`)은 충돌이므로
 * 우리를 덮고, 반응형(`className="md:grid-cols-3"`)은 변형 접두사가 달라 충돌이 아니라서
 * 둘 다 살아남는다. 회귀 가드: `Grid.stories` 의 `ClassNameExpressiveness`.
 *
 * `subgrid` 처럼 정체성이 되는 트랙은 `cols` 로 표현하지 않는다 — `DescriptionList` 처럼
 * 자기 트랙을 소유하는 컴포넌트의 일이다.
 *
 * **`ref` 는 받지 않는다** — 넘기면 컴파일 에러(TS2322)다. 이월 근거는 `layout.styles.ts` 참조.
 */
const Grid = ({
	as: Tag = "div",
	cols = 1,
	minColWidth,
	gap,
	align,
	justify,
	className,
	children,
	...rest
}: GridProps) => {
	return (
		<Tag
			className={twMerge(
				gridCva({ cols: minColWidth === undefined ? cols : undefined, minColWidth, gap, align, justify }),
				className,
			)}
			{...rest}
		>
			{children}
		</Tag>
	);
};

export { Grid };

export type { GridProps };
