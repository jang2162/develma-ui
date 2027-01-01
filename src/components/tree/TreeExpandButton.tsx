import type { PressEvent } from "react-aria";
import { ButtonContext, useSlottedContext } from "react-aria-components";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { InsetIconButton } from "../../primitives/InsetIconButton.tsx";
import { Spinner } from "../../primitives/Spinner.tsx";
import { TREE_EXPANDER_SIZE, treeChevronCva } from "./tree.styles.ts";

/**
 * RAC 가 chevron 슬롯으로 내려보내는 props. `NumberInput` 스텝퍼의 `StepperSlotProps` 와
 * 같은 형태로, 여기 선언하지 않은 키도 spread 로 그대로 전달된다(ref·`data-*` 등).
 *
 * **`isDisabled` 는 여기 없다.** 실측(`react-aria@3.50.0`, `dist/private/tree/useTreeItem.mjs:33-45`)
 * 상 RAC 는 이 슬롯에 그 키를 넣지 않는다 — `onPress` 안에서 `if (!isDisabled)` 로 토글만 무시한다.
 * 예전에는 여기에 선언해 두고 `ctx` 에서 꺼내 썼는데, 항상 `undefined` 라 **죽은 배선**이었다.
 * 비활성은 `TreeItemContent` 의 render prop 으로 받는다(아래 컴포넌트 prop).
 */
type ChevronSlotProps = {
	onPress?: (e: PressEvent) => void;
	onPressStart?: (e: PressEvent) => void;
	onPressEnd?: (e: PressEvent) => void;
	onPressChange?: (isPressed: boolean) => void;
	excludeFromTabOrder?: boolean;
	preventFocusOnPress?: boolean;
	id?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	"aria-controls"?: string;
};

/**
 * 확장/접기 버튼 — RAC 의 chevron 슬롯을 우리 `IconButton` 에 잇는 어댑터.
 *
 * RAC `Tree` 는 확장 버튼 props 를 `ButtonContext` 의 `chevron` **슬롯**으로 전달한다
 * (`react-aria-components/dist/private/Tree.mjs`, 실측). `TooltipTrigger`/`DialogTrigger` 처럼
 * 자식을 `FocusableProvider` 로 감싸 주는 경로가 아니라서, `useSlottedContext` 를 쓰지 않는
 * `HeadlessButton` 은 이 props 를 스스로 받지 못한다 — `NumberInput` 스텝퍼와 같은 사정이다.
 *
 * 슬롯 props 는 전부 그대로 넘긴다. **비활성만 예외로 prop 으로 받는다** — RAC 슬롯이
 * `isDisabled` 를 보내지 않기 때문이다(위 타입 주석). 이걸 배선하지 않으면 비활성 행의 chevron 이
 * hover/press 피드백과 pointer 커서를 내면서 아무 일도 하지 않는 잘못된 어포던스가 된다.
 *
 * 비활성 chevron 은 네이티브 `disabled` 가 되어 **`tabindex` 를 잃는다**(실측). 활성일 때도 탭
 * 순서에 없고(`excludeFromTabOrder`) 비활성 행 자체가 roving 대상에서 빠지므로 잃는 도달 경로가
 * 없다 — 판단 근거는 `Tree > DisabledChevron` 의 JSDoc 표에 있다.
 *
 * 접근명은 `"펼치기"`/`"접기"` 지만 **실제 접근명에는 행 이름이 붙는다** — RAC 가
 * `aria-labelledby` 에 `<자기 id> <행 id>` 를 병합하기 때문이다(실측). 오염이 아니라 의도된
 * 동작으로, 버튼이 어느 항목의 것인지 알려 준다. 가드가 정확일치를 쓰지 않는 이유다.
 */
const TreeExpandButton = ({
	isExpanded,
	isDisabled = false,
	isLoading = false,
}: {
	isExpanded: boolean;
	/** 행의 비활성 상태. RAC 슬롯이 주지 않으므로 `TreeItem` 이 render prop 에서 꺼내 내려준다. */
	isDisabled?: boolean;
	isLoading?: boolean;
}) => {
	const labels = useLabels();
	const buttonProps = (useSlottedContext(ButtonContext, "chevron") ?? {}) as ChevronSlotProps;

	return (
		<InsetIconButton
			size="sm"
			label={isExpanded ? labels.collapse : labels.expand}
			icon={
				/*
				 * 로딩 중에도 **버튼 자체는 남는다.** 버튼을 통째로 교체하면 RAC 의
				 * `expandButtonRef` 가 null 이 되어 "Expandable tree items must contain a expand
				 * button…" 경고가 뜨고(실측), 그 구간 동안 마우스로는 항목을 접을 수 없다.
				 * 바뀌는 것은 글리프뿐이다.
				 */
				isLoading ? (
					<span data-tree-loading="" className="ui:flex ui:items-center ui:justify-center">
						<Spinner size="xs" decorative />
					</span>
				) : (
					<SystemIcon name="chevronRight" data-tree-chevron="" className={treeChevronCva({ isExpanded })} />
				)
			}
			className={TREE_EXPANDER_SIZE}
			{...buttonProps}
			// **스프레드 뒤가 계약이다.** 비활성 여부는 행의 상태(`TreeItemContent` render prop, RAC 가
			// `disabledBehavior` 까지 반영해 계산한 값)이고 슬롯은 그 출처가 아니다. 오늘 RAC 는 이
			// 키를 아예 보내지 않지만(위 타입 주석), 업스트림이 나중에 같은 이름으로 보내기 시작해도
			// 행의 상태가 조용히 뒤집혀서는 안 된다 — `IconButton` 이 `aria-label` 을 `{...rest}` 뒤에
			// 두는 것과 같은 이유다. 순서가 뒤집히면 `Tree > ChevronDisabledPrecedence` 가 잡는다.
			disabled={isDisabled}
		/>
	);
};

export { TreeExpandButton };
