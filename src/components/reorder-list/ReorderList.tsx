import type { ReactNode } from "react";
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
import { usePressAfterDrag } from "../../press-after-drag.ts";
import { buttonCva } from "../../primitives/button.styles.ts";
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

	/** 줄의 내용. 단추나 입력을 넣어도 된다. 마우스로는 손잡이만 끌린다. */
	children: (item: T) => ReactNode;

	/** 손잡이를 없애고 순서를 잠근다. 고르기는 그대로 된다. */
	isDisabled?: boolean;

	/** 비었을 때 보일 것 */
	emptyState?: ReactNode;

	className?: string;
} & Pick<
	GridListProps<object>,
	"selectionMode" | "selectionBehavior" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange"
>;

const ROW = [
	"ui:relative ui:flex ui:min-h-(--ui-h) ui:items-center ui:gap-1 ui:rounded-sm ui:px-1 ui:text-base ui:text-fg",
	"ui:focusvisible:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	"ui:hovered:overlay-hover",
	SELECTED_STATE,
].join(" ");

/**
 * 끌어서 순서를 바꾸는 목록. 순서는 앱이 들고 있다.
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
	emptyState,
	className,
	...selection
}: ReorderListProps<T>) => {
	usePressAfterDrag();
	const { dragAndDropHooks } = useDragAndDrop({
		isDisabled,
		// 줄 안의 입력창에서 글을 고르다가 줄이 끌려 가면 안 된다.
		pointerDragSource: "handle",
		getItems: (keys) => items.filter((item) => keys.has(getKey(item))).map((item) => ({ "text/plain": getText(item) })),
		onReorder: ({ keys, target }) => {
			const next = reorder(items, getKey, keys, target.key, target.dropPosition === "after");
			if (next) onReorder(next);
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
			{...selection}
			aria-label={label}
			dragAndDropHooks={dragAndDropHooks}
			// 줄 안의 입력창에서 화살표가 커서를 옮기게 둔다. 줄 안으로는 Tab 으로 들어간다.
			keyboardNavigationBehavior="tab"
			renderEmptyState={() => emptyState}
			className={twMerge("ui:flex ui:flex-col ui:outline-0 ui:focusvisible:focus-ring", className)}
		>
			{items.map((item) => (
				<GridListItem
					key={getKey(item)}
					id={getKey(item)}
					textValue={getText(item)}
					className={({ isDragging }) => twMerge(ROW, isDragging && "ui:text-muted")}
				>
					{isDisabled ? null : (
						<AriaButton
							slot="drag"
							className={twMerge(
								buttonCva({ size: "inset", sizing: "square", color: "neutral", buttonStyle: "plain" }),
								"ui:cursor-grab ui:text-muted",
							)}
						>
							<IconSizeContext value="control-sm">
								<SystemIcon name="grip" />
							</IconSizeContext>
						</AriaButton>
					)}
					<div className="ui:min-w-0 ui:grow">{children(item)}</div>
				</GridListItem>
			))}
		</GridList>
	);
};

export { ReorderList };
export type { ReorderListProps };
