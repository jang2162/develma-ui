import { type HTMLAttributes, type ReactNode, useContext, useState } from "react";

import type { DEFAULT_SIZE } from "../../constant.ts";
import { AvatarSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import { avatarCva } from "./avatar.styles.ts";
import { getInitials } from "./getInitials.ts";

type AvatarProps = {
	/** 이미지 URL */
	src?: string;

	/**
	 * 사람 이름. 세 가지로 쓰인다 — 이니셜 생성 · img alt · 접근명.
	 * 공백은 제거된다 — 공백 전용 이름은 이름이 없는 것과 같다.
	 */
	name?: string;

	/** 크기 — AvatarGroup 안에서는 그룹의 size 가 우선한다 */
	size?: "xs" | DEFAULT_SIZE;

	/** 모양 */
	shape?: "circle" | "rounded";

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children">;

/**
 * 사용자 아바타.
 *
 * 폴백 사슬: 이미지 → (로드 실패 시) 이니셜 → (이름 없으면) person 아이콘.
 *
 * 이니셜은 `role="img" aria-label={name}` 으로 감싼다 — 잘린 이니셜("한가")이
 * 그대로 읽히면 이름이 잘려 들리기 때문이다. 이름이 없으면 role 도 label 도
 * 주지 않아 순수 장식이 된다(아이콘은 라벨이 없으면 스스로 aria-hidden 을 단다).
 *
 * 이미지가 뜰 때는 래퍼에 role/aria-label 을 얹지 않는다 — `<img alt>` 자체가
 * 이미 접근명을 제공하므로, 래퍼까지 같은 이름으로 `role="img"` 를 달면
 * 접근성 트리에 이름이 같은 "img" 노드가 두 개 생겨 `getByRole` 류 쿼리가
 * 모호해진다.
 *
 * 나머지 props 는 루트 `<span>` 으로 흘린다(`id`·`data-*`·`aria-describedby`). `className` 은
 * 항상 우리가 이긴다. `role`·`aria-label` 은 **이름이 있을 때만** 우리가 이긴다 —
 * 접근명이 `name` 에서 파생되는 것이 이 컴포넌트의 계약이기 때문이다. 이름이 없으면
 * 우리에겐 줄 이름이 없으므로 호출자 값을 그대로 둔다(이미지 갈래와 동일).
 */
const Avatar = ({ src, name, size = "md", shape = "circle", className, ...rest }: AvatarProps) => {
	const contextSize = useContext(AvatarSizeContext);
	const resolvedSize = contextSize ?? size;

	// "실패했다"(boolean)가 아니라 "어떤 src 가 실패했는가"를 담는다 — src 가 바뀌는 그
	// 커밋에서 곧바로 다시 이미지를 시도하게 되어, effect 로 리셋할 때 생기던 한 프레임의
	// 폴백이 사라진다. 같은 URL 로 되돌리면 실패 상태가 유지되므로 무한 재시도도 없다.
	const [failedSrc, setFailedSrc] = useState<string | undefined>(undefined);

	// name 의 소비처가 셋(이니셜·img alt·래퍼 접근명)이라 각자 trim 하면 갈린다 —
	// 공백 전용 이름에서 이니셜은 없는데 래퍼만 aria-label=" " 를 다는 식이다.
	// 한 곳에서 trim 해 셋이 같은 값을 본다.
	const trimmedName = name?.trim();

	const initials = getInitials(trimmedName);
	const showImage = src !== undefined && failedSrc !== src;

	const containerClass = twMerge(avatarCva({ size: resolvedSize, shape }), className);

	let content: ReactNode;
	let wrapperA11y: { role?: "img"; "aria-label"?: string };
	if (showImage) {
		// <img alt> 가 이미 접근명을 제공하므로 래퍼에는 role/aria-label 을 얹지 않는다 —
		// 둘 다 붙이면 접근성 트리에 이름이 같은 "img" 노드가 두 개 생긴다.
		content = (
			<img
				src={src}
				alt={trimmedName ?? ""}
				onError={() => setFailedSrc(src)}
				className="ui:size-full ui:object-cover"
			/>
		);
		wrapperA11y = {};
	} else {
		// 이니셜은 role="img" + aria-label 로 감싼다 — 잘린 이니셜("한가")이 그대로 읽히면
		// 이름이 잘려 들리기 때문이다. 이름이 없으면 role 도 label 도 주지 않아 순수
		// 장식이 된다(아이콘은 라벨이 없으면 스스로 aria-hidden 을 단다).
		//
		// 이름이 없을 때 **키 자체를 만들지 않는** 것이 중요하다. 값이 undefined 인 키를 두면
		// 이 객체가 `{...rest}` 뒤에 스프레드되면서 호출자가 준 role/aria-label 을 undefined 로
		// 덮어 조용히 지운다(이미지 갈래는 `{}` 라 살아남아 세 갈래가 어긋나 있었다).
		// 회귀 가드: CallerA11yProps.
		content = initials ?? <SystemIcon name="user" size={resolvedSize === "xs" ? "xs" : "sm"} />;
		wrapperA11y = trimmedName ? { role: "img", "aria-label": trimmedName } : {};
	}

	return (
		<span {...rest} className={containerClass} {...wrapperA11y}>
			{content}
		</span>
	);
};

export { Avatar };

export type { AvatarProps };
