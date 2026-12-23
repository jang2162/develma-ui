import type { HTMLAttributes, ReactNode } from "react";

import { IconSizeContext } from "../../contexts.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	type EMPTY_STATE_SIZE,
	type EMPTY_STATE_VARIANT,
	EMPTY_STATE_ICON_SIZE,
	emptyStateActionsCva,
	emptyStateCva,
	emptyStateDescriptionCva,
	emptyStateIconCva,
	emptyStateTitleCva,
} from "./empty-state.styles.ts";

type EmptyStateProps = {
	/** 메시지 본체. **필수** — 메시지 없는 빈 상태는 존재 의미가 없다. heading 태그를 강제하지 않는다. */
	title: ReactNode;

	/** 설명 본문 — 선택. */
	children?: ReactNode;

	/**
	 * 선행 아이콘/일러스트 — 선택. 미지정이면 아무것도 렌더하지 않는다.
	 *
	 * `Alert` 과 달리 기본 글리프 매핑을 두지 않는다 — Alert 은 semantic color 가
	 * 의미를 정해 주지만(danger→error) 빈 상태에는 그런 축이 없고 적절한 글리프는
	 * 도메인마다 다르다(inbox·search_off·folder_open…). 틀린 기본값은 없는 것보다 나쁘다.
	 *
	 * 크기는 `size` 에서 자동 주입된다(`IconSizeContext`) — 호출자가 맞출 필요 없다.
	 * `Button` 과 같은 동작이라 슬롯 안 `Icon` 에 `size` 를 직접 줘도 **컨텍스트가 이긴다**
	 * (`Icon.tsx` 의 `useContext(IconSizeContext) ?? size`). 다른 크기가 필요하면
	 * `Icon` 대신 크기를 스스로 갖는 노드(`<img className="h-16">` 등)를 넘긴다.
	 */
	icon?: ReactNode;

	/** 액션 영역 — 선택. 버튼 1~2개. 좁은 폭에서 줄바꿈한다. */
	action?: ReactNode;

	/** 밀도 */
	size?: EMPTY_STATE_SIZE;

	/** 표면 강도 */
	variant?: EMPTY_STATE_VARIANT;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "title" | "className" | "children">;

/**
 * 빈 목록·무결과·초기 상태를 표시하는 중앙 정렬 블록.
 *
 * 슬롯을 컴포지션이 아니라 **prop** 으로 받는다(`Alert` 선례). `Card` 가 컴포지션을
 * 택한 이유는 순서 자유도였는데, 빈 상태는 아이콘→제목→설명→액션 순서가 불변이고
 * 1순위 소비가 `renderEmptyState={() => <EmptyState title="…" />}` 한 줄이다.
 *
 * 기본은 표면 없음(`variant="plain"`)이다 — `Table`/`Tree`/`Card` 안에 놓이는 소비가
 * 1순위라 기본에 테두리를 두면 이중 테두리가 된다. 독립 영역에는 `outlined` 를 준다.
 *
 * `role`/`aria-live` 를 자동으로 붙이지 않는다 — 정적 빈 상태가 마운트 때 발화되면
 * 소음이다. 동적("검색 결과 없음")이면 호출자가 `role="status"` 를 직접 넘긴다(rest 통과).
 */
const EmptyState = ({
	title,
	children,
	icon,
	action,
	size = "md",
	variant = "plain",
	className,
	...rest
}: EmptyStateProps) => {
	return (
		<div {...rest} className={twMerge(emptyStateCva({ size, variant }), className)}>
			{hasContent(icon) ? (
				// 컨텍스트를 컴포넌트 전체가 아니라 이 슬롯에만 건다 — children 안의 맨 Icon 까지
				// 리사이즈되면 안 된다(action 의 Button 은 자기 컨텍스트를 다시 제공하므로 무관하다).
				<IconSizeContext value={EMPTY_STATE_ICON_SIZE[size]}>
					<span aria-hidden="true" className={emptyStateIconCva()}>
						{icon}
					</span>
				</IconSizeContext>
			) : null}
			<div className={emptyStateTitleCva({ size })}>{title}</div>
			{hasContent(children) ? <div className={emptyStateDescriptionCva({ size })}>{children}</div> : null}
			{hasContent(action) ? <div className={emptyStateActionsCva()}>{action}</div> : null}
		</div>
	);
};

export { EmptyState };

export type { EmptyStateProps };
