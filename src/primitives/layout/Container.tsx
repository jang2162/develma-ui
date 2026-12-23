import { cva } from "cva";
import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import { type LAYOUT_TAG, PADDING_X_CLASS, type SPACING } from "./layout.styles.ts";

type ContainerProps = {
	/** 태그. 요소 고유 속성이 없는 것만 받는다 — `layout.styles.ts` 참조 */
	as?: LAYOUT_TAG;

	/** 콘텐츠 최대폭. `theme-names.css` 의 `--container-content-*` 를 소비한다 */
	size?: "sm" | "md" | "lg" | "full";

	/** 좌우 여백 (네임드 스케일). 위아래는 만들지 않는다 */
	gutter?: SPACING;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

const containerCva = cva({
	base: "ui:mx-auto ui:w-full",

	variants: {
		size: {
			sm: "ui:max-w-content-sm",
			md: "ui:max-w-content-md",
			lg: "ui:max-w-content-lg",
			full: "ui:max-w-none",
		},

		gutter: PADDING_X_CLASS,
	},

	defaultVariants: { size: "md", gutter: "md" },
});

/**
 * 페이지 콘텐츠 셸 — 최대폭을 제한하고 가운데로 모은다.
 *
 * **토큰이 먼저, 컴포넌트가 나중이다.** 폭은 `theme-names.css` 의 `--container-content-{sm,md,lg}` 가
 * 소유하고 이 컴포넌트는 그것을 소비만 한다. 같은 토큰을 호출자가 `max-w-content-md` 유틸리티로
 * 직접 쓸 수도 있다 — 컴포넌트 없이도 성립하는 것이 "토큰이 먼저"의 뜻이다.
 *
 * **`gutter` 가 최대폭과 한 몸인 이유** — 최대폭만 있는 셸은 뷰포트가 그보다 좁을 때 콘텐츠가
 * 화면 가장자리에 붙는다. 호출자에게 미루면 셸마다 다시 정하게 되므로 여기서 함께 소유한다.
 * 위아래 여백은 만들지 않는다 — 세로 리듬은 페이지마다 다르다.
 *
 * `max-w-content-*` 는 tailwind-merge 가 모르는 커스텀 네임스페이스라 `tw.ts` 의 `max-w`
 * 충돌군에 등록해 두었다. 등록이 없으면 호출자의 `className="max-w-sm"` 이 우리를 이기지 못한다.
 * 회귀 가드: `Container.stories` 의 `MaxWidthOverride`.
 *
 * **`ref` 는 받지 않는다** — 넘기면 컴파일 에러(TS2322)다. 이월 근거는 `layout.styles.ts` 참조.
 */
const Container = ({ as: Tag = "div", size, gutter, className, children, ...rest }: ContainerProps) => {
	return (
		<Tag className={twMerge(containerCva({ size, gutter }), className)} {...rest}>
			{children}
		</Tag>
	);
};

export { Container };

export type { ContainerProps };
