import {
	type ComponentProps,
	type ContextType,
	type RefObject,
	use,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import {
	DateFieldStateContext,
	DateSegment as AriaDateSegment,
	FieldErrorContext,
	Text as AriaText,
	TimeFieldStateContext,
} from "react-aria-components";

import { FieldContext } from "../../FieldContext.ts";
import { useHeldBack } from "../../pointer-hold.ts";
import { segmentCva } from "./date-picker.styles.ts";

/**
 * `partial` 은 몇 칸이 빈 것, `period` 는 오전과 오후만 안 고른 것, `impossible` 은 2월 30일처럼 없는 날짜다.
 */
type Incomplete = "none" | "partial" | "period" | "impossible";

type Report = (state: Incomplete, value: string) => void;

type SegmentProps = Pick<ComponentProps<typeof AriaDateSegment>, "segment"> & { onReport: Report };

type SegmentState = NonNullable<ContextType<typeof DateFieldStateContext> | ContextType<typeof TimeFieldStateContext>>;

const DATE_PARTS = ["year", "month", "day"] as const;

const incompleteOf = ({ segments, value }: SegmentState): Incomplete => {
	const editable = segments.filter((each) => each.isEditable);
	const empty = editable.filter((each) => each.isPlaceholder);
	if (empty.length === editable.length) return "none";
	if (empty.length > 0) return empty.every((each) => each.type === "dayPeriod") ? "period" : "partial";
	if (value == null) return "impossible";
	const shown = value as Partial<Record<(typeof DATE_PARTS)[number], number>>;
	const isSame = DATE_PARTS.every((part) => {
		const segment = editable.find((each) => each.type === part);
		return segment === undefined || shown[part] === undefined || segment.value === shown[part];
	});
	return isSame ? "none" : "impossible";
};

/** 고쳐 쓰는 칸 하나. 전체가 덜 찼는지는 react-aria 의 상태에만 있고, 그 상태는 칸에서만 읽힌다. */
const DateSegment = ({ segment, onReport }: SegmentProps) => {
	const dateState = use(DateFieldStateContext);
	const timeState = use(TimeFieldStateContext);
	const state = dateState ?? timeState;

	const incomplete = state === null ? "none" : incompleteOf(state);
	const value = String(state?.value ?? "");
	// 그리는 차례에 바로 알린다. 한 박자 늦으면 키를 누르자마자 보낸 폼이 옛 값을 싣고 나간다.
	useLayoutEffect(() => onReport(incomplete, value), [incomplete, value, onReport]);

	// react-aria 는 칸을 떠날 때 없는 날짜를 그 달의 마지막 날로 고친다. 보내기 단추를 누르면 사람이 안 적은 날짜가 그대로 나간다. 고치는
	// 것을 막고 적은 대로 둔다. 상태는 그릴 때마다 새로 만들어지고, 칸을 떠날 때 부르는 것은 이 객체의 것이다. 잠금: `Tests/DateSubmit`.
	useLayoutEffect(() => {
		if (dateState !== null && incomplete === "impossible") dateState.confirmPlaceholder = () => {};
	}, [dateState, incomplete]);

	return <AriaDateSegment segment={segment} className={segmentCva()} />;
};

type Labels = Record<Exclude<Incomplete, "none">, string>;

/**
 * 덜 채운 날짜와 시각을 막는다. react-aria 는 몇 칸을 지워도 값을 옛것으로 두고 알리지 않아, 화면과 다른 값이 폼에 실린다.
 *
 * 막는 일은 `IncompleteGuard` 가 한다. 까닭은 칸을 떠난 뒤에, 그리고 보내다 막혔을 때 보인다. 고치는 중에는 나무라지 않는다.
 */
const useIncomplete = (labels: Labels) => {
	const [incomplete, setIncomplete] = useState<Incomplete>("none");
	const [value, setValue] = useState<string | null>(null);
	const [isFocused, setIsFocused] = useState(false);
	const [isAsked, setIsAsked] = useState(false);
	if (isAsked && incomplete === "none") setIsAsked(false);

	const report = useCallback<Report>((state, next) => {
		setIncomplete(state);
		setValue(next);
	}, []);

	// 값이 바뀌거나 칸을 지우면 `Field` 가 보이던 오류를 다시 잰다. 숨은 입력은 `input` 이벤트를 내지 않는다.
	const field = use(FieldContext);
	const onEdited = field?.onEdited;
	const seen = useRef<string | null>(null);
	useEffect(() => {
		if (value === null) return;
		const now = `${incomplete} ${value}`;
		if (seen.current !== null && seen.current !== now) onEdited?.();
		seen.current = now;
	}, [incomplete, value, onEdited]);

	return {
		report,
		onFocusChange: setIsFocused,
		guard: {
			value,
			isFocused,
			onRefused: () => setIsAsked(true),
			/** 막을 때 브라우저에 주는 글. 막지 않으면 빈 글이다. */
			message: incomplete === "none" ? "" : labels[incomplete],
		},
		isShown: incomplete !== "none" && (!isFocused || isAsked),
		/** `Field` 가 이미 오류를 보이고 있다. */
		isExplained: field?.isDerived === true,
	};
};

type IncompleteGuardProps = {
	message: string;
	isDisabled: boolean | undefined;
	/** 지금 값의 글. 아직 모르면 `null` */
	value: string | null;
	isFocused: boolean;
	/** 보내다가 막혔다. */
	onRefused: () => void;
};

/**
 * 폼을 막는 숨은 입력. 이름이 없어 폼에 실리지 않는다.
 *
 * 값을 실은 입력에 걸지 않는 것은 그 자리를 react-aria 와 `Field` 의 `validate` 가 함께 쓰기 때문이다. 다시 그려질 때마다 지워져
 * 틀린 날짜가 나갔다. 잠금: `Tests/DateSubmit`.
 */
const IncompleteGuard = ({ message, isDisabled, value, isFocused, onRefused }: IncompleteGuardProps) => {
	const ref: RefObject<HTMLInputElement | null> = useRef(null);
	useLayoutEffect(() => ref.current!.setCustomValidity(message), [message]);

	// 앱이 값을 넣으면 react-aria 는 보이던 오류를 그대로 둔다. 값을 실은 입력의 `change` 가 다시 재라는 말이다. 사람이 치는 동안에는
	// 하지 않는다. 치다 만 연도를 범위 밖이라고 나무라게 된다.
	const isStale = use(FieldErrorContext)?.isInvalid === true && !isFocused;
	useEffect(() => {
		if (!isStale) return;
		const input = ref.current!.parentElement!.querySelector("input:not([data-ui-guard], [type=date])");
		input?.dispatchEvent(new Event("change"));
		// 오류가 생긴 때가 아니라 값이 바뀐 때만이다.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [value]);

	return (
		<input
			ref={ref}
			hidden
			data-ui-guard=""
			className="ui:hidden"
			disabled={isDisabled}
			onInvalid={(event) => {
				event.preventDefault();
				onRefused();
				const { form, parentElement } = event.currentTarget;
				const first = [...(form?.elements ?? [])].find((each) => (each as HTMLInputElement).validity?.valid === false);
				if (first !== event.currentTarget) return;
				const cells = [...parentElement!.querySelectorAll<HTMLElement>("[role=spinbutton]")];
				const empty = cells.find((cell) => cell.hasAttribute("data-placeholder"));
				if (empty) empty.focus();
				else if (!cells.includes(document.activeElement as HTMLElement)) cells[0]?.focus();
			}}
		/>
	);
};

type DateErrorProps = {
	/** 덜 채워서 막혔을 때의 글. 그 까닭이 아니면 `null` */
	incompleteLabel: string | null;

	/** `Field` 나 앱이 이미 오류를 보이고 있다. 같은 말을 두 번 적지 않는다. */
	isExplained: boolean;
};

/**
 * 막힌 까닭. 범위 밖이거나 비었을 때의 글은 react-aria 가 준다.
 *
 * react-aria 의 `FieldError` 를 쓰지 않는 것은 그것이 칸을 떠나는 순간 바뀌어 단추를 밀기 때문이다.
 */
const DateError = ({ incompleteLabel, isExplained }: DateErrorProps) => {
	const validation = use(FieldErrorContext);
	const errors = validation?.isInvalid ? validation.validationErrors.join(" ") : "";
	const text = useHeldBack(isExplained ? "" : (incompleteLabel ?? errors));
	if (text === "") return null;
	return (
		<AriaText slot="errorMessage" className="ui:mt-1 ui:block ui:text-sub ui:text-danger-text">
			{text}
		</AriaText>
	);
};

export { DateError, DateSegment, IncompleteGuard, useIncomplete };
