import { createContext, type ReactNode, type Ref, use, useImperativeHandle, useMemo, useRef } from "react";
import {
	type Key,
	ListBox as AriaListBox,
	ListBoxItem as AriaListBoxItem,
	type ListBoxProps as AriaListBoxProps,
	ListLayout,
	Virtualizer,
} from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { twMerge } from "../../tw.ts";
import { useDensity } from "../../UIScope.tsx";
import { VIRTUAL_LIST, virtualRowCva } from "./virtual-list.styles.ts";

type VirtualListHandle = {
	/** 그 줄이 다 보일 만큼만 민다. 이미 보이면 그대로 둔다. */
	scrollTo: (key: Key) => void;

	/** 그 줄로 밀고 포커스를 준다. */
	focus: (key: Key) => void;
};

type VirtualListProps<T extends object> = {
	/** 목록의 접근명 */
	label: string;

	/** 바뀐 항목은 새 객체로 준다. 같은 객체면 이름을 다시 읽지 않는다. */
	items: readonly T[];

	getKey: (item: T) => Key;

	/** 줄의 이름. 글자를 쳐서 찾을 때 쓴다. */
	getText: (item: T) => string;

	/** 줄의 내용. 단추나 입력을 넣지 않는다(`role="option"` 이다). 그런 목록은 `List` 나 `ReorderList` 다. */
	children: (item: T) => ReactNode;

	/** 줄을 열었다. 고르기가 있으면 두 번 누르기와 Enter, 없으면 누르기다. */
	onAction?: (item: T) => void;

	/** 줄 높이. 실제 값은 크기 3단계가 정한다. */
	size?: CONTROL_SIZE;

	/**
	 * 아직 안 그린 줄의 높이(px). 기본은 한 줄짜리의 높이다. 그린 줄은 재므로 제각각이어도 된다. 줄이 대개 두 줄 이상이면 준다 —
	 * 많이 틀리면 스크롤 막대의 길이가 미는 동안 바뀐다.
	 */
	estimatedRowHeight?: number;

	/** 비었을 때 보일 것 */
	emptyState?: ReactNode;

	/** 높이를 여기서 정한다. 안 정하면 화면이 스크롤되고 화면에 걸친 줄만 그린다. */
	className?: string;

	ref?: Ref<VirtualListHandle>;
} & Pick<
	AriaListBoxProps<object>,
	"selectionMode" | "selectionBehavior" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange"
>;

/** 줄의 내용을 그리는 함수. 컬렉션은 항목마다 만든 것을 다시 쓰므로, 앱의 다른 상태가 바뀐 것은 컨텍스트로 닿는다. */
const RowContext = createContext<(item: never) => ReactNode>(() => null);

const RowContent = ({ item }: { item: object }) => use(RowContext)(item as never);

/** 어림한 높이로 밀고, 그 자리의 줄을 재면 자리가 바뀐다. 두 프레임 이어 그대로일 때까지 다시 맞춘다. */
const MAX_CORRECTIONS = 20;

/**
 * 수천 줄의 목록. 보이는 줄만 그리지만 낭독기에는 전체 개수와 몇 번째인지를 알린다.
 *
 * 한 겹의 고르는 목록만 맡는다. 수백 줄까지는 `List`, 열이 있으면 `Table`, 계층이 있으면 `Tree` 다.
 */
const VirtualList = <T extends object>({
	label,
	items,
	getKey,
	getText,
	children,
	onAction,
	size = "md",
	estimatedRowHeight,
	emptyState,
	className,
	ref,
	...selection
}: VirtualListProps<T>) => {
	const list = useRef<HTMLDivElement>(null);
	const layout = useMemo(() => new ListLayout<object>(), []);
	const { height, heightSm } = useDensity();
	const estimated = estimatedRowHeight ?? (size === "sm" ? heightSm : height);
	const isInteractive = onAction !== undefined || (selection.selectionMode ?? "none") !== "none";

	useImperativeHandle(ref, () => {
		let turn = 0;
		const reveal = (key: Key, isFocused: boolean) => {
			turn += 1;
			const mine = turn;
			let steady = 0;
			let left = MAX_CORRECTIONS;
			const step = () => {
				const element = list.current;
				const rect = layout.getLayoutInfo(key)?.rect;
				if (mine !== turn || element === null || rect === undefined) return;
				const before = element.scrollTop;
				if (rect.y < before || rect.height > element.clientHeight) element.scrollTop = rect.y;
				else if (rect.maxY > before + element.clientHeight) element.scrollTop = rect.maxY - element.clientHeight;
				steady = element.scrollTop === before ? steady + 1 : 0;
				left -= 1;
				if (steady < 2 && left > 0) {
					requestAnimationFrame(step);
					return;
				}
				if (isFocused) element.querySelector<HTMLElement>(`[data-key="${CSS.escape(String(key))}"]`)?.focus();
			};
			step();
		};
		return { scrollTo: (key) => reveal(key, false), focus: (key) => reveal(key, true) };
	}, [layout]);

	return (
		<RowContext value={children}>
			<Virtualizer
				layout={layout}
				layoutOptions={useMemo(() => ({ estimatedRowHeight: estimated }), [estimated])}
				shouldObserveItemSize
			>
				<AriaListBox
					{...selection}
					ref={list}
					aria-label={label}
					items={items as readonly object[]}
					dependencies={[size, isInteractive]}
					onAction={
						onAction &&
						((key) => {
							const item = items.find((each) => getKey(each) === key);
							if (item) onAction(item);
						})
					}
					renderEmptyState={() => emptyState}
					className={twMerge(VIRTUAL_LIST, className)}
				>
					{(item) => (
						<AriaListBoxItem
							id={getKey(item as T)}
							textValue={getText(item as T)}
							className={virtualRowCva({ size, interactive: isInteractive })}
						>
							<RowContent item={item} />
						</AriaListBoxItem>
					)}
				</AriaListBox>
			</Virtualizer>
		</RowContext>
	);
};

export { VirtualList };
export type { VirtualListHandle, VirtualListProps };
