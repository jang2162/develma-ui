import { type CSSProperties, type ReactNode, type RefObject, useContext, useEffect, useRef } from "react";
import {
	type Key,
	Button,
	ComboBox as AriaComboBox,
	Input as AriaInput,
	ListBox,
	ListBoxItem,
	Popover,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, ControlSizeContext, IconSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { SELECTABLE_ITEM } from "../list-item.styles.ts";
import { OVERLAY_LIST, OVERLAY_LIST_PANEL } from "../overlay.styles.ts";
import { comboboxCva } from "./combobox.styles.ts";

/** 메뉴가 열리는 상호작용 (RAC MenuTriggerAction). */
type ComboboxMenuTrigger = "focus" | "input" | "manual";

type ComboboxProps = {
	className?: string;

	/** 사이즈 */
	size?: CONTROL_SIZE;

	/** 모양 */
	shape?: DEFAULT_SHAPE;

	/** 입력 placeholder */
	placeholder?: string;

	/** 선택 키 (Select 와 동일한 이름·의미) */
	selectedKey?: Key | null;
	defaultSelectedKey?: Key | null;
	onSelectionChange?: (key: Key | null) => void;

	/** 입력 텍스트 제어 */
	inputValue?: string;
	defaultInputValue?: string;
	onInputChange?: (value: string) => void;

	/** 목록에 없는 임의 값을 허용할지 */
	allowsCustomValue?: boolean;

	/** 메뉴가 열리는 상호작용 방식 (기본 RAC "input") */
	menuTrigger?: ComboboxMenuTrigger;

	/** 처음 그려질 때 포커스를 받는다. 창 안에 두면 창이 열릴 때다 */
	autoFocus?: boolean;

	isDisabled?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	name?: string;
	"aria-label"?: string;

	/** ComboboxItem 목록 */
	children: ReactNode;
};

/**
 * 목록이 열린 뒤 낮아지면 고르던 항목이 밀려나지 않게 따라간다. 자리를 잡을 때와 휴대폰의 키보드가 올라올 때 낮아진다.
 *
 * `Menu` 와 `Select` 는 react-aria 가 포커스를 가진 항목을 보고 맞춘다. 여기는 포커스가 입력에 있어 그것이 안 된다.
 */
const KeepFocusedInView = ({ list }: { list: RefObject<HTMLDivElement | null> }) => {
	useEffect(() => {
		const box = list.current;
		if (box === null) return;
		const follow = () => {
			const item = box.querySelector("[data-focused]")?.getBoundingClientRect();
			if (item === undefined) return;
			const view = box.getBoundingClientRect();
			// `scrollIntoView` 는 바깥 화면까지 민다.
			if (item.bottom > view.bottom) box.scrollTop += item.bottom - view.bottom;
			else if (item.top < view.top) box.scrollTop -= view.top - item.top;
		};
		let frame = 0;
		// react-aria 도 크기가 바뀌면 상자를 잠깐 키웠다가 자리를 다시 잡고, 그 사이에 스크롤이 밀린다. 그 뒤에 맞춘다.
		const observer = new ResizeObserver(() => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(follow);
		});
		observer.observe(box);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [list]);
	return null;
};

/** react-aria 가 글자 칸에서 잰 폭을 물려 준다. 비우면 `triggerRef` 의 폭을 스스로 잰다. */
const OWN_TRIGGER_WIDTH = { "--trigger-width": undefined } as CSSProperties;

const Combobox = (props: ComboboxProps) => {
	const ctxSize = useContext(ControlSizeContext);

	const { className, size = ctxSize ?? "md", shape = "rounded", placeholder, children, ...rest } = props;

	const control = useFieldValidatedControl(rest, "onSelectionChange");
	const scope = useScopeAttributes();
	const box = useRef<HTMLDivElement>(null);
	const list = useRef<HTMLDivElement>(null);

	return (
		<AriaComboBox {...control} ref={box} className={twMerge(comboboxCva({ size, shape }), className)}>
			<AriaInput placeholder={placeholder} className={INPUT_ELEMENT} />

			{/* RAC 토글 버튼 — ButtonContext 로 자동 배선되고 접근명(aria-label/labelledby)도 RAC 가 준다.
			    excludeFromTabOrder 이므로 자체 포커스 링은 필요 없다(그룹이 input 포커스 시 링을 그린다). */}
			<Button className="ui:text-muted ui:flex ui:shrink-0 ui:cursor-pointer ui:items-center ui:self-stretch ui:ps-2 ui:pe-(--ui-px) ui:outline-none">
				<IconSizeContext value={CONTROL_ICON_SIZE[size]}>
					<SystemIcon name="chevronDown" />
				</IconSizeContext>
			</Button>

			{/* 기준을 안 주면 안쪽 글자 칸에 맞춰, 목록이 칸보다 안으로 들어가고 테두리를 덮는다. */}
			<Popover
				{...scope}
				triggerRef={box}
				offset={4}
				// `scope` 의 `style` 은 앱이 그 영역에 준 색이다. 함께 준다.
				style={{ ...scope.style, ...OWN_TRIGGER_WIDTH }}
				className={twMerge(OVERLAY_LIST_PANEL, "ui:min-w-[var(--trigger-width)]")}
			>
				<KeepFocusedInView list={list} />
				<ListBox ref={list} className={`${OVERLAY_LIST} ui:max-h-60`}>
					{children}
				</ListBox>
			</Popover>
		</AriaComboBox>
	);
};

type ComboboxItemProps = {
	id?: Key;
	textValue?: string;
	isDisabled?: boolean;
	className?: string;
	children: ReactNode;
};

const ComboboxItem = ({ className, children, textValue, ...rest }: ComboboxItemProps) => {
	return (
		<ListBoxItem
			{...rest}
			textValue={textValue ?? (typeof children === "string" ? children : undefined)}
			className={twMerge(SELECTABLE_ITEM, className)}
		>
			{({ isSelected }) => (
				<>
					<span className="ui:truncate">{children}</span>
					{isSelected ? <SystemIcon name="check" size="control" /> : null}
				</>
			)}
		</ListBoxItem>
	);
};

export { Combobox, ComboboxItem };

export type { ComboboxItemProps, ComboboxMenuTrigger, ComboboxProps };
