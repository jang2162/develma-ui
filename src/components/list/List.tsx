import { Children, createContext, type HTMLAttributes, type ReactNode, useContext } from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { listCva, listEmptyCva } from "./list.styles.ts";
import { ListWrapContext } from "./wrap-context.ts";

/**
 * 컨테이너가 소유한 밀도를 행에 내린다. RAC 컬렉션이 아니라 children 이 그대로
 * 렌더되므로 Context 가 항상 닿는다(`Tabs` 가 겪은 숨은 트리 문제가 없다).
 */
const ListSizeContext = createContext<CONTROL_SIZE>("md");

const useListSize = () => useContext(ListSizeContext);

type ListProps = {
	/** `ListItem` 들 */
	children: ReactNode;

	/** 순서가 뜻인 목록이면 `ol`. 번호는 그리지 않으므로 필요하면 `title` 에 적는다. */
	as?: "ul" | "ol";

	/** 줄 높이. 실제 값은 크기 3단계가 정한다. */
	size?: CONTROL_SIZE;

	/** 항목 **사이** 구분선 */
	divider?: boolean;

	/**
	 * 긴 제목과 설명을 줄이지(…) 않고 줄바꿈한다. 자리가 좁으면 `action` 이 제목 아래로 내려간다.
	 *
	 * 이름을 끝까지 봐야 하거나 단추가 여럿인 목록에 쓴다. 훑어보는 목록은 줄 높이가 고른 기본값이 낫다.
	 */
	wrap?: boolean;

	/**
	 * 줄의 좌우 여백만큼 밖으로 넓혀, 줄의 글을 `Card` 나 `Dialog` 의 글과 나란히 맞춘다. 올린 줄의 바탕은 그 바깥까지 칠해진다.
	 *
	 * 좌우에 여백이 있는 자리에서만 쓴다. 없으면 넘친다.
	 */
	flush?: boolean;

	/**
	 * 항목이 하나도 없을 때 대신 렌더할 노드 — 기존 `EmptyState` 를 넣는 자리다.
	 *
	 * 기본 문구를 정해 두지 않는다. 적절한 빈 상태 문구·아이콘은 도메인마다 다르고,
	 * 틀린 기본값은 없는 것보다 나쁘다(`EmptyState` 자신의 원칙).
	 */
	emptyState?: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

/**
 * 콘텐츠형 목록 — 선행 슬롯 + 제목/설명 + 후행 액션으로 이루어진 행을 세로로 쌓는다.
 *
 * **RAC 를 쓰지 않는다.** 선택·키보드 로빙이 필요한 목록은 `Table`(열 있는 데이터)·
 * `Tree`(계층)가 소유한다. 이 컴포넌트는 그 둘이 못 하는 자리를 맡는다 — 시맨틱
 * `<ul>/<li>`, 진짜 `<a>` 링크(RAC `GridList` 의 `href` 는 `data-href` 인 `<div>` 다,
 * 실측), 정적 행은 탭 스톱이 아님.
 *
 * `role="list"` 를 명시하는 이유: `list-style: none` 이 붙으면 WebKit 이 목록 시맨틱을
 * 떨어뜨린다(항목 수를 못 읽는다). 명시 role 은 그 동작을 되돌린다.
 *
 * @example
 * ```tsx
 * <List aria-label="알림" size="md">
 *   <ListItem icon={<Icon><MySvg /></Icon>} title="배포 완료" href="/deploys/1">2분 전</ListItem>
 * </List>
 * ```
 */
const List = ({
	children,
	as: Tag = "ul",
	size = "md",
	divider = false,
	wrap = false,
	flush = false,
	emptyState,
	className,
	...rest
}: ListProps) => {
	// `Children.toArray` 는 null·undefined·boolean 을 걸러낸다 — `{cond && <ListItem/>}` 나
	// 빈 배열 map 결과가 그대로 "비었음" 으로 판정된다.
	const isEmpty = Children.toArray(children).length === 0;

	return (
		<ListSizeContext value={size}>
			<ListWrapContext value={wrap}>
				<Tag role="list" {...rest} className={twMerge(listCva({ divider, flush }), className)}>
					{isEmpty ? (
						// 빈 상태도 `<li>` 안에 담는다 — `<ul>` 의 콘텐츠 모델은 `<li>` 만 허용한다.
						// 대가는 "목록, 항목 1개" 로 불리는 것이고, 대안(<ul> 밖 형제)은 접근명이
						// 붙은 목록 자체를 잃는다.
						hasContent(emptyState) ? (
							<li data-list-empty className={listEmptyCva()}>
								{emptyState}
							</li>
						) : null
					) : (
						children
					)}
				</Tag>
			</ListWrapContext>
		</ListSizeContext>
	);
};

export { List, ListSizeContext, useListSize };

export type { ListProps };
