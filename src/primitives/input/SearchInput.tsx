import { type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent, useState, type Ref } from "react";

import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { InputBox, type InputBoxProps } from "./InputBox.tsx";

type SearchInputProps = Omit<InputBoxProps, "children" | "invalid" | "align"> &
	Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix" | "type"> & {
		/** 안의 `<input>` */
		ref?: Ref<HTMLInputElement>;

		/** clear 시 호출 */
		onClear?: () => void;

		/** clear 버튼 aria-label */
		clearLabel?: string;
	};

const SearchInput = (props: SearchInputProps) => {
	const {
		className,
		prefix,
		suffix,
		readonly,
		disabled,
		color,
		size,
		shape,
		inputFieldStyle,
		value,
		defaultValue,
		onChange,
		onKeyDown,
		onClear,
		clearLabel = "검색어 지우기",
		...nativeProps
	} = props;

	const isControlled = value !== undefined;

	const [internal, setInternal] = useState<string>(defaultValue?.toString() ?? "");

	const current = isControlled ? String(value ?? "") : internal;

	const control = useFieldControl({ ...nativeProps, disabled, readOnly: readonly });

	const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
		if (!isControlled) setInternal(e.target.value);
		onChange?.(e);
	};

	const clear = () => {
		if (!isControlled) setInternal("");
		onClear?.();
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Escape" && current) clear();
		onKeyDown?.(e);
	};

	const showClear = current.length > 0 && !control.disabled && !control.readOnly;

	const clearBtn = showClear ? (
		<InsetIconButton size="md" icon={<SystemIcon name="close" />} label={clearLabel} onClick={clear} />
	) : null;

	return (
		<InputBox
			{...{
				className,
				readonly: control.readOnly,
				disabled: control.disabled,
				invalid: isAriaInvalid(control["aria-invalid"]),
				color,
				size,
				shape,
				inputFieldStyle,
			}}
			prefix={
				<>
					{prefix}
					<SystemIcon name="search" className="ui:text-muted" />
				</>
			}
			suffix={
				<>
					{suffix}
					{clearBtn}
				</>
			}
		>
			<input
				type="search"
				className={`${INPUT_ELEMENT} ui:[&::-webkit-search-cancel-button]:hidden`}
				value={current}
				onChange={handleChange}
				onKeyDown={handleKeyDown}
				{...control}
			/>
		</InputBox>
	);
};

export { SearchInput };

export type { SearchInputProps };
