import {
	type ReactNode,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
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

	/**
	 * 폼이 막혀 생긴 오류다. 첫 틀린 칸으로 초점이 가면서 그 칸의 오류가 읽히므로 따로 알리지 않는다. 알리면 같은 글을 두 번 읽고,
	 * 아직 안 간 칸의 오류까지 한꺼번에 읽는다.
	 */
	isReadByFocus: boolean;

	/** 서버의 답을 보이고 있다. 칸의 모양은 `Field` 가 단다. */
	isAnswered: boolean;

	/**
	 * 안쪽 부품에 줄 서버의 답. 이 필드의 것은 뺀다.
	 *
	 * react-aria 는 서버의 답이 있으면 그 칸을 고칠 때까지 폼을 막고, 그동안 범위 검사를 하지 않는다. 고칠 곳이 다른 칸이면 보낼 길이
	 * 없고, 막는 것만 풀면 범위 밖의 값이 나간다. 아예 모르게 하고 보이는 일은 `Field` 가 맡는다.
	 */
	innerErrors: ValidationErrors;
};

const firstMessage = (value: string | string[] | undefined): string | undefined =>
	Array.isArray(value) ? value[0] : value;

/** 덜 채운 날짜가 폼을 막으려고 두는 숨은 입력. 까닭은 그 부품이 스스로 보인다. */
const GUARD = "[data-ui-guard]";

/** `aria-invalid` 를 받는 것. 숨은 입력은 뺀다. */
const ANNOUNCED = `:is([role=spinbutton], [role=radiogroup], input:not([type=hidden], [type=radio], ${GUARD}), textarea):not([aria-hidden=true] *, [hidden])`;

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

	// 지운 서버의 답을 다시 보이는 신호는 둘이다. 이 필드의 글이 바뀔 때와, 같은 글이라도 다시 전송했을 때. `validationErrors` 객체가
	// 바뀐 것은 보지 않는다. 앱이 인라인으로 주면 상관없는 렌더마다 새 객체라 지운 오류가 되살아난다.
	const submitGeneration = useContext(FormSubmitContext);
	const answer = useMemo(() => ({ serverError, submitGeneration }), [serverError, submitGeneration]);

	// 무엇을 지웠고 언제 막혔는지를 값에 함께 적는다. 참과 거짓만 두고 전송 때 되돌리면, 늦춘 「지우기」 나 React 가 남겨 둔 갱신이
	// 전송 뒤에 적용돼 새 답을 숨기고 지운 오류를 되살린다.
	const [clearedAnswer, setClearedAnswer] = useState<object | null>(null);
	const [blocked, setBlocked] = useState({ message: "", isReadByFocus: false, submitGeneration });
	// 전송됐다는 것은 검사를 통과했다는 뜻이라, 앞 전송의 오류는 보이지 않는다.
	const nativeError = blocked.submitGeneration === submitGeneration ? blocked.message : "";
	const setNativeError = (message: string, isReadByFocus = false) =>
		setBlocked({ message, isReadByFocus, submitGeneration });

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
		if (validate === undefined && !validities.has(control)) return;
		validityOf(control).set(validate?.(readValue(control)) ?? "");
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
		if (nativeError !== "") setNativeError(isSettled ? "" : control.validationMessage);
	};
	const latest = useRef({ recheck, applyCustomValidity, setNativeError, answer });
	useLayoutEffect(() => {
		latest.current = { recheck, applyCustomValidity, setNativeError, answer };
	});
	usePointerHold();
	const cancel = useRef(() => {});
	useEffect(() => () => cancel.current(), []);
	const onEdited = useCallback(() => {
		cancel.current();
		// 막는 일은 늦추지 않는다. 치고 바로 보내면 틀린 값이 나간다. React 가 새 값을 입력에 적은 다음이어야 한다.
		queueMicrotask(() => latest.current.applyCustomValidity());
		// 지우는 것은 고칠 때 보이던 답이다. 그사이 보내서 온 새 답이 아니다.
		const { answer: edited } = latest.current;
		// 한 박자 기다린다. `Combobox` 는 고른 글을 다음에 그릴 때 입력에 넣는다. `NumberInput` 은 칸을 떠나는 순간 값을 바꾸므로,
		// 그때 오류를 지우면 누르던 단추가 움직인다.
		const frame = requestAnimationFrame(() => {
			cancel.current = afterPointerHold(() => {
				setClearedAnswer(edited);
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
			// 지금 막은 까닭을 보인다. 서버의 답은 지난 값에 대한 것이다.
			setClearedAnswer(latest.current.answer);
			if (isGuarded(wrapperRef.current)) {
				latest.current.setNativeError("");
				event.preventDefault();
				return;
			}
			latest.current.setNativeError(control.validationMessage, true);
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
			latest.current.setNativeError("");
			setClearedAnswer(latest.current.answer);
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

	const innerErrors = useMemo(() => {
		if (!name || !(name in serverErrors)) return serverErrors;
		const { [name]: _own, ...others } = serverErrors;
		return others;
	}, [name, serverErrors]);

	const isManual = manualIsInvalid !== undefined || manualErrorMessage !== undefined;
	const isAnswered = !isManual && serverError !== undefined && serverError !== "" && clearedAnswer !== answer;

	// 낭독기에도 틀린 칸이라고 알린다. react-aria 부품에는 이것만 따로 주는 길이 없다.
	useLayoutEffect(() => {
		if (!isAnswered) return;
		const marked = [...wrapperRef.current!.querySelectorAll(ANNOUNCED)].filter(
			(each) => !each.hasAttribute("aria-invalid"),
		);
		for (const each of marked) each.setAttribute("aria-invalid", "true");
		return () => {
			// 같은 차례에 부품이 제 검사로 틀렸다고 달았으면 남긴다. 지우면 React 는 값이 그대로인 줄 알고 다시 달지 않는다.
			for (const each of marked) if (!each.closest("[data-invalid]")) each.removeAttribute("aria-invalid");
		};
	}, [isAnswered, wrapperRef]);

	// 우선순위: 수동 override > 서버 > 네이티브/커스텀.
	const shared = { isDerived: false, isReadByFocus: false, onEdited, isAnswered, innerErrors };
	if (isManual) {
		return { ...shared, isInvalid: manualIsInvalid ?? false, errorMessage: manualErrorMessage };
	}
	if (isAnswered) return { ...shared, isInvalid: true, errorMessage: serverError, isDerived: true };
	if (nativeError) {
		const { isReadByFocus } = blocked;
		return { ...shared, isInvalid: true, errorMessage: nativeError, isDerived: true, isReadByFocus };
	}
	return { ...shared, isInvalid: false, errorMessage: undefined };
};

export { useFormField };

export type { Validate };
