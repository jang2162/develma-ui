import { use } from "react";
import {
	type Color,
	ColorField as AriaColorField,
	ColorPicker as AriaColorPicker,
	ColorPickerStateContext,
	ColorSwatch as AriaColorSwatch,
	ColorSwatchPicker as AriaColorSwatchPicker,
	ColorSwatchPickerItem as AriaColorSwatchPickerItem,
	Input as AriaInput,
	parseColor,
} from "react-aria-components";

import { useRedrawWhenBlocked } from "../../blocked-style.tsx";
import type { CONTROL_SIZE, DEFAULT_SHAPE, INPUT_FIELD_STYLE } from "../../constant.ts";
import { useFieldGroupControl } from "../../FieldContext.ts";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { INPUT_ELEMENT } from "../input-shell.styles.ts";
import { InputBox } from "../input/InputBox.tsx";
import { paletteCva, PREVIEW_RING, SWATCH_BORDER, swatchCva, swatchItemCva } from "./color-picker.styles.ts";

/** 팔레트 항목. 문자열이면 접근명을 RAC 이 자동 생성(영문)하므로 한국어 이름은 객체로 준다. */
type ColorSwatchOption = string | { color: string; name: string };

type ColorPickerProps = {
	className?: string;

	/** 스와치·입력 사이즈 */
	size?: CONTROL_SIZE;

	/** 스와치·입력 모양 */
	shape?: DEFAULT_SHAPE;

	/** HEX 입력 상자 스타일 */
	inputFieldStyle?: INPUT_FIELD_STYLE;

	/** 제어 값 */
	value?: string | Color;

	/** 비제어 초기값 */
	defaultValue?: string | Color;

	/** 값 변경 콜백 */
	onChange?: (color: Color) => void;

	/** 팔레트 */
	swatches?: ColorSwatchOption[];

	/** 팔레트 배치 */
	layout?: "grid" | "stack";

	/** 팔레트 접근명 */
	swatchesLabel?: string;

	/** HEX 입력 접근명 */
	inputLabel?: string;

	/** HEX 입력 노출 */
	showInput?: boolean;

	/** 현재 색 미리보기 노출 */
	showPreview?: boolean;

	/**
	 * 미리보기를 누르면 브라우저나 운영체제의 색 창이 열린다. 팔레트에 없는 색을 눈으로 고르게 할 때 켠다. 창의 모양은 기기마다 다르고
	 * 투명도는 못 고른다.
	 */
	opensNativePicker?: boolean;

	/** 색 창을 여는 칸의 접근명 */
	nativePickerLabel?: string;

	isDisabled?: boolean;
	isInvalid?: boolean;

	id?: string;
	"aria-label"?: string;
};

/**
 * 기본 팔레트. **디자인 토큰이 아니라 데이터**다 — 시맨틱 색 토큰을 여기 노출하면
 * "토큰 = 브랜드색" 계약이 사용자 선택값으로 오염된다. 그래서 새 색 토큰이 생기지 않는다.
 */
const DEFAULT_SWATCHES: ColorSwatchOption[] = [
	{ color: "#0F172A", name: "먹색" },
	{ color: "#64748B", name: "회색" },
	{ color: "#EF4444", name: "빨강" },
	{ color: "#F97316", name: "주황" },
	{ color: "#EAB308", name: "노랑" },
	{ color: "#22C55E", name: "초록" },
	{ color: "#3B82F6", name: "파랑" },
	{ color: "#A855F7", name: "보라" },
];

const toOption = (swatch: ColorSwatchOption) =>
	typeof swatch === "string" ? { color: swatch, name: undefined } : swatch;

/** 미리보기 위에 투명하게 얹은 `<input type="color">`. 폼에 실리지 않게 이름을 주지 않는다. */
const NativePicker = ({ label, isDisabled }: { label: string; isDisabled: boolean | undefined }) => {
	const { color, setColor } = use(ColorPickerStateContext)!;
	return (
		<input
			type="color"
			aria-label={label}
			disabled={isDisabled}
			value={color.toString("hex").toLowerCase()}
			onChange={(event) => setColor(parseColor(event.target.value))}
			className="ui:absolute ui:inset-0 ui:size-full ui:cursor-pointer ui:opacity-0 ui:disabled:cursor-default"
		/>
	);
};

/**
 * 색 선택 — 팔레트(RAC `ColorSwatchPicker`) + HEX 입력(RAC `ColorField`).
 *
 * **v1 범위는 좁다.** `ColorArea`/`ColorSlider`/`ColorWheel` 기반 자유 색 선택은 범위 밖이다
 * (포인터 드래그의 기하를 시험하는 일이 본체보다 커진다).
 *
 * `color` prop 축을 두지 않는 이유: 이 컴포넌트에서 "color" 는 사용자가 고르는 **값**을 뜻해
 * 테두리 톤 prop 과 이름이 충돌한다(`color="danger"` + `value="#3b82f6"` 은 읽을 수 없다).
 *
 * 바깥 `role="group"` 이 Field 계약을 받는 이유: RAC `ColorPicker` 는 DOM 을 렌더하지 않는
 * 값 동기화 context 다(1.19.0 실측) — 계약을 얹을 요소가 없다.
 */
const ColorPicker = (props: ColorPickerProps) => {
	const labels = useLabels();
	const {
		className,
		size = "md",
		shape = "rounded",
		inputFieldStyle,
		value,
		defaultValue = "#000000",
		onChange,
		swatches: swatchesProp,
		layout = "grid",
		swatchesLabel = labels.colorPalette,
		inputLabel = labels.hexColor,
		showInput = true,
		showPreview = true,
		opensNativePicker = false,
		nativePickerLabel = labels.pickColor,
		...rest
	} = props;

	// 기본 팔레트만 이름을 앱의 말로 바꾼다. 앱이 준 팔레트에는 앱이 이름을 적었다.
	const swatches =
		swatchesProp ??
		DEFAULT_SWATCHES.map((swatch, index) => ({
			...toOption(swatch),
			name: labels.paletteColors[index] ?? toOption(swatch).name,
		}));

	const redraw = useRedrawWhenBlocked();
	const control = useFieldGroupControl(rest);
	const { id, isDisabled, isInvalid } = control;

	// 훅이 돌려주는 나머지를 통째로 스프레드하지 않는다 — `isReadOnly`/`isRequired` 처럼 이 컴포넌트가
	// 소비하지 않는 RAC 형태의 키가 그대로 DOM 으로 새어 나간다(React 가 unknown prop 경고를 낸다).
	// 필요한 것만 명시적으로 꺼낸다.
	return (
		<div
			key={redraw.key}
			ref={redraw.ref}
			role="group"
			id={id}
			aria-label={control["aria-label"]}
			aria-labelledby={control["aria-labelledby"]}
			aria-describedby={control["aria-describedby"]}
			aria-invalid={isInvalid || undefined}
			className={twMerge("ui:inline-flex ui:flex-col ui:gap-2", className)}
			data-disabled={isDisabled || undefined}
			data-invalid={isInvalid || undefined}
		>
			<AriaColorPicker value={value} defaultValue={defaultValue} onChange={onChange}>
				{(showPreview || showInput) && (
					<div className="ui:flex ui:items-center ui:gap-2">
						{showPreview && (
							<span className={twMerge("ui:relative", PREVIEW_RING, swatchCva({ size, shape }))}>
								<AriaColorSwatch className={twMerge(swatchCva({ size, shape }), SWATCH_BORDER)} />
								{opensNativePicker ? <NativePicker label={nativePickerLabel} isDisabled={isDisabled} /> : null}
							</span>
						)}

						{showInput && (
							// 그룹 라벨만 있고 개별 라벨이 없으면 스크린리더에서 팔레트와 입력을 구분할 수 없다.
							<AriaColorField aria-label={inputLabel} isDisabled={isDisabled} className="ui:min-w-28 ui:flex-1">
								<InputBox
									size={size}
									shape={shape}
									inputFieldStyle={inputFieldStyle}
									disabled={isDisabled}
									invalid={isInvalid}
								>
									<AriaInput className={`${INPUT_ELEMENT} ui:uppercase`} />
								</InputBox>
							</AriaColorField>
						)}
					</div>
				)}

				<AriaColorSwatchPicker aria-label={swatchesLabel} layout={layout} className={paletteCva({ layout })}>
					{swatches.map((swatch) => {
						const { color, name } = toOption(swatch);

						return (
							<AriaColorSwatchPickerItem
								key={color}
								color={color}
								isDisabled={isDisabled}
								className={swatchItemCva({ shape })}
							>
								<AriaColorSwatch colorName={name} className={twMerge(swatchCva({ size, shape }), SWATCH_BORDER)} />
							</AriaColorSwatchPickerItem>
						);
					})}
				</AriaColorSwatchPicker>
			</AriaColorPicker>
		</div>
	);
};

export { ColorPicker, DEFAULT_SWATCHES };

export type { ColorPickerProps, ColorSwatchOption };
