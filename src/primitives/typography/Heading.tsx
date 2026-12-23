import { createElement, type HTMLAttributes, type ReactNode, type Ref } from "react";

import type { TEXT_ALIGN } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import {
	HEADING_LEVEL_SIZE,
	type HEADING_LEVEL,
	type HEADING_SIZE,
	headingCva,
	type TEXT_COLOR,
	type TEXT_WEIGHT,
	type TRUNCATE,
} from "./typography.styles.ts";

type HeadingProps = {
	/** 제목 요소. 화면을 바꾼 뒤 `tabIndex={-1}` 과 함께 `focus()` 를 부를 때 쓴다. */
	ref?: Ref<HTMLHeadingElement>;

	/**
	 * 문서 구조상의 제목 레벨 → `h1`~`h6` 태그.
	 *
	 * **필수다.** 기본값을 주면 "전부 h2 인 문서"가 조용히 만들어진다 — 제목 계층은
	 * 호출자가 매번 의식해야 하는 값이다(WCAG 1.3.1).
	 */
	level: HEADING_LEVEL;

	/** 시각 크기. 생략하면 `level` 에 맞는 크기가 따라온다 */
	size?: HEADING_SIZE;

	/** 글자색 — 무채색 3톤 + `inherit` + semantic 6색 */
	color?: TEXT_COLOR;

	/** 굵기. 생략하면 역할 토큰이 번들한 값(제목 600~700)이 그대로 산다 */
	weight?: TEXT_WEIGHT;

	/** 정렬. 생략하면 상속 */
	align?: TEXT_ALIGN;

	/** `true` = 1줄 말줄임 · 숫자 = 그 줄 수에서 자름 */
	truncate?: TRUNCATE;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLHeadingElement>, "className" | "children">;

/**
 * 제목 primitive.
 *
 * **`level`(시맨틱)과 `size`(시각)는 독립이다.** 카드 안의 페이지 제목은 `h1` 이면서
 * 작아야 하고, 랜딩 히어로는 `h4` 이면서 클 수 있다. 둘을 묶으면 결국 `className` 으로
 * 크기를 덮게 되어 토큰 규율이 깨진다.
 *
 * | `level` | 생략 시 `size` | `size`          | 토큰                | 기본 크기에서 |
 * | ------- | -------------- | --------------- | ------------------- | ------------- |
 * | 1       | `lg`           | `display`, `lg` | `--ui-text-display` | 28px          |
 * | 2       | `md`           | `md`, `sm`      | `--ui-text-heading` | 20px          |
 * | 3       | `sm`           |                 |                     |               |
 * | 4·5·6   | `title`        | `title`         | `--ui-text-title`   | 16px          |
 *
 * 화면을 바꾼 뒤 `tabIndex={-1}` 인 제목으로 포커스를 옮길 수 있다. 누르는 것이 아니라서 포커스 링을 그리지 않는다.
 *
 * 굵기는 모두 600 이다. 색 표면 안에 놓을 때는 `color="inherit"`.
 */
const Heading = ({
	level,
	size,
	color = "default",
	weight,
	align,
	truncate,
	className,
	children,
	...rest
}: HeadingProps) => {
	return createElement(
		`h${level}`,
		{
			...rest,

			// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
			className: twMerge(
				headingCva({ size: size ?? HEADING_LEVEL_SIZE[level], color, weight, align, truncate }),
				rest.tabIndex === -1 && "ui:outline-none",
				className,
			),
		},
		children,
	);
};

export { Heading };

export type { HeadingProps };
