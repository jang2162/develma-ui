import {
	type ComponentProps,
	createContext,
	type MouseEvent,
	type ReactNode,
	type Ref,
	type RefObject,
	use,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { ListDropTargetDelegate, ListKeyboardDelegate, mergeProps, useFocusable, useObjectRef } from "react-aria";
import {
	type DragAndDropHooks,
	type ItemDropTarget,
	type Key,
	Tab as AriaTab,
	TabList as AriaTabList,
	TabListStateContext,
	useDragAndDrop,
} from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { type PointerDrag, usePointerReorder } from "../../pointer-reorder.ts";
import { InsetIconButton } from "../../primitives/InsetIconButton.tsx";
import { Tooltip } from "../../primitives/tooltip/Tooltip.tsx";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { reorder } from "../reorder-list/reorder.ts";
import {
	DOC_TAB_CLOSE,
	DOC_TAB_LANDING,
	DOC_TAB_LIST,
	DOC_TAB_NAME,
	DOC_TAB_UNSAVED,
	docTabCva,
	docTabDropCva,
	docTabLabelCva,
} from "./doc-tabs.styles.ts";

/** 탭을 띠 밖으로 끄는 동안 알리는 것. 좌표는 브라우저의 `PointerEvent` 와 같고, 창 밖에서도 온다. */
type DocTabDragEvent<T> = {
	/**
	 * - `move`: 띠 밖에서 움직인다.
	 * - `return`: 띠로 돌아왔거나, Escape 를 눌렀거나, 창이 포커스를 잃었다. 보이던 표시를 지운다.
	 * - `drop`: 띠 밖에 놓았다. 목록은 그대로이니 앱이 옮긴다.
	 */
	type: "move" | "return" | "drop";
	item: T;
	/** 포인터가 이 창 밖에 있는가. 놓으면 새 창으로 떼어 내는 앱이 본다. */
	isOutsideWindow: boolean;

	clientX: number;
	clientY: number;
	screenX: number;
	screenY: number;

	/** 탭의 왼쪽 위에서 누른 자리까지. 새 창을 포인터 아래에 맞출 때 쓴다. */
	offsetX: number;
	offsetY: number;

	/** 탭의 폭. 다른 띠에서 자리를 벌려 보일 때 쓴다. */
	width: number;
};

type DocTabListProps<T> = {
	/** `role="tablist"` 요소. 다른 띠에서 끌어온 탭의 자리를 `docTabIndexAt` 으로 물을 때 쓴다. */
	ref?: Ref<HTMLDivElement>;

	/** 띠의 접근명: `열린 문서` */
	label: string;

	items: readonly T[];

	/** 탭의 키. `Tabs` 의 `selectedKey`, `TabPanel` 의 `id` 와 같은 값이다. */
	getKey: (item: T) => Key;

	/** 탭의 이름. 길면 줄인다. */
	getText: (item: T) => string;

	/**
	 * 닫으라고 했다. 닫기 단추, 가운데 단추, 탭에서 Delete 나 Backspace 가 부른다.
	 *
	 * 정말 닫을지(저장을 물을지)와 다음에 고를 탭은 앱이 정한다. `items` 에서 빼면서 `selectedKey` 를 함께 바꾼다.
	 */
	onClose: (item: T) => void;

	/** 닫기 단추의 접근명 */
	closeLabel?: (name: string) => string;

	/** 저장 안 된 문서인가. 이름 뒤에 점을 찍고 낭독기에도 알린다. */
	isUnsaved?: (item: T) => boolean;

	/** 점의 접근명 */
	unsavedLabel?: string;

	/** 바뀐 순서의 목록 전체. 순서가 그대로면 부르지 않는다. 안 주면 띠 안에서 끌리지 않는다. */
	onReorder?: (items: T[]) => void;

	/**
	 * 탭을 띠 밖으로 끌었다. 주면 마우스와 펜으로 다른 칸, 다른 띠, 창 밖까지 끌 수 있다. 어디에 놓을 수 있는지와 놓았을 때 할 일은
	 * 앱이 정한다. 끌지 않고도 할 수 있게 메뉴에 같은 일을 둔다.
	 */
	onDragOutside?: (event: DocTabDragEvent<T>) => void;

	/** 다른 데서 끌어온 탭이 들어갈 자리에 선을 긋는다. 그 번호의 탭 앞이고, 탭의 수와 같으면 맨 뒤다. */
	landingIndex?: number | null;

	/**
	 * 마우스로 탭을 눌러도 포커스를 옮기지 않는다. 치던 편집기가 포커스를 그대로 쥐고, 이어 누른 Delete 가 문서를 닫지 않는다.
	 *
	 * 칸을 떠날 때 저장하는 화면이면 앱이 `onSelectionChange` 에서 저장한다. 떠나지 않으므로 `blur` 가 오지 않는다.
	 */
	preventFocusOnPress?: boolean;

	/** 키보드로 순서를 바꾸는 방법. 낭독기가 탭의 설명으로 읽는다. */
	reorderHint?: string;

	/** 이름 앞의 아이콘 */
	getIcon?: (item: T) => ReactNode;

	/** 이름 뒤의 짧은 표시. 줄어들지 않는다. */
	getBadge?: (item: T) => ReactNode;

	/** 올리거나 포커스하면 보일 설명(문서의 경로). 안 주면 이름이 잘렸을 때만 이름을 보인다. */
	getTooltip?: (item: T) => ReactNode;

	/** 탭을 오른쪽 단추로 눌렀다. 브라우저의 메뉴를 막으려면 `event.preventDefault()` 를 부른다. */
	onContextMenu?: (item: T, event: MouseEvent<HTMLElement>) => void;

	size?: CONTROL_SIZE;
	className?: string;
};

type DragState = ReturnType<NonNullable<DragAndDropHooks["useDraggableCollectionState"]>>;
type DropState = ReturnType<NonNullable<DragAndDropHooks["useDroppableCollectionState"]>>;

/** 띠가 탭에 내려 주는 것. 탭의 JSX 는 react-aria 가 목록을 모을 때 만들어져서, 화면에 있는 띠의 것은 컨텍스트로만 닿는다. */
const StripContext = createContext<{
	hooks: Required<DragAndDropHooks>;
	dragState: DragState;
	dropState: DropState;
	/** 순서를 바꾸는 방법을 적은 요소. 순서가 잠겼으면 없다. */
	hintId: string | undefined;
	pointerDrag: PointerDrag | null;
	landingIndex: number | null;
	preventFocusOnPress: boolean;
} | null>(null);

/** 닫을지 물은 창이 사라지는 동안 기다리는 시간. 창 안에 있던 포커스는 창이 다 사라진 뒤에야 갈 곳을 잃는다. */
const DIALOG_EXIT_MS = 1000;

/** 포커스가 띠의 바깥에 뜬 창에 있는가. 띠를 담은 대화상자는 기다릴 창이 아니다. */
const isInOtherDialog = (strip: HTMLElement) => {
	const dialog = document.activeElement?.closest('[role="dialog"], [role="alertdialog"]');
	return dialog != null && !dialog.contains(strip);
};

const DropMark = ({ target }: { target: ItemDropTarget }) => {
	const { hooks, dropState } = use(StripContext)!;
	const ref = useRef<HTMLSpanElement>(null);
	const { dropIndicatorProps, isHidden, isDropTarget } = hooks.useDropIndicator({ target }, dropState, ref);
	if (isHidden) return null;
	return (
		<span
			{...dropIndicatorProps}
			ref={ref}
			role="button"
			data-drop-target={isDropTarget || undefined}
			className={docTabDropCva({ edge: target.dropPosition === "after" ? "after" : "before", active: isDropTarget })}
		/>
	);
};

const LandingMark = ({ edge }: { edge: "before" | "after" }) => (
	<span aria-hidden="true" data-doc-tab-landing="" className={docTabDropCva({ edge, active: true })} />
);

/** 누를 때 포커스를 안 옮긴다. `pointerdown` 과 `click` 까지 막아야 `leave-field.ts` 도 포커스를 안 옮긴다. */
const keepFocus = (event: MouseEvent) => event.button === 0 && event.preventDefault();
const KEEP_FOCUS = { onPointerDownCapture: keepFocus, onMouseDown: keepFocus, onClickCapture: keepFocus };

type DocTabLabelProps = ComponentProps<"div"> & { tabKey: Key; onDelete: () => void };

/** `role="tab"` 요소. react-aria 의 탭에 끌기와 닫는 키를 얹는다. */
const DocTabLabel = ({ tabKey, onDelete, ref: refProp, ...props }: DocTabLabelProps) => {
	const { hooks, dragState, hintId, preventFocusOnPress } = use(StripContext)!;
	const ref = useObjectRef(refProp);
	// 탭에서는 Enter 가 고르기다. 그래서 끌기는 Alt 와 함께 누를 때만 시작한다.
	const { dragProps } = hooks.useDraggableItem({ key: tabKey, hasAction: true }, dragState);
	// react-aria 의 설명은 쓰지 않는다. 화면을 막 열었을 때 「누르면 끌기를 시작한다」 고 하는데, 탭은 누르면 골라진다.
	const { focusableProps } = useFocusable({ excludeFromTabOrder: true }, ref);
	const describedBy = [focusableProps["aria-describedby"], hintId].filter(Boolean).join(" ");

	return (
		<div
			{...mergeProps(focusableProps, dragProps, props, preventFocusOnPress ? KEEP_FOCUS : {}, {
				onKeyDown: (event: React.KeyboardEvent) => {
					if (event.key !== "Delete" && event.key !== "Backspace") return;
					if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
					event.preventDefault();
					onDelete();
				},
			})}
			ref={ref}
			aria-describedby={describedBy === "" ? undefined : describedBy}
			aria-keyshortcuts={hintId === undefined ? "Delete" : "Delete Alt+Enter"}
		/>
	);
};

type DocTabProps<T> = {
	item: T;
	tabProps: ComponentProps<"div">;
	index: number;
	isLast: boolean;
	onClose: (item: T) => void;
} & Pick<DocTabListProps<T>, "getKey" | "getText" | "getTooltip" | "onContextMenu"> &
	Required<Pick<DocTabListProps<T>, "closeLabel" | "size">>;

/**
 * 닫기 단추는 `role="tab"` 의 안이 아니라 옆에 둔다. 탭의 자식은 낭독기에 없는 것이 되고(ARIA 의 `children presentational`),
 * 단추의 이름이 탭 이름에 섞이고, VoiceOver 가 탭을 고르려다 안의 단추를 누른다. 단추는 Tab 자리가 아니다. 키보드로는 탭에서 Delete 다.
 */
const DocTab = <T,>({
	item,
	tabProps,
	index,
	isLast,
	getKey,
	getText,
	getTooltip,
	onContextMenu,
	onClose,
	closeLabel,
	size,
}: DocTabProps<T>) => {
	const { dragState, pointerDrag, landingIndex } = use(StripContext)!;
	const dragging = pointerDrag?.index === index ? pointerDrag : null;
	const [isCut, setCut] = useState(false);
	const key = getKey(item);
	const text = getText(item);
	const tooltip = getTooltip?.(item) ?? (isCut ? text : undefined);

	// 올린 뒤에 재면 늦다. 툴팁은 올리는 순간에 꺼져 있으면 뜨지 않는다.
	const root = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const name = root.current?.querySelector("[data-doc-tab-name]");
		setCut(name != null && name.scrollWidth > name.clientWidth);
	});
	const close = () => onClose(item);
	const closeOnMiddle = (event: MouseEvent) => {
		if (event.button === 1) close();
	};

	return (
		<span
			ref={root}
			role="presentation"
			data-doc-tab=""
			data-selected={tabProps["aria-selected"] || undefined}
			className={docTabCva({
				size,
				dragging: dragState.isDragging(key) || dragging?.isOutside === true,
				held: dragging?.isOutside === false,
			})}
			// 가운데 단추: 누를 때 막지 않으면 Windows 의 브라우저가 자동 스크롤을 켠다.
			onMouseDown={(event) => event.button === 1 && event.preventDefault()}
			onAuxClick={closeOnMiddle}
			// 예전 WebKit(macOS 15.1 까지)은 가운데 단추도 `click` 으로 보낸다.
			onClick={closeOnMiddle}
			onContextMenu={onContextMenu && ((event) => onContextMenu(item, event))}
		>
			<Tooltip content={tooltip} isDisabled={tooltip === undefined || pointerDrag !== null} placement="bottom">
				<DocTabLabel {...tabProps} tabKey={key} onDelete={close} />
			</Tooltip>
			<InsetIconButton
				size={size}
				label={closeLabel(text)}
				icon={<SystemIcon name="close" />}
				excludeFromTabOrder
				className={DOC_TAB_CLOSE}
				// 마우스로 닫을 때 편집기에서 치던 자리를 빼앗지 않는다.
				onMouseDown={(event) => event.preventDefault()}
				preventFocusOnPress
				onClick={close}
			/>
			<DropMark target={{ type: "item", key, dropPosition: "before" }} />
			{isLast ? <DropMark target={{ type: "item", key, dropPosition: "after" }} /> : null}
			{landingIndex === index ? <LandingMark edge="before" /> : null}
			{isLast && landingIndex !== null && landingIndex > index ? <LandingMark edge="after" /> : null}
		</span>
	);
};

/** 포커스를 쥔 채로 사라진 요소를 찾는다. 빈 데를 눌러 포커스를 놓은 것과 가른다. */
const useLastFocused = (): RefObject<Element | null> => {
	const last = useRef<Element | null>(null);
	useEffect(() => {
		last.current = document.activeElement;
		const onFocusIn = (event: FocusEvent) => {
			last.current = event.target as Element;
		};
		const onFocusOut = (event: FocusEvent) => {
			const target = event.target as Element;
			// 요소가 떼어질 때 이 이벤트를 보내는 브라우저가 있다. 그때는 떼어진 뒤에 봐야 안다.
			queueMicrotask(() => {
				if (last.current === target && target.isConnected) last.current = null;
			});
		};
		document.addEventListener("focusin", onFocusIn);
		document.addEventListener("focusout", onFocusOut);
		return () => {
			document.removeEventListener("focusin", onFocusIn);
			document.removeEventListener("focusout", onFocusOut);
		};
	}, []);
	return last;
};

/**
 * 닫힌 탭이나 그 패널이 포커스를 쥐고 있었으면 띠로 옮긴다. 단축키나 메뉴로 닫아도 같다. 다른 데에 있으면 건드리지 않는다.
 *
 * 고른 탭을 닫았으면 앱이 새로 고른 탭, 아니면 옆 탭, 탭이 없으면 띠다.
 */
const useFocusAfterClose = (ref: RefObject<HTMLElement | null>, keys: Key[], selectedKey: Key | null) => {
	const last = useLastFocused();
	const previous = useRef({ keys, selectedKey });

	useEffect(() => {
		const was = previous.current;
		previous.current = { keys, selectedKey };
		const left = new Set(keys);
		const at = was.keys.findIndex((key) => !left.has(key));
		if (at < 0) return;

		const isGone = () => {
			const element = last.current;
			if (element === null) return false;
			// 앱의 목록에서 빠졌어도 탭 요소는 한 박자 늦게 떼어진다.
			const key = ref.current?.contains(element) ? element.closest<HTMLElement>("[data-key]")?.dataset.key : undefined;
			return !element.isConnected || (key !== undefined && !keys.some((each) => String(each) === key));
		};
		const wasHeld = isGone();
		const neighbor = was.keys.slice(at).find((key) => left.has(key)) ?? was.keys[at - 1];
		const isSelectedClosed = was.selectedKey !== null && !left.has(was.selectedKey);
		const next = isSelectedClosed && selectedKey !== null && left.has(selectedKey) ? selectedKey : neighbor;

		// 옮기기 전에 사람이 띠에서 다시 움직였으면 그것을 되돌리지 않는다. 이어서 누른 Delete 가 엉뚱한 문서를 닫는다.
		let isMoving = false;
		const onMove = (event: Event) => {
			if (ref.current?.contains(event.target as Node)) isMoving = true;
		};
		const stop = () => {
			for (const type of ["keydown", "pointerdown"]) document.removeEventListener(type, onMove, true);
		};
		for (const type of ["keydown", "pointerdown"]) document.addEventListener(type, onMove, true);

		const deadline = performance.now() + DIALOG_EXIT_MS;
		const rescue = () => {
			const strip = ref.current;
			if (strip === null) return stop();
			if (isInOtherDialog(strip) && performance.now() < deadline) {
				requestAnimationFrame(rescue);
				return;
			}
			stop();
			if (isMoving) return;
			const isLost = document.activeElement === null || document.activeElement === document.body;
			// 포커스가 닫힌 탭에 있었으면 react-aria 가 그새 옆 탭으로 옮겼다. 앱이 고른 탭이 그것을 이긴다.
			const isMovedAside = wasHeld && strip.contains(document.activeElement);
			if (!isMovedAside && !(isLost && isGone())) return;
			const tab = next === undefined ? null : strip.querySelector(`[data-key="${CSS.escape(String(next))}"]`);
			((tab as HTMLElement | null) ?? strip).focus();
		};
		requestAnimationFrame(rescue);
	});
};

/** 세로로 이만큼(px) 벗어나도 띠 안이다. 손이 흔들린 것은 떼어 내려는 것이 아니다. */
const SLACK = 28;

const tabsOf = (strip: HTMLElement) => [...strip.querySelectorAll<HTMLElement>("[data-doc-tab]")];

/** 여유 안이라도 다른 띠 위면 그 띠다. */
const isOverOtherStrip = (own: HTMLElement | null, x: number, y: number) => {
	const strip = document.elementFromPoint(x, y)?.closest("[data-doc-tab-list]");
	return strip != null && strip !== own;
};

/**
 * `clientX` 에 놓으면 몇 번째 탭이 되는가. 다른 띠에서 끌어온 탭의 자리를 정할 때 쓴다. 탭의 가운데를 넘으면 그 뒤다.
 *
 * `strip` 은 `DocTabList` 의 `ref` 가 준 요소다. `document.elementFromPoint(x, y)?.closest('[role="tablist"]')` 로 찾아도 된다.
 */
const docTabIndexAt = (strip: HTMLElement, clientX: number): number => {
	const isRtl = getComputedStyle(strip).direction === "rtl";
	return tabsOf(strip).filter((tab) => {
		const { left, width } = tab.getBoundingClientRect();
		return isRtl ? clientX < left + width / 2 : clientX > left + width / 2;
	}).length;
};

type StripProps<T> = DocTabListProps<T> & { children: ReactNode };

const Strip = <T,>({
	ref: refProp,
	label,
	items,
	getKey,
	getText,
	onReorder,
	onDragOutside,
	landingIndex = null,
	preventFocusOnPress = false,
	reorderHint,
	className,
	children,
}: StripProps<T>) => {
	const labels = useLabels();
	const state = use(TabListStateContext)!;
	const { collection, selectionManager, selectedKey, disabledKeys } = state;
	const ref = useObjectRef(refProp);
	const id = useId();
	const hintId = onReorder ? id : undefined;

	const pointerDrag = usePointerReorder(ref, items.map(getKey).join("\n"), {
		axis: "x",
		getElements: tabsOf,
		handle: '[role="tab"]',
		isDisabled: onReorder === undefined && onDragOutside === undefined,
		canReorder: onReorder !== undefined,
		slack: SLACK,
		isElsewhere: (x, y) => isOverOtherStrip(ref.current, x, y),
		onDrop: (order) => onReorder?.(order.map((index) => items[index]!)),
		onOutside:
			onDragOutside &&
			((type, index, point) => {
				const { clientX: x, clientY: y } = point;
				const isOutsideWindow = x < 0 || y < 0 || x >= innerWidth || y >= innerHeight;
				onDragOutside({ type, item: items[index]!, isOutsideWindow, ...point });
			}),
	});

	// 여기서 온 것은 키보드와 낭독기의 옮기기, 손가락으로 길게 누른 끌기다. 마우스와 펜은 위에서 맡는다.
	const { dragAndDropHooks } = useDragAndDrop({
		isDisabled: onReorder === undefined,
		getItems: (keys) => items.filter((item) => keys.has(getKey(item))).map((item) => ({ "text/plain": getText(item) })),
		onReorder: ({ keys, target }) => {
			const next = reorder(items, getKey, keys, target.key, target.dropPosition === "after");
			if (next) onReorder?.(next);
		},
	});
	const hooks = dragAndDropHooks as Required<DragAndDropHooks>;
	const dragState = hooks.useDraggableCollectionState({ collection, selectionManager });
	hooks.useDraggableCollection({}, dragState, ref);
	const dropState = hooks.useDroppableCollectionState({ collection, selectionManager });
	const keyboardDelegate = useMemo(
		() => new ListKeyboardDelegate({ collection, disabledKeys, ref, orientation: "horizontal" }),
		[collection, disabledKeys],
	);
	const dropTargetDelegate = useMemo(
		() => new ListDropTargetDelegate(collection, ref, { orientation: "horizontal" }),
		[collection],
	);
	const { collectionProps } = hooks.useDroppableCollection({ keyboardDelegate, dropTargetDelegate }, dropState, ref);
	// `id` 는 합치지 않는다. react-aria 가 둘을 하나로 맞추면서 탭의 `aria-controls` 와 패널의 `id` 가 어긋난다.
	const { id: _, ...dropProps } = collectionProps;

	/** 고른 탭이 다 보이게 민다. `scrollIntoView` 는 띠를 담은 화면까지 함께 민다. */
	useLayoutEffect(() => {
		const strip = ref.current!;
		const reveal = () => {
			const tab = strip.querySelector<HTMLElement>("[data-doc-tab][data-selected]");
			if (!tab) return;
			const end = tab.offsetLeft + tab.offsetWidth;
			if (tab.offsetLeft < strip.scrollLeft) strip.scrollLeft = tab.offsetLeft;
			else if (end > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = end - strip.clientWidth;
		};
		reveal();
		const observer = new ResizeObserver(reveal);
		observer.observe(strip);
		return () => observer.disconnect();
		// 표시나 순서가 바뀔 때는 하지 않는다. 사람이 밀어 둔 자리를 빼앗지 않는다.
	}, [selectedKey, collection.size]);

	/** 막대를 숨겼으므로 세로 바퀴만 있는 마우스로도 밀리게 한다. 더 갈 데가 없으면 화면에 넘긴다. */
	useEffect(() => {
		const strip = ref.current!;
		const onWheel = (event: WheelEvent) => {
			if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
			const before = strip.scrollLeft;
			strip.scrollLeft += event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
			if (strip.scrollLeft !== before) event.preventDefault();
		};
		strip.addEventListener("wheel", onWheel, { passive: false });
		return () => strip.removeEventListener("wheel", onWheel);
	}, []);

	useFocusAfterClose(ref, items.map(getKey), selectedKey);

	return (
		<StripContext value={{ hooks, dragState, dropState, hintId, pointerDrag, landingIndex, preventFocusOnPress }}>
			<AriaTabList
				aria-label={label}
				className={twMerge(DOC_TAB_LIST, className)}
				ref={ref}
				// `tabIndex`: 탭을 다 닫으면 여기가 포커스를 받는다.
				render={({ children: tabs, ...props }) => (
					<div {...mergeProps(props, dropProps)} data-doc-tab-list="" tabIndex={-1}>
						{tabs}
						{items.length === 0 && landingIndex !== null ? (
							<span aria-hidden="true" className={DOC_TAB_LANDING} />
						) : null}
						{hintId === undefined ? null : (
							<span hidden id={hintId}>
								{reorderHint ?? labels.reorderTabs}
							</span>
						)}
					</div>
				)}
			>
				{children}
			</AriaTabList>
		</StripContext>
	);
};

/**
 * 사용자가 열고 닫는 문서의 탭 띠. `Tabs` 안에서 `TabList` 자리에 둔다. 패널은 그대로 `TabPanel` 이다.
 *
 * 정해진 화면을 오가는 탭은 `TabList` 다. 이쪽은 탭이 늘고 줄어서 닫기, 저장 안 됨, 밀기, 순서 바꾸기가 있고 목록을 앱이 들고 있다.
 *
 * 키보드로는 화살표로 옮기고, Delete 로 닫고, Alt+Enter 로 들어 화살표로 자리를 고른 뒤 Enter 로 놓는다. 고르면 무거운 문서가 바로
 * 열리는 앱은 `Tabs keyboardActivation="manual"` 을 준다.
 *
 * 마우스로 끄는 것은 포인터 이벤트라, 파일 놓기를 받는 Tauri 창에서도 된다. 다른 칸이나 창 밖으로 옮기는 앱은 `onDragOutside` 를 쓴다.
 *
 * @example
 * ```tsx
 * <Tabs selectedKey={current} onSelectionChange={setCurrent}>
 *   <DocTabList label="열린 문서" items={docs} getKey={(doc) => doc.id} getText={(doc) => doc.name} onClose={close} />
 *   <TabPanel id={current}>…</TabPanel>
 * </Tabs>
 * ```
 */
const DocTabList = <T,>(props: DocTabListProps<T>) => {
	const labels = useLabels();
	const { items, getKey, getText, isUnsaved, unsavedLabel = labels.unsaved, getIcon, getBadge, onClose } = props;
	const { closeLabel = labels.closeTab, getTooltip, onContextMenu, size = "md" } = props;

	const tabs = items.map((item, index) => {
		const text = getText(item);
		const badge = getBadge?.(item);
		return (
			<AriaTab
				key={getKey(item)}
				id={getKey(item)}
				// 순서를 바꿀 때 낭독기가 읽는 이름. 타입에는 없지만 컬렉션이 받는다.
				{...{ textValue: text }}
				className={docTabLabelCva({ size })}
				render={(tabProps) => (
					<DocTab
						{...{ item, getKey, getText, getTooltip, onContextMenu, onClose, closeLabel, size }}
						tabProps={tabProps as ComponentProps<"div">}
						index={index}
						isLast={index === items.length - 1}
					/>
				)}
			>
				{getIcon ? <IconSizeContext value="control-sm">{getIcon(item)}</IconSizeContext> : null}
				<span data-doc-tab-name="" data-text={text} className={DOC_TAB_NAME}>
					{text}
				</span>
				{isUnsaved?.(item) ? <span role="img" aria-label={unsavedLabel} className={DOC_TAB_UNSAVED} /> : null}
				{hasContent(badge) ? <span className="ui:shrink-0">{badge}</span> : null}
			</AriaTab>
		);
	});

	// react-aria 는 `Tabs` 의 자식을 보이지 않는 곳에서 한 번 더 그려 탭 목록을 모은다. 그때는 상태가 없다.
	if (use(TabListStateContext) === null) return <AriaTabList>{tabs}</AriaTabList>;
	return <Strip {...props}>{tabs}</Strip>;
};

export { docTabIndexAt, DocTabList };
export type { DocTabDragEvent, DocTabListProps };
