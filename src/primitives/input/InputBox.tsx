import { cva } from "cva";
import { type ReactNode, useContext } from "react";

import type { COLOR, CONTROL_SIZE, DEFAULT_SHAPE, INPUT_FIELD_STYLE } from "../../constant.ts";
import { CONTROL_ICON_SIZE, ControlSizeContext, IconSizeContext } from "../../contexts.ts";
import { twMerge } from "../../tw.ts";
import { INPUT_SHELL_BASE, INPUT_SHELL_SHAPE, INPUT_SHELL_SIZE } from "../input-shell.styles.ts";

/** 테두리 색. 오류는 `Field` 의 `isInvalid` 로 준다 — 그래야 낭독기에도 전해진다. */
type INPUT_COLOR = "default" | COLOR;

type InputBoxProps = {
	className?: string;

	/** 입력 앞에 붙는 것(아이콘, 단위) */
	prefix?: ReactNode;

	/** 입력 뒤에 붙는 것 */
	suffix?: ReactNode;

	children: ReactNode;

	readonly?: boolean;

	disabled?: boolean;

	/** 오류 상태. `Field` 안의 입력은 저절로 받는다 */
	invalid?: boolean;

	/** 테두리 색 */
	color?: INPUT_COLOR;

	/** 크기. 실제 높이는 크기 3단계를 따른다 */
	size?: CONTROL_SIZE;

	/** 모서리 */
	shape?: DEFAULT_SHAPE;

	/** `plain` 은 테두리와 바탕이 없다. 표 칸 안에 쓴다 */
	inputFieldStyle?: INPUT_FIELD_STYLE;

	/** 세로 정렬. 여러 줄 입력은 `start` */
	align?: "center" | "start";
};

/**
 * 링은 입력에 포커스가 있을 때 켠다. 읽기 전용도 포커스를 받으므로 켠다. 지우기 단추처럼 곁에 붙은 것이
 * 포커스를 받으면 켜지 않는다(그것이 자기 링을 그린다).
 */
const boxCva = cva({
	base: [INPUT_SHELL_BASE, "input-field-wrapper ui:relative"],

	variants: {
		color: {
			default:
				"ui:not-data-[invalid]:has-[:is(input,textarea):focus]:not-has-[[data-input-field-affix]:focus-within]:border-focus",
			primary: "ui:border-accent-text ui:isreadonly:border-accent-text",
			danger: "ui:border-danger-text ui:isreadonly:border-danger-text",
			warn: "ui:border-warn-text ui:isreadonly:border-warn-text",
			success: "ui:border-success-text ui:isreadonly:border-success-text",
			info: "ui:border-info-text ui:isreadonly:border-info-text",
		},

		size: INPUT_SHELL_SIZE,

		shape: INPUT_SHELL_SHAPE,

		inputFieldStyle: {
			default: "",
			plain: "ui:border-0 ui:bg-transparent ui:isreadonly:bg-transparent ui:isdisabled:bg-transparent",
		},

		align: { center: "", start: "ui:items-start" },
	},

	compoundVariants: [
		{
			className: "ui:has-[:is(input,textarea):focus]:not-has-[[data-input-field-affix]:focus-within]:focus-ring",
		},
	],
});

/** 앞뒤에 붙는 것의 줄. 단추가 들어 있으면 테두리 쪽으로 당겨 단추의 여백만큼 안쪽으로 밀리지 않게 한다. */
const affixClass = (align: "center" | "start", side: string) =>
	twMerge(
		"ui:flex ui:gap-1 ui:self-stretch ui:text-muted",
		// 여러 줄 입력에서는 첫 줄과 나란하다.
		align === "start" ? "ui:items-start ui:pt-(--_ui-textarea-py)" : "ui:items-center",
		side,
	);

const InputBox = ({
	readonly = false,
	disabled = false,
	invalid = false,
	color = "default",
	size: sizeProp,
	shape = "rounded",
	inputFieldStyle = "default",
	align = "center",
	className,
	prefix,
	suffix,
	children,
}: InputBoxProps) => {
	const groupSize = useContext(ControlSizeContext);
	const size = sizeProp ?? groupSize ?? "md";

	return (
		<IconSizeContext value={CONTROL_ICON_SIZE[size]}>
			<div
				className={twMerge(boxCva({ color, size, shape, inputFieldStyle, align }), className)}
				data-disabled={disabled || undefined}
				data-readonly={readonly || undefined}
				data-invalid={invalid || undefined}
			>
				{prefix ? (
					<div
						className={affixClass(align, "ui:shrink-0 ui:ps-(--ui-px) ui:has-[button]:ps-[3px]")}
						data-input-field-affix={true}
					>
						{prefix}
					</div>
				) : null}
				{/* 좌우 여백은 입력 요소가 갖는다. 껍데기에 두면 그 자리를 눌러도 포커스가 안 온다. */}
				<div
					className={twMerge(
						"ui:flex ui:min-w-[var(--_ui-input-min,0px)] ui:shrink-[var(--_ui-input-shrink,1)] ui:grow ui:self-stretch ui:[font-family:inherit] ui:[&>*]:px-[var(--_ui-input-px,var(--ui-px))]",
						prefix ? "ui:[&>*]:ps-1.5" : null,
						suffix ? "ui:[&>*]:pe-1.5" : null,
					)}
				>
					{children}
				</div>
				{suffix ? (
					<div
						className={affixClass(
							align,
							"ui:min-w-[var(--_ui-suffix-min,auto)] ui:shrink-[var(--_ui-suffix-shrink,0)] ui:pe-(--ui-px) ui:has-[button]:pe-[3px]",
						)}
						data-input-field-affix={true}
					>
						{suffix}
					</div>
				) : null}
			</div>
		</IconSizeContext>
	);
};

export { InputBox };

export type { INPUT_COLOR, InputBoxProps };
