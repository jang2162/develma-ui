import { createContext, type ReactNode, useContext, useMemo, useRef } from "react";
import {
	type Key,
	Keyboard,
	Text,
	Menu as AriaMenu,
	MenuItem as AriaMenuItem,
	MenuSection as AriaMenuSection,
	Header,
	MenuTrigger,
	OverlayTriggerStateContext,
	Popover,
	Separator,
} from "react-aria-components";

import type { COLOR } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import { HideOutside } from "../../hide-outside.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useSteadyProps } from "../../steady-props.ts";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { hasContent } from "../../utils.ts";
import { AfterClose } from "../after-close.tsx";
import { OVERLAY_LIST } from "../overlay.styles.ts";
import {
	menuCheckCva,
	menuItemCva,
	menuPanelCva,
	menuSectionLabelCva,
	menuSeparatorCva,
	menuShortcutCva,
} from "./menu.styles.ts";
import { useTabCloses } from "./useTabCloses.ts";

/** 열린 메뉴만 읽는다. 닫혀 있는 메뉴는 항목이 바뀌어도 다시 그리지 않는다. */
const MenuItemsContext = createContext<ReactNode>(null);

const MenuBody = () => {
	const state = useContext(OverlayTriggerStateContext);
	const menu = useRef<HTMLDivElement>(null);
	useTabCloses(menu, () => state?.close());
	return (
		<AriaMenu ref={menu} className={OVERLAY_LIST}>
			{useContext(MenuItemsContext)}
		</AriaMenu>
	);
};

type MenuProps = {
	/** 트리거 요소 — 임의의 버튼(Button·IconButton 등) */
	trigger: ReactNode;

	/** MenuItem / MenuSection / MenuSeparator */
	children: ReactNode;

	/** 배치. `bottom` 은 단추의 가운데에, `bottom start` 는 단추의 왼쪽 끝에 맞춘다. 자리가 없으면 반대쪽으로 뒤집힌다 */
	placement?: "top" | "top start" | "top end" | "bottom" | "bottom start" | "bottom end" | "start" | "end";

	/** 트리거와의 거리(px) */
	offset?: number;

	/** 제어 오픈 상태 */
	isOpen?: boolean;

	/** 비제어 초기 오픈 상태 */
	defaultOpen?: boolean;

	/** 오픈 상태 변경 콜백 */
	onOpenChange?: (isOpen: boolean) => void;

	/**
	 * 메뉴가 화면에서 사라지고 포커스가 단추로 돌아간 뒤에 부른다. 항목의 `onAction` 은 메뉴가 닫히기 전에 불리므로, 고른 일이
	 * 다른 곳에 포커스를 주거나 창을 열면 적어 두었다가 여기서 한다.
	 */
	onAfterClose?: () => void;

	/** 패널 className */
	className?: string;
};

const MenuFrame = ({
	trigger,
	placement = "bottom",
	offset = 4,
	isOpen,
	defaultOpen,
	onOpenChange,
	onAfterClose,
	className,
}: Omit<MenuProps, "children">) => {
	const scope = useScopeAttributes();

	return (
		<MenuTrigger isOpen={isOpen} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
			{trigger}
			<Popover {...scope} placement={placement} offset={offset} className={twMerge(menuPanelCva(), className)}>
				<HideOutside />
				<AfterClose run={onAfterClose} />
				<MenuBody />
			</Popover>
		</MenuTrigger>
	);
};

const Menu = ({ children, ...props }: MenuProps) => {
	const steady = useSteadyProps(props);
	const frame = useMemo(() => <MenuFrame {...steady} />, [steady]);
	return <MenuItemsContext value={children}>{frame}</MenuItemsContext>;
};

type MenuItemProps = {
	children: ReactNode;

	/** `selectionMode` 를 쓰는 묶음에서 이 항목의 이름 */
	id?: Key;

	/** 앞에 두는 아이콘. **언제나 장식이다.** 뜻이 있으면 글에 적는다 */
	icon?: ReactNode;

	/** 단축키 표시: `"⌘S"`. 키를 듣는 일은 앱이 한다 */
	shortcut?: ReactNode;

	/** 항목을 골랐을 때 */
	onAction?: () => void;

	/** 주면 링크(`<a>`)로 그린다. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
	href?: string;

	isDisabled?: boolean;

	/** 막혀 있는 까닭. `isDisabled` 일 때만 글 아래에 보인다 */
	disabledReason?: ReactNode;

	/** 항목 색 — 파괴적 동작은 danger */
	color?: "default" | COLOR;

	/** children 이 문자열이 아닐 때 타이프어헤드용 */
	textValue?: string;

	className?: string;
};

const MenuItem = ({
	children,
	icon,
	shortcut,
	disabledReason,
	color = "default",
	textValue,
	className,
	...rest
}: MenuItemProps) => {
	return (
		<AriaMenuItem
			{...rest}
			textValue={textValue ?? (typeof children === "string" ? children : undefined)}
			className={twMerge(menuItemCva({ color }), className)}
		>
			{({ selectionMode, isSelected, isDisabled }) => (
				<IconSizeContext value="control">
					{/* 켜고 끄는 항목은 꺼져 있어도 자리를 비워 글이 나란히 선다. */}
					{selectionMode !== "none" ? (
						<span aria-hidden="true" data-menu-check="" className={menuCheckCva()}>
							{isSelected ? <SystemIcon name="check" /> : null}
						</span>
					) : null}
					{/* `icon` 은 `ReactNode` 라 `<img alt>` 나 이모지도 온다. 접근명에 섞이지 않게 여기서 가린다. */}
					{icon !== undefined ? (
						<span aria-hidden="true" className="ui:flex ui:shrink-0 ui:items-center">
							{icon}
						</span>
					) : null}
					<span className="ui:flex ui:min-w-0 ui:flex-1 ui:flex-col">
						<Text slot="label" className="ui:truncate">
							{children}
						</Text>
						{isDisabled && hasContent(disabledReason) ? (
							<Text slot="description" className="ui:text-sub">
								{disabledReason}
							</Text>
						) : null}
					</span>
					{hasContent(shortcut) ? (
						<Keyboard className={menuShortcutCva({ disabled: isDisabled })}>{shortcut}</Keyboard>
					) : null}
				</IconSizeContext>
			)}
		</AriaMenuItem>
	);
};

type MenuSelectionProps = {
	/** 켜고 끄는 항목. `single` 은 하나만, `multiple` 은 여럿. 항목마다 `id` 를 준다 */
	selectionMode?: "none" | "single" | "multiple";

	/** 켜진 항목(제어) */
	selectedKeys?: Iterable<Key>;

	/** 처음에 켜진 항목(비제어) */
	defaultSelectedKeys?: Iterable<Key>;

	onSelectionChange?: (keys: Set<Key>) => void;
};

type MenuSectionProps = {
	/** 섹션 라벨 — RAC Header 로 렌더 */
	label?: ReactNode;

	/** 시각적 라벨 없이 접근성 그룹 이름만 줄 때 사용 */
	"aria-label"?: string;

	children: ReactNode;

	className?: string;
} & MenuSelectionProps;

/** 묶음마다 켜고 끄는 방식이 다를 수 있어 고르는 일은 `Menu` 가 아니라 여기서 맡는다. */
const MenuSection = ({
	label,
	"aria-label": ariaLabel,
	children,
	onSelectionChange,
	className,
	...selection
}: MenuSectionProps) => {
	return (
		// base 없음 — className 직결이지만 형제(MenuItem 등)와 형태를 맞추려 twMerge 를 거친다.
		<AriaMenuSection
			{...selection}
			onSelectionChange={
				onSelectionChange === undefined ? undefined : (keys) => onSelectionChange(new Set(keys as Iterable<Key>))
			}
			aria-label={ariaLabel}
			className={twMerge(className)}
		>
			{label !== undefined ? <Header className={menuSectionLabelCva()}>{label}</Header> : null}
			{children}
		</AriaMenuSection>
	);
};

type MenuSeparatorProps = {
	className?: string;
};

const MenuSeparator = ({ className }: MenuSeparatorProps) => {
	return <Separator className={twMerge(menuSeparatorCva(), className)} />;
};

export { Menu, MenuItem, MenuSection, MenuSeparator };

export type { MenuItemProps, MenuProps, MenuSectionProps, MenuSelectionProps, MenuSeparatorProps };
