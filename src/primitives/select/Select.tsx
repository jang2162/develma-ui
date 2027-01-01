import { cva } from "cva";
import { type ReactNode, useContext, useEffect, useRef } from "react";
import {
	type Key,
	Select as AriaSelect,
	Button,
	ListBox,
	ListBoxItem,
	Popover,
	SelectStateContext,
	SelectValue,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, ControlSizeContext, IconSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { HideOutside } from "../../hide-outside.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";
import { SELECTABLE_ITEM } from "../list-item.styles.ts";
import { OVERLAY_LIST, OVERLAY_LIST_PANEL } from "../overlay.styles.ts";

/** 폼에 값을 실으려고 react-aria 가 안에 두는 `<select>` 를 숨긴다. 까닭은 `selectionLabelCva` 와 같다. */
const ROOT = "ui:relative ui:inline-flex ui:max-w-full ui:flex-col ui:*:data-[react-aria-prevent-focus]:sr-only";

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

	/** 처음 그려질 때 포커스를 받는다. 창 안에 두면 창이 열릴 때다 */
	autoFocus?: boolean;

	isDisabled?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	name?: string;
	"aria-label"?: string;

	/** SelectItem 목록 */
	children: ReactNode;
};

/**
 * 폼을 되돌린 뒤 react-aria 의 숨은 `<select>` 를 화면과 맞춘다. react-aria 는 되돌리는 이벤트에서 값을 적고, 브라우저가 그다음에
 * 첫 항목(빈 값)으로 다시 돌려놓는다. 화면에는 처음 값이 보이는데 빈 값이 나간다.
 */
const KeepValueOnReset = () => {
	const ref = useRef<HTMLSpanElement>(null);
	const value = useContext(SelectStateContext)?.value ?? "";
	const latest = useRef(value);
	useEffect(() => {
		latest.current = value;
	});
	useEffect(() => {
		// react-aria 는 항목을 모으려고 내용을 화면 밖에서 한 번 더 그린다. 거기에는 폼이 없다.
		const form = ref.current?.closest("form");
		if (!form) return;
		const onReset = () => {
			setTimeout(() => {
				// 항목이 300개를 넘는 동안에는 `<select>` 가 없다. 그때그때 찾는다.
				const native = ref.current?.parentElement?.querySelector("select");
				if (native) native.value = String(latest.current);
			});
		};
		form.addEventListener("reset", onReset);
		return () => form.removeEventListener("reset", onReset);
	}, []);
	return <span ref={ref} hidden />;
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

			<Popover {...scope} offset={4} className={twMerge(OVERLAY_LIST_PANEL, "ui:min-w-[var(--trigger-width)]")}>
				<HideOutside />
				<ListBox className={OVERLAY_LIST}>{children}</ListBox>
			</Popover>
			<KeepValueOnReset />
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
