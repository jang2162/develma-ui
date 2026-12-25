import type { HTMLAttributes, ReactNode } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { hasContent } from "../../utils.ts";
import { defaultButtonStyle } from "../button.styles.ts";
import { Button, type ButtonLookProps } from "../Button.tsx";
import { ControlGroup } from "../control-group/ControlGroup.tsx";
import { IconButton } from "../IconButton.tsx";
import { Menu } from "../menu/Menu.tsx";

type SplitButtonProps = {
	/** 주 동작 라벨 — 가시 텍스트이자 메뉴 트리거 접근명의 원본 */
	label: string;

	/** 주 동작 */
	onAction?: () => void;

	/** `MenuItem` / `MenuSection` / `MenuSeparator` */
	items: ReactNode;

	/**
	 * 메뉴 트리거 접근명. 기본 `` `${label} 더 보기` ``.
	 *
	 * 고정 문자열("더 보기")을 기본값으로 두면 한 화면에 SplitButton 이 둘 이상일 때 **같은
	 * 이름의 버튼이 중복**되어 스크린리더 사용자가 구분하지 못한다. 라벨에서 파생하면 자동으로
	 * 유일해진다 — `label` 을 `ReactNode` 가 아니라 `string` 으로 좁힌 이유가 이것이다.
	 */
	menuLabel?: string;

	/**
	 * 메뉴 트리거 아이콘. 기본은 아래 화살표.
	 *
	 * `false`/`null` 은 "주지 않은 것"으로 보고 기본 아이콘을 쓴다(공용 `hasContent` 계약) —
	 * 호출자가 `menuIcon={권한 && <Icon/>}` 처럼 쓰기 때문이다.
	 */
	menuIcon?: ReactNode;

	/** 주 동작 라벨 앞 아이콘 */
	startIcon?: ReactNode;

	size?: CONTROL_SIZE;

	shape?: DEFAULT_SHAPE;

	/** 두 반쪽 모두 비활성 */
	disabled?: boolean;

	/**
	 * 비활성 표현 방식 — 두 반쪽에 함께 적용된다. 자세한 계약은
	 * `HeadlessButton` 의 `disabledMode` JSDoc 참조.
	 *
	 * `"aria"` 로 두면 비활성 상태에서도 두 버튼이 각각 포커스를 받으므로,
	 * `Tooltip` 으로 "왜 비활성인지"를 키보드 사용자에게도 전달할 수 있다
	 * (툴팁은 `SplitButton` 이 아니라 **각 버튼**을 감싸야 한다 — 이 컴포넌트의
	 * 루트는 포커스를 받지 않는 `<div>` 다).
	 */
	disabledMode?: "native" | "aria";

	/**
	 * 주 동작만 로딩 — 메뉴는 계속 열 수 있다.
	 *
	 * 저장이 진행 중이어도 "다른 이름으로 저장" 메뉴를 여는 것은 막을 이유가 없고, 막으면 로딩
	 * 중 컨트롤 전체가 죽어 보인다. 전체를 잠그려면 `disabled` 를 쓴다.
	 */
	loading?: boolean;

	/** 메뉴 배치 */
	placement?: "top" | "bottom" | "start" | "end";

	/** 트리거와의 거리(px) */
	offset?: number;

	isOpen?: boolean;

	defaultOpen?: boolean;

	onOpenChange?: (isOpen: boolean) => void;

	/** 컨테이너 className */
	className?: string;

	/** 메뉴 패널 className */
	menuClassName?: string;
} & ButtonLookProps &
	Omit<HTMLAttributes<HTMLDivElement>, "className" | "children" | "color">;

/**
 * 주 동작 + 메뉴가 한 덩어리로 붙은 컨트롤(`[저장 ▾]`).
 *
 * ## 구조 — 왜 조립인가
 *
 * `ControlGroup` + `Button` + `Menu(trigger=IconButton)` 의 조립이다. 전용 스타일이 하나도 없다.
 * `MenuTrigger` 는 DOM 을 추가하지 않으므로(실측) 두 `<button>` 이 그룹의 **직접 자식**이 되고,
 * `controlGroupCva` 의 안쪽 모서리 제거·`-1px` 테두리 겹침·포커스 `z-10` 이 그대로 적용된다.
 * 이 전제는 `JoinedGeometry` 가드가 절대값으로 잠근다 — 중간 래퍼가 생기면 즉시 깨진다.
 *
 * ## 접근성
 *
 * **버튼 두 개다.** 주 동작과 메뉴 트리거는 각각 독립된 `<button>` 이고 각자 접근명을 가진다.
 * 메뉴 트리거의 `aria-haspopup`/`aria-expanded`/`aria-controls` 는 RAC `MenuTrigger` 가
 * `PressResponder` 로 내려보내고 `HeadlessButton` 의 `usePress` 가 받는다 — 우리가 배선하지 않는다.
 *
 * ## `MenuButton` 이 따로 없는 이유
 *
 * 메뉴만 여는 단일 버튼은 이미 `Menu` 가 한다 — `<Menu trigger={<Button label="더보기" />}>`.
 * 트리거 aria·키보드(`ArrowDown` 으로 열기)·닫힘 후 포커스 복귀가 전부 동작하는 것을 실측했다.
 * 별도 `MenuButton` 은 이름만 다른 래퍼라 만들지 않았다.
 *
 * @example
 * ```tsx
 * <SplitButton
 *   label="저장"
 *   onAction={save}
 *   items={<MenuItem onAction={saveAs}>다른 이름으로 저장</MenuItem>}
 * />
 * ```
 */
const SplitButton = ({
	label,
	onAction,
	items,
	menuLabel,
	menuIcon,
	startIcon,
	size = "md",
	color = "primary",
	shape = "rounded",
	buttonStyle = defaultButtonStyle(color),
	disabled,
	disabledMode,
	loading = false,
	placement = "bottom",
	offset,
	isOpen,
	defaultOpen,
	onOpenChange,
	className,
	menuClassName,
	...rest
}: SplitButtonProps) => {
	const labels = useLabels();
	// 두 반쪽이 같은 축을 받아야 한 덩어리로 보인다 — 어느 한쪽만 빠지면 색·높이가 어긋난다.
	const look = { color, buttonStyle } as ButtonLookProps;
	const shared = { size, shape, disabled, disabledMode, ...look };

	/*
	 * `className` 을 `twMerge` 로 감싸지 않는다 — `ControlGroup` 이 이미
	 * `twMerge(controlGroupCva(…), className)` 를 한다. 한 개짜리 `twMerge(className)` 은
	 * 바깥 병합이 어차피 하는 일을 미리 할 뿐이라 **아무 효과가 없다**(변이 시험으로 실증: 지워도
	 * 전 가드가 통과했고, 원인은 약한 가드가 아니라 죽은 코드였다).
	 * 대신 override 가 실제로 동작하는지는 `ClassNameOverridesContainer` 가드가 잠근다.
	 *
	 * 그룹에 `size` 를 넘기지 않는 것도 의도다 — 두 반쪽은 위 `shared` 로 자기 size 를 직접
	 * 받는다. 그룹 context 로도 내리면 경로가 둘이 되어 어느 쪽이 이기는지가 안 보인다.
	 */
	return (
		<ControlGroup {...rest} className={className}>
			<Button {...shared} label={label} startIcon={startIcon} loading={loading} onPress={onAction} />

			<Menu
				trigger={
					<IconButton
						{...shared}
						label={menuLabel ?? labels.moreActions(label)}
						icon={hasContent(menuIcon) ? menuIcon : <SystemIcon name="chevronDown" />}
					/>
				}
				placement={placement}
				offset={offset}
				isOpen={isOpen}
				defaultOpen={defaultOpen}
				onOpenChange={onOpenChange}
				className={menuClassName}
			>
				{items}
			</Menu>
		</ControlGroup>
	);
};

export { SplitButton };

export type { SplitButtonProps };
