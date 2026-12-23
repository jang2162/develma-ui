import { type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from "react";
import { FormValidationContext } from "react-aria-components";

import { FormSubmitContext } from "./FormSubmitContext.ts";

/** 필드별 커스텀 검증 — RAC 방식(값 → 에러 문자열 | null). */
type Validate = (value: string) => string | null | undefined;

type ValidationErrors = Record<string, string | string[]>;

type UseFormFieldResult = { isInvalid: boolean; errorMessage: ReactNode };

const firstMessage = (value: string | string[] | undefined): string | undefined =>
	Array.isArray(value) ? value[0] : value;

/** 폼 요소 순서상 첫 무효 컨트롤(브라우저 native 제출 시 포커스 대상과 동일 규칙). */
const firstInvalidControl = (form: HTMLFormElement): Element | null => {
	for (let i = 0; i < form.elements.length; i++) {
		const element = form.elements[i] as HTMLInputElement;
		if (element.validity?.valid === false) return element;
	}
	return null;
};

/**
 * Field 자동 배선 브리지.
 *
 * `name` 이 있을 때만 활성. 서버 에러는 RAC `FormValidationContext[name]` 에서, 네이티브/커스텀
 * 에러는 Field 래퍼 subtree 의 컨트롤 `<input>` validity 에서 끌어온다. 커스텀 `validate` 는
 * `setCustomValidity` 로 네이티브 제약에 실어 보내므로 브라우저의 제출 차단·첫 무효 포커스가
 * 그대로 유지된다. 수동 `isInvalid`/`errorMessage` 가 지정되면 자동 도출을 덮는다(override 우선).
 *
 * `name` 이 없거나 Form(=`<form>`) 밖이면 DOM 을 건드리지 않고 수동 값만 반환한다 → 기존 Field 무회귀.
 */
const useFormField = (options: {
	name?: string;
	validate?: Validate;
	manualIsInvalid?: boolean;
	manualErrorMessage?: ReactNode;
	wrapperRef: RefObject<HTMLElement | null>;
}): UseFormFieldResult => {
	const { name, validate, manualIsInvalid, manualErrorMessage, wrapperRef } = options;

	const serverErrors = useContext(FormValidationContext) as ValidationErrors;
	const serverError = name ? firstMessage(serverErrors[name]) : undefined;

	const [nativeError, setNativeError] = useState("");
	const [serverCleared, setServerCleared] = useState(false);

	// 서버 에러를 다시 표시하는 두 신호(둘 다 serverCleared 리셋):
	//
	// (1) 내용 gate — 이 필드(name)의 서버 메시지 "내용" 이 바뀔 때. RAC Form 은
	//     FormValidationContext 값으로 `validationErrors ?? {}` 를 매 렌더 새 객체로 주므로
	//     (react-aria-components/dist/private/Form.mjs), container identity 로 gate 하면
	//     인라인 `validationErrors={{...}}` 사용 시 무관한 부모 리렌더마다 숨긴 에러가 되살아난다.
	// (2) 제출 generation — 서버가 **동일 문자열**을 다시 반환하는 재제출은 (1) 로 못 잡으므로
	//     (내용 불변), 제출마다 증가하는 generation 변화로 리셋해 재표시한다. generation 은
	//     제출에서만 바뀌고 일반 리렌더엔 안 바뀌므로 hide-on-edit·무관한 리렌더 유지와 충돌 없음.
	const submitGeneration = useContext(FormSubmitContext);
	const [lastServerError, setLastServerError] = useState(serverError);
	const [lastSubmitGeneration, setLastSubmitGeneration] = useState(submitGeneration);
	if (serverError !== lastServerError || submitGeneration !== lastSubmitGeneration) {
		setLastServerError(serverError);
		setLastSubmitGeneration(submitGeneration);
		setServerCleared(false);
	}

	const hasOwnValidity = useRef(false);

	const findControl = (): HTMLInputElement | null => {
		const root = wrapperRef.current;
		if (!root) return null;
		if (name) {
			const byName = root.querySelector<HTMLInputElement>(`[name="${CSS.escape(name)}"]`);
			if (byName) return byName;
		}
		return root.querySelector<HTMLInputElement>("input, textarea, select");
	};

	// 커스텀 validate 를 네이티브 제약(setCustomValidity)으로 흘려보낸다. name+Form 안에서만.
	const applyCustomValidity = () => {
		if (!name) return;
		const control = findControl();
		if (!control || typeof control.setCustomValidity !== "function" || !control.form) return;
		// 자기가 건 것만 지운다. `DatePicker` 처럼 스스로 막는 부품의 것을 지우면 틀린 값이 전송된다.
		if (validate === undefined && !hasOwnValidity.current) return;
		const message = validate?.(control.value) ?? "";
		hasOwnValidity.current = message !== "";
		control.setCustomValidity(message);
	};

	// mount + 매 렌더에서 customValidity 를 최신화(편집 안 한 무효 default 도 제출 차단되도록).
	useEffect(() => {
		applyCustomValidity();
	});

	useEffect(() => {
		if (!name) return;
		const control = findControl();
		if (!control) return;
		const form = control.form;
		if (!form) return; // Form 밖이면 자동 배선하지 않는다(기존 동작 유지).

		const onInvalid = (event: Event) => {
			setNativeError(control.validationMessage);
			// 첫 무효 컨트롤이면 포커스를 복원한다(아래 preventDefault 가 브라우저 기본 포커스를 막으므로).
			if (firstInvalidControl(form) === event.target) control.focus();
			event.preventDefault(); // 브라우저 기본 검증 툴팁 억제.
		};
		const onInput = () => {
			applyCustomValidity();
			if (control.validity.valid) setNativeError("");
			setServerCleared(true);
		};
		const onReset = () => {
			setNativeError("");
			setServerCleared(true);
		};

		control.addEventListener("invalid", onInvalid);
		control.addEventListener("input", onInput);
		form.addEventListener("reset", onReset);
		return () => {
			control.removeEventListener("invalid", onInvalid);
			control.removeEventListener("input", onInput);
			form.removeEventListener("reset", onReset);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [name, validate]);

	// 우선순위: 수동 override > 서버 > 네이티브/커스텀.
	if (manualIsInvalid !== undefined || manualErrorMessage !== undefined) {
		return { isInvalid: manualIsInvalid ?? false, errorMessage: manualErrorMessage };
	}
	if (serverError && !serverCleared) return { isInvalid: true, errorMessage: serverError };
	if (nativeError) return { isInvalid: true, errorMessage: nativeError };
	return { isInvalid: false, errorMessage: undefined };
};

export { useFormField };

export type { Validate };
