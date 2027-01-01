import type { ReactNode } from "react";
import { useField } from "react-aria";

import { FieldContext } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { IconButton } from "../../primitives/IconButton.tsx";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	SETTINGS_CONTROL,
	SETTINGS_DESCRIPTION,
	SETTINGS_ERROR,
	SETTINGS_HEAD,
	SETTINGS_LABEL,
	SETTINGS_RESET,
	SETTINGS_ROW,
	SETTINGS_TEXT,
} from "./settings.styles.ts";

type SettingsRowStatus = "saved" | "changed";

type SettingsRowProps = {
	label: ReactNode;

	description?: ReactNode;

	/** 주면 안의 입력이 오류 상태가 되고 줄 아래에 보인다. */
	error?: ReactNode;

	/** `saved` 는 방금 저장됨, `changed` 는 기본값과 다르거나 아직 저장하지 않음 */
	status?: SettingsRowStatus;

	/** 상태 글을 바꾼다. 기본은 「저장됨」, 「변경됨」 */
	statusLabel?: ReactNode;

	/** 주면 이름 옆에 기본값으로 돌리는 단추가 나온다. */
	onReset?: () => void;

	/** 단추의 이름. 기본은 「기본값으로」. 저장하지 않은 것을 버리는 단추면 「되돌리기」 를 준다. */
	resetLabel?: string;

	isDisabled?: boolean;

	/**
	 * 값을 바꾸는 부품 하나. 라벨, 설명, 오류, 막힘이 여기에 이어진다.
	 *
	 * 단추는 입력이 아니라 이어지지 않는다. `isDisabled` 줄의 단추는 직접 막는다. `Progress` 처럼 제 폭이 없는 것은 폭을 준다.
	 */
	children?: ReactNode;

	className?: string;
};

/** 설정 한 줄. 라벨은 왼쪽, 값은 오른쪽, 오류는 아래다. 좁으면 값이 라벨 아래로 내려간다. */
const SettingsRow = ({
	label,
	description,
	error,
	status,
	statusLabel,
	onReset,
	resetLabel,
	isDisabled,
	children,
	className,
}: SettingsRowProps) => {
	const labels = useLabels();
	const isInvalid = hasContent(error);
	const { labelProps, fieldProps, descriptionProps, errorMessageProps } = useField({
		label,
		description: hasContent(description) ? description : undefined,
		errorMessage: isInvalid ? error : undefined,
		isInvalid,
	});

	return (
		<div className={twMerge(SETTINGS_ROW, className)}>
			<div className={SETTINGS_TEXT}>
				<div className={SETTINGS_HEAD}>
					<label {...labelProps} className={isDisabled ? "ui:text-disabled-fg" : SETTINGS_LABEL}>
						{label}
					</label>
					{/* 비어 있어도 자리를 지킨다. 상태가 나중에 나타날 때 읽히려면 먼저 있어야 한다. */}
					<span
						aria-live="polite"
						className={twMerge("ui:text-sub", status === "saved" ? "ui:text-success-text" : "ui:text-muted")}
					>
						{status ? (statusLabel ?? labels[status]) : null}
					</span>
					{onReset ? (
						<IconButton
							size="sm"
							label={resetLabel ?? labels.reset}
							icon={<SystemIcon name="undo" />}
							onClick={onReset}
							className={SETTINGS_RESET}
						/>
					) : null}
				</div>
				{hasContent(description) ? (
					<div {...descriptionProps} className={SETTINGS_DESCRIPTION}>
						{description}
					</div>
				) : null}
			</div>

			<div className={SETTINGS_CONTROL}>
				<FieldContext
					value={{
						id: fieldProps.id,
						labelId: labelProps.id,
						describedById: fieldProps["aria-describedby"],
						isInvalid: isInvalid || undefined,
						isDisabled: isDisabled || undefined,
					}}
				>
					{children}
				</FieldContext>
			</div>

			{isInvalid ? (
				<div {...errorMessageProps} className={SETTINGS_ERROR}>
					{error}
				</div>
			) : null}
		</div>
	);
};

export { SettingsRow };
export type { SettingsRowProps, SettingsRowStatus };
