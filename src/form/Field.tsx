import { type ReactNode, useRef } from "react";
import { useField } from "react-aria";
import { FormValidationContext } from "react-aria-components";

import { FieldContext, type FieldControlProps } from "../FieldContext.ts";
import { twMerge } from "../tw.ts";
import {
	FIELD_DESCRIPTION,
	FIELD_ERROR,
	FIELD_LABEL,
	FIELD_NO_ERROR,
	FIELD_REQUIRED,
	FIELD_ROOT,
} from "./field.styles.ts";
import { useFormField, type Validate } from "./useFormField.ts";

type FieldProps = {
	/** 라벨 */
	label?: ReactNode;

	/** 보조 설명 */
	description?: ReactNode;

	/** 에러 메시지 (isInvalid 일 때 표시). 지정하면 자동 도출을 덮는다(override). */
	errorMessage?: ReactNode;

	/** 유효성 오류 상태. 지정하면 자동 도출을 덮는다(override). */
	isInvalid?: boolean;

	/** 필수 입력 */
	isRequired?: boolean;

	/** 비활성화 */
	isDisabled?: boolean;

	/** 읽기 전용 */
	isReadOnly?: boolean;

	/**
	 * Form 안에서 검증 에러를 이 name 으로 자동 수신(서버·네이티브·커스텀). 없으면 현재와 동일.
	 *
	 * 컨트롤의 `<input name>` 과 **반드시 일치**시킬 것. Field 의 `name` 은 에러 라우팅(어느 필드에
	 * 어떤 에러를 표시할지)에, 컨트롤의 `name` 은 값 수집(FormData)·네이티브 validity 에 쓰인다.
	 * 둘이 어긋나면 에러가 엉뚱한 필드로 라우팅된다.
	 */
	name?: string;

	/** 필드별 커스텀 검증(RAC 방식, 값 → 에러 문자열 | null). name + Form 안에서만 활성. */
	validate?: Validate;

	/** 루트 className */
	className?: string;

	/** 입력 컨트롤 */
	children: ReactNode;
};

const Field = ({
	label,
	description,
	errorMessage,
	isInvalid,
	isRequired = false,
	isDisabled = false,
	isReadOnly = false,
	name,
	validate,
	className,
	children,
}: FieldProps) => {
	const wrapperRef = useRef<HTMLDivElement | null>(null);

	// name + Form 안이면 자동 도출, 아니면 수동 값(override) 그대로. name 없으면 DOM 무접촉.
	const form = useFormField({
		name,
		validate,
		manualIsInvalid: isInvalid,
		manualErrorMessage: errorMessage,
		wrapperRef,
	});
	const { isInvalid: resolvedInvalid, errorMessage: resolvedError } = form;

	const { labelProps, fieldProps, descriptionProps, errorMessageProps } = useField({
		label,
		description,
		errorMessage: resolvedError,
		isInvalid: resolvedInvalid,
	});

	const controlProps: FieldControlProps = {
		id: fieldProps.id,
		labelId: labelProps.id,
		describedById: fieldProps["aria-describedby"],
		isInvalid: resolvedInvalid || undefined,
		isRequired: isRequired || undefined,
		isDisabled: isDisabled || undefined,
		isReadOnly: isReadOnly || undefined,
		isDerived: form.isDerived || undefined,
		onEdited: form.onEdited,
	};

	const showError = resolvedInvalid && resolvedError;

	return (
		<div ref={wrapperRef} data-ui-answered={form.isAnswered || undefined} className={twMerge(FIELD_ROOT, className)}>
			{label && (
				<label {...labelProps} className={FIELD_LABEL}>
					{label}
					{isRequired && (
						<span aria-hidden="true" className={FIELD_REQUIRED}>
							*
						</span>
					)}
				</label>
			)}

			<FormValidationContext value={form.innerErrors}>
				<FieldContext value={controlProps}>{children}</FieldContext>
			</FormValidationContext>

			{/*
			 * 오류가 입력에 가장 가깝다. 설명은 고칠 때 필요하므로 오류가 있어도 남긴다.
			 *
			 * 낭독기가 오류를 읽는 자리라 오류가 없을 때도 둔다. 폼이 막혀 초점이 옮겨 갈 때는 초점이 읽으므로 끈다.
			 */}
			<div aria-live={form.isReadByFocus ? "off" : "polite"} className={showError ? undefined : FIELD_NO_ERROR}>
				{showError ? (
					<div {...errorMessageProps} className={FIELD_ERROR}>
						{resolvedError}
					</div>
				) : null}
			</div>
			{description ? (
				<span {...descriptionProps} className={FIELD_DESCRIPTION}>
					{description}
				</span>
			) : null}
		</div>
	);
};

export { Field };

export type { FieldProps };
