import type { HTMLAttributes, ReactNode } from "react";

import type { DEFAULT_SHAPE } from "../../constant.ts";
import { HeadlessButton } from "../../headless/HeadlessButton.tsx";
import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../selected.styles.ts";
import { SteadyText } from "../SteadyText.tsx";
import { type CHIP_COLOR, type CHIP_VARIANT, chipCva } from "./chip.styles.ts";

type ChipBaseProps = {
	/** 색. 기본 회색 */
	color?: CHIP_COLOR;

	/** `soft` 는 옅은 바탕, `outline` 은 테두리만 */
	variant?: CHIP_VARIANT;

	/** 모서리 */
	shape?: DEFAULT_SHAPE;

	/** 비활성 */
	isDisabled?: boolean;

	children: ReactNode;

	className?: string;
} & Omit<
	HTMLAttributes<HTMLElement>,
	"className" | "color" | "children" | "onClick" | "onFocus" | "onBlur" | "onKeyDown" | "onKeyUp"
>;

/** 누르는 칩, 이동하는 칩, 지우는 칩 중 하나다. 셋을 섞지 않는다. */
type ChipProps =
	| (ChipBaseProps & {
			onPress: () => void;

			/** 고른 필터처럼 켜진 칩. 고른 항목과 같은 모양이 된다 */
			isSelected?: boolean;

			href?: never;
			onRemove?: never;
			removeLabel?: never;
	  })
	| (ChipBaseProps & {
			/** 이동할 주소. `<a>` 로 그린다 */
			href: string;

			/** 지금 보고 있는 화면을 가리키는 칩 */
			isSelected?: boolean;

			onPress?: never;
			onRemove?: never;
			removeLabel?: never;
	  })
	| (ChipBaseProps & {
			onRemove: () => void;

			/** 지우기 단추의 이름. 기본은 `{글} 제거` */
			removeLabel?: string;

			href?: never;
			onPress?: never;
			isSelected?: never;
	  });

/** 고르거나 지울 수 있는 작은 표식. 눌리지 않는 표식은 `Badge` 다. */
const Chip = (props: ChipProps) => {
	const labels = useLabels();
	const {
		color,
		variant,
		shape,
		isDisabled = false,
		children,
		className,
		onPress,
		onRemove,
		href,
		isSelected = false,
		removeLabel = labels.remove(typeof children === "string" ? children : undefined),
		...rest
	} = props;

	if (onRemove !== undefined) {
		return (
			<span
				{...rest}
				data-disabled={isDisabled || undefined}
				className={twMerge(chipCva({ color, variant, shape }), "ui:gap-0 ui:pe-0", className)}
			>
				<span className="ui:truncate">{children}</span>
				<InsetIconButton
					size="mini"
					shape={shape}
					label={removeLabel}
					icon={<SystemIcon name="close" />}
					disabled={isDisabled}
					onPress={onRemove}
					// 칩 높이를 다 쓴다. 가장 작은 칩에서도 누르는 자리가 24px 이다(WCAG 2.5.8).
					className="ui:-m-px ui:size-(--_ui-chip-h) ui:text-current"
				/>
			</span>
		);
	}

	const classes = twMerge(
		chipCva({ color, variant, shape, interactive: true }),
		isSelected ? [SELECTED_ITEM, "ui:border-accent-text"] : HOVER_ITEM,
		isDisabled && "ui:border-disabled-bg ui:bg-disabled-bg ui:text-disabled-fg",
		className,
	);
	const content = <SteadyText>{children}</SteadyText>;

	return href !== undefined ? (
		<HeadlessLink
			{...rest}
			href={href}
			isDisabled={isDisabled}
			aria-current={isSelected ? "page" : undefined}
			className={classes}
		>
			{content}
		</HeadlessLink>
	) : (
		<HeadlessButton
			{...rest}
			className={classes}
			aria-pressed={isSelected}
			data-selected={isSelected || undefined}
			disabled={isDisabled}
			onPress={onPress}
		>
			{content}
		</HeadlessButton>
	);
};

export { Chip };

export type { ChipBaseProps, ChipProps };
