import { createElement, type HTMLAttributes, type ReactNode, type Ref } from "react";

import type { TEXT_ALIGN } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { type TEXT_COLOR, type TEXT_SIZE, type TEXT_WEIGHT, type TRUNCATE, textCva } from "./typography.styles.ts";

/**
 * 렌더 태그. `label` 은 일부러 빼 두었다 — `htmlFor` 배선이 필요하고, 라벨 크롬은
 * `components/form/Field` 소유라 Field 를 우회하는 길을 열지 않는다.
 */
type TEXT_ELEMENT = "span" | "p" | "div" | "strong" | "em" | "small";

type TextProps = {
	/** `as` 로 그린 요소 */
	ref?: Ref<HTMLElement>;

	/** 렌더 태그 (기본 `span`) */
	as?: TEXT_ELEMENT;

	/** 본문 크기 램프 — xs=12 · sm=14 · md=16 · lg=18 */
	size?: TEXT_SIZE;

	/** 글자색 — 무채색 3톤 + `inherit` + semantic 6색 */
	color?: TEXT_COLOR;

	/** 굵기. 생략하면 역할 토큰이 번들한 값(본문 400)이 그대로 산다 */
	weight?: TEXT_WEIGHT;

	/** 정렬. 생략하면 상속 */
	align?: TEXT_ALIGN;

	/** `true` = 1줄 말줄임 · 숫자 = 그 줄 수에서 자름 */
	truncate?: TRUNCATE;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

/**
 * 본문 텍스트 primitive.
 *
 * | `size` | 토큰                    | 기본 크기에서 |
 * | ------ | ----------------------- | ------------- |
 * | `xs`   | `--ui-text-sub`         | 12px          |
 * | `sm`   | `--ui-text-sub`         | 12px          |
 * | `md`   | `--ui-text`             | 14px          |
 * | `lg`   | `--ui-text-title`(400) | 16px          |
 *
 * 굵기는 정하지 않고 물려받는다. `as="strong"` 은 그대로 굵다.
 *
 * **`truncate` 는 폭 제약이 있어야 동작한다.** flex 자식이면 부모나 자신에게
 * `min-w-0` 이 필요하다(`className` 으로 준다).
 *
 * **색 표면 안에서는 `color="inherit"`.** `Alert`·`Toast`·`Badge` 처럼 부모가
 * 글자색을 정하는 자리에서 기본값을 그대로 두면 대비가 깨진다.
 *
 * `label`·`code` 역할은 이 컴포넌트로 도달할 수 없다 — 라벨은 `Button`·`Field` 가,
 * 코드는 `font-mono` 를 함께 요구하는 `Code`·`Kbd` 가 맡는다. 인라인 링크는 `Link`.
 */
const Text = ({
	as = "span",
	size = "md",
	color = "default",
	weight,
	align,
	truncate,
	className,
	children,
	...rest
}: TextProps) => {
	return createElement(
		as,
		{
			...rest,

			// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
			className: twMerge(textCva({ size, color, weight, align, truncate }), className),
		},
		children,
	);
};

export { Text };

export type { TextProps, TEXT_ELEMENT };
