import { type InputHTMLAttributes, useState, type Ref } from "react";

import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { InputBox, type InputBoxProps } from "./InputBox.tsx";

type PasswordInputProps = Omit<InputBoxProps, "children" | "invalid" | "align"> &
	Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix" | "type"> & {
		/** 안의 `<input>` */
		ref?: Ref<HTMLInputElement>;

		/** 표시 토글 버튼 aria-label(숨김 상태) */
		showLabel?: string;

		/** 표시 토글 버튼 aria-label(표시 상태) */
		hideLabel?: string;
	};

const PasswordInput = (props: PasswordInputProps) => {
	const labels = useLabels();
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
		showLabel = labels.showPassword,
		hideLabel = labels.hidePassword,
		...nativeProps
	} = props;

	const control = useFieldControl({ ...nativeProps, disabled, readOnly: readonly });

	const [visible, setVisible] = useState(false);

	const toggle = (
		<InsetIconButton
			size="md"
			icon={<SystemIcon name={visible ? "eyeOff" : "eye"} />}
			label={visible ? hideLabel : showLabel}
			aria-pressed={visible}
			disabled={control.disabled || control.readOnly}
			onClick={() => setVisible((v) => !v)}
		/>
	);

	return (
		<InputBox
			{...{
				className,
				prefix,
				readonly: control.readOnly,
				disabled: control.disabled,
				invalid: isAriaInvalid(control["aria-invalid"]),
				color,
				size,
				shape,
				inputFieldStyle,
			}}
			suffix={
				<>
					{suffix}
					{toggle}
				</>
			}
		>
			<input type={visible ? "text" : "password"} className={INPUT_ELEMENT} {...control} />
		</InputBox>
	);
};

export { PasswordInput };

export type { PasswordInputProps };
