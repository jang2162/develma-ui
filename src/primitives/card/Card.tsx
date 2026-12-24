import type { HTMLAttributes, ImgHTMLAttributes, ReactNode, Ref } from "react";

import { useUnblockedStyle } from "../../blocked-style.tsx";
import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { twMerge } from "../../tw.ts";
import {
	type CARD_VARIANT,
	cardBodyCva,
	cardCva,
	cardFooterCva,
	cardHeaderCva,
	cardLinkCva,
	cardMediaCva,
} from "./card.styles.ts";

type CardProps = {
	/** 표면 강도 */
	variant?: CARD_VARIANT;

	/** 주면 카드 전체가 링크다. 안에 단추나 다른 링크를 넣지 않는다 */
	href?: string;

	/** `href` 를 준 카드의 `target` */
	target?: string;

	/** 바깥 요소. `href` 를 주면 `<a>` 다 */
	ref?: Ref<HTMLElement>;

	/** CardHeader / CardMedia / CardBody / CardFooter */
	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * 콘텐츠를 담는 표면 컨테이너.
 *
 * 슬롯을 prop 이 아니라 **컴포지션**으로 받는다. Dialog 는 title 을 prop 으로
 * 두지만(aria-labelledby 자동 배선이 필요했다) 카드에는 그런 배선 요구가 없고,
 * 미디어 위치·본문 여러 덩어리 같은 순서 자유도가 실사용에서 곧바로 필요하다.
 *
 * `href` 를 주면 카드 전체가 링크가 된다. 그 밖에는 눌리지 않는다. 카드에 `onClick` 을 달면
 * 안의 단추와 겹쳐 낭독기가 둘을 구별하지 못한다.
 *
 * role 을 주지 않는다. article/listitem 이 필요하면 호출자가 role 을 넘긴다.
 */
const Card = ({ variant = "outlined", href, target, ref, children, className, ...rest }: CardProps) => {
	if (href !== undefined) {
		return (
			<HeadlessLink
				{...(rest as HTMLAttributes<HTMLElement> as HTMLAttributes<HTMLAnchorElement>)}
				ref={ref as Ref<HTMLAnchorElement>}
				href={href}
				target={target}
				className={twMerge(cardCva({ variant }), cardLinkCva(), className)}
			>
				{children}
			</HeadlessLink>
		);
	}

	return (
		<div {...rest} ref={ref as Ref<HTMLDivElement>} className={twMerge(cardCva({ variant }), className)}>
			{children}
		</div>
	);
};

type CardSlotProps = {
	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/** 제목 영역. 헤딩 태그를 강제하지 않는다 — 문서 계층은 호출자만 안다. */
const CardHeader = ({ children, className, ...rest }: CardSlotProps) => {
	return (
		<div {...rest} data-card-slot className={twMerge(cardHeaderCva(), className)}>
			{children}
		</div>
	);
};

/** 본문 영역. grow 로 남는 높이를 먹어 푸터를 바닥에 붙인다. */
const CardBody = ({ children, className, ...rest }: CardSlotProps) => {
	return (
		<div {...rest} data-card-slot className={twMerge(cardBodyCva(), className)}>
			{children}
		</div>
	);
};

/** 액션 영역. 우측 정렬. */
const CardFooter = ({ children, className, ...rest }: CardSlotProps) => {
	return (
		<div {...rest} data-card-slot className={twMerge(cardFooterCva(), className)}>
			{children}
		</div>
	);
};

type CardMediaProps = {
	/** 이미지 URL */
	src: string;

	/**
	 * 대체 텍스트. **필수다** — 선택으로 두면 대부분 생략되어 접근명 없는 이미지가
	 * 남는다. 장식임을 밝히려면 빈 문자열을 명시적으로 준다(alt="").
	 */
	alt: string;

	/** 종횡비 — CSS aspect-ratio 문자열 */
	ratio?: string;

	className?: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "className" | "src" | "alt">;

/**
 * 카드 상단(또는 임의 위치) 이미지.
 *
 * 패딩이 없어 카드 가장자리까지 찬다 — Card 가 padding prop 을 갖지 않고 슬롯이
 * 패딩을 소유하는 이유가 이것이다. 둥근 모서리 클리핑은 Card 의 overflow-hidden 이 한다.
 *
 * ratio 는 cva variant 가 아니라 인라인 style 이다. 임의 비율을 variant 로는 담을 수 없고,
 * 색·간격이 아니라 레이아웃 수치라 "토큰 우선" 원칙 대상이 아니다.
 *
 * 이미지가 아닌 자식(비디오·iframe·차트·플레이스홀더)에는 이것 말고 AspectRatio 를 쓴다.
 * 둘이 푸는 문제가 다르다 — 여기는 <img> 자신에 비율을 걸고 w-full object-cover 로 이미지가
 * 상자를 밀어내지 못하게 한다(이미지에 대해서는 이미 풀린 문제다). AspectRatio 는 그 해법이 없는
 * 임의 자식을 위해 <div> 상자에 overflow-hidden 으로 밀림을 막는다. 그래서 이쪽에는 children 이
 * 없다 — 임의 자식이 필요해지면 만들 것은 CardMedia 의 children 이 아니라 AspectRatio 조합이다.
 *
 * 반대로 CardMedia 를 AspectRatio 위에 다시 세우지도 않는다. 공유되는 실체는 인라인 스타일 한
 * 줄뿐인데 래퍼 <div> 가 하나 더 생기고, 그러면 둥근 모서리 클리핑 경로(Card 의 overflow-hidden)
 * 사이에 요소가 끼어든다.
 */
const CardMedia = ({ src, alt, ratio = "16 / 9", className, style, ...rest }: CardMediaProps) => {
	// 타입에는 없지만 `ref` 를 넘기던 앱이 있다. 안에서 쓰는 것에 덮이지 않게 합친다.
	const live = useUnblockedStyle({ aspectRatio: ratio, ...style }, (rest as { ref?: Ref<HTMLElement> }).ref);
	return <img {...rest} src={src} alt={alt} {...live} className={twMerge(cardMediaCva(), className)} />;
};

export { Card, CardBody, CardFooter, CardHeader, CardMedia };

export type { CardMediaProps, CardProps, CardSlotProps };
