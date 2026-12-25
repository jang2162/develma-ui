import { type ButtonHTMLAttributes, createContext, type ReactNode, type Ref, useContext } from "react";
import { type Key, ToggleButtonGroup as AriaToggleButtonGroup, ToggleGroupStateContext } from "react-aria-components";

import type { CONTROL_SIZE } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import { useFieldGroupControl } from "../../FieldContext.ts";
import { type DISABLED_MODE, HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { twMerge } from "../../tw.ts";
import { SteadyText } from "../SteadyText.tsx";
import { segmentCva, segmentedTrackCva } from "./segmented-control.styles.ts";

/**
 * 그룹(SegmentedControl)의 size/orientation/disabledMode 를 각 Segment 로 전달한다.
 * RAC ToggleButtonGroup 은 children 을 SharedElementTransition 을 거쳐 그대로 렌더한다
 * (스냅샷/clone 없음 — react-aria-components 소스 확인) → Context 가 정상 도달한다.
 *
 * 선택 상태는 여기 넣지 않는다 — RAC 가 `ToggleGroupStateContext` 로 이미 내려보내고
 * 있어서 두 벌이 되면 어긋날 수 있다.
 */
type SegmentedControlStyle = {
	size: CONTROL_SIZE;
	orientation: "horizontal" | "vertical";
	disabledMode?: DISABLED_MODE;
};
const SegmentedControlStyleContext = createContext<SegmentedControlStyle>({ size: "md", orientation: "horizontal" });

type SegmentedControlProps = {
	/** 고른 것. `null` 은 고른 것이 없음이다. 여럿을 한꺼번에 고칠 때 값이 서로 다르면 쓴다. */
	value?: Key | null;
	defaultValue?: Key;
	onChange?: (value: Key) => void;
	equalWidth?: boolean;
	orientation?: "horizontal" | "vertical";
	/** 단추와 같은 높이. 실제 값은 크기 3단계가 정한다. */
	size?: CONTROL_SIZE;
	"aria-label"?: string;
	"aria-describedby"?: string;
	isDisabled?: boolean;

	/**
	 * **그룹 전체** 비활성의 표현 방식. 기본 `"native"`. 각 `Segment` 의 기본값이 되고,
	 * `Segment` 가 자기 `disabledMode` 를 주면 그쪽이 이긴다.
	 *
	 * `"aria"` 로 두면 그룹이 비활성이어도 세그먼트들이 포커스를 받는다 → 비활성 이유를
	 * `Tooltip` 으로 전달할 수 있다. 그룹 `<div>` 자신의 `aria-disabled`/`data-disabled`
	 * 는 RAC 가 `isDisabled` 에서 그대로 내며 이 prop 과 무관하다(실측).
	 *
	 * 계약 본문은 `HeadlessButton` 의 같은 이름 prop JSDoc이다.
	 */
	disabledMode?: DISABLED_MODE;

	children: ReactNode; // <Segment> 들
	className?: string;
};

type SegmentBase = {
	value: Key;
	icon?: ReactNode;
	isDisabled?: boolean;

	/**
	 * **이 세그먼트 하나**의 비활성 표현 방식. 지정하지 않으면 그룹의 값을 따른다.
	 *
	 * 항목 단위로 갈리는 것이 흔한 경우다 — "이 옵션만 지금 못 고른다, 이유는 …" 은
	 * 세그먼트 하나에 `isDisabled` + `disabledMode="aria"` + `Tooltip` 이면 된다.
	 *
	 * `"aria"` 인 세그먼트는 **그룹의 방향키 순회에 낀다**(네이티브 `disabled` 는 빠진다) —
	 * RAC 의 포커스 워커가 `button:not([disabled])` 로 고르기 때문이다
	 * (`react-aria` 3.50.0 `dist/private/utils/isFocusable.mjs:20`). 그것이 의도한 동작이다:
	 * ARIA APG "Focusability of disabled controls" 는 합성 위젯(툴바 버튼·리스트박스 옵션·
	 * 메뉴 항목·탭·트리 항목)에서 비활성 요소가 **발견 가능해야** 하면 `aria-disabled` 로
	 * 포커스를 유지하라고 권한다. 방향키가 선택을 옮기지 않으므로(RAC 는 포커스만 옮긴다)
	 * 그 자리에 서도 선택이 바뀌지 않는다. 잠금: `SegmentedControl/AriaDisabledArrowTraversal`.
	 */
	disabledMode?: DISABLED_MODE;

	ref?: Ref<HTMLButtonElement>;
	className?: string;
} & Pick<ButtonHTMLAttributes<HTMLButtonElement>, "id" | "title" | "aria-describedby">;
type SegmentProps = SegmentBase & ({ children: ReactNode; label?: never } | { children?: undefined; label: string });

/**
 * 세그먼트 단일 항목. `SegmentedControl` 안에서만 의미가 있다(id=value). `data-*` 는 `<button>` 에 붙는다. 올리면 뜨는 설명은
 * `<Tooltip content="…"><Segment …/></Tooltip>` 으로 감싼다.
 * size/orientation/disabledMode 기본값은 자기 prop 으로 노출하지 않고 SegmentedControlStyleContext
 * 로 받는다(그룹이 소유).
 *
 * **그룹 밖에서 렌더하면 `throw` 한다.** `value` 는 그룹의 선택 집합에서만 의미를 갖고,
 * 없으면 `role="radio"` 를 달고도 아무것도 선택하지 못하는 무해해 보이는 껍데기가 된다 —
 * 조용한 no-op 대신 시끄럽게 실패시킨다.
 *
 * ## 왜 RAC `ToggleButton` 이 아니라 `HeadlessButton` 인가
 *
 * 이유는 `ToggleButton` 과 같다 — `disabledMode="aria"` 는 비활성 요소의 DOM props 를 우리가
 * 합칠 수 있어야 성립한다. 대신 **그룹 계약은 RAC 가 그대로 소유한다**: 선택 상태·
 * `disallowEmptySelection`·`role="radiogroup"`·방향키 순회는 전부
 * `AriaToggleButtonGroup`(→`useToggleGroupState`/`useToolbar`)이 한다. 우리는 그 state 를
 * `ToggleGroupStateContext` 로 읽어 항목 한 개분만 배선한다.
 *
 * 그 한 개분이 정확히 `useToggleButtonGroupItem` 이 하던 일이다
 * (`react-aria` 3.50.0 `dist/private/button/useToggleButtonGroup.mjs:27-54`):
 * ① 선택 여부 = `state.selectedKeys.has(id)` ② 누르면 `state.toggleKey(id)`
 * ③ 비활성 = `props.isDisabled || state.isDisabled` ④ single 이면 `role="radio"` +
 * `aria-checked`, `aria-pressed` 는 내지 않음. 네 줄 모두 아래에 그대로 있다.
 */
const Segment = ({ value, icon, label, children, isDisabled, disabledMode, className, ...rest }: SegmentProps) => {
	const { size, orientation, disabledMode: groupDisabledMode } = useContext(SegmentedControlStyleContext);
	const groupState = useContext(ToggleGroupStateContext);
	if (!groupState) throw new Error("<Segment> 는 <SegmentedControl> 안에서만 쓸 수 있습니다.");

	const iconOnly = children === undefined;
	const selected = groupState.selectedKeys.has(value);

	return (
		<HeadlessButton
			{...rest}
			// 그룹은 항상 selectionMode="single" 이다(아래 SegmentedControl) → 항상 radio.
			role="radio"
			aria-checked={selected}
			aria-label={iconOnly ? label : undefined}
			disabled={isDisabled || groupState.isDisabled}
			disabledMode={disabledMode ?? groupDisabledMode}
			// disallowEmptySelection 은 toggleKey 안에 있다(useToggleGroupState.mjs:28-38) —
			// 선택된 세그먼트를 다시 눌러도 해제되지 않는 것이 여기서 나온다.
			onPress={() => groupState.toggleKey(value)}
			data-selected={selected || undefined}
			className={twMerge(segmentCva({ size, orientation }), className)}
		>
			<IconSizeContext value={size === "sm" ? "control-sm" : "control"}>{icon}</IconSizeContext>
			<SteadyText>{children}</SteadyText>
		</HeadlessButton>
	);
};

/**
 * 세트에서 하나 선택하는 세그먼트 컨트롤. RAC ToggleButtonGroup
 * selectionMode="single" + disallowEmptySelection(항상 하나 선택)을 래핑한다.
 * value(단일 Key) ↔ RAC selectedKeys(Iterable<Key>) 를 얇게 매핑한다.
 */
const SegmentedControl = ({
	value,
	defaultValue,
	onChange,
	equalWidth = false,
	orientation = "horizontal",
	size = "md",
	disabledMode,
	children,
	className,
	...rest
}: SegmentedControlProps) => {
	// `Field` 나 설정 줄 안이면 라벨, 설명, 막힘을 받는다. 언제나 하나가 골라져 있어 오류와 필수는 없다.
	const {
		isInvalid: _isInvalid,
		isRequired: _isRequired,
		isReadOnly: _isReadOnly,
		...control
	} = useFieldGroupControl(rest);

	return (
		<AriaToggleButtonGroup
			{...control}
			selectionMode="single"
			disallowEmptySelection
			orientation={orientation}
			selectedKeys={value === undefined ? undefined : value === null ? [] : [value]}
			defaultSelectedKeys={defaultValue !== undefined ? [defaultValue] : undefined}
			onSelectionChange={(keys) => {
				const first = [...keys][0];
				if (first !== undefined) onChange?.(first);
			}}
			className={twMerge(segmentedTrackCva({ orientation, equalWidth, size }), className)}
		>
			<SegmentedControlStyleContext.Provider value={{ size, orientation, disabledMode }}>
				{children}
			</SegmentedControlStyleContext.Provider>
		</AriaToggleButtonGroup>
	);
};

export { Segment, SegmentedControl };
export type { SegmentBase, SegmentedControlProps, SegmentProps };
