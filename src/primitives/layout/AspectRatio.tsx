import type { CSSProperties, HTMLAttributes, ReactNode } from "react";

import { StyledDiv } from "../../blocked-style.tsx";
import { twMerge } from "../../tw.ts";

type AspectRatioProps = {
	/**
	 * CSS `aspect-ratio` 값 (예: `"16 / 9"`).
	 *
	 * **기본값을 두지 않는다.** `CardMedia` 가 이미 `"16 / 9"` 를 기본값으로 갖고 있어서,
	 * 여기에도 두면 같은 뜻의 기본값이 둘이 되고 따로 드리프트한다. 공유할 값이 없으면
	 * 어긋날 것도 없다.
	 */
	ratio: string;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * 임의 자식을 담는 비율 상자.
 *
 * **`overflow-hidden` 이 이 컴포넌트의 실체다.** `aspect-ratio` 만 걸어 둔 상자는 고유 크기를
 * 가진 자식에게 **밀려난다** — 폭 160px 상자에 160px 높이 자식을 넣으면 160×160 이 되어 비율이
 * 깨진다(실측). `overflow-hidden` 이 그것을 막는다. Tailwind `aspect-*` 한 줄보다 나은 지점이
 * 정확히 여기다. 회귀 가드: `AspectRatio.stories` 의 `RatioHolds`.
 *
 * **`CardMedia` 와 중복이 아니다.** 저쪽은 `<img>` **자신**에 비율을 걸고 `w-full object-cover`
 * 로 이미지가 상자를 밀어내지 않게 한다 — 이미지에 대해서는 이미 풀린 문제다. 이 컴포넌트는
 * 비디오·iframe·차트·플레이스홀더처럼 그 해법이 없는 자식을 위한 것이다. `CardMedia` 를 이
 * 컴포넌트 위에 다시 세우지 않는 이유는 래퍼 `<div>` 가 하나 더 생기기 때문이다(공유되는 것은
 * 인라인 스타일 한 줄뿐이라 추출이 손해다).
 *
 * **자식을 채우지는 않는다.** 자식이 상자를 채우게 하려면 호출자가 `className="*:size-full"`
 * 이나 자식 쪽 `size-full object-cover` 를 쓴다 — 다자식·오버레이 조합을 막지 않기 위해서다.
 *
 * `as` 를 받지 않는다. 이것은 콘텐츠 **영역**이 아니라 **모양**이다 — `<figure>` 가 필요하면
 * 호출자가 감싼다(그 `<figure>` 는 의미가 있으므로 "의미 없는 래퍼"가 아니다).
 */
const AspectRatio = ({ ratio, className, style, children, ...rest }: AspectRatioProps) => {
	const ratioStyle: CSSProperties = { aspectRatio: ratio, ...style };

	return (
		<StyledDiv className={twMerge("ui:overflow-hidden", className)} style={ratioStyle} {...rest}>
			{children}
		</StyledDiv>
	);
};

export { AspectRatio };

export type { AspectRatioProps };
