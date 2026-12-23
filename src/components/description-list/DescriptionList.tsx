import { createContext, type HTMLAttributes, type ReactNode, useContext } from "react";

import { twMerge } from "../../tw.ts";
import {
	type DESCRIPTION_LIST_LAYOUT,
	type DESCRIPTION_LIST_SIZE,
	descriptionListCva,
} from "./description-list.styles.ts";

type DescriptionListContextValue = {
	size: DESCRIPTION_LIST_SIZE;
	layout: DESCRIPTION_LIST_LAYOUT;
};

/**
 * 컨테이너가 소유한 밀도·배치를 행에 내린다. RAC 컬렉션이 아니라 children 이 그대로 렌더되므로
 * Context 가 항상 닿는다(`ListSizeContext`·`TimelineSizeContext` 와 같은 구조).
 *
 * `layout` 까지 내리는 이유: 행이 `grid-cols-subgrid` 를 쓸지 `grid-cols-1` 을 쓸지가 컨테이너의
 * 열 정의와 **짝**이어야 한다. 행이 스스로 정하면 두 값이 어긋나 열 정렬이 조용히 깨진다.
 */
const DescriptionListContext = createContext<DescriptionListContextValue>({ size: "md", layout: "horizontal" });

const useDescriptionListContext = () => useContext(DescriptionListContext);

type DescriptionListProps = {
	/** `DescriptionItem` 들 */
	children: ReactNode;

	/** 밀도 — 행 패딩·간격·타이포가 함께 움직인다 */
	size?: DESCRIPTION_LIST_SIZE;

	/** 쌍의 축 — `horizontal`(라벨 왼쪽, 기본) · `vertical`(라벨 위) */
	layout?: DESCRIPTION_LIST_LAYOUT;

	/** 항목 **사이** 구분선 */
	divider?: boolean;

	className?: string;
} & Omit<HTMLAttributes<HTMLDListElement>, "className" | "children">;

/**
 * 용어-설명 쌍의 목록 — 진짜 `<dl>/<dt>/<dd>` 다.
 *
 * 1순위 소비는 `Card` 안 상세 정보 패널(라벨:값 나열)이다. 그래서 **표면을 스스로 갖지 않는다** —
 * 있으면 이중 테두리가 된다.
 *
 * 가로 배치에서 라벨 열 폭은 **`<dl>` 이 소유**하고 각 행이 `grid-cols-subgrid` 로 물려받는다.
 * 라벨 길이가 제각각이어도 값 열이 한 줄로 서는 것이 가로 배치의 존재 이유다.
 *
 * **`emptyState` 슬롯을 두지 않는다.** `List` 는 컨테이너에 접근명(`aria-label`)이 붙어 있어 빈
 * 목록에서도 `<ul>` 을 유지해야 했지만 `<dl>` 에는 그 요구가 없다 — 항목이 0개면 호출자가 `<dl>`
 * 자체를 렌더하지 않는 것이 자연스럽다.
 *
 * @example
 * ```tsx
 * <Card><CardBody>
 *   <DescriptionList size="sm" divider>
 *     <DescriptionItem term="이름">홍길동</DescriptionItem>
 *     <DescriptionItem term="상태"><Badge color="success">활성</Badge></DescriptionItem>
 *   </DescriptionList>
 * </CardBody></Card>
 * ```
 */
const DescriptionList = ({
	children,
	size = "md",
	layout = "horizontal",
	divider = false,
	className,
	...rest
}: DescriptionListProps) => {
	return (
		<DescriptionListContext value={{ size, layout }}>
			<dl {...rest} className={twMerge(descriptionListCva({ layout, divider }), className)}>
				{children}
			</dl>
		</DescriptionListContext>
	);
};

export { DescriptionList, DescriptionListContext, useDescriptionListContext };

export type { DescriptionListContextValue, DescriptionListProps };
