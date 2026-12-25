import { type FocusEvent, type Ref, useRef, useState } from "react";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { Button } from "../../primitives/Button.tsx";
import { ControlGroup } from "../../primitives/control-group/ControlGroup.tsx";
import { Textarea, type TextareaProps } from "../../primitives/input/Textarea.tsx";
import { TextInput, type TextInputProps } from "../../primitives/input/TextInput.tsx";
import { twMerge } from "../../tw.ts";
import { SwapLabel } from "./SwapLabel.tsx";
import { useCopy } from "./useCopy.ts";

type CopyFieldProps = {
	/** 보이고 복사할 값 */
	value: string;

	/** 주면 이만큼의 줄로 값을 다 보이고, 복사 단추는 아래로 간다. 좁은 화면에서 긴 링크를 눈으로 확인해야 할 때 쓴다. */
	rows?: number;

	copyLabel?: string;

	/** 복사한 뒤 잠깐 단추에 보이고 낭독기가 읽는 글 */
	copiedLabel?: string;

	/** 「복사됨」이 남는 시간(ms). 기본 2000, `Infinity` 면 값이 바뀔 때까지 남는다. */
	copiedDuration?: number;

	/** 브라우저가 복사를 막았을 때 아래에 보일 글. 값은 골라 둔다. */
	failedLabel?: string;

	/** 복사에 성공한 뒤 */
	onCopied?: () => void;

	/** 안의 `<input>`. `rows` 를 주면 `<textarea>` */
	ref?: Ref<HTMLInputElement | HTMLTextAreaElement>;
} & Omit<
	TextInputProps,
	"value" | "defaultValue" | "onChange" | "readonly" | "prefix" | "suffix" | "inputFieldStyle" | "ref"
>;

/** 한 번 보이는 링크나 토큰처럼 **읽기만 하는 값**과 복사 단추. */
const CopyField = ({
	value,
	rows,
	copyLabel: copyLabelProp,
	copiedLabel: copiedLabelProp,
	copiedDuration,
	failedLabel: failedLabelProp,
	onCopied,
	onFocus,
	className,
	size,
	...rest
}: CopyFieldProps) => {
	const labels = useLabels();
	const copyLabel = copyLabelProp ?? labels.copy;
	const copiedLabel = copiedLabelProp ?? labels.copied;
	const failedLabel = failedLabelProp ?? labels.copyFieldFailed;
	const { state, copy, announce, reset } = useCopy(copiedDuration);
	const root = useRef<HTMLDivElement>(null);

	// 토큰을 다시 만들면 새 값 옆에 앞 값의 「복사됨」이 남으면 안 된다.
	const [copiedValue, setCopiedValue] = useState(value);
	if (copiedValue !== value) {
		setCopiedValue(value);
		reset();
	}

	const copyValue = async () => {
		if (await copy(value)) onCopied?.();
		else root.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")?.select();
	};

	const isCopied = state === "copied";

	const field = {
		...rest,
		readonly: true,
		value,
		onFocus: (event: FocusEvent<HTMLInputElement>) => {
			event.currentTarget.select();
			onFocus?.(event);
		},
	};

	const button = (
		<Button
			color="neutral"
			size={rows === undefined ? undefined : size}
			disabled={rest.disabled}
			startIcon={<SystemIcon name={isCopied ? "check" : "copy"} />}
			onClick={() => void copyValue()}
		>
			<SwapLabel labels={[copyLabel, copiedLabel]} shown={isCopied ? 1 : 0} />
		</Button>
	);

	return (
		<div ref={root} className={twMerge("ui:relative ui:flex ui:flex-col ui:gap-1", className)}>
			{rows === undefined ? (
				<ControlGroup size={size}>
					<TextInput {...(field as TextInputProps)} className="ui:grow" />
					{button}
				</ControlGroup>
			) : (
				<div className="ui:flex ui:flex-col ui:items-start ui:gap-2">
					{/* 주소에는 띄어쓰기가 없다. 줄 끝에서 바로 나눠야 줄 수를 덜 쓴다. */}
					<Textarea
						{...(field as unknown as TextareaProps)}
						rows={rows}
						size={size}
						// 여러 줄에서 알약 모서리는 글을 자른다.
						shape={rest.shape === "pill" ? "rounded" : rest.shape}
						className="ui:break-all"
					/>
					{button}
				</div>
			)}
			<span role="status" className={state === "failed" ? "ui:text-sub ui:text-danger-text" : "ui:sr-only"}>
				{state === "failed" ? failedLabel : isCopied ? announce(copiedLabel) : ""}
			</span>
		</div>
	);
};

export { CopyField };
export type { CopyFieldProps };
