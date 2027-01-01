import { cva } from "cva";
import type { HTMLAttributes } from "react";

import type { COLOR, ICON_SIZE } from "../constant.ts";
import { SystemIcon } from "../icons/SystemIcon.tsx";
import { useLabels } from "../labels.ts";
import { twMerge } from "../tw.ts";

type SpinnerProps = {
	/**
	 * 크기 — `Icon` 과 같은 램프를 쓴다.
	 *
	 * 주의: `IconSizeContext` 안(예: `Button`·`IconButton` 내부)에서는 **context 가 이긴다**
	 * (`Icon.tsx` 의 확정된 동작). 버튼 안 스피너가 버튼 사이즈를 자동으로 따라가는 것이
	 * 이 메커니즘이다.
	 */
	size?: ICON_SIZE;

	/**
	 * 색 — 기본은 부모 색 상속(`currentColor`).
	 *
	 * `"current"` 는 `Select`/`MenuItem` 의 `"default"`(= `on-surface-body` **고정**)와
	 * 다른 개념이라 이름을 갈랐다.
	 */
	color?: "current" | COLOR;

	/** 접근명. `decorative` 면 무시된다 */
	label?: string;

	/**
	 * 장식 모드 — `role`·`aria-label` 없이 `aria-hidden="true"` 로 렌더한다.
	 *
	 * 부모가 이미 `aria-busy` 와 접근명을 갖는 맥락(버튼 로딩)에서 쓴다.
	 * 여기에 `role="status"` 를 또 두면 중복 발화한다.
	 */
	decorative?: boolean;

	className?: string;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "color" | "children" | "role" | "aria-label">;

const spinnerCva = cva({
	base: "ui:inline-flex ui:items-center ui:justify-center",

	variants: {
		color: {
			current: "ui:text-current",
			primary: "ui:text-accent-text",
			danger: "ui:text-danger-text",
			warn: "ui:text-warn-text",
			success: "ui:text-success-text",
			info: "ui:text-info-text",
		},
	},

	defaultVariants: { color: "current" },
});

/** 움직임을 줄이면 도는 대신 밝기가 바뀐다. 가장 흐린 순간에도 글자색(4.5:1)이 바탕과 3:1 을 지키는 데까지만 흐려진다. */
const SPINNER_ICON = "ui:animate-spinner ui:[--_ui-breathe-to:0.75]";

/**
 * 불확정 로딩 인디케이터.
 *
 * 진행률이 있으면 이것이 아니라 `Progress` 를 쓴다.
 *
 * 애니메이션은 `--animate-spinner` 토큰을 경유한다 — Tailwind 기본 `animate-spin` 을
 * 쓰면 `prefers-reduced-motion` 을 무시한다(우리 reduced-motion 블록 밖이라서).
 * reduced-motion 에서는 회전이 꺼지는 대신 **밝기 맥동으로 교체**된다. 끄면
 * 「불러오는 중」 이라는 정보 자체가 사라지기 때문이다.
 */
const Spinner = ({ size = "md", color = "current", label, decorative = false, className, ...rest }: SpinnerProps) => {
	const labels = useLabels();
	return (
		<span
			{...rest}
			role={decorative ? undefined : "status"}
			aria-label={decorative ? undefined : (label ?? labels.loading)}
			aria-hidden={decorative ? true : undefined}
			className={twMerge(spinnerCva({ color }), className)}
		>
			<SystemIcon name="loader" size={size} className={SPINNER_ICON} />
		</span>
	);
};

export { Spinner };

export type { SpinnerProps };
