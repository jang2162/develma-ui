import { type ReactNode, useContext } from "react";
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
import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";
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

	isDisabled?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	name?: string;
	"aria-label"?: string;

	/** ComboboxItem 목록 */
	children: ReactNode;
};

const Combobox = (props: ComboboxProps) => {
	const ctxSize = useContext(ControlSizeContext);

	const { className, size = ctxSize ?? "md", shape = "rounded", placeholder, children, ...rest } = props;

	const control = useFieldValidatedControl(rest, "onSelectionChange");
	const scope = useScopeAttributes();

	return (
		<AriaComboBox {...control} className={twMerge(comboboxCva({ size, shape }), className)}>
			<AriaInput placeholder={placeholder} className={INPUT_ELEMENT} />

			{/* RAC 토글 버튼 — ButtonContext 로 자동 배선되고 접근명(aria-label/labelledby)도 RAC 가 준다.
			    excludeFromTabOrder 이므로 자체 포커스 링은 필요 없다(그룹이 input 포커스 시 링을 그린다). */}
			<Button className="ui:text-muted ui:flex ui:shrink-0 ui:cursor-pointer ui:items-center ui:self-stretch ui:px-1 ui:outline-none">
				<IconSizeContext value={CONTROL_ICON_SIZE[size]}>
					<SystemIcon name="chevronDown" />
				</IconSizeContext>
			</Button>

			<Popover {...scope} className={twMerge(OVERLAY_SURFACE_BASE, "ui:min-w-[var(--trigger-width)] ui:p-1")}>
				<ListBox className="ui:max-h-60 ui:overflow-auto ui:outline-none">{children}</ListBox>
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
