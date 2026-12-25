import {
	type ChangeEvent,
	type InputHTMLAttributes,
	type KeyboardEvent,
	useImperativeHandle,
	useRef,
	useState,
	type Ref,
} from "react";

import { isComposingKey } from "../../composing.ts";
import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { InputBox, type InputBoxProps } from "./InputBox.tsx";

type SearchInputProps = Omit<InputBoxProps, "children" | "invalid" | "align"> &
	Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix" | "type"> & {
		/** 안의 `<input>` */
		ref?: Ref<HTMLInputElement>;

		/** × 나 Escape 로 지웠을 때. 글을 지운 Escape 는 입력을 담은 창을 닫지 않는다. 안 주면 빈 값으로 `onChange` 를 부른다. */
		onClear?: () => void;

		/** clear 버튼 aria-label */
		clearLabel?: string;
	};

const SearchInput = (props: SearchInputProps) => {
	const labels = useLabels();
	const {
		ref,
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
		clearLabel = labels.clearSearch,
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

	const input = useRef<HTMLInputElement>(null);
	useImperativeHandle(ref, () => input.current!, []);

	const clear = () => {
		// `onClear` 없이 `value` 만 준 앱은 × 를 눌러도 아무 일이 없었다. 사람이 지운 것과 같은 이벤트를 낸다. React 는 `value` 를
		// 바로 고치면 바뀐 것을 모르므로 본래의 setter 로 고친다.
		if (onClear === undefined && input.current) {
			Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input.current, "");
			input.current.dispatchEvent(new Event("input", { bubbles: true }));
			return;
		}
		if (!isControlled) setInternal("");
		onClear?.();
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Escape" && current && !isComposingKey(e.nativeEvent)) {
			clear();
			// 이 Escape 는 글을 지우는 데 썼다. 입력을 담은 창까지 닫히지 않는다.
			e.stopPropagation();
		}
		onKeyDown?.(e);
	};

	const showClear = current.length > 0 && !control.disabled && !control.readOnly;

	const clearBtn = showClear ? (
		<InsetIconButton
			size="md"
			icon={<SystemIcon name="close" />}
			label={clearLabel}
			onClick={(event) => {
				// 키보드로 누르면 단추가 포커스를 쥔 채 사라진다.
				if (document.activeElement === event.currentTarget) input.current?.focus();
				clear();
			}}
			preventFocusOnPress
		/>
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
				ref={input}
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
