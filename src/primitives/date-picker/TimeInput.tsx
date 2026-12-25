import { useContext } from "react";
import { DateInput as AriaDateInput, TimeField as AriaTimeField, type TimeValue } from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { fieldCva } from "./date-picker.styles.ts";
import { DateError, DateSegment, IncompleteGuard, useIncomplete } from "./incomplete.tsx";

type TimeInputProps = {
	className?: string;

	/** 필드 사이즈 */
	size?: CONTROL_SIZE;

	/** 필드 모양 */
	shape?: DEFAULT_SHAPE;

	/** 제어 값 */
	value?: TimeValue | null;

	/** 비제어 초기값 */
	defaultValue?: TimeValue | null;

	/** 값 변경 콜백 */
	onChange?: (value: TimeValue | null) => void;

	/** 선택 가능 최소 시각 */
	minValue?: TimeValue;

	/** 선택 가능 최대 시각 */
	maxValue?: TimeValue;

	/** 빈 필드에서 세그먼트 기준값 */
	placeholderValue?: TimeValue;

	/** 12/24 시간 표기. 미지정이면 로케일이 정한다 */
	hourCycle?: 12 | 24;

	/** 표시할 가장 작은 단위 */
	granularity?: "hour" | "minute" | "second";

	/** 타임존 약어 숨김 */
	hideTimeZone?: boolean;

	/** 시(hour) 앞자리 0 강제 */
	shouldForceLeadingZeros?: boolean;

	/** 처음 그려질 때 포커스를 받는다. 창 안에 두면 창이 열릴 때다 */
	autoFocus?: boolean;

	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	/**
	 * 덜 채웠을 때 아래에 보일 글. 칸을 떠나거나 보내다 막히면 보인다. 다 채울 때까지 폼은 전송되지 않는다.
	 *
	 * 전송을 거치지 않고 `new FormData(form)` 을 직접 읽으면 막을 수 없다. 고치기 전의 시각이 나온다.
	 */
	incompleteLabel?: string;

	id?: string;
	name?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
};

/**
 * 시각 입력. RAC `TimeField` 를 감싸고 `DatePicker` 와 같은 필드 상자·세그먼트 결을 쓴다.
 *
 * 상자 스타일을 `AriaDateInput` 에 **직접** 얹는 이유: 단독 `TimeField` 안에서는 `DateInput` 자체가
 * `role="group"` 이고 `id`·`aria-labelledby`·`data-invalid`·`data-focus-visible` 을 전부 갖는다
 * (RAC 1.19.0 실측). `DatePicker` 는 캘린더 토글을 함께 담아야 해서 우리가 `Group` 을 따로 뒀고,
 * 그때 RAC 은 `DateInput` 의 role 을 `presentation` 으로 낮춘다 — 여기서 `Group` 을 겹치면
 * `role="group"` 이 중첩된다.
 *
 * `pr-2`: `fieldCva` 의 `pr-1` 은 `DatePicker` 캘린더 토글 자리다. `TimeInput` 은 트레일링 요소가
 * 없어 좌우 여백을 맞춘다. 소비자가 둘뿐이라 cva variant 를 늘리는 대신 override 로 둔다.
 *
 * **`shouldForceLeadingZeros` 는 기본값을 세우지 않은 순수 통과형이다 — 형제 `DatePicker` 와
 * 일부러 갈라 둔 것이다.** `ko` 의 기본 hourCycle 은 12시간제라 시(hour)가 **한 자리**로 나는데
 * (실측: `오전 1:05` · `오전 9:30`), 12시간제에서 앞자리 0(`오전 09:30`)은 한국어 UI 관용이
 * 아니다. 그래서 한 화면에 둘을 두면 `2024. 01. 05.` 옆에 `오전 1:05` 가 선다. 두 자리 시가
 * 필요한 호출자는 `hourCycle={24}`(`09:30`) 또는 `shouldForceLeadingZeros` 를 직접 주면 된다.
 * 판단 근거 전문은 `DatePicker.tsx` 의 docblock 이 갖는다.
 */
const TimeInput = (props: TimeInputProps) => {
	const labels = useLabels();
	const ctxSize = useContext(ControlSizeContext);

	const { className, size = ctxSize ?? "md", shape = "rounded", incompleteLabel, ...rest } = props;

	// Field 계약 소비 — Field 안에 놓이면 aria/상태가 자동 배선된다(DatePicker 와 동일).
	const control = useFieldValidatedControl(rest);
	const partial = incompleteLabel ?? labels.timeIncomplete;
	const incomplete = useIncomplete({
		partial,
		// 「오전」은 안 골랐을 때도 자리 글로 보여, 다 적은 줄 안다.
		period: incompleteLabel ?? labels.dayPeriodMissing,
		impossible: partial,
	});

	return (
		// className 은 루트에 얹는다(`DatePicker` 와 동일) — `fieldCva` base 의 `w-full` 덕에
		// `className="w-full"` 같은 폭 지정이 상자까지 그대로 전달된다.
		<AriaTimeField
			{...control}
			isInvalid={incomplete.isShown || control.isInvalid}
			onFocusChange={incomplete.onFocusChange}
			className={twMerge("ui:inline-flex ui:flex-col", className)}
		>
			<IncompleteGuard {...incomplete.guard} isDisabled={control.isDisabled} />
			<AriaDateInput className={twMerge(fieldCva({ size, shape }), "ui:justify-start ui:pe-(--ui-px)")}>
				{(segment) => <DateSegment segment={segment} onReport={incomplete.report} />}
			</AriaDateInput>

			<DateError
				incompleteLabel={incomplete.isShown ? incomplete.guard.message : null}
				isExplained={control.isInvalid === true || incomplete.isExplained}
			/>
		</AriaTimeField>
	);
};

export { TimeInput };

export type { TimeInputProps };
