import { type ButtonHTMLAttributes, type ReactNode, type Ref, useState } from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, IconSizeContext } from "../../contexts.ts";
import { type DISABLED_MODE, HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { twMerge } from "../../tw.ts";
import { buttonCva } from "../button.styles.ts";
import { SELECTED_ITEM } from "../selected.styles.ts";
import { SteadyText } from "../SteadyText.tsx";

type ToggleButtonBase = {
	isSelected?: boolean;
	defaultSelected?: boolean;
	onChange?: (isSelected: boolean) => void;
	size?: CONTROL_SIZE;
	/** 선행 아이콘 또는 아이콘 전용 콘텐츠 */
	icon?: ReactNode;
	isDisabled?: boolean;

	/**
	 * 비활성을 네이티브 `disabled` 로 낼지 `aria-disabled` 로 낼지 고른다. 기본 `"native"`.
	 *
	 * 계약 본문은 `HeadlessButton` 의 같은 이름 prop JSDoc이다 — **이름도 의미도 같다.**
	 * 토글이라고 해서 계약이 갈리지 않는다(근거는 이 파일 컴포넌트 JSDoc 의 "`aria` 모드에
	 * 토글 고유의 대가가 없는 이유").
	 *
	 * 쓰는 이유는 하나다 — 비활성 토글에 **`Tooltip` 으로 이유를 붙일 수 있다.**
	 * 네이티브 `disabled` 는 포커스를 못 받아 키보드·스크린리더 사용자에게 그 설명이
	 * 전달되지 않는다. 잠금: `ToggleButton/AriaDisabledTooltip`.
	 */
	disabledMode?: DISABLED_MODE;

	ref?: Ref<HTMLButtonElement>;
	className?: string;
} & Pick<ButtonHTMLAttributes<HTMLButtonElement>, "id" | "title" | "aria-describedby">;

/** 텍스트 토글(children 이 접근명) | 아이콘 전용(label 필수) */
type ToggleButtonProps = ToggleButtonBase &
	({ children: ReactNode; label?: never } | { children?: undefined; label: string });

/**
 * 2상태 토글 버튼.
 *
 * 켜진 모양은 고른 항목과 같다(`selected.styles.ts`). 색을 고르는 prop 은 없다. `data-*` 는 `<button>` 에 붙는다.
 *
 * ## 왜 RAC `ToggleButton` 이 아니라 `HeadlessButton` 인가
 *
 * `disabledMode="aria"` 를 주려면 **비활성 버튼의 DOM props 를 우리가 합칠 수 있어야** 한다
 * (네이티브 `disabled` 를 내리고 `tabIndex`·`FocusableContext` 를 되살리는 것이 그 구현의
 * 전부다). RAC `ToggleButton` 은 `<button>` 을 자기가 렌더하고 `filterDOMProps` 로 통과시키는
 * 키가 정해져 있어(`tabIndex` 는 그 목록에 없다) 밖에서 끼워 넣을 자리가 없다.
 *
 * 반대로 RAC 에 `isDisabled={false}` 로 **거짓말**하는 방식은 실측으로 폐기했다 — 비활성인데
 * 클릭·Enter·Space 가 전부 토글을 일으키고(`onChange` 각 1회) `data-disabled`·`data-hovered`·
 * `data-pressed`·`data-selected` 방출이 통째로 뒤집힌다. 즉 RAC 가 하던 일을 우리가 여섯 개
 * 다시 지어야 한다.
 *
 * 그래서 방향을 뒤집었다: **RAC 에는 진실을 말하고 요소를 우리가 소유한다.** 등가성은
 * 소스가 보증한다 — `useToggleButton(props, state, ref)` 는
 * `useButton({...props, onPress: chain(state.toggle, props.onPress)}, ref)` 에
 * `aria-pressed` 를 병합한 것이 전부다(`react-aria` 3.50.0,
 * `dist/private/button/useToggleButton.mjs:18-32`). 아래가 정확히 그 형태다.
 *
 * 선택 상태는 RAC `useToggleState` 대신 직접 들고 있다 — `react-stately` 는 이 저장소의
 * 직접 의존이 아니고(루트 `package.json` 에 `react-aria`/`react-aria-components` 만 있다),
 * 이 컴포넌트가 쓰는 것은 controlled/uncontrolled 분기 한 줄뿐이다.
 *
 * ## `aria` 모드에 토글 고유의 대가가 없는 이유 (실측)
 *
 * `disabledMode="aria"` 는 네이티브 `disabled` 를 떼므로 "비활성인데 눌리는" 회귀를 의심할
 * 자리다. **대가는 없다** — `aria` 모드에서도 클릭·Enter·Space 어느 것으로도 `onChange` 가
 * 불리지 않고 `aria-pressed` 가 뒤집히지 않는다. 선택 토글이 `onPress` 에 실려 있고
 * (`useToggleButton.mjs:22` 와 같은 구조) `usePress` 가 `isDisabled` 로 그것을 막기 때문이다.
 * 잠금: `ToggleButton/AriaDisabledBlocksToggle`.
 */
const ToggleButton = ({
	isSelected,
	defaultSelected,
	onChange,
	size = "md",
	children,
	label,
	icon,
	isDisabled,
	disabledMode,
	className,
	...rest
}: ToggleButtonProps) => {
	const iconOnly = children === undefined;
	// controlled/uncontrolled 를 가르는 것은 **읽기 한 줄**이다 — `isSelected` 가 있으면 그것을
	// 쓰고, 없을 때만 내부 상태를 쓴다. 쓰기 쪽은 조건 없이 항상 갱신한다.
	//
	// 처음엔 쓰기에도 `if (isSelected === undefined)` 게이트를 뒀는데 **변이 시험이 무증상
	// 통과했다** — 읽기가 `isSelected` 를 우선하므로 controlled 일 때 그 쓰기는 관측되지
	// 않는다(죽은 분기). react-stately 의 `useControlledState` 도 조건 없이 쓴다
	// (3.48.0 `dist/private/utils/useControlledState.mjs:41-49` — `setStateValue(newValue)` 에
	// `isControlled` 검사가 없고, 읽기 쪽 `currentValue = isControlled ? value : stateValue`
	// 가 가른다). 그래서 게이트를 지우고 상류와 같은 모양으로 뒀다.
	const [uncontrolledSelected, setUncontrolledSelected] = useState(defaultSelected ?? false);
	const selected = isSelected ?? uncontrolledSelected;

	return (
		<IconSizeContext value={CONTROL_ICON_SIZE[size]}>
			<HeadlessButton
				{...rest}
				disabled={isDisabled}
				disabledMode={disabledMode}
				// 토글은 `onPress` 에 실린다 — 비활성 차단이 `usePress` 의 `isDisabled` 게이트
				// 하나로 끝나는 이유다(RAC `useToggleButton` 과 같은 자리).
				onPress={() => {
					const next = !selected;
					setUncontrolledSelected(next);
					onChange?.(next);
				}}
				aria-pressed={selected}
				aria-label={iconOnly ? label : undefined}
				// RAC ToggleButton 이 내던 DOM 신호를 그대로 유지한다(호출자 CSS 훅).
				data-selected={selected || undefined}
				className={twMerge(
					buttonCva({
						size,
						color: "neutral",
						buttonStyle: "outline",
						sizing: iconOnly ? "square" : "normal",
					}),
					// 고른 항목은 어디서나 같은 모양이다. 올림을 겹치지 않는다.
					selected && [SELECTED_ITEM, "ui:hovered:overlay-none ui:pressed:overlay-none"],
					className,
				)}
			>
				<span className="ui:inline-flex ui:min-w-0 ui:items-center ui:gap-1.5">
					{icon}
					<SteadyText>{children}</SteadyText>
				</span>
			</HeadlessButton>
		</IconSizeContext>
	);
};

export { ToggleButton };
export type { ToggleButtonBase, ToggleButtonProps };
