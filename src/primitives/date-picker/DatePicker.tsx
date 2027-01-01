import type { DateValue } from "@internationalized/date";
import { useContext } from "react";
import {
	Button as AriaButton,
	Calendar as AriaCalendar,
	CalendarCell as AriaCalendarCell,
	CalendarGrid as AriaCalendarGrid,
	CalendarGridBody as AriaCalendarGridBody,
	CalendarGridHeader as AriaCalendarGridHeader,
	CalendarHeaderCell as AriaCalendarHeaderCell,
	DateInput as AriaDateInput,
	DatePicker as AriaDatePicker,
	Dialog as AriaDialog,
	Group as AriaGroup,
	Heading as AriaHeading,
	Popover as AriaPopover,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { HideOutside } from "../../hide-outside.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { useScopeAttributes } from "../../UIScope.tsx";
import { OVERLAY_CONTENT_PANEL } from "../overlay.styles.ts";
import { cellCva, fieldCva, iconButtonCva, weekdayCva } from "./date-picker.styles.ts";
import { DateError, DateSegment, IncompleteGuard, useIncomplete } from "./incomplete.tsx";

/** 폼에 값을 실으려고 react-aria 가 바로 뒤에 두는 `<input>` 을 숨긴다. 까닭은 `selectionLabelCva` 와 같다. */
const ROOT = "ui:inline-flex ui:flex-col ui:[&+[data-react-aria-prevent-focus]]:sr-only";

type DatePickerProps = {
	className?: string;

	/** 필드 사이즈 */
	size?: CONTROL_SIZE;

	/** 필드 모양 */
	shape?: DEFAULT_SHAPE;

	/** 제어 값 */
	value?: DateValue | null;

	/** 비제어 초기값 */
	defaultValue?: DateValue | null;

	/** 값 변경 콜백 */
	onChange?: (value: DateValue | null) => void;

	/** 선택 가능 최소 날짜 */
	minValue?: DateValue;

	/** 선택 가능 최대 날짜 */
	maxValue?: DateValue;

	/** 개별 날짜 비활성 판정 */
	isDateUnavailable?: (date: DateValue) => boolean;

	/** 빈 필드에서 세그먼트 기준 월 */
	placeholderValue?: DateValue;

	/** 월·일 앞자리 0 강제. 기본 `true`, `false` 면 로케일 기본을 따른다 */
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
	 * 전송을 거치지 않고 `new FormData(form)` 을 직접 읽으면 막을 수 없다. 고치기 전의 날짜가 나온다.
	 */
	incompleteLabel?: string;

	id?: string;
	name?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
};

/**
 * 날짜 입력. RAC `DatePicker` 를 감싸고 필드 상자 + 캘린더 팝오버를 조합한다.
 *
 * `shouldForceLeadingZeros` 의 기본이 **`true`** 인 것은 이 저장소의 기본값 판단이다.
 * RAC/react-stately 의 기본은 "로케일이 정한다" 인데, `ko` 로케일은 앞자리 0 을 붙이지 않아
 * `2024. 1. 5.` 처럼 세그먼트 폭이 값에 따라 흔들린다 — 필드 폭이 값에 따라 움직이고,
 * 세로로 쌓인 날짜 필드의 구분자가 줄마다 어긋난다. 이 패키지는 한국어 단일 로케일을
 * 전제하므로(`.ruler/00-policy.md` "i18n 을 고려하지 않는다") 그 한 로케일에서 옳은 쪽을
 * 기본으로 두고, **범용성은 호출자가 덮을 수 있게 여는 것**으로 확보한다 —
 * `shouldForceLeadingZeros={false}` 를 주면 로케일 기본으로 돌아간다.
 *
 * **"폭을 고정한다" 가 아니다 — 줄이는 것이다.** 브라우저 실측(ko, 세그먼트 첫~끝 span):
 * 값에 따른 흔들림이 **18.063px → 1.219px**(93% 감소)이지 0 이 아니다. 본문 폰트가 tabular
 * 가 아니라 숫자 `1` 이 좁아서(`2024-11-09` 96.625 vs 나머지 97.844) 남는 것이고, 완전 고정은
 * `tabular-nums` 가 필요하다 — 별건이다.
 *
 * **형제 `TimeInput` 은 이 prop 을 통과형으로만 열어 두었다(기본값 없음). 알고 남긴 것이다.**
 * `ko` 의 기본 hourCycle 은 **12시간제**이고 그 시(hour)는 **한 자리**로 난다(실측:
 * `오전 1:05` · `오전 9:30`). 즉 "이미 두 자리라 바꿀 것이 없다" 가 아니다 — **12시간제에서
 * 앞자리 0(`오전 09:30`)은 한국어 UI 관용이 아니라서** 기본을 세우지 않은 것이다.
 *
 * 그래서 두 컴포넌트의 표기 규칙은 갈린다(`2024. 01. 05.` / `오전 1:05`). 두 자리 시가
 * 필요하면 `hourCycle={24}` 를 주거나(`09:30`) `TimeInput` 에 `shouldForceLeadingZeros` 를
 * 직접 준다 — 그쪽은 통과형이라 그대로 RAC 로 흘러간다.
 */
const DatePicker = (props: DatePickerProps) => {
	const labels = useLabels();
	const ctxSize = useContext(ControlSizeContext);

	const {
		className,
		size = ctxSize ?? "md",
		shape = "rounded",
		shouldForceLeadingZeros = true,
		incompleteLabel,
		...rest
	} = props;

	// Field 계약 소비 — Field 안에 놓이면 aria/상태가 자동 배선된다(Select 와 동일).
	const control = useFieldValidatedControl(rest);
	const partial = incompleteLabel ?? labels.dateIncomplete;
	const incomplete = useIncomplete({
		partial,
		period: partial,
		impossible: incompleteLabel ?? labels.dateImpossible,
	});
	const scope = useScopeAttributes();

	return (
		<AriaDatePicker
			{...control}
			isInvalid={incomplete.isShown || control.isInvalid}
			onFocusChange={incomplete.onFocusChange}
			shouldForceLeadingZeros={shouldForceLeadingZeros}
			className={twMerge(ROOT, className)}
		>
			<IncompleteGuard {...incomplete.guard} isDisabled={control.isDisabled} />
			<AriaGroup isReadOnly={control.isReadOnly} className={fieldCva({ size, shape })}>
				<AriaDateInput className="ui:flex ui:flex-1 ui:items-center">
					{(segment) => <DateSegment segment={segment} onReport={incomplete.report} />}
				</AriaDateInput>

				{/* 캘린더 토글. 접근명은 RAC 가 소유한다(로컬라이즈된 "calendar" + 필드 라벨을
				    aria-labelledby 로 배선) — aria-label 을 얹어도 labelledby 가 이기므로 얹지 않는다. */}
				<AriaButton
					className={twMerge(iconButtonCva(), "ui:h-auto ui:w-auto ui:self-stretch ui:px-1.5 ui:my-0.5 ui:rounded-sm")}
				>
					<SystemIcon name="calendar" size="control" />
				</AriaButton>
			</AriaGroup>

			<DateError
				incompleteLabel={incomplete.isShown ? incomplete.guard.message : null}
				isExplained={control.isInvalid === true || incomplete.isExplained}
			/>

			<AriaPopover {...scope} className={OVERLAY_CONTENT_PANEL}>
				<HideOutside />
				<AriaDialog className="ui:outline-none">
					<AriaCalendar className="ui:w-fit">
						<header className="ui:mb-2 ui:flex ui:items-center ui:justify-between ui:gap-2">
							<AriaButton slot="previous" className={iconButtonCva()}>
								<SystemIcon name="chevronLeft" size="control" />
							</AriaButton>

							<AriaHeading className="ui:text-base ui:font-semibold ui:text-fg" />

							<AriaButton slot="next" className={iconButtonCva()}>
								<SystemIcon name="chevronRight" size="control" />
							</AriaButton>
						</header>

						<AriaCalendarGrid className="ui:border-separate ui:border-spacing-0.5">
							<AriaCalendarGridHeader>
								{(day) => <AriaCalendarHeaderCell className={weekdayCva()}>{day}</AriaCalendarHeaderCell>}
							</AriaCalendarGridHeader>

							<AriaCalendarGridBody>
								{(date) => <AriaCalendarCell date={date} className={cellCva()} />}
							</AriaCalendarGridBody>
						</AriaCalendarGrid>
					</AriaCalendar>
				</AriaDialog>
			</AriaPopover>
		</AriaDatePicker>
	);
};

export { DatePicker };

export type { DatePickerProps };
