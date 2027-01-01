import { type KeyboardEvent, type ReactNode, useRef } from "react";
import {
	Button as AriaButton,
	DropIndicator,
	GridList,
	GridListItem,
	type GridListProps,
	type Key,
	useDragAndDrop,
} from "react-aria-components";

import { IconSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { renderListRow, useTabWatch } from "../../landed-focus.tsx";
import { keepFixed, usePointerReorder } from "../../pointer-reorder.ts";
import { buttonCva, TOUCH_REACH } from "../../primitives/button.styles.ts";
import { SELECTED_STATE } from "../../primitives/selected.styles.ts";
import { twMerge } from "../../tw.ts";
import { reorder } from "./reorder.ts";

type ReorderListProps<T> = {
	/** 목록의 접근명 */
	label: string;

	items: readonly T[];

	getKey: (item: T) => Key;

	/** 줄의 이름. 낭독기가 읽고, 손잡이의 접근명에도 들어간다. */
	getText: (item: T) => string;

	/** 바뀐 순서의 목록 전체. 순서가 그대로면 부르지 않는다. */
	onReorder: (items: T[]) => void;

	/** 줄의 내용. 단추나 입력을 넣어도 된다. 마우스와 손가락으로는 손잡이만 끌린다. */
	children: (item: T) => ReactNode;

	/** 손잡이를 없애고 순서를 잠근다. 고르기는 그대로 된다. */
	isDisabled?: boolean;

	/** 제자리를 지키는 줄. 손잡이가 막히고, 다른 줄을 옮겨도 밀려나지 않는다. */
	isFixed?: (item: T) => boolean;

	/**
	 * 마우스로 끄는 동안, 지금 놓으면 될 순서. 끝나거나 그만두면 `null` 이다. 줄 번호처럼 순서를 따라 바뀌는 것을 미리 보일 때 쓴다.
	 * 저장은 `onReorder` 에서 한다. 키보드로 옮길 때는 부르지 않는다.
	 */
	onReorderPreview?: (items: T[] | null) => void;

	/** 비었을 때 보일 것 */
	emptyState?: ReactNode;

	className?: string;
} & Pick<
	GridListProps<object>,
	"selectionMode" | "selectionBehavior" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange"
>;

/** 옆으로 이만큼(px) 벗어나도 목록 안이다. */
const SLACK = 48;

const rowsOf = (list: HTMLElement) =>
	[...list.children].filter((child): child is HTMLElement => child.getAttribute("role") === "row");

/** 고른 줄을 끌면 고른 줄이 모두 함께 간다. */
const groupOf = (rows: readonly HTMLElement[], grabbed: number) => {
	const isSelected = (index: number) => rows[index]!.getAttribute("aria-selected") === "true";
	return isSelected(grabbed) ? rows.map((_, index) => index).filter(isSelected) : [grabbed];
};

/**
 * 줄 안의 단추나 입력이 안 쓴 Escape 를 목록 밖에 전한다. 그래야 목록을 담은 창이 닫힌다.
 *
 * react-aria 는 줄 안에서 누른 키가 목록의 화살표나 글자 찾기로 쓰이지 않게 모두 멈춘다. 다른 키는 그대로 둔다. 밖에서 보면 입력이
 * 아니라 목록에서 누른 것이 되어, 치던 글자를 앱이 단축키로 받는다.
 */
const passEscape = (event: KeyboardEvent<HTMLElement>) => {
	if (event.key !== "Escape" || event.isPropagationStopped() || event.defaultPrevented) return;
	// 줄 안에서 연 메뉴의 키는 그 메뉴의 것이다. React 의 이벤트는 화면이 아니라 컴포넌트를 따라 올라온다.
	if (!event.currentTarget.contains(event.target as Node)) return;
	event.stopPropagation();
	const { type } = event.nativeEvent;
	const copy = new globalThis.KeyboardEvent(type, event.nativeEvent);
	const isUnused = event.currentTarget.closest('[role="grid"]')?.parentElement?.dispatchEvent(copy);
	if (isUnused === false) event.preventDefault();
};

const ROW = [
	"ui:relative ui:flex ui:min-h-(--ui-h) ui:items-center ui:gap-1 ui:rounded-sm ui:px-1 ui:text-base ui:text-fg",
	"ui:focusvisible:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	"ui:hovered:overlay-hover",
	SELECTED_STATE,
].join(" ");

/** 끌려 가는 줄. 다른 줄 위로 지나가므로 바탕이 비치면 안 된다. */
const DRAGGED = "ui:z-10 ui:bg-popover ui:outline-1 ui:outline-solid ui:outline-control";

/**
 * 끌어서 순서를 바꾸는 목록. 순서는 앱이 들고 있다. 파일 놓기를 받는 Tauri 창에서도 끌린다.
 *
 * 키보드로는 손잡이에서 Enter 를 누르고, 화살표로 자리를 고르고, 다시 Enter 를 누른다. Esc 는 취소다. 낭독기에도 react-aria 가
 * 이 방법과 놓일 자리를 알린다.
 */
const ReorderList = <T,>({
	label,
	items,
	getKey,
	getText,
	onReorder,
	children,
	isDisabled = false,
	isFixed,
	onReorderPreview,
	emptyState,
	className,
	...selection
}: ReorderListProps<T>) => {
	const list = useRef<HTMLDivElement>(null);
	useTabWatch();
	const isFixedAt = isFixed && ((index: number) => isFixed(items[index]!));
	const drag = usePointerReorder(list, items.map(getKey).join("\n"), {
		axis: "y",
		getElements: rowsOf,
		handle: '[slot="drag"]',
		allowsTouch: true,
		isDisabled,
		isFixed: isFixedAt,
		getGroup: groupOf,
		slack: SLACK,
		onArrange: (order) => onReorderPreview?.(order === null ? null : order.map((index) => items[index]!)),
		onDrop: (order) => onReorder(order.map((index) => items[index]!)),
	});

	// 여기서 온 것은 키보드와 낭독기의 옮기기다. 마우스와 손가락의 끌기는 위에서 맡는다.
	const { dragAndDropHooks } = useDragAndDrop({
		isDisabled,
		// 줄 안의 입력창에서 글을 고르다가 줄이 끌려 가면 안 된다.
		pointerDragSource: "handle",
		getItems: (keys) => items.filter((item) => keys.has(getKey(item))).map((item) => ({ "text/plain": getText(item) })),
		onReorder: ({ keys, target }) => {
			const moved = reorder(items, getKey, keys, target.key, target.dropPosition === "after");
			if (moved === null) return;
			const next = isFixed ? keepFixed(items, moved, isFixed) : moved;
			if (next.some((item, index) => item !== items[index])) onReorder(next);
		},
		renderDropIndicator: (target) => (
			<DropIndicator
				target={target}
				// 줄 사이에 끼지만 자리를 차지하지 않는다. 차지하면 끄는 동안 목록이 흔들린다.
				className={({ isDropTarget }) =>
					twMerge(
						"ui:relative ui:z-10 ui:-my-px ui:h-0.5 ui:rounded-full ui:outline-0",
						isDropTarget && "ui:bg-focus ui:forced-colors:bg-[Highlight]",
					)
				}
			/>
		),
	});

	return (
		<GridList
			ref={list}
			{...selection}
			aria-label={label}
			dragAndDropHooks={dragAndDropHooks}
			// 줄 안의 입력창에서 화살표가 커서를 옮기게 둔다. 줄 안으로는 Tab 으로 들어간다.
			keyboardNavigationBehavior="tab"
			renderEmptyState={() => emptyState}
			className={twMerge("ui:flex ui:flex-col ui:outline-0 ui:focusvisible:focus-ring", className)}
		>
			{items.map((item, index) => (
				<GridListItem
					key={getKey(item)}
					id={getKey(item)}
					textValue={getText(item)}
					render={renderListRow as never}
					className={({ isDragging }) =>
						twMerge(
							ROW,
							isDragging && "ui:text-muted",
							drag?.index === index && (drag.isOutside ? "ui:text-muted" : DRAGGED),
						)
					}
				>
					<div onKeyDown={passEscape} className="ui:contents">
						{isDisabled ? null : (
							<AriaButton
								slot="drag"
								isDisabled={isFixed?.(item)}
								className={twMerge(
									buttonCva({ size: "inset", sizing: "square", color: "neutral", buttonStyle: "plain" }),
									TOUCH_REACH,
									// 손가락이 화면을 밀지 않고 줄을 끈다.
									"ui:cursor-grab ui:touch-none ui:text-muted ui:isdisabled:invisible",
								)}
							>
								<IconSizeContext value="control-sm">
									<SystemIcon name="grip" />
								</IconSizeContext>
							</AriaButton>
						)}
						<div className="ui:min-w-0 ui:grow">{children(item)}</div>
					</div>
				</GridListItem>
			))}
		</GridList>
	);
};

export { ReorderList };
export type { ReorderListProps };
