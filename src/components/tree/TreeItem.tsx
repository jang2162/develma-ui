import type { ReactNode } from "react";
// react 의 Key 는 bigint 를 포함해 RAC 의 Key(string|number)와 다르다 — RAC 쪽을 쓴다.
import { TreeItem as AriaTreeItem, Collection, type Key, TreeItemContent } from "react-aria-components";

import { IconSizeContext } from "../../contexts.ts";
import { renderTreeRow } from "../../landed-focus.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { twMerge } from "../../tw.ts";
import { TREE_EXPANDER_SIZE, TREE_SIZE_TOKENS, treeRowCva } from "./tree.styles.ts";
import { useTreeRender, useTreeStyle } from "./Tree.tsx";
import { TreeExpandButton } from "./TreeExpandButton.tsx";

/**
 * `title` 이 문자열이면 `textValue` 는 자동 파생되고, 아니면 **필수**다.
 * typeahead 는 문자열 표현이 있어야 동작하므로 타입으로 강제한다.
 */
type TreeItemTitleProps = { title: string; textValue?: string } | { title: ReactNode; textValue: string };

type TreeItemOwnProps = {
	/** 정적 중첩에서는 명시한다(동적 컬렉션은 RAC 가 항목에서 자동으로 가져온다) */
	id?: Key;

	/**
	 * 선행 아이콘. **항상 장식으로 취급된다** — 접근성 트리에서 제거되므로 여기에만 있는
	 * 정보는 스크린리더 사용자에게 전달되지 않는다. 의미를 담아야 한다면 `title` 에 넣을 것.
	 */
	icon?: ReactNode;

	/**
	 * 항목 활성화 시 이동할 주소. RAC 가 라우터 navigate 로 연결한다.
	 *
	 * **한계**: 행은 `<a>` 로 렌더되지 **않는다**(`data-href` 만 붙는다). `role="row"` 가 링크
	 * role 을 덮으므로 treegrid 안에서는 원리적으로 링크 시맨틱을 낼 수 없다 — 스크린리더에
	 * "링크"로 읽히지 않고 새 탭 열기 같은 브라우저 기본 동작도 없다. 그 시맨틱이 필요하면
	 * `title` 안에 실제 `<a>` 를 넣을 것.
	 */
	href?: string;

	target?: string;

	rel?: string;

	/** 항목 실행(선택과 별개) */
	onAction?: () => void;

	isDisabled?: boolean;

	/**
	 * **중첩 `TreeItem` 전용.** 행 내용은 `title` 로 넣는다.
	 *
	 * `childItems` 와 함께 주면 **`childItems` 가 항상 이기는 것이 아니다**(실측). 동적 컬렉션이
	 * 선택되는 조건은 `childItems !== undefined` **그리고** `Tree` 의 children 이 렌더 함수일 때
	 * 뿐이다. 정적 `Tree`(children 이 함수가 아님)에는 렌더 함수가 없어 **이 `children` 이
	 * 렌더된다.** 가드: `Tree > StaticChildItemsFallback`.
	 */
	children?: ReactNode;

	/**
	 * 동적 자식. `Tree` 의 렌더 함수를 재사용해 전개하므로 재귀 함수를 따로 넘길 필요가 없다.
	 *
	 * `Tree` 를 정적 children 으로 쓰는 경우엔 렌더 함수가 없어 이 prop 이 **무시되고** 위
	 * `children` 으로 폴백한다(둘 다 없으면 아무것도 렌더되지 않는다).
	 */
	childItems?: Iterable<object>;

	/**
	 * 자식이 아직 로드되지 않았어도 펼침 가능한 항목으로 표시한다(비동기 로딩용).
	 * chevron 이 보이고 눌러서 확장 요청을 낼 수 있게 된다.
	 *
	 * **한계(RAC 업스트림)**: 이 prop 은 chevron 표시와 `data-has-child-items` 에만 영향을 준다.
	 * `aria-expanded` 는 collection 에 **실제 자식 노드가 있을 때만** 붙으므로(실측:
	 * `useTreeItem` → `useGridListItem`), 자식이 로드되기 전 구간에서는
	 *
	 * - 스크린리더에 펼침 가능 여부가 노출되지 않고,
	 * - chevron 이 **펼침 상태를 반영하지 못한다**(라벨이 계속 "펼치기", 회전 없음).
	 *   RAC 가 `isExpanded` 를 `aria-expanded === true` 에서 파생하기 때문이다.
	 *
	 * 확장 **요청** 자체는 정상 동작하므로(`onExpandedChange` 발화) 소비자가 그 시점에 자식을
	 * 채우면 둘 다 곧바로 정상으로 돌아온다. 즉 자식이 도착하기 전 구간에만 있는 갭이다.
	 */
	hasChildItems?: boolean;

	/**
	 * 자식을 불러오는 중 — 확장 버튼의 글리프가 스피너로 바뀐다(버튼 자체는 남는다).
	 *
	 * 자식 자리에 별도 로딩 행을 두지 않는 이유: treegrid 안에 임의 요소를 넣으면
	 * `row`/`gridcell` 구조가 깨지고, 행으로 만들면 그 행이 선택·포커스 대상이 된다.
	 *
	 * 로딩 상태·fetch 시점·캐시·에러는 **소비자 소유**다. 이 prop 은 표시만 담당한다.
	 */
	isLoading?: boolean;

	className?: string;
};

type TreeItemProps = TreeItemOwnProps & TreeItemTitleProps;

/**
 * 트리의 한 행.
 *
 * chevron·들여쓰기 같은 행 크롬은 이 컴포넌트가 자동으로 조립한다. 소비자는 `title` 만 넘기고
 * `children` 에는 **중첩 `TreeItem` 만** 둔다 — 행 내용과 자식을 같은 자리에 섞지 않으므로
 * `React.Children` 순회로 둘을 판별할 필요가 없다(Fragment·`.map()`·조건부 렌더에서 무증상으로
 * 깨지는 경로를 구조로 없앤다).
 */
/** react-aria 는 깊이를 `style` 로만 준다. 서버가 그린 HTML 에서는 엄격한 CSP 가 막으므로 `aria-level` 에서 읽어 다시 넣는다. */
const setLevel = (row: HTMLElement | null) => {
	const level = row?.getAttribute("aria-level");
	if (level) row?.style.setProperty("--tree-item-level", level);
};

const TreeItem = ({
	title,
	textValue,
	id,
	icon,
	children,
	childItems,
	hasChildItems,
	isLoading = false,
	className,
	...rest
}: TreeItemProps) => {
	const { size, showCheckbox, selectionMode } = useTreeStyle();
	const renderItem = useTreeRender();
	const token = TREE_SIZE_TOKENS[size];

	// 선택 상태가 없으면 체크박스에 배선할 것이 없다.
	const checkbox =
		showCheckbox && selectionMode !== undefined && selectionMode !== "none" ? <Checkbox slot="selection" /> : null;

	return (
		<AriaTreeItem
			ref={setLevel}
			{...rest}
			id={id}
			hasChildItems={hasChildItems}
			textValue={textValue ?? (typeof title === "string" ? title : "")}
			render={renderTreeRow as never}
			// 들여쓰기가 행 자체에 걸려야 한다 — 셀은 `display: contents` 라(실측) 안쪽 래퍼에
			// 주면 행의 paddingInlineStart 가 0 으로 남는다.
			//
			// 선택 색은 RAC 의 `isSelected` 렌더값으로 고른다(`SegmentedControl` 과 같은 기법).
			// hover 배경과 **택일**해야 한다 — 둘을 함께 두면 `data-[hovered]:` 의 속성 선택자
			// 특이도가 선택 색을 이겨, 선택된 행에 마우스를 올리는 순간 색 표시가 사라진다.
			className={({ isSelected, isDisabled }) =>
				twMerge(
					treeRowCva(),
					token.row,
					// 체크박스의 누르는 줄이 이미 `h-sm` 이다. 여백을 더하면 체크박스가 있는 트리만 줄이 높아진다.
					checkbox !== null && "ui:py-0",
					isSelected ? SELECTED_ITEM : HOVER_ITEM,
					isDisabled && "ui:text-disabled-fg",
					className,
				)
			}
		>
			<TreeItemContent>
				{({ isExpanded, hasChildItems: hasChildren, isDisabled }) => (
					<>
						{hasChildren ? (
							/*
							 * 로딩 중이어도 **확장 버튼 자체는 남는다** — 글리프만 스피너로 바뀐다.
							 * 버튼을 통째로 교체하면 RAC 의 `expandButtonRef` 가 null 이 되어 접근성
							 * 경고가 뜨고 그 구간 동안 마우스로 접을 수 없다(`TreeExpandButton` 주석).
							 */
							<TreeExpandButton isExpanded={isExpanded} isDisabled={isDisabled} isLoading={isLoading} />
						) : (
							/*
							 * leaf 도 chevron 자리를 공백으로 유지한다 — 없으면 형제 행끼리 라벨
							 * 시작점이 어긋나 계층이 눈으로 읽히지 않는다.
							 */
							<span data-tree-spacer="" aria-hidden="true" className={twMerge(TREE_EXPANDER_SIZE, "ui:shrink-0")} />
						)}
						{checkbox}
						{icon !== undefined ? (
							/*
							 * `icon` 슬롯에 들어온 것은 무조건 장식이라는 계약을 여기서 강제한다.
							 * `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 을 달지만, `icon` 의 타입은
							 * `ReactNode` 라 `<img alt="…">` 나 이모지 `<span>` 처럼 그 보호를 못 받는
							 * 노드도 들어올 수 있다. 즉 이 래퍼는 중복 방어가 아니라 **슬롯 계약**이다.
							 */
							<span data-tree-icon="" aria-hidden="true" className="ui:flex ui:shrink-0 ui:items-center">
								<IconSizeContext.Provider value={token.icon}>{icon}</IconSizeContext.Provider>
							</span>
						) : null}
						<span className="ui:truncate">{title}</span>
					</>
				)}
			</TreeItemContent>
			{childItems !== undefined && renderItem !== null ? (
				<Collection items={childItems}>{renderItem}</Collection>
			) : (
				children
			)}
		</AriaTreeItem>
	);
};

export { TreeItem };

export type { TreeItemOwnProps, TreeItemProps, TreeItemTitleProps };
