import { cva } from "cva";
import type { CSSProperties, HTMLAttributes } from "react";

import { StyledDiv } from "../blocked-style.tsx";
import { twMerge } from "../tw.ts";

type SkeletonProps = {
	/** 형태 프리셋 */
	shape?: "text" | "circle" | "rect";

	/** 줄 수 — `shape="text"` 에서만 유효하다 */
	lines?: number;

	/**
	 * 임의 치수.
	 *
	 * Tailwind 임의값 클래스(`w-[123px]`)는 빌드 타임에 스캔되므로 런타임 값에
	 * 쓸 수 없다. 인라인 style 로 통과시킨다.
	 */
	width?: string | number;
	height?: string | number;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children" | "width" | "height">;

const skeletonCva = cva({
	base: "ui:bg-track ui:animate-skeleton",

	variants: {
		shape: {
			text: "ui:h-[1em] ui:rounded",
			circle: "ui:aspect-square ui:rounded-full",
			rect: "ui:rounded",
		},
	},

	defaultVariants: { shape: "text" },
});

/**
 * 콘텐츠 자리표시자.
 *
 * **항상 `aria-hidden="true"` 다.** 스켈레톤은 콘텐츠가 아니라 형태뿐인
 * placeholder 이고, 목록에 여러 개를 렌더하면 `role="status"` 는 그 수만큼 발화한다.
 * **로딩 상태 고지는 호출자의 책임이다** — 스켈레톤을 렌더하는 컨테이너에
 * `aria-busy="true"` 를 건다.
 *
 * ```tsx
 * <div aria-busy={isLoading}>{isLoading ? <Skeleton lines={3} /> : <Article />}</div>
 * ```
 *
 * `shape="circle"` 은 `aspect-square` 라 `width` 를 함께 준다.
 *
 * 애니메이션은 `--animate-skeleton` 토큰을 경유한다 — Tailwind 기본 `animate-pulse`
 * 를 쓰면 우리 reduced-motion 블록 밖이라 미디어쿼리를 무시한다. 스켈레톤은
 * **장식 모션**이므로 reduced-motion 에서는 완전히 꺼진다(정지한 회색 블록도
 * "아직 콘텐츠가 아님"을 충분히 전달한다).
 */
const Skeleton = ({ shape = "text", lines = 1, width, height, className, style, ...rest }: SkeletonProps) => {
	// 호출자 style 위에 width/height 를 얹는다 — 전용 prop 이 우선하되 나머지(margin 등)는 보존한다.
	// style 을 rest 에서 빼지 않으면 아래 style={...} 가 {...rest} 를 last-prop-wins 로 통째로 덮어 호출자 style 이 사라진다.
	const mergedStyle: CSSProperties = { ...style };
	if (width !== undefined) mergedStyle.width = width;
	if (height !== undefined) mergedStyle.height = height;

	if (shape === "text" && lines > 1) {
		return (
			<StyledDiv
				{...rest}
				aria-hidden="true"
				className={twMerge("ui:flex ui:flex-col ui:gap-2", className)}
				style={mergedStyle}
			>
				{Array.from({ length: lines }, (_, index) => (
					<div
						// 줄은 동질적이고 순서가 바뀌지 않으므로 index key 가 정확하다
						key={`line-${index}`}
						className={twMerge(
							skeletonCva({ shape: "text" }),
							// 마지막 줄만 짧게 — 이것이 회색 블록을 '텍스트'로 읽히게 하는 관례다
							index === lines - 1 ? "ui:w-3/5" : "ui:w-full",
						)}
					/>
				))}
			</StyledDiv>
		);
	}

	return (
		<StyledDiv
			{...rest}
			aria-hidden="true"
			className={twMerge(skeletonCva({ shape }), className)}
			style={mergedStyle}
		/>
	);
};

export { Skeleton };

export type { SkeletonProps };
