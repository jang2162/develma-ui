import { type SelectHTMLAttributes, useContext, type Ref } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { useFieldControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { nativeSelectCva } from "./native-select.styles.ts";

type NativeSelectProps = {
	/** 크기. 실제 높이는 크기 3단계를 따른다 */
	size?: CONTROL_SIZE;

	/** 모서리 */
	shape?: DEFAULT_SHAPE;

	/** 오류 상태. `Field` 안에서는 저절로 받는다 */
	isInvalid?: boolean;

	/** 안의 `<select>` */
	ref?: Ref<HTMLSelectElement>;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "size" | "multiple">;

/**
 * 네이티브 `<select>` 에 입력창 모양을 입힌 것. 목록은 운영체제가 그린다.
 *
 * 짧은 목록은 이것으로 충분하다. 항목에 아이콘이나 설명이 필요하면 `Select` 를 쓴다.
 *
 * ```tsx
 * <NativeSelect defaultValue="7" onChange={(event) => setDays(event.target.value)}>
 * 	<option value="7">최근 7일</option>
 * </NativeSelect>
 * ```
 */
const NativeSelect = ({ size, shape = "rounded", isInvalid, className, children, ...rest }: NativeSelectProps) => {
	const groupSize = useContext(ControlSizeContext);
	// `<select>` 에는 읽기 전용이 없다. `Field` 가 읽기 전용이면 막아 두는 것이 가장 가깝다.
	const { readOnly, ...control } = useFieldControl({ ...rest, "aria-invalid": isInvalid ?? rest["aria-invalid"] }) as {
		readOnly?: boolean;
	} & SelectHTMLAttributes<HTMLSelectElement>;

	return (
		<select
			{...control}
			disabled={control.disabled || readOnly}
			className={twMerge(nativeSelectCva({ size: size ?? groupSize ?? "md", shape }), className)}
		>
			{children}
		</select>
	);
};

export { NativeSelect };
export type { NativeSelectProps };
