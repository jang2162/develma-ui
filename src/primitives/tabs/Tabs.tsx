import {
	Children,
	cloneElement,
	createContext,
	isValidElement,
	type ReactElement,
	type ReactNode,
	type RefObject,
	useContext,
	useEffect,
	useRef,
} from "react";
import {
	Tab as AriaTab,
	TabList as AriaTabList,
	TabPanel as AriaTabPanel,
	Tabs as AriaTabs,
	type Key,
	TabListStateContext,
} from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import { afterLeavingField } from "../../leave-field.ts";
import { twMerge } from "../../tw.ts";
import { SteadyText } from "../SteadyText.tsx";
import { tabCva, tabListCva, tabsRootCva, type TABS_ORIENTATION, type TABS_VARIANT } from "./tabs.styles.ts";

type TabsProps = {
	/**
	 * <TabList> + <TabPanel> 들. **직계 자식만 지원** — 조건부 렌더 그룹을 Fragment(`<>`)로
	 * 감싸지 말 것(배열이나 단일 조건부 엘리먼트는 지원, `{cond && <TabPanel/>}` 등).
	 */
	children: ReactNode;
	orientation?: TABS_ORIENTATION;
	/** automatic: 포커스 이동만으로 선택+패널 전환 / manual: Enter·Space 로 확정 */
	keyboardActivation?: "automatic" | "manual";
	selectedKey?: Key;
	defaultSelectedKey?: Key;
	onSelectionChange?: (key: Key) => void;
	/** 전체 비활성 */
	isDisabled?: boolean;
	className?: string;
};

/**
 * Tabs 루트가 orientation 을 TabList 에 동기적으로 내려보낸다. TabList "자기 자신"의
 * 렌더 함수 안에서 읽으므로 Context 로 충분하다 — RAC 컬렉션 스캔(숨은 트리 → node.props
 * 스냅샷으로 재렌더)을 거치는 건 Tab 뿐이다. Tab 에 내려줄 값은 Context 가 아니라
 * TabList 가 cloneElement 로 굽는다(design spec "구현상 제약" 절 참고).
 */
const TabsOrientationContext = createContext<TABS_ORIENTATION>("horizontal");

/**
 * 콘텐츠 **패널 전환**용 탭. RAC `Tabs`/`TabList`/`Tab`/`TabPanel` 을 그대로 래핑한다.
 * "여러 개 중 하나 선택"이라는 점에서 `SegmentedControl`과 비슷해 보이지만 역할이 다르다 —
 * SegmentedControl 은 선택 액션(role="radiogroup"/"radio"), Tabs 는 콘텐츠 탐색
 * (role="tablist"/"tab"/"tabpanel", aria-controls 로 패널과 연결)이다.
 */
const Tabs = ({
	orientation = "horizontal",
	keyboardActivation = "automatic",
	selectedKey,
	defaultSelectedKey,
	onSelectionChange,
	isDisabled,
	children,
	className,
}: TabsProps) => {
	return (
		<AriaTabs
			orientation={orientation}
			keyboardActivation={keyboardActivation}
			selectedKey={selectedKey}
			defaultSelectedKey={defaultSelectedKey}
			onSelectionChange={afterLeavingField(onSelectionChange)}
			isDisabled={isDisabled}
			className={(rp) => twMerge(tabsRootCva({ orientation: rp.orientation as TABS_ORIENTATION }), className)}
		>
			<TabsOrientationContext value={orientation}>{children}</TabsOrientationContext>
		</AriaTabs>
	);
};

/** TabList → Tab 으로 cloneElement 주입되는 스타일 값(공개 계약 아님, Tab 에서 옵션 오버라이드 가능). */
type TabStyleInjection = {
	variant: TABS_VARIANT;
	size: CONTROL_SIZE;
	orientation: TABS_ORIENTATION;
};

/** 좁은 탭 줄에서 고른 탭이 잘린 자리에 있으면 줄을 민다. `scrollIntoView` 는 화면까지 밀어서 쓰지 않는다. */
const useRevealSelected = (list: RefObject<HTMLElement | null>) => {
	const state = useContext(TabListStateContext);
	const selectedKey = state?.selectedKey;
	// 탭은 줄보다 한 박자 늦게 그려진다. 수가 바뀔 때마다 밀면 사람이 밀어 둔 줄이 되돌아간다.
	const hasTabs = (state?.collection.size ?? 0) > 0;
	useEffect(() => {
		const element = list.current;
		if (!element) return;
		const reveal = () => {
			const box = element.getBoundingClientRect();
			const tab = element.querySelector('[role="tab"][aria-selected="true"]')?.getBoundingClientRect();
			if (!tab) return;
			if (tab.left < box.left) element.scrollLeft += tab.left - box.left;
			else if (tab.right > box.right) element.scrollLeft += tab.right - box.right;
		};
		reveal();
		// 폭이 줄거나, 숨겨 둔 줄이 보일 때. 앱의 시험이 도는 jsdom 에는 이것이 없다.
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(reveal);
		observer.observe(element);
		return () => observer.disconnect();
	}, [list, selectedKey, hasTabs]);
};

type TabListProps = {
	/**
	 * <Tab> 들. **직계 자식만 지원** — 조건부 렌더 그룹을 Fragment(`<>`)로 감싸지 말 것
	 * (배열이나 단일 조건부 엘리먼트는 지원). `TabList` 가 `variant`/`size`/`orientation` 을 각 `<Tab>` 에 `cloneElement` 로 주입하는데, `Children.map` 은
	 * Fragment 를 하나의 불투명한 자식으로 보고 그 내부까지 내려가지 않는다 — Fragment 로
	 * 묶인 `<Tab>` 들은 주입이 조용히 무시된다(크래시 없이 기본 스타일로 렌더).
	 */
	children: ReactNode;
	/** 강조 스타일 — underline(밑줄, 기본) | pill(채움) */
	variant?: TABS_VARIANT;
	size?: CONTROL_SIZE;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	className?: string;
};

const TabList = ({
	children,
	variant = "underline",
	size = "md",
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	className,
}: TabListProps) => {
	const orientation = useContext(TabsOrientationContext);
	const list = useRef<HTMLDivElement>(null);
	useRevealSelected(list);

	/*
	 * RAC 는 <TabList>{...children}</TabList> 의 각 <Tab> 을 숨은 트리에서 한 번 렌더해
	 * node.props 스냅샷을 만들고, 실제 화면은 그 스냅샷만으로 다시 그린다(원래 JSX 위치가
	 * 아니라 TabList 내부 CollectionRoot 위치에서 별도 함수 호출로). 그래서 <Tab> 을 감싼
	 * Context Provider 는 최종 렌더에 반영되지 않는다 — variant/size/orientation 을
	 * cloneElement 로 각 <Tab> 의 실제 props 에 굽는다(design spec "구현상 제약" 절,
	 * react-aria createLeafComponent 소스 실측 근거).
	 *
	 * <Tab> 이 자기 값을 이미 명시했으면 그 값을 보존한다(TabList 값으로 덮어쓰지 않음) —
	 * TabProps 가 이 3개를 공개 오버라이드로 노출하므로, 여기서 무조건 덮어쓰면 그 계약이
	 * 거짓이 된다(예: <TabList size="md"><Tab size="sm">).
	 */
	const styledChildren = Children.map(children, (child) => {
		if (!isValidElement(child)) return child;
		const typedChild = child as ReactElement<Partial<TabStyleInjection>>;
		return cloneElement(typedChild, {
			variant: typedChild.props.variant ?? variant,
			size: typedChild.props.size ?? size,
			orientation: typedChild.props.orientation ?? orientation,
		});
	});

	return (
		<AriaTabList
			ref={list}
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledBy}
			className={(rp) => twMerge(tabListCva({ variant, orientation: rp.orientation as TABS_ORIENTATION }), className)}
		>
			{styledChildren}
		</AriaTabList>
	);
};

type TabProps = {
	id: Key;
	children: ReactNode;

	/** 주면 탭이 `<a>` 가 된다. 화면마다 주소가 있는 탭에 쓴다. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
	href?: string;

	isDisabled?: boolean;
	className?: string;
} & Partial<TabStyleInjection>;

const Tab = ({
	id,
	children,
	href,
	isDisabled,
	className,
	variant = "underline",
	size = "md",
	orientation = "horizontal",
}: TabProps) => {
	return (
		<AriaTab
			id={id}
			href={href}
			isDisabled={isDisabled}
			className={twMerge(tabCva({ variant, orientation, size }), className)}
		>
			<IconSizeContext value={size === "sm" ? "control-sm" : "control"}>
				<SteadyText>{children}</SteadyText>
			</IconSizeContext>
		</AriaTab>
	);
};

type TabPanelProps = {
	/** 대응하는 Tab.id */
	id: Key;
	children: ReactNode;
	/** 선택되지 않아도 DOM 에 유지(RAC 그대로 노출) */
	shouldForceMount?: boolean;
	className?: string;
};

const TabPanel = ({ id, children, shouldForceMount, className }: TabPanelProps) => {
	return (
		<AriaTabPanel
			id={id}
			shouldForceMount={shouldForceMount}
			className={twMerge(
				"ui:text-base ui:outline-focus ui:w-full ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
				className,
			)}
		>
			{children}
		</AriaTabPanel>
	);
};

export { Tab, TabList, TabPanel, Tabs };
export type { TabListProps, TabPanelProps, TabProps, TabsProps };
