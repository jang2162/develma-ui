import {
	type AriaAttributes,
	type ComponentProps,
	createContext,
	type ReactElement,
	type ReactNode,
	type Ref,
	useContext,
} from "react";
import {
	Cell as AriaCell,
	Collection,
	Column as AriaColumn,
	type Key,
	Row as AriaRow,
	type Selection,
	type SortDescriptor,
	type SortDirection,
	Table as AriaTable,
	TableBody as AriaTableBody,
	TableHeader as AriaTableHeader,
	useTableOptions,
} from "react-aria-components";

import { useUnblockedStyle } from "../../blocked-style.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { afterLeavingField } from "../../leave-field.ts";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { twMerge } from "../../tw.ts";
import { renderCell, renderColumn, renderTable } from "./fieldKeys.tsx";
import {
	ALIGN_CLASS,
	bodyCellCva,
	CELL_STACK,
	columnLabelCva,
	EMPTY_BODY,
	EMPTY_BODY_STACK,
	emptyStateCva,
	HEADER_CELL_STACK,
	HEADER_STACK,
	headerCellCva,
	ROW_STACK,
	rowCva,
	SELECTION_CELL,
	SELECTION_CELL_STACK,
	TABLE_BASE,
	TABLE_CONTAINER_BASE,
	TABLE_STACK,
	TABLE_STACK_CONTAINER,
	type TableAlign,
} from "./table.styles.ts";

/**
 * 줄무늬와 세로 맞춤은 `Table` 이 소유하고 `Row`, `Cell` 이 소비한다.
 * RAC 컬렉션은 자식을 별도 렌더 패스로 그리지만 같은 React 트리 안이라 컨텍스트는 그대로 흐른다.
 */
const TableLookContext = createContext({ striped: false, top: false, stack: false });

type TableProps = {
	"aria-label"?: string;
	"aria-labelledby"?: string;

	/** 선택 모드 — `none` 이 아니면 선택 체크박스 열이 자동으로 붙는다. */
	selectionMode?: "none" | "single" | "multiple";

	selectedKeys?: "all" | Iterable<Key>;
	defaultSelectedKeys?: "all" | Iterable<Key>;

	/** 전체선택은 `Set` 이 아니라 문자열 `"all"` 로 온다(RAC `Selection`). */
	onSelectionChange?: (keys: Selection) => void;

	disabledKeys?: Iterable<Key>;

	sortDescriptor?: SortDescriptor;
	onSortChange?: (descriptor: SortDescriptor) => void;

	/** 짝수 행 배경 */
	striped?: boolean;

	/** 본문 칸의 세로 맞춤. 여러 줄인 칸이 있으면 `"top"` 이 읽기 쉽다. */
	verticalAlign?: "middle" | "top";

	/**
	 * 640px 보다 좁은 자리에서의 모양. `"scroll"` 은 옆으로 밀고, `"stack"` 은 줄마다 접어 「열 이름, 값」으로 쌓는다. 줄 끝에 단추가
	 * 있거나 열이 서너 개를 넘으면 `"stack"` 이 낫다. 화면이 아니라 표가 놓인 자리의 폭을 본다.
	 */
	narrow?: "scroll" | "stack";

	/** 스크롤 컨테이너 className — sticky 헤더가 동작하려면 여기에 높이 제한을 준다. */
	className?: string;

	children: ReactNode;
};

/** 앱이 `label` 을 주지 않아 우리가 이름을 적는 칸 */
const labelled = new WeakSet<Element>();

/** 열 머리의 글을 칸에 적어 둔다. 칸은 자기 열을 모르고, 열 머리는 그려진 뒤에야 글이 된다. */
const copyColumnLabel = (cell: HTMLTableCellElement | null) => {
	if (cell === null || cell.getAttribute("role") === "rowheader") return;
	if (cell.hasAttribute("data-label") && !labelled.has(cell)) return;
	labelled.add(cell);
	const column = cell.closest("table")?.tHead?.rows[0]?.cells[cell.cellIndex];
	cell.setAttribute("data-label", column?.textContent.trim() ?? "");
};

/** 열 머리가 바뀌면(언어, 열 더하기) 이미 적은 이름도 다시 적는다. 칸은 그때 다시 그려지지 않는다. */
const watchColumns = (head: HTMLTableSectionElement | null) => {
	if (head === null) return;
	const observer = new MutationObserver(() => {
		const cells = head.closest("table")?.querySelectorAll<HTMLTableCellElement>("td[data-label]") ?? [];
		for (const cell of cells) copyColumnLabel(cell);
	});
	observer.observe(head, { childList: true, characterData: true, subtree: true });
	return () => observer.disconnect();
};

/**
 * RAC `Table` 위의 데이터 테이블. role·aria·키보드 탐색은 전부 RAC 가 소유한다.
 *
 * `<table>` 을 `overflow-auto` 컨테이너로 감싼다 — 이 컨테이너가 sticky 헤더의 기준이자
 * 가로 스크롤의 주체다. 세로 sticky 를 쓰려면 호출자가 `className` 으로 높이를 제한해야 한다.
 */
const Table = ({
	className,
	striped = false,
	verticalAlign = "middle",
	narrow = "scroll",
	children,
	...rest
}: TableProps) => (
	<TableLookContext value={{ striped, top: verticalAlign === "top", stack: narrow === "stack" }}>
		<div className={twMerge(TABLE_CONTAINER_BASE, narrow === "stack" && TABLE_STACK_CONTAINER, className)}>
			<AriaTable
				{...rest}
				onSelectionChange={afterLeavingField(rest.onSelectionChange)}
				render={renderTable as never}
				className={twMerge(TABLE_BASE, narrow === "stack" && TABLE_STACK)}
			>
				{children}
			</AriaTable>
		</div>
	</TableLookContext>
);

type TableHeaderProps<T> = {
	/** 동적 컬럼 — 주면 `children` 이 렌더프롭이어야 한다. */
	columns?: Iterable<T>;

	className?: string;

	children: ReactNode | ((column: T) => ReactElement);
};

/**
 * 선택 체크박스 열은 여기서 자동 삽입된다(`selectionMode` 가 `none` 이 아닐 때).
 * 전체선택 체크박스는 `multiple` 에서만 의미가 있으므로 `single` 이면 빈 열만 남긴다.
 */
const TableHeader = <T extends object>({ columns, className, children }: TableHeaderProps<T>) => {
	const { selectionBehavior, selectionMode } = useTableOptions();
	const { stack } = useContext(TableLookContext);
	return (
		<AriaTableHeader {...(stack ? { ref: watchColumns } : null)} className={twMerge(stack && HEADER_STACK, className)}>
			{selectionBehavior === "toggle" && (
				<AriaColumn
					data-selection-cell=""
					render={renderColumn as never}
					className={twMerge(headerCellCva(), SELECTION_CELL, stack && HEADER_CELL_STACK)}
				>
					{selectionMode === "multiple" && <Checkbox slot="selection" />}
				</AriaColumn>
			)}

			{columns ? (
				<Collection items={columns}>{children as (column: T) => ReactElement}</Collection>
			) : (
				(children as ReactNode)
			)}
		</AriaTableHeader>
	);
};

type ColumnProps = {
	id?: Key;

	/** 행의 대표 열 — 그 열의 바디 셀이 `rowheader` 가 된다. */
	isRowHeader?: boolean;

	/** 정렬 가능 — 클릭 시 `onSortChange`. `aria-sort` 와 키보드는 RAC 소유. */
	allowsSorting?: boolean;

	align?: TableAlign;

	/** 고정 폭. RAC 의 `width` 는 `ResizableTableContainer` 안에서만 동작하므로 인라인 style 로 준다. */
	width?: number | string;

	className?: string;

	children: ReactNode;
};

/** 지금 정렬한 열이 아니어도 자리를 차지한다. 정렬할 수 있다고 알리고, 정렬을 바꿀 때 열 폭이 흔들리지 않는다. */
const SortIcon = ({ direction }: { direction: SortDirection | undefined }) =>
	direction === undefined ? (
		<SystemIcon name="chevronsUpDown" size="control-sm" className="ui:text-control" />
	) : (
		<SystemIcon name={direction === "ascending" ? "arrowUp" : "arrowDown"} size="control-sm" />
	);

const Column = ({ align = "start", width, className, children, ...rest }: ColumnProps) => {
	const { stack } = useContext(TableLookContext);
	const live = useUnblockedStyle(width === undefined ? undefined : { width });

	return (
		<AriaColumn
			{...rest}
			render={renderColumn as never}
			{...live}
			className={twMerge(headerCellCva(), ALIGN_CLASS[align], stack && HEADER_CELL_STACK, className)}
		>
			{({ allowsSorting, sortDirection }) => (
				<span className={columnLabelCva({ iconFirst: align === "end", stack })}>
					{children}
					{allowsSorting ? <SortIcon direction={sortDirection} /> : null}
				</span>
			)}
		</AriaColumn>
	);
};

type TableBodyProps<T> = {
	items?: Iterable<T>;

	/** 행이 없을 때 그릴 내용 */
	renderEmptyState?: () => ReactNode;

	/** 동적 컬렉션 캐시를 무효화할 값들 */
	dependencies?: ReadonlyArray<unknown>;

	className?: string;

	children: ReactNode | ((item: T) => ReactElement);
};

const TableBody = <T extends object>({
	items,
	renderEmptyState,
	dependencies,
	className,
	children,
}: TableBodyProps<T>) => {
	const { stack } = useContext(TableLookContext);
	return (
		<AriaTableBody
			items={items}
			dependencies={dependencies}
			className={twMerge(EMPTY_BODY, stack && EMPTY_BODY_STACK, className)}
			// 블록 래퍼여야 한다 — 소비자가 넣는 것은 `EmptyState` 같은 **블록** 콘텐츠이고
			// `<span>` 은 phrasing content 만 담을 수 있어 콘텐츠 모델 위반이 된다. RAC 는 이
			// 반환값을 `<td role="rowheader" colspan=N>` 안에 넣으므로(실측) 그 자리의 콘텐츠
			// 모델은 flow content 다 — `<div>` 가 유효하고 role 은 RAC 소유라 영향이 없다.
			// (`Tree` 는 처음부터 `<div>` 래퍼였다.)
			renderEmptyState={renderEmptyState && (() => <div className={emptyStateCva()}>{renderEmptyState()}</div>)}
		>
			{children}
		</AriaTableBody>
	);
};

type RowProps<T> = {
	/**
	 * 행 키. 동적 컬렉션에서는 RAC 가 `items` 항목의 `id` 를 이 prop 으로 주입하므로
	 * 호출자가 직접 줄 필요가 없다 — 다만 **이 컴포넌트가 RAC 로 그대로 넘겨야** 키가 유지된다.
	 */
	id?: Key;

	/** 동적 셀 — 주면 `children` 이 렌더프롭이어야 한다. */
	columns?: Iterable<T>;

	className?: string;

	/** 줄 요소. 줄의 자리를 재거나 화면에 보이게 밀 때 쓴다. */
	ref?: Ref<HTMLTableRowElement>;

	/** 지금 보거나 고치고 있는 줄. 모양은 바꾸지 않는다. */
	"aria-current"?: AriaAttributes["aria-current"];

	children: ReactNode | ((column: T) => ReactElement);
};

/**
 * 줄에 준 `data-*` 는 `<tr>` 에 붙는다.
 *
 * hover 강조는 **상호작용 가능한 행에만** 걸린다 — RAC 는 `selectionMode="none"` 이고 행 액션도
 * 없으면 hover 를 아예 켜지 않는다(`isHovered` 가 계속 false). 정적 표에 올림 표시가 없는 것은
 * 결함이 아니라 그 의미다.
 */
const Row = <T extends object>({ id, columns, className, "aria-current": current, children, ...rest }: RowProps<T>) => {
	const { selectionBehavior } = useTableOptions();
	const { striped, top, stack } = useContext(TableLookContext);

	return (
		<AriaRow
			{...rest}
			// react-aria 는 모르는 속성을 버린다.
			{...(current === undefined
				? null
				: { render: ((props: ComponentProps<"tr">) => <tr {...props} aria-current={current} />) as never })}
			id={id}
			className={({ isSelected }) => twMerge(rowCva({ selected: isSelected, striped }), stack && ROW_STACK, className)}
		>
			{selectionBehavior === "toggle" && (
				<AriaCell
					data-selection-cell=""
					render={renderCell as never}
					className={twMerge(bodyCellCva({ top }), SELECTION_CELL, stack && CELL_STACK, stack && SELECTION_CELL_STACK)}
				>
					<Checkbox slot="selection" />
				</AriaCell>
			)}

			{columns ? (
				<Collection items={columns}>{children as (column: T) => ReactElement}</Collection>
			) : (
				(children as ReactNode)
			)}
		</AriaRow>
	);
};

type CellProps = {
	/** 셀 키. `Row columns` 렌더프롭에서 RAC 가 주입한다(위 `RowProps.id` 와 같은 이유로 전달한다). */
	id?: Key;

	/** 열 정렬과 별개로 셀에서 지정한다 — `th`/`td` 는 형제가 아니라 `text-align` 상속 경로가 없다. */
	align?: TableAlign;

	/** 줄을 바꾸지 않는다. 날짜, 번호처럼 꺾이면 안 되는 칸에 준다. */
	nowrap?: boolean;

	/** 긴 글이 든 칸. 최소 폭(16글자)을 지켜 좁은 화면에서도 읽힌다. 넘치면 표가 옆으로 밀린다. */
	wide?: boolean;

	/** 표가 줄마다 접혔을 때 값 앞에 적을 이름. 안 주면 열 머리의 글이고, `""` 면 적지 않는다. 단추가 든 칸에 `""` 를 준다. */
	label?: string;

	className?: string;

	children: ReactNode;
};

const Cell = ({ align = "start", nowrap = false, wide = false, label, className, children, ...rest }: CellProps) => {
	const { top, stack } = useContext(TableLookContext);
	return (
		<AriaCell
			{...rest}
			render={renderCell as never}
			{...(stack ? { ref: copyColumnLabel, "data-label": label } : null)}
			className={twMerge(
				bodyCellCva({ top, nowrap, wide }),
				ALIGN_CLASS[align],
				stack && CELL_STACK,
				stack && "ui:@max-[640px]/table:[&[role=rowheader]]:font-semibold",
				className,
			)}
		>
			{children}
		</AriaCell>
	);
};

export { Cell, Column, Row, Table, TableBody, TableHeader };

export type { CellProps, ColumnProps, RowProps, TableBodyProps, TableHeaderProps, TableProps };
