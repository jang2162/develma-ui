import {
	type ContextType,
	createContext,
	type ReactNode,
	type Ref,
	type RefObject,
	use,
	useCallback,
	useEffect,
	useImperativeHandle,
	useMemo,
	useRef,
} from "react";
import {
	type Key,
	Collection,
	Header,
	ListBox as AriaListBox,
	ListBoxItem as AriaListBoxItem,
	type ListBoxProps as AriaListBoxProps,
	ListBoxSection as AriaListBoxSection,
	ListLayout,
	ListStateContext,
	Virtualizer,
} from "react-aria-components";

import { useRedrawWhenBlocked } from "../../blocked-style.tsx";
import type { CONTROL_SIZE } from "../../constant.ts";
import { afterLeavingField } from "../../leave-field.ts";
import { twMerge } from "../../tw.ts";
import { useDensity } from "../../UIScope.tsx";
import { VIRTUAL_HEADING, VIRTUAL_LIST, virtualRowCva } from "./virtual-list.styles.ts";

type VirtualListHandle = {
	/** 그 줄이 다 보일 만큼만 민다. 이미 보이면 그대로 둔다. */
	scrollTo: (key: Key) => void;

	/** 그 줄로 밀고 포커스를 준다. */
	focus: (key: Key) => void;
};

type VirtualListSection<T extends object> = {
	id: Key;

	/** 구역의 머리. 낭독기에는 묶음의 이름이다 */
	title: ReactNode;

	items: readonly T[];
};

type VirtualListItemsProps<T extends object> =
	| {
			/** 바뀐 항목은 새 객체로 준다. 같은 객체면 이름을 다시 읽지 않는다. */
			items: readonly T[];
			sections?: never;
	  }
	| {
			/** 구역으로 나눈 항목. `items` 대신 준다. 빈 구역은 머리도 그리지 않는다. 줄의 이름표(`getKey`)는 구역이 달라도 겹치면 안 된다 */
			sections: readonly VirtualListSection<T>[];
			items?: never;
	  };

type VirtualListOwnProps<T extends object> = {
	/** 목록의 접근명 */
	label: string;

	getKey: (item: T) => Key;

	/** 줄의 이름. 글자를 쳐서 찾을 때 쓴다. */
	getText: (item: T) => string;

	/** 줄의 내용. 단추나 입력을 넣지 않는다(`role="option"` 이다). 그런 목록은 `List` 나 `ReorderList` 다. */
	children: (item: T) => ReactNode;

	/** 줄을 열었다. 고르기가 없으면 누르기와 Enter, 있으면 `opensOn` 이 정한다. 손가락과 낭독기로는 언제나 한 번 누르기다. */
	onAction?: (item: T) => void;

	/**
	 * 고를 수 있는 목록을 마우스로 여는 방법. 기본은 두 번 누르기다. `"press"` 는 누르면 그 줄 하나를 고르고 바로 연다. ⌘(Ctrl) 이나 Shift 를
	 * 누른 채면 고르기만 하고, 화살표도 고르기만 한다.
	 */
	opensOn?: "press" | "doublePress";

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

	/** 누른 줄을 더하고 뺄지(`"toggle"`), 그 줄만 고를지(`"replace"`). `onAction` 이 있으면 기본이 `"replace"` 다 */
	selectionBehavior?: AriaListBoxProps<object>["selectionBehavior"];
} & Pick<AriaListBoxProps<object>, "selectionMode" | "selectedKeys" | "defaultSelectedKeys" | "onSelectionChange">;

type VirtualListProps<T extends object> = VirtualListOwnProps<T> & VirtualListItemsProps<T>;

type ListState = ContextType<typeof ListStateContext>;

/** 줄의 내용을 그리는 함수. 컬렉션은 항목마다 만든 것을 다시 쓰므로, 앱의 다른 상태가 바뀐 것은 컨텍스트로 닿는다. */
const RowContext = createContext<(item: never) => ReactNode>(() => null);

/** 목록의 상태는 줄 안에서만 읽을 수 있다. */
const StateContext = createContext<RefObject<ListState> | null>(null);

const RowContent = ({ item }: { item: object }) => {
	const state = use(ListStateContext);
	const shared = use(StateContext);
	useEffect(() => {
		if (shared) shared.current = state;
	});
	return use(RowContext)(item as never);
};

/** 구역의 이름표가 줄의 것과 같아도 섞이지 않게 한다. */
const sectionKey = (id: Key) => `ui-section:${typeof id}:${id}`;

/** 실제로 밀리는 상자. 높이를 안 준 목록은 스스로 밀리지 않고 그것을 담은 상자나 화면이 밀린다. */
const scrollerOf = (list: HTMLElement): Element => {
	for (let box: HTMLElement | null = list; box !== null; box = box.parentElement) {
		if (box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY)) return box;
	}
	return document.scrollingElement ?? document.documentElement;
};

/** 어림한 높이로 밀고, 그 자리의 줄을 재면 자리가 바뀐다. 두 프레임 이어 그대로일 때까지 다시 맞춘다. */
const MAX_CORRECTIONS = 20;

/**
 * 수천 줄의 목록. 보이는 줄만 그리지만 낭독기에는 전체 개수와 몇 번째인지를 알린다.
 *
 * 한 겹의 고르는 목록만 맡는다. 수백 줄까지는 `List`, 열이 있으면 `Table`, 계층이 있으면 `Tree` 다.
 *
 * 그린 뒤에 높이가 바뀌는 줄은 `react-aria-components` 1.20 부터 다시 잰다.
 */
const VirtualList = <T extends object>({
	label,
	items,
	sections,
	getKey,
	getText,
	children,
	onAction,
	opensOn = "doublePress",
	size = "md",
	estimatedRowHeight,
	emptyState,
	className,
	ref,
	...rest
}: VirtualListProps<T>) => {
	const list = useRef<HTMLDivElement>(null);
	const layout = useMemo(() => new ListLayout<object>(), []);
	const { height, heightSm } = useDensity();
	const estimated = estimatedRowHeight ?? (size === "sm" ? heightSm : height);
	const isSectioned = sections !== undefined;
	const isSelectable = (rest.selectionMode ?? "none") !== "none";
	const isInteractive = onAction !== undefined || isSelectable;
	const opensOnPress = isSelectable && onAction !== undefined && opensOn === "press";
	// 열 수도 있는 목록의 `"toggle"` 은 고른 것이 없는 동안 누를 때마다 연다. 마우스로는 고를 길이 없다.
	const selectionBehavior = opensOnPress ? "replace" : (rest.selectionBehavior ?? (onAction && "replace"));
	const selection = { ...rest, selectionBehavior };

	const state = useRef<ListState>(null);
	const open = (key: Key) => {
		// `sections` 는 구역마다 찾는다. 줄을 합친 배열을 그릴 때마다 만들지 않는다.
		const groups: readonly (readonly T[])[] = sections?.map((section) => section.items) ?? [items ?? []];
		for (const group of groups) {
			const item = group.find((each) => getKey(each) === key);
			if (item !== undefined) return onAction?.(item);
		}
	};

	// 줄은 항목마다 한 번 만든 것을 다시 쓴다. 앱이 바꿔 준 `onAction` 은 여기서 읽는다.
	const latestOpen = useRef(open);
	useEffect(() => {
		latestOpen.current = open;
	});

	const drawRow = (item: object) => {
		const key = getKey(item as T);
		return (
			<AriaListBoxItem
				id={key}
				textValue={getText(item as T)}
				className={virtualRowCva({ size, interactive: isInteractive, sectioned: isSectioned })}
				onPress={
					opensOnPress
						? (event) => {
								// 손가락과 낭독기의 누름은 react-aria 가 연다. 두 번 누르기의 둘째는 이미 연 것이다.
								const isRepeat = ((window.event as MouseEvent | undefined)?.detail ?? 0) > 1;
								if (event.pointerType !== "mouse" || event.metaKey || event.ctrlKey || event.shiftKey || isRepeat)
									return;
								latestOpen.current(key);
							}
						: undefined
				}
			>
				<RowContent item={item} />
			</AriaListBoxItem>
		);
	};

	// 서버가 그린 안쪽 상자의 높이가 CSP 에 막히면 목록이 끝까지 밀리지 않는다.
	const { key: drawn, ref: checkBlocked } = useRedrawWhenBlocked();
	const root = useCallback(
		(element: HTMLDivElement | null) => {
			list.current = element;
			checkBlocked(element);
		},
		[checkBlocked],
	);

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
				if (mine !== turn || element === null) return;
				if (rect === undefined) {
					// 막 그린 목록은 줄의 자리가 아직 없다. 앱이 처음 그리자마자 부르는 일이 흔하다.
					left -= 1;
					if (left > 0) requestAnimationFrame(step);
					return;
				}
				const scroller = scrollerOf(element);
				const before = scroller.scrollTop;
				// 밀리는 상자 안에서 목록의 첫 줄이 있는 자리. 스스로 밀리면 0 이다.
				const page = scroller === document.scrollingElement;
				const start =
					element.getBoundingClientRect().top -
					element.scrollTop -
					(page ? 0 : scroller.getBoundingClientRect().top + scroller.clientTop) +
					before +
					element.clientTop;
				const top = start + rect.y;
				const bottom = start + rect.maxY;
				// 위로 밀 때는 그 위의 머리까지 보인다. 화살표로 갈 때는 줄의 `scroll-margin` 이 같은 일을 한다.
				const heading = isSectioned ? heightSm : 0;
				if (top - heading < before || rect.height > scroller.clientHeight) scroller.scrollTop = top - heading;
				else if (bottom > before + scroller.clientHeight) scroller.scrollTop = bottom - scroller.clientHeight;
				steady = Math.abs(scroller.scrollTop - before) < 1 ? steady + 1 : 0;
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
	}, [layout, isSectioned, heightSm]);

	return (
		<RowContext value={children}>
			<StateContext value={state}>
				<Virtualizer
					key={drawn}
					layout={layout}
					layoutOptions={useMemo(
						() => ({ estimatedRowHeight: estimated, estimatedHeadingHeight: heightSm }),
						[estimated, heightSm],
					)}
					shouldObserveItemSize
				>
					<AriaListBox
						{...selection}
						onSelectionChange={afterLeavingField(selection.onSelectionChange)}
						ref={root}
						aria-label={label}
						items={(sections?.filter((section) => section.items.length > 0) ?? items) as readonly object[]}
						dependencies={[size, isInteractive, opensOnPress, isSectioned]}
						onAction={
							onAction &&
							((key) => {
								if (opensOnPress) {
									// 마우스는 누를 때 이미 열었다. 나머지는 열기만 하고 고르지는 않으므로 여기서 고른다.
									if (window.event?.type === "dblclick") return;
									const manager = state.current?.selectionManager;
									if (manager?.selectionBehavior === "replace" && !manager.isSelected(key))
										manager.replaceSelection(key);
								}
								open(key);
							})
						}
						renderEmptyState={() => emptyState}
						className={twMerge(VIRTUAL_LIST, className)}
					>
						{sections === undefined
							? drawRow
							: (given) => {
									const section = given as VirtualListSection<T>;
									return (
										<AriaListBoxSection id={sectionKey(section.id)}>
											<Header className={VIRTUAL_HEADING}>{section.title}</Header>
											<Collection items={section.items as readonly object[]}>{drawRow}</Collection>
										</AriaListBoxSection>
									);
								}}
					</AriaListBox>
				</Virtualizer>
			</StateContext>
		</RowContext>
	);
};

export { VirtualList };
export type { VirtualListHandle, VirtualListItemsProps, VirtualListOwnProps, VirtualListProps, VirtualListSection };
