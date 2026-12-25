import { type ReactNode, type Ref, useContext, useEffect, useRef, useState } from "react";
import type { PressEvent } from "react-aria";
import {
	ButtonContext,
	Input,
	NumberField as AriaNumberField,
	NumberFieldStateContext,
	useSlottedContext,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE, INPUT_FIELD_STYLE } from "../../constant.ts";
import { FieldContext, useFieldValidatedControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { type INPUT_COLOR, InputBox } from "./InputBox.tsx";

type NumberInputProps = {
	/** 안의 `<input>` */
	ref?: Ref<HTMLInputElement>;

	className?: string;

	/** 입력필드 색상 */
	color?: INPUT_COLOR;

	/** 입력필드 사이즈 */
	size?: CONTROL_SIZE;

	/** 입력필드 모양 */
	shape?: DEFAULT_SHAPE;

	/** 입력필드 스타일 */
	inputFieldStyle?: INPUT_FIELD_STYLE;

	/**
	 * 값 **앞**에 붙는 보조 표시. 통화 기호처럼 앞에 오는 단위에 쓴다.
	 *
	 * 색은 보조 글자색으로 준다.
	 */
	prefix?: ReactNode;

	/**
	 * 값 **뒤**에 붙는 보조 표시. `kg`·`%` 같은 단위에 쓴다. 스텝퍼보다 앞에 놓인다.
	 *
	 * **스크린리더에 단위를 알리려면 라벨에 넣을 것** —
	 * `<Field label="무게 (kg)">`. 입력에 `aria-describedby` 를 직접 주면
	 * `useFieldGroupControl` 이 props 우선(교체)이라 **Field 의 설명·에러가 조용히
	 * 사라진다**(`FieldContext.ts` 병합 규칙).
	 */
	suffix?: ReactNode;

	value?: number;
	defaultValue?: number;
	onChange?: (value: number) => void;

	/**
	 * 치는 동안 글자마다 부른다. 비었거나 아직 수가 아니면 `NaN` 이고, 최소, 최대, 단위로 고치기 전의 값이다. 저장 단추를 켜거나
	 * 바로 셈해 보일 때 쓴다.
	 *
	 * 받은 값을 `value` 로 되돌려 주지 않는다. 치는 중인 글이 새로 쓰여 「1.」 이 「1」 이 된다. `onChange` 는 전처럼 칸을 떠나거나
	 * Enter 를 누를 때 온다.
	 */
	onInputChange?: (value: number) => void;
	minValue?: number;
	maxValue?: number;
	step?: number;

	/**
	 * 칸을 떠날 때 최소, 최대, 단위에 안 맞는 값을 어떻게 할지. `snap` 은 가장 가까운 값으로 고치고, `validate` 는 친 값을 그대로
	 * 두고 폼을 막으며 오류를 보인다.
	 */
	commitBehavior?: "snap" | "validate";
	formatOptions?: Intl.NumberFormatOptions;

	/** 처음 그려질 때 포커스를 받는다. 창 안에 두면 창이 열릴 때다 */
	autoFocus?: boolean;

	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	name?: string;
	placeholder?: string;
	"aria-label"?: string;
};

/**
 * RAC 가 ButtonContext 의 slot 에 넣어 두는 스텝퍼 props.
 * IconButton 은 RAC Button 이 아니라 이 값을 직접 소비한다.
 *
 * `as` 캐스트 전용이라 useNumberField 가 실제로 채우는 키의 완전한 목록이
 * 아니다(예: `aria-labelledby` 도 들어온다). 여기 없는 키도 아래
 * `{...buttonProps}` 스프레드로 전부 통과하므로 동작에는 영향이 없다 —
 * 이 타입은 자주 쓰는 키에 타입 힌트를 주는 용도일 뿐, 화이트리스트가 아니다.
 */
type StepperSlotProps = {
	isDisabled?: boolean;
	onPress?: (e: PressEvent) => void;
	onPressStart?: (e: PressEvent) => void;
	onPressEnd?: (e: PressEvent) => void;
	onPressChange?: (isPressed: boolean) => void;
	excludeFromTabOrder?: boolean;
	preventFocusOnPress?: boolean;
	allowFocusWhenDisabled?: boolean;
	id?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	"aria-controls"?: string;
};

const StepperButton = ({ slot, icon, label }: { slot: "increment" | "decrement"; icon: ReactNode; label: string }) => {
	const ctx = (useSlottedContext(ButtonContext, slot) ?? {}) as StepperSlotProps;

	// RAC 는 isDisabled, HeadlessButton/IconButton 은 native disabled 를 본다 — 그 이름만
	// 바꿔서 전달한다. aria-label 을 포함한 나머지(excludeFromTabOrder 등 react-aria 옵션)는
	// HeadlessButton 이 DOM 누출 없이 react-aria 에 그대로 전달하고, IconButton 의 aria-label 은
	// 항상 label(필수 prop) 이 이기므로 그대로 넘겨도 안전하다.
	const { isDisabled, ...buttonProps } = ctx;

	/*
	 * 히트 영역은 높이가 입력창의 절반이라 WCAG 2.5.8(AA, 24×24) 미만이지만 **의도적으로 둔다.**
	 *
	 * (a) "Equivalent" 예외 — 같은 기능(값 증감)을 입력 타이핑과 ↑/↓ 키로 달성할 수 있다.
	 * (b) 두 스텝퍼가 세로로 맞붙어 있어 각각을 24 로 키우면 겹친다.
	 *     겹친 타겟은 오조작을 늘려 오히려 후퇴다.
	 *
	 * 대체수단이 없는 `Chip` 제거 버튼은 (a)·(b) 어느 쪽도 성립하지 않아 그쪽만 넓혔다
	 * (`Chip.tsx` 의 히트 영역 주석 참조).
	 */
	return (
		<InsetIconButton
			size="mini"
			className="ui:h-auto ui:min-h-0 ui:w-full ui:flex-1 ui:border-0"
			icon={icon}
			label={label}
			disabled={isDisabled}
			{...buttonProps}
		/>
	);
};

/** 입력이 받은 글이 react-aria 의 상태에 반영된 뒤에 알린다. */
const TypedInput = ({
	inputRef,
	placeholder,
	onType,
}: {
	inputRef: Ref<HTMLInputElement> | undefined;
	placeholder: string | undefined;
	onType: NumberInputProps["onInputChange"];
}) => {
	const state = useContext(NumberFieldStateContext);
	// 칠 때마다 는다. 받지 않은 글(숫자 칸에 친 한글)은 상태가 그대로라, 값이 바뀐 것만 보면 다음에 앱이 바꾼 것을 친 것으로 안다.
	const [typed, setTyped] = useState(0);
	const shown = useRef(state?.inputValue);
	const latest = useRef(onType);
	useEffect(() => {
		latest.current = onType;
	});

	useEffect(() => {
		if (typed === 0 || state === null || state.inputValue === shown.current) return;
		latest.current?.(state.inputValue.trim() ? state.numberValue : Number.NaN);
		// 친 때만 본다. 앱이 바꾼 값은 아래에서 적어 두기만 한다.
	}, [typed]);
	useEffect(() => {
		shown.current = state?.inputValue;
	});

	return (
		<Input
			ref={inputRef}
			placeholder={placeholder}
			className={INPUT_ELEMENT}
			onInput={() => setTyped((count) => count + 1)}
		/>
	);
};

const NumberInput = (props: NumberInputProps) => {
	const labels = useLabels();
	// prefix·suffix 는 여기서 반드시 꺼낸다 — `rest` 로 새면 `AriaNumberField` 를 거쳐
	// DOM 에 알 수 없는 속성으로 흘러간다.
	const { ref, className, color, size, shape, inputFieldStyle, placeholder, prefix, suffix, onInputChange, ...rest } =
		props;

	const control = useFieldValidatedControl(rest);
	const field = useContext(FieldContext);

	return (
		<AriaNumberField {...control} className="ui:inline-flex">
			<InputBox
				className={twMerge("ui:w-full", className)}
				{...{ color, size, shape, inputFieldStyle, prefix }}
				readonly={control.isReadOnly}
				disabled={control.isDisabled}
				invalid={control.isInvalid ?? field?.isInvalid}
				suffix={
					// 호출자 affix 가 먼저, 컴포넌트 자신의 컨트롤이 나중 —
					// `SearchInput` 의 `<>{suffix}{clearBtn}</>` 과 같은 순서다.
					<>
						{suffix}
						{/* 두 단추가 입력창의 안쪽 높이를 반씩 나눈다. 고정 크기면 촘촘에서 입력창을 밀어 키운다. */}
						<div className="ui:relative ui:w-5 ui:self-stretch">
							<div className="ui:absolute ui:inset-0 ui:flex ui:flex-col">
								<StepperButton slot="increment" label={labels.increase} icon={<SystemIcon name="plus" />} />
								<StepperButton slot="decrement" label={labels.decrease} icon={<SystemIcon name="minus" />} />
							</div>
						</div>
					</>
				}
			>
				<TypedInput inputRef={ref} placeholder={placeholder} onType={onInputChange} />
			</InputBox>
		</AriaNumberField>
	);
};

export { NumberInput };

export type { NumberInputProps };
