import type { RefObject } from "react";
import {
	Slider as AriaSlider,
	SliderFill as AriaSliderFill,
	SliderOutput as AriaSliderOutput,
	SliderThumb as AriaSliderThumb,
	SliderTrack as AriaSliderTrack,
} from "react-aria-components";

import { useRedrawWhenBlocked } from "../../blocked-style.tsx";
import { useFieldGroupControl } from "../../FieldContext.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { sliderFillCva, sliderThumbCva, sliderTrackCva } from "./slider.styles.ts";

/**
 * Field 통합(그룹에 리터럴 `aria-label` 없이 `aria-labelledby` 만 있는 경우)에서
 * thumb 접근명을 정정한다.
 *
 * RAC `useSliderThumb` 는 매 thumb 의 `aria-labelledby` 를 항상
 * `"{그룹(role=group) 자신의 id} {우리가 준 aria-labelledby}"` 로 강제 병합한다
 * (`react-aria/slider/useSliderThumb.mjs` 소스로 확인, props 로는 막을 수 없다).
 *
 * 실측(Chromium) 결과 — group 이 리터럴 `aria-label` 없이 `aria-labelledby` 만
 * 가지면(Field 통합 시 항상 이 형태), group 이 "참조 대상"으로 재계산될 때 자신의
 * `aria-labelledby` 체인을 따라가지 못하고 값 기반 폴백/콘텐츠 폴백으로 빠진다:
 * - 단일 thumb: 자기 자신(사이클 보호로 재귀는 막히지만) 의 값으로 폴백해
 *   `"40 음량"` 처럼 값이 이름 앞에 섞인다.
 * - range(thumb 2개): 콘텐츠 폴백이 group 의 자손인 **다른 thumb** 의 접근명까지
 *   끌어와 섞인다(`"최솟값 최댓값 가격대"` 처럼 반대쪽 thumb 라벨이 오염된다).
 *
 * 그룹 없이 리터럴 `aria-label` 을 직접 준 단독 사용(Field 미통합)은 group 이
 * 참조 대상으로 재계산될 때 리터럴 `aria-label` 로 즉시 단축 평가돼 이 문제가
 * 없다(실측으로 확인 — 이 함수는 호출하지 않고 그대로 둔다).
 *
 * 고쳐야 할 스코프는 "group 자신"이 참조 목록에 남아 값/콘텐츠 폴백을 타는
 * 것이므로, DOM 커밋 이후 실제 `<input>` 엘리먼트에 **group id 를 뺀**
 * `aria-labelledby` 를 직접 덮어쓴다 — Field 의 실제 `<label>` 엘리먼트 id(그룹이
 * 아니라 라벨 그 자체를 직접 참조 — 단일 hop 이라 폴백에 걸리지 않는다) 하나만,
 * range 는 거기에 자기 자신 id 를 앞에 더한다(react-aria `useLabels` 의
 * "aria-label + aria-labelledby 동시 존재 시 자기참조로 합성" 메커니즘으로 자신의
 * 리터럴 `aria-label`(`rangeThumbLabels`) 로 폴백, 이미 검증된 경로 — 단일
 * thumb 는 자기 자신에 리터럴 aria-label 이 없어 자기참조가 필요 없다).
 * `RefObject.current` 세터를 이용해 React 커밋(DOM 뮤테이션) 이후, 레이아웃
 * 단계(ref attach)에서 실행되므로 RAC 가 매 렌더 다시 쓰는 값을 항상 마지막에
 * 덮어쓴다.
 */
const createCleanLabelledbyRef = (
	fieldLabelId: string | undefined,
	includeSelf: boolean,
): RefObject<HTMLInputElement | null> => {
	let node: HTMLInputElement | null = null;

	return {
		get current() {
			return node;
		},
		set current(el) {
			node = el;
			if (!el || !fieldLabelId) return;
			el.setAttribute("aria-labelledby", includeSelf ? `${el.id} ${fieldLabelId}` : fieldLabelId);
		},
	};
};

type SliderProps<T extends number | number[] = number> = {
	/** 현재 값(controlled). 단일 값 또는 [최소, 최대](range) */
	value?: T;
	defaultValue?: T;
	onChange?: (value: T) => void;
	/** 드래그/키 조작이 끝나 값이 확정될 때(commit) */
	onChangeEnd?: (value: T) => void;

	/** 최솟값. 기본 0 */
	minValue?: number;
	/** 최댓값. 기본 100 */
	maxValue?: number;
	/** 스텝. 기본 1 */
	step?: number;

	orientation?: "horizontal" | "vertical";

	/** 값을 텍스트로도 노출한다(RAC `state.getFormattedValue()` 자동 포맷) */
	showValue?: boolean;

	/** `showValue` 일 때의 값 포맷 */
	formatOptions?: Intl.NumberFormatOptions;

	/**
	 * range(값이 배열이라 thumb 가 2개)일 때 각 thumb 접근명.
	 * 기본 `["최솟값", "최댓값"]`. thumb 가 1개면 쓰이지 않는다(그룹 라벨을 그대로 상속).
	 */
	rangeThumbLabels?: [string, string];

	/**
	 * 단일 thumb 문자열 또는 range thumb 튜플. 단일 문자열을 range(thumb 2개)에
	 * 주면 어느 thumb 에도 적용하지 않는다 — 같은 `name` 을 두 hidden input 에
	 * 중복시키면 네이티브 폼 제출 시 값이 하나로 뭉개지는 조용한 데이터 손실보다,
	 * 명시적 미적용을 택한 설계 결정이다.
	 */
	name?: string | [string, string];

	isDisabled?: boolean;
	isRequired?: boolean;
	isInvalid?: boolean;

	id?: string;
	className?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	"aria-describedby"?: string;
};

/**
 * 단일 값 또는 범위(2-thumb)를 고르는 슬라이더.
 *
 * RAC `Slider` 계열이 role=group·aria-valuenow/min/max·키보드(Arrow/Home/End/
 * PageUp/PageDown)·트랙 클릭·드래그를 전량 소유한다. thumb 개수는 미리 계산한
 * "range 인가" 플래그가 아니라 `SliderTrack` render-prop 의 `state.values.length`
 * 를 그대로 매핑한다 — controlled/uncontrolled 어느 쪽이든 항상 실제 상태와
 * 일치한다. 채움 트랙은 RAC `SliderFill` 이 위치/폭을 자동 계산하므로 색만 입힌다.
 *
 * Field 통합: `useFieldGroupControl` 을 소비한다(`Select`/`NumberInput` 과 같은
 * 결 — 자체 `label` prop 은 없다, 단독 사용은 `aria-label`). RAC `AriaSliderProps`
 * (react-stately `SliderProps` 상속) 최상위엔 `isRequired`/`isInvalid` 가 아예
 * 없어 유일한 통로인 각 Thumb 에 적용한다(deprecated 표시지만 대체 API가 없다).
 * `isReadOnly` 는 RAC Slider 에 개념 자체가 없어 조용히 버린다 — 읽기 전용이
 * 필요하면 `isDisabled` 를 쓴다.
 */
const Slider = <T extends number | number[] = number>(props: SliderProps<T>) => {
	const labels = useLabels();
	const {
		value,
		defaultValue,
		onChange,
		onChangeEnd,
		minValue = 0,
		maxValue = 100,
		step = 1,
		orientation = "horizontal",
		showValue = false,
		formatOptions,
		rangeThumbLabels = [labels.rangeStart, labels.rangeEnd],
		name,
		className,
		...rest
	} = props;

	const redraw = useRedrawWhenBlocked();
	const { isInvalid, isRequired, ...groupRest } = useFieldGroupControl(rest);

	// RAC useSliderThumb 는 thumb 의 aria-labelledby 에 그룹(role=group) 자신의 id 를
	// 항상 끼워 넣지만, 실측(Chromium) 결과 role=group 대상은 그 자신의 aria-labelledby
	// 체인을 따라가지 못하고 값으로 폴백한다 — 그룹 라벨이 thumb 접근명에 안정적으로
	// 실리지 않는다. 그래서 그룹에 준 aria-label/aria-labelledby 를 각 thumb 에도
	// 직접 넘긴다(단일 thumb·Field 미통합 range 는 이 정도로 충분 — 실측 확인됨).
	// range + Field 통합 조합만 추가 결함(형제 thumb 오염)이 있어 아래
	// createCleanLabelledbyRef 로 따로 정정한다(그 함수 docblock 참고).
	const groupAriaLabel = groupRest["aria-label"];
	const groupAriaLabelledby = groupRest["aria-labelledby"];

	return (
		<AriaSlider
			key={redraw.key}
			ref={redraw.ref}
			{...groupRest}
			value={value}
			defaultValue={defaultValue}
			onChange={onChange}
			onChangeEnd={onChangeEnd}
			minValue={minValue}
			maxValue={maxValue}
			step={step}
			orientation={orientation}
			formatOptions={formatOptions}
			className={twMerge(
				"ui:flex ui:min-h-(--ui-h-sm) ui:flex-col ui:justify-center ui:gap-2",
				orientation === "vertical" ? "ui:w-fit ui:items-center" : "ui:min-w-30",
				className,
			)}
		>
			{showValue && <AriaSliderOutput className="ui:text-sub ui:text-muted ui:self-end ui:tabular-nums" />}

			<AriaSliderTrack data-slider-track="" className={sliderTrackCva({ orientation })}>
				{({ state }) => (
					<>
						<AriaSliderFill data-slider-fill="" className={sliderFillCva({ disabled: state.isDisabled })} />

						{state.values.map((_, index) => {
							const isRange = state.values.length > 1;

							return (
								<AriaSliderThumb
									data-slider-thumb=""
									key={index}
									index={index}
									// Field 통합(groupAriaLabelledby 존재)일 때만 override 가 필요하다 —
									// 리터럴 aria-label 을 직접 준 단독 사용은 createCleanLabelledbyRef
									// 내부에서 fieldLabelId 가 없으면 no-op. 매 렌더 새 ref 객체를 만들어도
									// 무해하다 — React 가 ref 교체를 감지해 매번 다시 attach 하므로 override
									// 도 매번 다시 적용된다.
									inputRef={createCleanLabelledbyRef(groupAriaLabelledby, isRange)}
									aria-label={isRange ? rangeThumbLabels[index] : groupAriaLabel}
									aria-labelledby={groupAriaLabelledby}
									name={Array.isArray(name) ? name[index] : isRange ? undefined : name}
									isRequired={isRequired}
									isInvalid={isInvalid}
									className={sliderThumbCva({ orientation, invalid: Boolean(isInvalid) })}
								/>
							);
						})}
					</>
				)}
			</AriaSliderTrack>
		</AriaSlider>
	);
};

export { Slider };
export type { SliderProps };
