import type { ReactNode } from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { IconSizeContext } from "../../contexts.ts";
import type { HeadlessButtonProps } from "../../headless/HeadlessButton.tsx";
import { twMerge } from "../../tw.ts";
import { defaultButtonStyle } from "../button.styles.ts";
import { Button, type ButtonLookProps } from "../Button.tsx";
import { IconButton } from "../IconButton.tsx";
import { FAB_ICON_SIZE, fabCva } from "./fab.styles.ts";

type FabProps = {
	/** 아이콘 엘리먼트 (예: `<Icon><MySvg /></Icon>`) */
	icon: ReactNode;

	/** 접근성 이름 — 필수. `extended` 면 가시 라벨로도 쓰인다 */
	label: string;

	/** 아이콘 + 라벨 확장형 */
	extended?: boolean;

	size?: CONTROL_SIZE;

	/** 로딩 — 스피너 표시 + 비활성화 */
	loading?: boolean;

	/** **위치·z-index 는 여기로 넘긴다** */
	className?: string;
} & ButtonLookProps &
	Omit<HeadlessButtonProps, "children" | "aria-label">;

/**
 * 화면에 떠 있는 주 동작 버튼(Floating Action Button).
 *
 * ## 위치를 컴포넌트가 정하지 않는다
 *
 * `position: fixed` 도 `z-index` 도 방출하지 않는다. z-index 는 앱의 레이어 스택
 * (모달·토스트·헤더)이, 여백은 앱 레이아웃(하단 탭바·안전영역)이 안다. 컴포넌트가 임의의 값을
 * 방출하면 호출자는 그걸 이기려고 `!important` 를 쓰게 되고, 스크롤 컨테이너 안 `sticky` 같은
 * 정당한 용례도 막힌다. 관용구는 아래와 같다.
 *
 * ```tsx
 * <FAB label="새 글쓰기" icon={<Icon><MySvg /></Icon>} className="fixed right-6 bottom-6 z-10" />
 * ```
 *
 * ## 두 형태 — 접근명은 어느 쪽에서도 사라지지 않는다
 *
 * - **아이콘 전용(기본)** — `IconButton` 에 위임한다. 접근명은 `label` → `aria-label`.
 * - **확장형(`extended`)** — `Button` 에 위임한다. 가시 텍스트가 곧 접근명이므로
 *   `aria-label` 을 덧붙이지 않는다(같은 문자열을 두 곳에 두면 나중에 어긋난다).
 *   호출자가 `aria-label` 을 밀어 넣어도 붙지 않는다 — 타입이 아니라 **런타임**으로 막는다
 *   (아래 확장형 분기 주석).
 *
 * `label` 은 두 형태 모두 **필수**라 타입 단계에서 무명 버튼이 나올 수 없다.
 *
 * ## 모양·크기
 *
 * 모양은 `pill` 고정이다 — 각진 FAB 는 그냥 `Button` 이다(정말 필요하면 `className` 으로 덮는다).
 * 지름은 크기 3단계를 따른다(`md` 가 `--ui-h`).
 *
 * ## 메뉴가 필요하면
 *
 * FAB 를 `Menu` 의 `trigger` 로 넣으면 된다 — `<Menu trigger={<FAB … />}>`.
 * 트리거 aria·키보드는 RAC `MenuTrigger` 가 배선한다.
 */
const FAB = ({
	icon,
	label,
	extended = false,
	size = "md",
	color = "primary",
	buttonStyle = defaultButtonStyle(color),
	loading = false,
	className,
	...rest
}: FabProps) => {
	const look = { color, buttonStyle } as ButtonLookProps;
	const shared = { ...look, loading, shape: "pill" as const };
	const sizedIcon = <IconSizeContext value={FAB_ICON_SIZE[size]}>{icon}</IconSizeContext>;

	/*
	 * 아래 `twMerge(fabCva({ size, extended }), className)` 의 **존재 자체는 중복**이다 — `Button`/`IconButton` 이
	 * 다시 `twMerge(buttonCva(…), className)` 를 하므로 단순 연결이어도 결과가 같다(변이 시험으로
	 * 실증). 그래도 남기는 이유는 두 입력을 합치는 저장소 표준 관용구이고, 순서를 뒤집으면
	 * 호출자가 우리 클래스를 못 이기는 실제 회귀가 나기 때문이다(변이 시험이 잡는다 —
	 * `ClassNameOverridesOurClasses`). 즉 "무의미해서 지울 코드"가 아니라 "의도를 표현하는 코드"다.
	 */

	if (extended) {
		return (
			<Button
				{...rest}
				{...shared}
				// compact: 확장 FAB 의 좌우 여백은 알약 모양에 맞춘 16px 다(normal 의 min-width 는
				// 라벨보다 훨씬 넓어 떠 있는 컨트롤로는 과하다).
				sizing="compact"
				startIcon={sizedIcon}
				label={label}
				// 확장형은 **가시 텍스트가 곧 접근명**이다(D5). 타입의 `Omit<…, "aria-label">` 로는
				// 이걸 못 지킨다 — TS 는 하이픈이 든 JSX 속성명을 미지-속성 검사에서 제외하므로
				// `<FAB … aria-label="딴 이름" />` 이 그대로 통과하고, `{...rest}` 를 타고 `Button` →
				// `HeadlessButton` → `<button>` 까지 스프레드되어 가시 텍스트를 이긴다
				// (WCAG 2.5.3 Label in Name). `IconButton.tsx` 가 `aria-label={label}` 을 rest 뒤에
				// 두어 막는 것과 같은 자리·같은 방식으로, 여기서는 `undefined` 로 못박는다.
				// 잠금은 `CallerAriaLabelIsRejected` 가드다.
				aria-label={undefined}
				className={twMerge(fabCva({ size, extended }), className)}
			/>
		);
	}

	return (
		<IconButton
			{...rest}
			{...shared}
			label={label}
			icon={sizedIcon}
			className={twMerge(fabCva({ size, extended }), className)}
		/>
	);
};

export { FAB };

export type { FabProps };
