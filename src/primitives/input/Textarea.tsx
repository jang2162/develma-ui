import type { TextareaHTMLAttributes, Ref } from "react";

import type { DEFAULT_SHAPE } from "../../constant.ts";
import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InputBox, type InputBoxProps } from "./InputBox.tsx";

type TextareaProps = Omit<InputBoxProps, "children" | "invalid" | "align" | "shape"> &
	Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "size" | "prefix"> & {
		/** 안의 `<textarea>` */
		ref?: Ref<HTMLTextAreaElement>;

		/** 여러 줄 입력에는 pill 이 부적합하므로 제외 */
		shape?: Exclude<DEFAULT_SHAPE, "pill">;
	};

const Textarea = (props: TextareaProps) => {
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
		rows = 3,
		...nativeProps
	} = props;

	const control = useFieldControl({ ...nativeProps, disabled, readOnly: readonly });

	return (
		<InputBox
			align="start"
			// InputBox 루트는 inline-flex(콘텐츠 폭)라 여러 줄 입력에 좁다. w-full 로 컨테이너 폭을 채운다.
			className={twMerge("ui:w-full", className)}
			{...{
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
			<textarea
				rows={rows}
				className={`${INPUT_ELEMENT} ui:resize-y ui:py-(--_ui-textarea-py) ui:disabled:resize-none`}
				{...control}
			/>
		</InputBox>
	);
};

export { Textarea };

export type { TextareaProps };
