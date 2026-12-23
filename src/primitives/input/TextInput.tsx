import { type InputHTMLAttributes, useContext, type Ref } from "react";

import { ControlSizeContext } from "../../contexts.ts";
import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { useUIConfig } from "../../UIConfigProvider.tsx";
import { INPUT_ELEMENT, NATIVE_INPUT_KINDS } from "../input-shell.styles.ts";
import { InputBox, type InputBoxProps } from "./InputBox.tsx";

type TextInputProps = Omit<InputBoxProps, "children" | "invalid" | "align"> &
	Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> & {
		/** 안의 `<input>` */
		ref?: Ref<HTMLInputElement>;
	};

const TextInput = (props: TextInputProps) => {
	const {
		className,
		prefix,
		suffix,
		readonly,
		disabled,
		color,
		size: sizeProp,
		shape: shapeProp,
		inputFieldStyle,
		...nativeProps
	} = props;

	// InputBox 가 own 하는 literal 기본값("md"/"rounded")은 건드리지 않는다 — 여기서
	// undefined 로 떨어지면 InputBox 가 자기 ctxSize ?? "md" 로 그대로 처리한다.
	const ctxSize = useContext(ControlSizeContext);
	const cfg = useUIConfig("TextInput");
	const size = sizeProp ?? ctxSize ?? cfg.size;
	const shape = shapeProp ?? cfg.shape;

	const control = useFieldControl({ ...nativeProps, disabled, readOnly: readonly });

	return (
		<InputBox
			{...{
				className,
				prefix,
				suffix,
				readonly: control.readOnly,
				disabled: control.disabled,
				invalid: isAriaInvalid(control["aria-invalid"]),
				color,
				size,
				shape,
				inputFieldStyle,
			}}
		>
			<input type="text" className={`${INPUT_ELEMENT} ${NATIVE_INPUT_KINDS}`} {...control} />
		</InputBox>
	);
};

export { TextInput };

export type { TextInputProps };
