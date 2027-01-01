import type { HTMLAttributes, ReactNode } from "react";

import { twMerge } from "../../tw.ts";
import { type BADGE_COLOR, badgeWrapperPositionCva, countCva, dotCva } from "./badge.styles.ts";
import { countText } from "./count-text.ts";

type BadgeWrapperProps = {
	/** 감쌀 대상 — 보통 IconButton·Avatar */
	children: ReactNode;

	/** 숫자 배지. dot 이 true 면 무시된다 */
	count?: number;

	/** count 가 이 값을 넘으면 "{max}+" 로 표시 */
	max?: number;

	/** 숫자 없이 점만 표시 */
	dot?: boolean;

	/** 배지 색 */
	color?: BADGE_COLOR;

	/** 배지 위치 */
	placement?: "top-end" | "top-start" | "bottom-end" | "bottom-start";

	/**
	 * 주면 배지 내용을 접근성 트리에 노출한다(role="status").
	 * 없으면 배지는 aria-hidden — 맥락 없는 숫자 텍스트가 AT 트리에 남지 않는다.
	 */
	label?: string;

	/** count 가 0 일 때도 표시할지 */
	showZero?: boolean;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children">;

/**
 * 아이콘·아바타 위에 겹치는 알림 배지.
 *
 * **배지 숫자·점은 기본으로 접근성 트리에서 감춘다.** 트리거(보통 IconButton)는
 * 항상 명시적 aria-label 을 가지므로 접근명은 그 값으로 확정되고 형제인 배지는
 * 이름 계산에 애초에 관여하지 않는다 — aria-hidden 이 막는 건 이름 오염이 아니라,
 * 가상 커서로 훑는 스크린리더 사용자가 트리거 다음에 맥락 없는 숫자 텍스트
 * ("3")를 그대로 만나는 AT 트리 노이즈다.
 *
 * 알림 내용을 읽혀야 하면 `label` 로 **완전한 문장**을 준다("읽지 않은 메일
 * 3개"). 라이브러리가 문구를 만들지 않는 이유는 "3개" 만으로는 무엇의 3개인지
 * 알 수 없기 때문이다.
 *
 * 나머지 props 는 래퍼 `<span>` 으로 흘린다(`id`·`data-*` 등) — 배지나 트리거가 아니라
 * 위치 기준(`relative`)이 되는 래퍼가 받는다.
 */
const BadgeWrapper = ({
	children,
	count,
	max,
	dot = false,
	color = "danger",
	placement = "top-end",
	label,
	showZero = false,
	className,
	...rest
}: BadgeWrapperProps) => {
	// 무엇을 그릴지 결정한다.
	const showDot = dot;
	const showCount = !dot && count !== undefined && (count !== 0 || showZero);
	const showBadge = showDot || showCount;

	return (
		<span {...rest} className={twMerge("ui:relative ui:inline-flex", className)}>
			{children}

			{showBadge ? (
				<span aria-hidden="true" className={badgeWrapperPositionCva({ placement })}>
					{showDot ? (
						<span className={dotCva({ color })} />
					) : count !== undefined ? (
						<span className={countCva({ color })}>{countText(count, max)}</span>
					) : null}
				</span>
			) : null}

			{/*
			 * label 을 준 경우에만 접근성 트리에 내용을 노출한다.
			 * 배지 자체(위)는 여전히 aria-hidden 이므로 맥락 없는 숫자 노이즈는 계속
			 * 감춰지고, 알림 내용만 별도 status 로 읽힌다.
			 */}
			{label !== undefined ? (
				<span role="status" className="ui:sr-only">
					{label}
				</span>
			) : null}
		</span>
	);
};

export { BadgeWrapper };

export type { BadgeWrapperProps };
