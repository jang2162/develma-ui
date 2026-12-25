import type { ClipboardEvent, FormEvent, KeyboardEvent } from "react";
import { useRef, useState } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE, INPUT_FIELD_STYLE } from "../../constant.ts";
import { isAriaInvalid, useFieldControl } from "../../FieldContext.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { type INPUT_COLOR, InputBox } from "./InputBox.tsx";
import { pinCellCva, pinRowCva } from "./pin-input.styles.ts";

type PinInputProps = {
	className?: string;

	/** 자릿수 */
	length?: number;

	/** 허용 문자 — numeric: [0-9], alphanumeric: [0-9A-Za-z] */
	type?: "numeric" | "alphanumeric";

	/** 입력값을 가린다(password 칸) */
	mask?: boolean;

	/** 제어 값 */
	value?: string;

	/** 비제어 초기값 */
	defaultValue?: string;

	/** 값 변경 콜백 */
	onChange?: (value: string) => void;

	/** 모든 자리가 찼을 때 호출 */
	onComplete?: (value: string) => void;

	autoFocus?: boolean;

	/** 각 칸의 접근명 생성기. 기본 `${i+1}번째 자리` */
	cellLabel?: (index: number) => string;

	name?: string;
	id?: string;

	disabled?: boolean;
	readonly?: boolean;
	required?: boolean;

	/** 입력필드 색상 */
	color?: INPUT_COLOR;

	/** 입력필드 사이즈 */
	size?: CONTROL_SIZE;

	/** 입력필드 모양 */
	shape?: DEFAULT_SHAPE;

	/** 입력필드 스타일 */
	inputFieldStyle?: INPUT_FIELD_STYLE;

	"aria-label"?: string;
};

const PATTERN = {
	numeric: /[0-9]/,
	alphanumeric: /[0-9A-Za-z]/,
} as const;

/** 빈 칸 자리표시자. 허용 문자 집합(숫자/영숫자)에 공백이 없으므로 모호하지 않다. */
const GAP = " ";

/**
 * OTP/PIN 입력. react-aria 계열에 대응 컴포넌트가 없어(1.19.0 전수 확인) 자체 구현하되,
 * **칸 하나가 `InputBox` 하나**다 — 색·사이즈·모양·필드 스타일 4축과 포커스 링을 그대로 상속해
 * `TextInput` 계열과 시각이 갈리지 않는다.
 *
 * **값 모델**: 값은 위치를 보존하는 문자열이다. 칸 i 의 문자가 값의 i 번째다. 빈 칸은 공백으로
 * 표현하고(`GAP`) 끝의 공백은 잘라낸다. 붙여넣기가 가운데부터 시작하면 앞칸이 빌 수 있는데,
 * 값을 왼쪽으로 압축해버리면 제어 모드에서 글자가 칸을 건너뛰어 이동한다 — 칸은 위치가 정체성이다.
 */
const PinInput = (props: PinInputProps) => {
	const labels = useLabels();
	const {
		className,
		length = 6,
		type = "numeric",
		mask = false,
		value,
		defaultValue = "",
		onChange,
		onComplete,
		autoFocus,
		cellLabel = (index: number) => labels.pinCell(index + 1),
		name,
		color,
		size = "md",
		shape,
		inputFieldStyle,
		disabled: disabledProp,
		readonly,
		required: requiredProp,
		...rest
	} = props;

	const [uncontrolled, setUncontrolled] = useState(defaultValue);
	const current = (value ?? uncontrolled).slice(0, length);

	// Field 계약 소비 — id/aria 는 그룹에, native 상태는 각 칸에 나눠 배선한다.
	// 상태 prop 은 훅에 넘기기 전에 native 이름으로 바꾼다(`readonly` → `readOnly`). 안 그러면
	// 훅이 만든 `readOnly` 와 원본 `readonly` 가 **둘 다** 남아 그룹 div 로 새어 나간다.
	const control = useFieldControl({
		...rest,
		disabled: disabledProp,
		readOnly: readonly,
		required: requiredProp,
	});
	const { id, required, disabled, readOnly, ...aria } = control;

	const cellRefs = useRef<Array<HTMLInputElement | null>>([]);

	/** 화면에 그릴 칸별 문자. 빈 칸은 "" 다(값의 GAP 을 여기서 되돌린다). */
	const chars = Array.from({ length }, (_, i) => {
		const char = current[i];
		return char === undefined || char === GAP ? "" : char;
	});

	const allowed = PATTERN[type];

	const commit = (next: string) => {
		if (value === undefined) setUncontrolled(next);
		onChange?.(next);
		// 길이만으로는 부족하다 — 가운데가 빈 " 123" 도 길이가 length 다.
		if (next.length === length && !next.includes(GAP)) onComplete?.(next);
	};

	const focusCell = (index: number) => {
		const target = cellRefs.current[Math.max(0, Math.min(length - 1, index))];
		target?.focus();
		target?.select();
	};

	/**
	 * index 자리부터 inserted 를 채운 새 값. 빈 칸은 GAP, 끝의 GAP 은 잘라낸다.
	 *
	 * **칸 수를 넘는 초과분을 버리는 유일한 지점**이다(`index + offset < length`). 같은 판정을
	 * 호출부에도 두면 어느 쪽을 지워도 증상이 없어져 가드가 무력해진다 — 강제 지점은 하나만 둔다.
	 */
	const withCharsAt = (index: number, inserted: string[]) => {
		const next = [...chars];
		inserted.forEach((char, offset) => {
			if (index + offset < length) next[index + offset] = char;
		});
		return next
			.map((char) => char || GAP)
			.join("")
			.replace(/ +$/, "");
	};

	/** 허용 문자만 남긴 뒤 index 부터 채우고 포커스를 옮긴다. */
	const fill = (index: number, text: string) => {
		const accepted = [...text].filter((char) => allowed.test(char));
		if (accepted.length === 0) return;

		commit(withCharsAt(index, accepted));
		focusCell(index + accepted.length);
	};

	const handleKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;

		if (event.key === "ArrowLeft") {
			event.preventDefault();
			focusCell(index - 1);
			return;
		}
		if (event.key === "ArrowRight") {
			event.preventDefault();
			focusCell(index + 1);
			return;
		}
		if (event.key === "Home") {
			event.preventDefault();
			focusCell(0);
			return;
		}
		if (event.key === "End") {
			event.preventDefault();
			focusCell(length - 1);
			return;
		}

		if (disabled || readOnly) return;

		if (event.key === "Backspace") {
			event.preventDefault();
			// 값이 있으면 그 칸만 비우고 머문다. 비어 있으면 앞칸으로 물러나며 비운다.
			if (chars[index] !== "") commit(withCharsAt(index, [""]));
			else if (index > 0) {
				commit(withCharsAt(index - 1, [""]));
				focusCell(index - 1);
			}
			return;
		}

		// 한 글자 입력은 여기서 끝낸다 — 기본 동작을 막아야 "허용되지 않는 문자는 무시" 를
		// 표현할 수 있다(React onChange 는 값이 이미 바뀐 뒤라 취소를 표현하지 못한다).
		if (event.key.length === 1) {
			event.preventDefault();
			fill(index, event.key);
		}
	};

	const handlePaste = (index: number) => (event: ClipboardEvent<HTMLInputElement>) => {
		event.preventDefault();
		if (disabled || readOnly) return;
		fill(index, event.clipboardData.getData("text"));
	};

	// keydown 을 우회해 값이 들어오는 경로(IME·모바일·브라우저의 one-time-code 자동입력)를 받는다.
	// 정상 타이핑은 keydown 에서 preventDefault 되므로 여기까지 오지 않는다.
	const handleChange = (index: number) => (event: FormEvent<HTMLInputElement>) => {
		if (disabled || readOnly) return;
		fill(index, event.currentTarget.value);
	};

	return (
		<div
			role="group"
			id={id}
			className={twMerge(pinRowCva({ size }), className)}
			data-disabled={disabled || undefined}
			data-readonly={readOnly || undefined}
			{...aria}
		>
			{chars.map((char, index) => (
				<InputBox
					// 칸은 위치가 곧 정체성이다 — 값으로 키를 만들면 재입력마다 칸이 갈려 포커스가 튄다.
					key={index}
					className={pinCellCva({ size })}
					color={color}
					size={size}
					shape={shape}
					inputFieldStyle={inputFieldStyle}
					disabled={disabled}
					readonly={readOnly}
					invalid={isAriaInvalid(aria["aria-invalid"])}
				>
					<input
						ref={(el) => {
							cellRefs.current[index] = el;
						}}
						className={`${INPUT_ELEMENT} ui:text-center`}
						type={mask ? "password" : "text"}
						inputMode={type === "numeric" ? "numeric" : "text"}
						// OTP 자동입력 힌트는 첫 칸에만 준다 — 모든 칸에 주면 브라우저가 전 칸에 전체 코드를 채운다.
						autoComplete={index === 0 ? "one-time-code" : "off"}
						autoFocus={autoFocus && index === 0}
						maxLength={1}
						value={char}
						aria-label={cellLabel(index)}
						disabled={disabled}
						readOnly={readOnly}
						required={required}
						onKeyDown={handleKeyDown(index)}
						onPaste={handlePaste(index)}
						onChange={handleChange(index)}
						onFocus={(event) => event.currentTarget.select()}
					/>
				</InputBox>
			))}

			{/* FormData 수집 전용. 히든 인풋은 제약 검증 대상이 아니므로 required 는 보이는 칸이 갖는다. */}
			{name && <input type="hidden" name={name} value={current} />}
		</div>
	);
};

export { PinInput };

export type { PinInputProps };
