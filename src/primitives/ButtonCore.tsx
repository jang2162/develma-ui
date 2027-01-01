import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode, Ref } from "react";
import { Link as AriaLink, type LinkProps as AriaLinkProps } from "react-aria-components";

import type { BUTTON_SIZING, BUTTON_STYLE, DEFAULT_SHAPE } from "../constant.ts";
import { IconSizeContext } from "../contexts.ts";
import { HeadlessButton, type HeadlessButtonProps } from "../headless/HeadlessButton.tsx";
import { passKeysOn } from "../headless/passKeysOn.ts";
import { twMerge } from "../tw.ts";
import { hasContent } from "../utils.ts";
import { type BUTTON_COLOR, type BUTTON_CORE_SIZE, buttonCva } from "./button.styles.ts";
import { Spinner } from "./Spinner.tsx";

/** `href` 를 받으면 `<a>` 로 그린다. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
type ButtonLinkProps = {
	href?: string;
	target?: string;
	rel?: string;
	download?: boolean | string;
};

/** 폭을 넓힌 단추에서 내용이 놓이는 자리 */
type BUTTON_ALIGN = "center" | "start" | "between";

type ButtonCoreProps = {
	size: BUTTON_CORE_SIZE;
	color: BUTTON_COLOR;
	shape: DEFAULT_SHAPE;
	sizing: BUTTON_SIZING;
	buttonStyle: BUTTON_STYLE;
	loading?: boolean;

	/** 진행 중에도 접근명이 남아야 하는 내용인가. 아이콘 단추는 이름을 `aria-label` 로 받으므로 아니다. */
	keepsName?: boolean;

	/** 내용의 자리. `between` 은 끝 아이콘만 오른쪽 끝으로 보낸다 */
	align?: BUTTON_ALIGN;

	/** 글자 뒤 아이콘. `between` 에서 떼어 놓으려고 따로 받는다 */
	endIcon?: ReactNode;

	children?: ReactNode;
} & ButtonLinkProps &
	Omit<HeadlessButtonProps, "children">;

/** 단추에 준 `aria-*` 가운데 react-aria 의 링크가 안 받은 것. 패널을 여닫는 링크의 `aria-expanded` 가 그렇다. */
const missingAria = (given: object, passed: object): Record<string, unknown> =>
	Object.fromEntries(
		Object.entries(given).filter(
			([key, value]) =>
				key.startsWith("aria-") && value !== undefined && (passed as Record<string, unknown>)[key] === undefined,
		),
	);

/**
 * `Button` 과 `IconButton` 의 공통 몸통. 부품 안의 작은 단추(`inset`)도 이것을 바로 쓴다.
 *
 * 공개하지 않는다 — `inset` 크기와 접근명을 스스로 챙겨야 하는 약속이 앱에 새기 때문이다.
 */
const ButtonCore = ({
	size,
	color,
	shape,
	sizing,
	buttonStyle,
	loading = false,
	keepsName = true,
	align = "center",
	endIcon,
	children,
	disabled,
	className,
	href,
	target,
	rel,
	download,
	...rest
}: ButtonCoreProps) => {
	const isDisabled = disabled || loading;
	const keepsFocus = isDisabled && rest.disabledMode === "aria";
	const shared = {
		className: twMerge(buttonCva({ size, color, shape, buttonStyle, sizing, busy: loading && !disabled }), className),
		"aria-busy": loading || undefined,
		"data-loading": loading || undefined,
	};

	const content = (
		<>
			{/*
			 * 진행 중인 라벨은 `invisible` 이 아니라 `opacity-0` 으로 가린다. `visibility: hidden` 은
			 * 접근명까지 지워 스크린리더에서 단추가 사라진다. 자리는 그대로라 단추 폭이 안 변한다.
			 */}
			<span
				className={twMerge(
					"ui:inline-flex ui:min-w-0 ui:items-center ui:gap-1.5",
					align !== "center" && "ui:grow",
					loading && (keepsName ? "ui:opacity-0" : "ui:invisible"),
				)}
			>
				{children}
				{align === "between" && hasContent(endIcon) ? (
					<span className="ui:ms-auto ui:inline-flex">{endIcon}</span>
				) : (
					endIcon
				)}
			</span>
			{loading ? (
				<span className="ui:absolute ui:inset-0 ui:flex ui:items-center ui:justify-center">
					<Spinner decorative />
				</span>
			) : null}
		</>
	);

	return (
		<IconSizeContext value={size === "md" ? "control" : "control-sm"}>
			{href === undefined ? (
				<HeadlessButton {...rest} disabled={isDisabled} {...shared}>
					{content}
				</HeadlessButton>
			) : (
				<AriaLink
					{...(rest as unknown as Omit<AriaLinkProps, "className" | "children">)}
					{...{ href, target, rel, download, ...shared }}
					{...({ onKeyDown: passKeysOn(rest.onKeyDown), onKeyUp: passKeysOn(rest.onKeyUp) } as object)}
					{...(keepsFocus ? { onPress: undefined, onClick: undefined } : {})}
					// react-aria 의 링크는 모르는 속성을 말없이 버린다. 단추와 같은 속성을 받는다고 했으니 여기서 단다.
					render={(props) => {
						const extra = { title: rest.title, "aria-busy": shared["aria-busy"], ...missingAria(rest, props) };
						if (!isDisabled) return <a {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)} {...extra} />;
						// 막힌 링크에는 갈 곳이 없어야 한다. `<a href>` 로 남으면 가운데 단추로 이동한다.
						const {
							href: _href,
							target: _target,
							rel: _rel,
							download: _download,
							...blocked
						} = props as Record<string, unknown>;
						// 포커스를 지키는 쪽은 같은 `<a>` 로 남는다. 태그가 바뀌면 막히는 순간 포커스가 떨어진다.
						return keepsFocus ? (
							<a {...blocked} {...extra} role="link" tabIndex={0} aria-disabled="true" data-disabled="true" />
						) : (
							<span {...(blocked as HTMLAttributes<HTMLSpanElement>)} {...extra} />
						);
					}}
					ref={rest.ref as unknown as Ref<HTMLAnchorElement>}
					// 포커스를 지키는 쪽은 react-aria 에 막혔다고 알리지 않는다. 알리면 포커스를 못 받는다.
					isDisabled={isDisabled && !keepsFocus}
				>
					{content}
				</AriaLink>
			)}
		</IconSizeContext>
	);
};

export { ButtonCore };
export type { BUTTON_ALIGN, ButtonCoreProps, ButtonLinkProps };
