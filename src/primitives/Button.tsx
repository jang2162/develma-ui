import { Children, type ReactNode, useContext, useMemo } from "react";

import type { BUTTON_SIZING, BUTTON_STYLE, CONTROL_SIZE, DEFAULT_SHAPE } from "../constant.ts";
import { ControlSizeContext } from "../contexts.ts";
import type { HeadlessButtonProps } from "../headless/HeadlessButton.tsx";
import { useSteadyProps } from "../steady-props.ts";
import { useUIConfig } from "../UIConfigProvider.tsx";
import { type BUTTON_COLOR, defaultButtonStyle } from "./button.styles.ts";
import { type BUTTON_ALIGN, ButtonCore, type ButtonLinkProps } from "./ButtonCore.tsx";

/**
 * 색과 모양의 짝.
 *
 * 채운 단추는 주요 단추 하나뿐이다. 채운 빨강은 `ConfirmDialog` 의 마지막 확인 단추에만 있고, 채운 회색은 없다.
 */
type ButtonLookProps =
	| {
			/** 색. 기본 `primary` */
			color?: "primary";

			/** 모양. `primary` 는 `solid`, 나머지는 `outline` 이 기본이다 */
			buttonStyle?: BUTTON_STYLE;
	  }
	| { color: "neutral" | "danger"; buttonStyle?: "outline" | "plain" };

type ButtonOwnProps = {
	/** 크기. 실제 높이는 크기 3단계를 따른다 */
	size?: CONTROL_SIZE;

	/** 모서리 */
	shape?: DEFAULT_SHAPE;

	/** 너비: normal | square(정사각) | compact(좁은 여백) */
	sizing?: BUTTON_SIZING;

	/** 글자 */
	label?: string;

	/** 진행 중 — 스피너를 보이고 막는다 */
	loading?: boolean;

	/** 글자 앞 아이콘 */
	startIcon?: ReactNode;

	/** 글자 뒤 아이콘 */
	endIcon?: ReactNode;

	/**
	 * `className` 으로 폭을 넓힌 단추에서 내용의 자리. `start` 는 왼쪽부터 놓고, `between` 은 글자를 왼쪽에, `endIcon` 을 오른쪽 끝에
	 * 놓는다. 고르는 화면을 여는 단추에 쓴다.
	 */
	align?: BUTTON_ALIGN;
};

type ButtonProps = ButtonOwnProps & ButtonLookProps & ButtonLinkProps & HeadlessButtonProps;

/**
 * 이어진 글을 한 상자에 담는다. 좁은 자리에서 글이 넘치면 말줄임한다. 단추는 flex 라 상자가 없으면 글자 한가운데가 그냥 잘린다.
 */
const withEllipsis = (content: ReactNode): ReactNode => {
	const parts = Children.toArray(content);
	const isText = (part: unknown) => typeof part === "string" || typeof part === "number";
	if (!parts.some(isText)) return content;
	const drawn: ReactNode[] = [];
	let text = "";
	const flush = () => {
		// 빈칸뿐인 글은 flex 가 그리지 않는다. 상자에 담으면 간격만 하나 늘어난다.
		if (text.trim() === "") drawn.push(text);
		else
			drawn.push(
				<span key={`text-${drawn.length}`} className="ui:min-w-0 ui:truncate">
					{text}
				</span>,
			);
		text = "";
	};
	for (const part of parts) {
		if (isText(part)) text += String(part);
		else {
			if (text !== "") flush();
			drawn.push(part);
		}
	}
	if (text !== "") flush();
	return drawn;
};

/** 다시 그리는 값이 비싼 안쪽. `useSteadyProps` 가 내용이 바뀐 때만 부른다. */
const ButtonBody = ({
	size,
	color = "primary",
	shape,
	sizing = "normal",
	buttonStyle = defaultButtonStyle(color),
	label,
	startIcon,
	endIcon,
	align,
	children,
	...props
}: ButtonProps) => {
	const groupSize = useContext(ControlSizeContext);
	const config = useUIConfig("Button");

	return (
		<ButtonCore
			{...props}
			size={size ?? groupSize ?? config.size ?? "md"}
			shape={shape ?? config.shape ?? "rounded"}
			{...{ color, buttonStyle, sizing, align, endIcon }}
		>
			{startIcon}
			{withEllipsis(children ?? label)}
		</ButtonCore>
	);
};

const Button = (props: ButtonProps) => {
	const steady = useSteadyProps(props);
	return useMemo(() => <ButtonBody {...steady} />, [steady]);
};

export { Button };

export type { BUTTON_ALIGN, BUTTON_COLOR, ButtonLinkProps, ButtonLookProps, ButtonOwnProps, ButtonProps };
