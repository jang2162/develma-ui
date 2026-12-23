import { cva } from "cva";
import { type ReactNode, useContext } from "react";
import {
	type Key,
	Select as AriaSelect,
	Button,
	ListBox,
	ListBoxItem,
	Popover,
	SelectValue,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, ControlSizeContext, IconSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";
import { SELECTABLE_ITEM } from "../list-item.styles.ts";
import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";

/** 폼에 값을 실으려고 react-aria 가 안에 두는 `<select>` 를 숨긴다. 까닭은 `selectionLabelCva` 와 같다. */
const ROOT = "ui:relative ui:inline-flex ui:flex-col ui:*:data-[react-aria-prevent-focus]:sr-only";

const triggerCva = cva({
	base: [
		INPUT_SHELL_BASE,
		"ui:w-full ui:cursor-pointer ui:justify-between ui:gap-2 ui:px-(--ui-px) ui:text-start",
		"ui:focused:border-focus ui:focusvisible:focus-ring",
		// 오류는 바깥 `AriaSelect` 가 단다.
		"ui:boxinvalid:border-danger-text",
	],

	variants: { size: INPUT_SHELL_SIZE, shape: INPUT_SHELL_SHAPE },
});

type SelectProps = {
	className?: string;

	/** 트리거 사이즈 */
	size?: CONTROL_SIZE;

	/** 트리거 모양 */
	shape?: DEFAULT_SHAPE;

	placeholder?: string;

	selectedKey?: Key | null;
	defaultSelectedKey?: Key;
	onSelectionChange?: (key: Key | null) => void;

	isDisabled?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	name?: string;
	"aria-label"?: string;

	/** SelectItem 목록 */
	children: ReactNode;
};

const Select = (props: SelectProps) => {
	const ctxSize = useContext(ControlSizeContext);

	const { className, size = ctxSize ?? "md", shape = "rounded", placeholder, children, ...rest } = props;

	const control = useFieldValidatedControl(rest, "onSelectionChange");
	const scope = useScopeAttributes();

	return (
		<AriaSelect {...control} placeholder={placeholder} className={twMerge(ROOT, className)}>
			<Button className={triggerCva({ size, shape })}>
				<SelectValue className="ui:data-[placeholder]:text-muted ui:truncate" />
				<IconSizeContext value={CONTROL_ICON_SIZE[size]}>
					<SystemIcon name="chevronDown" className="ui:text-muted" />
				</IconSizeContext>
			</Button>

			<Popover {...scope} className={twMerge(OVERLAY_SURFACE_BASE, "ui:min-w-[var(--trigger-width)] ui:p-1")}>
				<ListBox className="ui:max-h-[inherit] ui:overflow-auto ui:outline-none">{children}</ListBox>
			</Popover>
		</AriaSelect>
	);
};

type SelectItemProps = {
	id?: Key;
	textValue?: string;
	isDisabled?: boolean;
	className?: string;
	children: ReactNode;
};

const SelectItem = ({ className, children, textValue, ...rest }: SelectItemProps) => {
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

export { Select, SelectItem };

export type { SelectItemProps, SelectProps };
