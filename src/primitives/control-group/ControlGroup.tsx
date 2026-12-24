import { type HTMLAttributes, type ReactNode, useContext } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { twMerge } from "../../tw.ts";
import { controlGroupAddonCva, controlGroupCva } from "./control-group.styles.ts";

type ControlGroupProps = {
	/** 방향 */
	orientation?: "horizontal" | "vertical";

	/**
	 * 자식 컨트롤의 기본 크기. `ControlSizeContext` 로 내려간다.
	 *
	 * **자식이 자기 `size` 를 명시하면 그것이 이긴다.** 그룹은 기본값을 제공할 뿐이다
	 * (`IconSizeContext` 와 우선순위가 반대인 이유는 `contexts.ts` 참조).
	 */
	size?: CONTROL_SIZE;

	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">;

/**
 * 인접 컨트롤을 시각적으로 하나로 잇는 컨테이너.
 *
 * **종류를 가리지 않는다** — 버튼끼리 묶어도 되고, 입력·버튼·`Addon` 텍스트를 섞어도 된다.
 *
 * ```tsx
 * <ControlGroup>
 * 	<Button label="하나" buttonStyle="outline" color="neutral" />
 * 	<Button label="둘" buttonStyle="outline" color="neutral" />
 * </ControlGroup>
 *
 * <ControlGroup className="w-full">
 * 	<TextInput className="grow" aria-label="검색어" />
 * 	<Button label="찾기" />
 * </ControlGroup>
 *
 * <ControlGroup size="lg">
 * 	<Select aria-label="오전/오후" />
 * 	<NumberInput aria-label="시" />
 * 	<ControlGroup.Addon>시</ControlGroup.Addon>
 * </ControlGroup>
 * ```
 *
 * ## 왜 높이가 저절로 맞는가
 *
 * `Button` 의 `h-*` 와 `InputBox` 의 `min-h-*` 가 size 마다 **같은 수**다
 * (sm 8 · md 9 · lg 10 · xl 14, 실측). 그래서 그룹은 크기를 강제하지 않고 **같은 size 를
 * 내려주기만** 하면 된다. `Addon` 의 높이 변형도 그 수를 따른다.
 *
 * ## 접근성 — 시각적으로 하나, 접근성 트리에서는 여럿
 *
 * 그룹은 **role 을 만들지 않는다.** `[오전오후][시][Addon]` 은 독립된 컨트롤 셋이므로
 * 각 입력이 자기 접근명을 가져야 한다(`aria-label` 등). `Addon` 은 **장식**이고 값의
 * 일부가 아니다 — 스크린리더에 필요한 정보면 라벨에 넣는다(단위 affix 와 같은 규칙).
 * 그룹 전체에 이름이 필요하면 호출자가 `role="group" aria-label="…"` 을 rest 로 준다.
 *
 * ## 한계
 *
 * 겹침 기법이 **1px 테두리를 전제**한다. `inputFieldStyle="plain"`·`"fill"` 처럼 테두리가
 * 없는 입력을 섞으면 인접 경계가 어긋난다.
 *
 * 폭 배분은 호출자 몫이다 — 그룹에 `w-full`, 늘릴 자식에 `grow` 를 준다.
 */
const ControlGroup = ({ orientation = "horizontal", size, children, className, ...rest }: ControlGroupProps) => {
	return (
		<ControlSizeContext.Provider value={size ?? null}>
			<div {...rest} data-control-group={orientation} className={twMerge(controlGroupCva({ orientation }), className)}>
				{children}
			</div>
		</ControlSizeContext.Provider>
	);
};

type ControlGroupAddonProps = {
	/**
	 * 크기. 주지 않으면 그룹의 `size` 를 따른다 — 형제 컨트롤과 같은 규칙이다.
	 * 그룹 밖에서 쓰면 `"md"` 다.
	 */
	size?: CONTROL_SIZE;

	/** 모서리. 그룹이 안쪽 모서리를 지우므로 보통 기본값으로 둔다. */
	shape?: DEFAULT_SHAPE;

	children: ReactNode;
	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "children">;

/**
 * 그룹 안의 **텍스트 세그먼트** — `시`·`원`·`@` 처럼 값이 아닌 안내 문자.
 *
 * 높이·테두리·배경·글자색을 컴포넌트가 소유한다. 호출자가 `<span>` 을 직접 만들면
 * size 마다 높이를 손으로 맞춰야 하고, 하나만 틀려도 그룹 전체가 어긋난다.
 *
 * **장식이다.** 접근성 트리에서 값의 일부로 읽히지 않는다 — 필요한 정보면 형제 입력의
 * 라벨에 넣을 것.
 */
const ControlGroupAddon = ({ size, shape, children, className, ...rest }: ControlGroupAddonProps) => {
	// 형제 컨트롤과 같은 해석 순서 — prop 이 그룹 context 를 이긴다.
	const ctxSize = useContext(ControlSizeContext);

	return (
		<span {...rest} className={twMerge(controlGroupAddonCva({ size: size ?? ctxSize ?? "md", shape }), className)}>
			{children}
		</span>
	);
};

ControlGroup.Addon = ControlGroupAddon;

export { ControlGroup, ControlGroupAddon };
export type { ControlGroupAddonProps, ControlGroupProps };
