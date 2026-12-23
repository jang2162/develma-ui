import { type ReactNode, type RefObject, useCallback, useContext, useEffect, useRef, useState } from "react";
import { FormValidationContext } from "react-aria-components";

import { afterPointerHold, usePointerHold } from "../pointer-hold.ts";
import { FormSubmitContext } from "./FormSubmitContext.ts";

/** 필드별 커스텀 검증 — RAC 방식(값 → 에러 문자열 | null). */
type Validate = (value: string) => string | null | undefined;

type ValidationErrors = Record<string, string | string[]>;

type UseFormFieldResult = {
	isInvalid: boolean;
	errorMessage: ReactNode;

	/** 오류를 컨트롤의 입력에서 읽었다. 앱이나 서버가 준 것이 아니다. */
	isSelfReported: boolean;

	/** 값이 바뀌었다. 보이던 오류를 지우고 다시 잰다. */
	onEdited: () => void;
};

const firstMessage = (value: string | string[] | undefined): string | undefined =>
	Array.isArray(value) ? value[0] : value;

/** 덜 채운 날짜가 폼을 막으려고 두는 숨은 입력. 까닭은 그 부품이 스스로 보인다. */
const GUARD = "[data-ui-guard]";

type Validity = { own: string; set: (own: string) => void };

const validities = new WeakMap<Element, Validity>();

/**
 * 앱의 규칙(`validate`)과 부품의 규칙(범위, 필수)이 한 입력의 `setCustomValidity` 를 나눠 쓰게 한다.
 *
 * 그 자리는 하나뿐이라 나중에 쓴 쪽이 앞의 것을 지운다. react-aria 는 그릴 때마다 다시 쓰므로, 그냥 두면 앱이 막은 것이 포커스만
 * 옮겨도 풀리고 앱이 괜찮다고 한 것이 범위 밖의 날짜를 내보낸다.
 */
const validityOf = (control: HTMLInputElement): Validity => {
	const known = validities.get(control);
	if (known) return known;
	const write = control.setCustomValidity.bind(control);
	let theirs = control.validity.customError ? control.validationMessage : "";
	const validity: Validity = {
		own: "",
		set: (own) => {
			validity.own = own;
			write(own || theirs);
		},
	};
	control.setCustomValidity = (message) => {
		theirs = message;
		write(validity.own || theirs);
	};
	validities.set(control, validity);
	return validity;
};

const isGuarded = (root: HTMLElement | null): boolean =>
	root?.querySelector<HTMLInputElement>(GUARD)?.validity.valid === false;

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
		// 전송됐다는 것은 검사를 통과했다는 뜻이다. 앱이 값을 직접 바꿔 고쳤으면 이때 지워진다.
		if (submitGeneration !== lastSubmitGeneration) setNativeError("");
	}

	/** 값을 실은 입력. `NumberInput` 처럼 보이는 입력과 따로인 부품이 있다. */
	const findValue = (): HTMLInputElement | null =>
		(name ? wrapperRef.current?.querySelector<HTMLInputElement>(`[name="${CSS.escape(name)}"]`) : null) ?? null;

	/** 폼을 막을 수 있는 입력. `type="hidden"` 은 브라우저가 검사하지 않는다. */
	const findControl = (): HTMLInputElement | null => {
		const value = findValue();
		if (value && value.type !== "hidden") return value;
		return (
			wrapperRef.current?.querySelector<HTMLInputElement>(`input:not([type="hidden"], ${GUARD}), textarea, select`) ??
			null
		);
	};

	// 커스텀 validate 를 네이티브 제약(setCustomValidity)으로 흘려보낸다. name+Form 안에서만.
	const applyCustomValidity = () => {
		if (!name) return;
		const control = findControl();
		if (!control || typeof control.setCustomValidity !== "function" || !control.form) return;
		if (validate === undefined && !validities.has(control)) return;
		validityOf(control).set(validate?.((findValue() ?? control).value) ?? "");
	};

	// mount + 매 렌더에서 customValidity 를 최신화(편집 안 한 무효 default 도 제출 차단되도록).
	useEffect(() => {
		applyCustomValidity();
	});

	/** 보이던 오류를 지금 값으로 다시 잰다. 아직 틀렸으면 그 까닭을 이어서 보인다. 글 입력과 같다. */
	const recheck = () => {
		applyCustomValidity();
		const control = findControl();
		const isSettled = !control || control.validity.valid || isGuarded(wrapperRef.current);
		setNativeError((shown) => (isSettled || shown === "" ? "" : control.validationMessage));
	};
	const latest = useRef(recheck);
	useEffect(() => {
		latest.current = recheck;
	});
	usePointerHold();
	const cancel = useRef(() => {});
	useEffect(() => () => cancel.current(), []);
	const onEdited = useCallback(() => {
		cancel.current();
		// 한 박자 기다린다. `Combobox` 는 고른 글을 다음에 그릴 때 입력에 넣는다. `NumberInput` 은 칸을 떠나는 순간 값을 바꾸므로,
		// 그때 오류를 지우면 누르던 단추가 움직인다.
		const frame = requestAnimationFrame(() => {
			cancel.current = afterPointerHold(() => {
				setServerCleared(true);
				latest.current();
			});
		});
		cancel.current = () => cancelAnimationFrame(frame);
	}, []);

	useEffect(() => {
		if (!name) return;
		const control = findControl();
		if (!control) return;
		const form = control.form;
		if (!form) return; // Form 밖이면 자동 배선하지 않는다(기존 동작 유지).

		const onInvalid = (event: Event) => {
			if (isGuarded(wrapperRef.current)) {
				setNativeError("");
				event.preventDefault();
				return;
			}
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
	const shared = { isSelfReported: false, onEdited };
	if (manualIsInvalid !== undefined || manualErrorMessage !== undefined) {
		return { ...shared, isInvalid: manualIsInvalid ?? false, errorMessage: manualErrorMessage };
	}
	if (serverError && !serverCleared) return { ...shared, isInvalid: true, errorMessage: serverError };
	if (nativeError) return { isInvalid: true, errorMessage: nativeError, isSelfReported: true, onEdited };
	return { ...shared, isInvalid: false, errorMessage: undefined };
};

export { useFormField };

export type { Validate };
