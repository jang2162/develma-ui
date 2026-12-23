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

	/** `Field` 가 스스로 찾은 오류다(컨트롤의 입력이나 서버의 답). 앱이 `isInvalid` 나 `errorMessage` 로 준 것이 아니다. */
	isDerived: boolean;

	/** 값이 바뀌었다. 보이던 오류를 지우고 다시 잰다. */
	onEdited: () => void;
};

const firstMessage = (value: string | string[] | undefined): string | undefined =>
	Array.isArray(value) ? value[0] : value;

/** react-aria 가 서버의 답으로 폼을 막을 때 적는 글. */
const joinedMessage = (value: string | string[] | undefined): string =>
	Array.isArray(value) ? value.join(" ") : (value ?? "");

/** 덜 채운 날짜가 폼을 막으려고 두는 숨은 입력. 까닭은 그 부품이 스스로 보인다. */
const GUARD = "[data-ui-guard]";

type Validity = {
	own: string;
	/** 앱의 규칙이 막는 글과, 막지 않을 부품의 글(서버의 답) */
	set: (own: string, ignored: string) => void;
};

const validities = new WeakMap<Element, Validity>();

/**
 * 앱의 규칙(`validate`)과 부품의 규칙(범위, 필수)이 한 입력의 `setCustomValidity` 를 나눠 쓰게 한다.
 *
 * 그 자리는 하나뿐이라 나중에 쓴 쪽이 앞의 것을 지운다. react-aria 는 그릴 때마다 다시 쓰므로, 그냥 두면 앱이 막은 것이 포커스만
 * 옮겨도 풀리고 앱이 괜찮다고 한 것이 범위 밖의 날짜를 내보낸다.
 *
 * 서버의 답은 막지 않는다. react-aria 는 `FormValidationContext` 의 오류를 그 칸을 고칠 때까지 폼을 막는 데 쓰는데, 고칠 곳이 다른
 * 칸일 수 있다.
 */
const validityOf = (control: HTMLInputElement): Validity => {
	const known = validities.get(control);
	if (known) return known;
	const write = control.setCustomValidity.bind(control);
	let theirs = control.validity.customError ? control.validationMessage : "";
	let ignored = "";
	const apply = () => write(validity.own || (theirs === ignored ? "" : theirs));
	const validity: Validity = {
		own: "",
		set: (own, next) => {
			validity.own = own;
			ignored = next;
			apply();
		},
	};
	control.setCustomValidity = (message) => {
		theirs = message;
		apply();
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

	/** 값을 실은 입력들. `NumberInput` 처럼 보이는 입력과 따로인 부품이 있고, 라디오와 체크박스는 여럿이다. */
	const findValues = (): HTMLInputElement[] =>
		name ? [...(wrapperRef.current?.querySelectorAll<HTMLInputElement>(`[name="${CSS.escape(name)}"]`) ?? [])] : [];

	/** 폼을 막을 수 있는 입력. `type="hidden"` 은 브라우저가 검사하지 않는다. */
	const findControl = (): HTMLInputElement | null => {
		const [value] = findValues();
		if (value && value.type !== "hidden") return value;
		return (
			wrapperRef.current?.querySelector<HTMLInputElement>(`input:not([type="hidden"], ${GUARD}), textarea, select`) ??
			null
		);
	};

	/** 폼에 실릴 값. 라디오와 체크박스는 고른 것만 실린다. */
	const readValue = (control: HTMLInputElement): string => {
		const values = findValues();
		const [first] = values;
		if (first?.type === "radio" || first?.type === "checkbox") return values.find((each) => each.checked)?.value ?? "";
		return (first ?? control).value;
	};

	// 커스텀 validate 를 네이티브 제약(setCustomValidity)으로 흘려보낸다. name+Form 안에서만.
	const applyCustomValidity = () => {
		if (!name) return;
		const control = findControl();
		if (!control || typeof control.setCustomValidity !== "function" || !control.form) return;
		const own = validate?.(readValue(control)) ?? "";
		const answer = joinedMessage(serverErrors[name]);
		// 라디오와 체크박스는 react-aria 가 입력마다 막는다.
		for (const each of new Set([control, ...findValues()])) {
			if (each.type === "hidden" || (own === "" && answer === "" && !validities.has(each))) continue;
			validityOf(each).set(each === control ? own : "", answer);
		}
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
		const next = isSettled ? "" : control.validationMessage;
		// 같은 값은 쓰지 않는다. React 가 그것을 남겨 두었다가, 전송으로 지운 뒤에 다시 적용한다.
		if (nativeError !== "" && next !== nativeError) setNativeError(next);
	};
	const latest = useRef({ recheck, applyCustomValidity });
	useEffect(() => {
		latest.current = { recheck, applyCustomValidity };
	});
	usePointerHold();
	const cancel = useRef(() => {});
	// 고치고 바로 보내면, 늦춰 둔 「지우기」 가 전송 뒤에 불려 서버의 새 답을 숨긴다.
	useEffect(() => () => cancel.current(), [submitGeneration]);
	const onEdited = useCallback(() => {
		cancel.current();
		// 막는 일은 늦추지 않는다. 치고 바로 보내면 틀린 값이 나간다. React 가 새 값을 입력에 적은 다음이어야 한다.
		queueMicrotask(() => latest.current.applyCustomValidity());
		// 한 박자 기다린다. `Combobox` 는 고른 글을 다음에 그릴 때 입력에 넣는다. `NumberInput` 은 칸을 떠나는 순간 값을 바꾸므로,
		// 그때 오류를 지우면 누르던 단추가 움직인다.
		const frame = requestAnimationFrame(() => {
			cancel.current = afterPointerHold(() => {
				setServerCleared(true);
				latest.current.recheck();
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
		// 여기서 상태를 바로 바꾸지 않는다. 이 리스너는 React 의 `onChange` 보다 먼저 불리므로, 그 사이에 다시 그려지면 입력이 옛 값으로
		// 돌아가 친 글자가 사라진다. 잠금: `Tests/FieldTyping` 의 `FirstKeyStays`.
		const onInput = () => {
			applyCustomValidity();
			onEdited();
		};
		const onReset = () => {
			setNativeError("");
			setServerCleared(true);
			// 브라우저는 이 이벤트 다음에 값을 되돌린다.
			setTimeout(() => latest.current.applyCustomValidity());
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
	}, [name, validate, onEdited]);

	// 우선순위: 수동 override > 서버 > 네이티브/커스텀.
	const shared = { isDerived: false, onEdited };
	if (manualIsInvalid !== undefined || manualErrorMessage !== undefined) {
		return { ...shared, isInvalid: manualIsInvalid ?? false, errorMessage: manualErrorMessage };
	}
	if (serverError && !serverCleared) return { isInvalid: true, errorMessage: serverError, isDerived: true, onEdited };
	if (nativeError) return { isInvalid: true, errorMessage: nativeError, isDerived: true, onEdited };
	return { ...shared, isInvalid: false, errorMessage: undefined };
};

export { useFormField };

export type { Validate };
