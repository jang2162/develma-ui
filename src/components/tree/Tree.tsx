import { createContext, type ReactNode, useContext } from "react";
import { Tree as AriaTree, type TreeProps as AriaTreeProps, type SelectionMode } from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { useTabWatch } from "../../landed-focus.tsx";
import { afterLeavingField } from "../../leave-field.ts";
import { twMerge } from "../../tw.ts";
import { treeCva, treeEmptyCva } from "./tree.styles.ts";

type TreeStyleValue = {
	size: CONTROL_SIZE;
	showCheckbox: boolean;
	selectionMode: SelectionMode | undefined;
};

/**
 * 컨테이너가 소유한 스타일 축을 행에 내린다.
 *
 * RAC collection 이 children 을 숨은 트리에서 렌더하는 탓에 Context 가 최종 렌더에 닿지 않는
 * 경우가 있지만(`Tabs` 가 그래서 `cloneElement` 로 갔다), `Tree` 는 **닿는다**(실측). 그래서
 * `cloneElement` 나 `React.Children` 순회 없이 Context 만으로 끝난다.
 */
const TreeStyleContext = createContext<TreeStyleValue>({
	size: "md",
	showCheckbox: false,
	selectionMode: undefined,
});

const useTreeStyle = () => useContext(TreeStyleContext);

/**
 * 동적 컬렉션의 렌더 함수.
 *
 * `TreeItem` 이 `childItems` 를 전개할 때 이 함수를 재사용한다 — 소비자가 재귀 함수를 밖에
 * 선언해 `<Collection>` 에 직접 넘길 필요가 없다. 위 스타일 Context 와 같은 이유로 최종
 * 렌더까지 값이 닿는다(실측).
 */
// 항목 타입은 `Tree` 의 제네릭 `T` 지만 Context 는 제네릭을 가질 수 없다. 컬렉션 항목의
// 상한인 `object` 로 고정하고, `Tree` 가 값을 넣을 때 한 번만 캐스팅한다.
const TreeRenderContext = createContext<((item: object) => ReactNode) | null>(null);

const useTreeRender = () => useContext(TreeRenderContext);

/**
 * 접근명은 둘 중 하나가 **반드시** 있어야 한다 — 무명 treegrid 를 컴파일 단계에서 막는다.
 * (`IconButton` 의 `label` 필수, `ToggleButton` 의 판별 유니온과 같은 기법)
 */
type TreeA11yProps =
	| { "aria-label": string; "aria-labelledby"?: never }
	| { "aria-label"?: never; "aria-labelledby": string };

type TreeOwnProps<T extends object> = {
	/** 정적 중첩이면 `TreeItem` 들, 동적이면 항목을 받아 `TreeItem` 을 돌려주는 함수 */
	children: ReactNode | ((item: T) => ReactNode);

	/** 행 높이·타이포·아이콘·들여쓰기 단위가 함께 움직인다 */
	size?: CONTROL_SIZE;

	/**
	 * 행마다 선택 체크박스를 보인다.
	 *
	 * `selectionMode` 가 `"none"` 이거나 지정되지 않으면 **무시된다** — 체크박스에 배선할
	 * 선택 상태가 없기 때문이다.
	 *
	 * **주의**: 체크박스는 각각 탭 스톱이 된다(RAC 기본 동작 — raw RAC 로 대조 확인). chevron 은
	 * `excludeFromTabOrder` 로 빠지지만 체크박스는 빠지지 않으므로, 항목이 많은 트리에서는 탭
	 * 이동 비용이 항목 수만큼 늘어난다. 긴 목록에서는 체크박스 없이 행 선택만 쓰는 편이 낫다.
	 */
	showCheckbox?: boolean;

	className?: string;
} & Omit<AriaTreeProps<T>, "children" | "className" | "aria-label" | "aria-labelledby" | "style">;

type TreeProps<T extends object> = TreeOwnProps<T> & TreeA11yProps;

/**
 * 계층 데이터를 펼침/접기로 탐색하는 트리.
 *
 * 정적 중첩(`<Tree><TreeItem>…`)과 동적 컬렉션(`items` + 렌더 함수)을 모두 받는다.
 * 키보드 내비게이션·선택·확장 상태는 전부 RAC 가 소유한다 — 단일 열 `treegrid` 로 렌더된다.
 *
 * **부모를 선택해도 자식은 자동 선택되지 않는다**(cascade·tri-state 없음). 그 동작이 필요하면
 * 소비자가 `onSelectionChange` 에서 직접 계산한다.
 *
 * v1 범위 밖: 드래그앤드롭 재정렬 · 섹션(`TreeSection`) · 무한 스크롤 · 가상화.
 *
 * @example 정적 중첩
 * ```tsx
 * <Tree aria-label="카테고리" defaultExpandedKeys={["docs"]}>
 *   <TreeItem id="docs" title="문서" icon={<Icon><MySvg /></Icon>}>
 *     <TreeItem id="spec" title="스펙.md" />
 *   </TreeItem>
 * </Tree>
 * ```
 *
 * @example 동적 컬렉션 — `childItems` 가 같은 렌더 함수로 재귀 전개된다
 * ```tsx
 * <Tree aria-label="파일" items={nodes}>
 *   {(node) => <TreeItem title={node.name} childItems={node.children} />}
 * </Tree>
 * ```
 */
const Tree = <T extends object>({
	children,
	size = "md",
	showCheckbox = false,
	renderEmptyState,
	className,
	...rest
}: TreeProps<T>) => {
	useTabWatch();
	return (
		<TreeStyleContext.Provider value={{ size, showCheckbox, selectionMode: rest.selectionMode }}>
			<TreeRenderContext.Provider
				value={typeof children === "function" ? (children as (item: object) => ReactNode) : null}
			>
				<AriaTree
					{...rest}
					onSelectionChange={afterLeavingField(rest.onSelectionChange)}
					// 소비자가 준 노드를 중립 캡션 톤으로 감싼다. RAC 는 이 반환값을 다시
					// `role="row"` 로 감싸므로(실측) 우리는 안쪽 여백·정렬만 책임진다.
					renderEmptyState={
						renderEmptyState === undefined
							? undefined
							: (props) => <div className={treeEmptyCva()}>{renderEmptyState(props)}</div>
					}
					className={twMerge(treeCva(), className)}
				>
					{children as AriaTreeProps<T>["children"]}
				</AriaTree>
			</TreeRenderContext.Provider>
		</TreeStyleContext.Provider>
	);
};

export { Tree, TreeRenderContext, TreeStyleContext, useTreeRender, useTreeStyle };

export type { TreeA11yProps, TreeOwnProps, TreeProps, TreeStyleValue };
