import { type HTMLAttributes, type ReactNode, useId } from "react";

import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { SETTINGS_BOX, SETTINGS_DESCRIPTION, SETTINGS_GROUP, SETTINGS_TITLE } from "./settings.styles.ts";

type SettingsGroupProps = {
	/** 묶음의 이름. 문서 계층이 필요하면 `<h2>` 를 넘긴다. */
	title?: ReactNode;

	description?: ReactNode;

	/** `SettingsRow` 들 */
	children: ReactNode;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "className">;

/**
 * 설정 줄을 한 테두리 안에 묶는다.
 *
 * @example
 * ```tsx
 * <SettingsGroup title="입력">
 *   <SettingsRow label="자동 저장" description="입력을 멈추면 바로 저장합니다."><Switch defaultSelected /></SettingsRow>
 * </SettingsGroup>
 * ```
 */
const SettingsGroup = ({ title, description, children, className, ...rest }: SettingsGroupProps) => {
	const titleId = useId();
	const descriptionId = useId();
	const hasTitle = hasContent(title);
	const hasDescription = hasContent(description);

	return (
		<div
			role="group"
			aria-labelledby={hasTitle ? titleId : undefined}
			aria-describedby={hasDescription ? descriptionId : undefined}
			{...rest}
			className={twMerge(SETTINGS_GROUP, className)}
		>
			{hasTitle || hasDescription ? (
				<div>
					{hasTitle ? (
						<div id={titleId} className={SETTINGS_TITLE}>
							{title}
						</div>
					) : null}
					{hasDescription ? (
						<div id={descriptionId} className={SETTINGS_DESCRIPTION}>
							{description}
						</div>
					) : null}
				</div>
			) : null}
			<div className={SETTINGS_BOX}>{children}</div>
		</div>
	);
};

export { SettingsGroup };
export type { SettingsGroupProps };
