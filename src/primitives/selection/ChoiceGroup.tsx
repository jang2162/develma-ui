import { createContext, type ReactNode, useContext } from "react";
import {
	Checkbox as AriaCheckbox,
	CheckboxGroup as AriaCheckboxGroup,
	Radio as AriaRadio,
	RadioGroup as AriaRadioGroup,
} from "react-aria-components";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { ControlSizeContext, IconSizeContext } from "../../contexts.ts";
import { useFieldValidatedControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { segmentCva, segmentedTrackCva } from "../segmented-control/segmented-control.styles.ts";
import { SteadyText } from "../SteadyText.tsx";

/*
 * ## 인셋 트랙의 세 수치는 여기서 나온다
 *
 * `segmentedTrackCva`·`segmentCva` 에는 **높이 축이 없다** — `SegmentedControl` 은 트랙
 * 높이를 내용에 맡긴다. 그대로 두면 그룹 높이가 sm 29.69 · md 33.69 · lg 45.59 · xl 52.80
 * 이 되어 `Button`(32·36·40·56)과 하나도 맞지 않는다(lg 는 오히려 5.6px 더 크다). 그래서
 * `ChoiceGroup` 이 세 수치를 직접 소유한다.
 *
 * ① `TRACK_HEIGHT` — 그룹 바깥 상자를 `Button`·`InputBox` 와 같은 수로 고정한다.
 * ② `p-0.5` 통일 — `segmentedTrackCva` 는 lg·xl 에서 `p-1`(4px)인데, 트랙 높이가 고정된
 *    순간 패딩은 **타일 높이에서 빠지는 값**이 된다. `p-1` 을 그대로 두면 lg 타일이
 *    40-8 = 32px 로 **md 타일(32px)과 같아진다** — 더 큰 size 인데 글자만 14→16px 로
 *    커져 타일이 오히려 답답해진다(여백 좌우 5.15px → 3.2px). `p-0.5` 로 통일하면 타일
 *    사다리가 28·32·36·52 로 단조롭게 오르고 md·lg 의 숨 쉴 틈이 5.15·5.2px 로 맞는다.
 * ③ `ITEM_HEIGHT` = `TRACK_HEIGHT` − 4. **세로에만 건다.** 가로에서는 트랙이 높이를 쥐고
 *    타일이 flex stretch 로 따라오므로 명시할 것이 없다 — 실제로 가로에도 걸어 봤더니
 *    `TRACK_HEIGHT` 를 지우든 `ITEM_HEIGHT` 를 지우든 **어느 가드도 실패하지 않았다**
 *    (실측). 둘이 같은 일을 두 번 하는 상태였다. 세로는 다르다: stretch 가 교차축(폭)에
 *    걸려 타일이 자기 내용 높이(25.69·29.69·37.59·44.80)로 돌아가므로 여기서만 필요하다.
 *
 * 잠금: `MatchesButtonHeight` — 가로는 트랙 == `Button`, 세로는 항목 하나짜리 그룹이
 * == `Button` 이고 타일 높이가 두 축에서 같다. 인셋 2px 은 `InsetTrack` 이 전 size 로 잰다.
 */

/*
 * `shape` 는 **둥근 상자 둘**에 동시에 걸린다 — 트랙과 타일. 두 cva 에 shape 축이 없어
 * `twMerge` 로 덮는데, 축을 새로 파지 않는 이유는 그 축이 `SegmentedControl` 에는 필요
 * 없는 것이기 때문이다(그쪽은 `shape` prop 자체가 없다). 공유 cva 에 쓰는 쪽이 하나뿐인
 * 변형을 심는 것보다, 쓰는 쪽에서 덮는 편이 그 cva 를 읽는 사람에게 정직하다.
 *
 * `rounded` 는 빈 문자열이라 두 cva 의 size별 기본 반경이 그대로 남는다. 나머지 둘은
 * `twMerge` 가 같은 `rounded-*` 그룹으로 인식해 기본값을 지우고 이긴다.
 *
 * 잠금: `ShapeAppliesToTrackAndItem`.
 */
const SHAPE_RADIUS: Record<DEFAULT_SHAPE, string> = {
	rounded: "",
	pill: "ui:rounded-full",
	"sharp-corner": "ui:rounded-none",
};

/**
 * 그룹이 항목에 내리는 것. **선택 상태는 여기 넣지 않는다** — RAC 가 자기 컨텍스트로 이미
 * 내려보내고 있어서 두 벌이 되면 어긋난다(`SegmentedControl` 과 같은 판단).
 *
 * `mode` 가 여기 있는 이유: `Choice` 는 자기가 `AriaRadio` 인지 `AriaCheckbox` 인지를
 * 그룹에게서 들어야 한다. prop 으로 열면 호출자가 그룹과 어긋나게 줄 수 있다.
 */
type ChoiceStyle = {
	mode: "single" | "multiple";

	/** `Choice` 가 읽는 이유는 `ITEM_HEIGHT` 다 — 축에 따라 타일이 높이를 쥐는지가 갈린다. */
	orientation: "horizontal" | "vertical";

	size: CONTROL_SIZE;
	shape: DEFAULT_SHAPE;
};

const ChoiceStyleContext = createContext<ChoiceStyle | null>(null);

type ChoiceGroupBase = {
	orientation?: "horizontal" | "vertical";

	/** 트랙 높이. `Button`·`InputBox` 와 같은 수다(sm 32 · md 36 · lg 40 · xl 56). */
	size?: CONTROL_SIZE;

	/** 모서리. 트랙과 타일 **양쪽**에 걸린다 — 인셋 트랙에는 둥근 상자가 둘이다. */
	shape?: DEFAULT_SHAPE;

	/** 항목을 균등 폭으로 늘린다. 그룹 자신에게 폭을 줘야 의미가 있다(`className="w-full"`). */
	equalWidth?: boolean;

	name?: string;
	isDisabled?: boolean;
	isInvalid?: boolean;
	isRequired?: boolean;

	/** 값은 보이게 두고 변경만 막는다. `isDisabled` 와 달리 포커스는 간다. */
	isReadOnly?: boolean;
	"aria-label"?: string;
	className?: string;
	children: ReactNode;
};

type SingleChoiceGroupProps = ChoiceGroupBase & {
	selectionMode?: "single";
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
};

type MultipleChoiceGroupProps = ChoiceGroupBase & {
	selectionMode: "multiple";
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
};

/**
 * `value` 의 타입이 `selectionMode` 로 갈리므로 discriminated union 이다.
 *
 * 기본값이 `"single"` 이라 단일 갈래에서 `selectionMode` 가 **선택적**이고 다중 갈래에서
 * **필수**다. 그래야 `selectionMode` 를 생략했을 때 단일로 좁혀진다.
 */
type ChoiceGroupProps = SingleChoiceGroupProps | MultipleChoiceGroupProps;

/**
 * 두 갈래가 공유하는 스타일 해석 — 한 곳에서만 기본값을 정한다.
 *
 * union 인 `props` 를 통째로 받지 않고 네 축만 받는다. 두 갈래가 이 축들을 어차피
 * 구조분해로 `rest` 에서 빼야 하므로(안 빼면 RAC 를 지나 DOM 까지 흘러 React 가 알 수 없는
 * 속성이라고 경고한다), 뺀 값을 그대로 넘기면 "빼기"와 "읽기"가 한 번에 끝난다.
 *
 * **`size` 해석 순서는 `props > ControlSizeContext > 리터럴`** 이다 — `ControlGroup` 안에
 * 넣으면 그룹의 크기를 물려받되, 자기 `size` 를 명시하면 그것이 이긴다. `IconSizeContext`
 * 와 우선순위가 **반대**라는 점이 헷갈리는 자리다(`contexts.ts` 의 규칙).
 *
 * 컨텍스트를 읽으므로 순수 함수가 아니라 훅이다 — 컴포넌트 본문에서 불려야 한다.
 */
const useChoiceStyle = ({
	selectionMode,
	orientation,
	size,
	shape,
}: Pick<ChoiceGroupBase, "size" | "shape"> & {
	selectionMode?: ChoiceStyle["mode"];
	orientation: ChoiceStyle["orientation"];
}): ChoiceStyle => {
	const ctxSize = useContext(ControlSizeContext);

	return {
		mode: selectionMode ?? "single",
		orientation,
		size: size ?? ctxSize ?? "md",
		shape: shape ?? "rounded",
	};
};

/**
 * 트랙 클래스 — 두 갈래가 같은 것을 쓴다.
 *
 * `controlGroupCva` 를 쓰던 자리다. 인셋 트랙에는 겹칠 테두리도 지울 안쪽 모서리도 없어
 * 그 cva 가 하는 일이 전부 무의미해졌다 — 대신 `SegmentedControl` 의 트랙을 그대로 쓴다
 * (새 스타일 파일 0개).
 *
 * **고정 높이는 가로일 때만 건다.** 세로 트랙은 항목 수만큼 자라야 하는데 높이를 박으면
 * 항목들이 한 칸 안으로 찌그러진다. 세로에서 크기를 맞추는 것은 `ITEM_HEIGHT` 쪽이다 —
 * 타일 + 패딩 4px 이 곧 `TRACK_HEIGHT` 라, 항목 하나짜리 세로 그룹은 저절로 같은 수가 된다.
 */
const trackClassName = (
	{ orientation, size, shape }: ChoiceStyle,
	equalWidth: boolean | undefined,
	className: string | undefined,
) =>
	twMerge(
		segmentedTrackCva({ orientation, equalWidth, size }),
		// lg·xl 의 `p-1` 을 덮는다 — 이유는 파일 위 `ITEM_HEIGHT` 주석 ②.
		"ui:isinvalid:border-danger-text",
		SHAPE_RADIUS[shape],
		className,
	);

const SingleChoiceGroup = (props: SingleChoiceGroupProps) => {
	// 스타일 축은 `rest` 에서 빼야 RAC 를 지나 DOM 까지 흐르지 않는다. 뺀 값을 그대로
	// `useChoiceStyle` 에 넘겨 기본값 해석까지 한 번에 끝낸다.
	const { selectionMode, orientation = "horizontal", size, shape, equalWidth, className, children, ...rest } = props;
	const style = useChoiceStyle({ selectionMode, orientation, size, shape });
	const control = useFieldValidatedControl(rest);

	return (
		<AriaRadioGroup {...control} orientation={orientation} className={trackClassName(style, equalWidth, className)}>
			<ChoiceStyleContext.Provider value={style}>{children}</ChoiceStyleContext.Provider>
		</AriaRadioGroup>
	);
};

const MultipleChoiceGroup = (props: MultipleChoiceGroupProps) => {
	const { selectionMode, orientation = "horizontal", size, shape, equalWidth, className, children, ...rest } = props;
	const style = useChoiceStyle({ selectionMode, orientation, size, shape });
	const control = useFieldValidatedControl(rest);

	/*
	 * 배치는 `segmentedTrackCva` 의 `orientation` 변형이 하고, **축은 선언하지 않는다.**
	 *
	 * 단일 갈래(`radiogroup`)는 `aria-orientation` 을 내는데 여기(`group`)는 안 내는 비대칭이
	 * 눈에 걸리지만, 그것이 명세 그대로다 — `aria-orientation` 은 `scrollbar`·`select`·
	 * `separator`·`slider`·`tablist`·`toolbar` 에서 쓰이고 `listbox`·`menu`·`menubar`·
	 * `radiogroup`·`tree`·`treegrid` 로 상속되는데 **`group` 은 어느 쪽에도 없다.**
	 * react-aria 도 같다: 전수로 훑으면 그 속성을 내는 자리는 위 role 들뿐이고 `role="group"`
	 * 에 얹는 곳은 한 곳도 없다.
	 *
	 * 넣으려 해도 **넣을 수 없다.** `filterDOMProps` 는 허용목록이라 `aria-label`·
	 * `aria-labelledby`·`aria-describedby`·`aria-details` 를 뺀 `aria-*` 를 전부 버린다 —
	 * `useCheckboxGroup` 과 RAC `CheckboxGroup` 이 둘 다 그것을 거친다. prop 으로 주면
	 * 조용히 사라져 **작동하는 것처럼 보이는 죽은 코드**가 된다(실측: `Received: null`).
	 */
	return (
		<AriaCheckboxGroup {...control} className={trackClassName(style, equalWidth, className)}>
			<ChoiceStyleContext.Provider value={style}>{children}</ChoiceStyleContext.Provider>
		</AriaCheckboxGroup>
	);
};

/**
 * 세그먼트형 선택 입력. `Field` 안에 넣으면 라벨·설명·에러·필수가 자동 배선된다.
 *
 * ```tsx
 * <Field label="배송 방법">
 * 	<ChoiceGroup value={v} onChange={setV}>
 * 		<Choice value="fast">빠른배송</Choice>
 * 		<Choice value="slow">일반배송</Choice>
 * 	</ChoiceGroup>
 * </Field>
 * ```
 *
 * ## `SegmentedControl` 과 무엇이 다른가
 *
 * **시각은 이제 같은 것을 쓴다** — 트랙(`segmentedTrackCva`)과 타일(`segmentCva`)이 한
 * 출처다. 다른 것은 **정체성**이다. `SegmentedControl` 은 뷰 전환·필터를 위한 액션이라
 * `Field` 계약을 쓰지 않고 안에 `<input>` 이 없다 — 폼 제출에 값이 실리지 않는다. 이쪽은
 * `RadioGroup`/`CheckboxGroup` 의 형제이며, 같은 것을 다른 시각으로 낸다.
 *
 * 시각에서 갈리는 것은 셋뿐이다: 트랙 높이를 고정한다(`Button` 과 같은 수), `shape` 를
 * 받는다, 기본 채움색이 `"primary"` 다.
 *
 * ## `ControlGroup` 안에 섞을 때 — 높이는 맞지만 **이음매는 끊긴다**
 *
 * 트랙 높이가 `Button`·`InputBox`·`Select` 트리거·`Addon` 과 같은 수라 **줄은 어긋나지
 * 않는다**(잠금: `MatchesButtonHeight`). 크기 상속도 그대로다 — `ControlGroup` 의 `size`
 * 를 `ControlSizeContext` 로 물려받는다(잠금: `InheritsControlSize`).
 *
 * 그런데 `controlGroupCva` 의 겹침 규칙은 **1px 테두리를 전제한다**(그 cva 의 docblock).
 * 인셋 트랙에는 테두리가 없다. 그래서 `-ms-px` 로 당겨 붙일 선이 없고, 형제 컨트롤의
 * 테두리와 트랙의 배경면이 **한 줄로 이어지지 않는다** — 안쪽 모서리를 지우는 규칙은
 * 트랙에 그대로 닿으므로 각지기는 하지만, 경계선이 트랙 구간에서 끊긴다.
 *
 * **이것은 감수하기로 한 것이다**. 트랙에 테두리를 두르면 이을 수는 있지만
 * `SegmentedControl` 과 시각이 갈라지고, 인셋 트랙이 순정이 아니게 된다. 한 줄로 완전히
 * 잇는 것이 목적이면 `ChoiceGroup` 이 아니라 `RadioGroup`/`Select` 를 쓰는 것이 맞다.
 */
const ChoiceGroup = (props: ChoiceGroupProps) =>
	props.selectionMode === "multiple" ? <MultipleChoiceGroup {...props} /> : <SingleChoiceGroup {...props} />;

type ChoiceProps = {
	value: string;

	/** 선행 아이콘. 크기는 그룹 `size` 를 따른다(`IconSizeContext`). */
	icon?: ReactNode;

	isDisabled?: boolean;
	className?: string;
	children: ReactNode;
};

/**
 * 그룹 안의 항목 하나. `value` 는 그룹의 선택 집합에서만 의미를 갖는다.
 *
 * **그룹 밖에서 렌더하면 `throw` 한다.** 없으면 아무것도 선택하지 못하는 무해해 보이는
 * 껍데기가 된다 — 조용한 no-op 대신 시끄럽게 실패시킨다(`Segment` 와 같은 규칙).
 */
const Choice = ({ value, icon, isDisabled, children, className }: ChoiceProps) => {
	const style = useContext(ChoiceStyleContext);
	if (!style) throw new Error("<Choice> 는 <ChoiceGroup> 안에서만 쓸 수 있습니다.");

	const { mode, orientation, size } = style;

	/*
	 * 타일은 `segmentCva` 그대로다 — `buttonCva` 를 쓰지 않는다.
	 *
	 * `plain` 을 뺀 모든 `buttonStyle` 이 `border` 를 갖는데, 트랙 위에 뜬 타일에 테두리가
	 * 붙으면 "배경이 활성 항목을 감싼다"는 느낌이 나오지 않는다. 미선택을 `neutral` 로
	 * 못 박던 줄도 함께 사라졌다 — `segmentCva` 의 `selected: false` 는 애초에 색 축을
	 * 읽지 않아(`colorVariants` 가 전부 빈 문자열, 색은 `selected: true` 인
	 * compoundVariants 에만 있다) `color` 를 그대로 넘겨도 미선택이 물들지 않는다.
	 *
	 * `cursor-pointer` 는 형제(`RadioGroup`·`Checkbox` 의 label)와 맞춘 것이다.
	 * `segmentCva` 에는 없다 — 그쪽은 `<button>` 이라 필요가 없었다.
	 *
	 * `ITEM_HEIGHT` 가 세로에만 붙는 이유는 파일 위 주석 ③ 이다 — 가로에서는 트랙이
	 * 높이를 쥐고 타일이 stretch 로 따라오므로 여기서 명시하면 같은 일을 두 번 한다.
	 */
	// 숨긴 `<input>` 의 기준. 까닭은 `selectionLabelCva` 와 같다.
	const itemClass = twMerge("ui:relative", segmentCva({ size, orientation }), className);

	// AriaRadio 와 AriaCheckbox 는 props 타입이 달라 하나의 변수로 묶으면 좁혀지지 않는다.
	// 삼항으로 각각 렌더해 각자의 타입을 그대로 쓴다.
	const item =
		mode === "single" ? (
			<AriaRadio value={value} isDisabled={isDisabled} className={itemClass}>
				{icon}
				<SteadyText>{children}</SteadyText>
			</AriaRadio>
		) : (
			<AriaCheckbox value={value} isDisabled={isDisabled} className={itemClass}>
				{icon}
				<SteadyText>{children}</SteadyText>
			</AriaCheckbox>
		);

	// 아이콘 크기는 버튼 계열과 같은 매핑을 쓴다(`ToggleButton` 과 같은 자리).
	return <IconSizeContext value={size === "sm" ? "control-sm" : "control"}>{item}</IconSizeContext>;
};

export { Choice, ChoiceGroup };
export type { ChoiceGroupBase, ChoiceGroupProps, ChoiceProps, MultipleChoiceGroupProps, SingleChoiceGroupProps };
