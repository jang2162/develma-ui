import { useRef, useState } from "react";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Button } from "../../primitives/Button.tsx";
import { ControlGroup } from "../../primitives/control-group/ControlGroup.tsx";
import { TextInput, type TextInputProps } from "../../primitives/input/TextInput.tsx";
import { twMerge } from "../../tw.ts";
import { SwapLabel } from "./SwapLabel.tsx";
import { useCopy } from "./useCopy.ts";

type CopyFieldProps = {
	/** 보이고 복사할 값 */
	value: string;

	copyLabel?: string;

	/** 복사한 뒤 2초 동안 단추에 보이고 낭독기가 읽는 글 */
	copiedLabel?: string;

	/** 브라우저가 복사를 막았을 때 아래에 보일 글. 값은 골라 둔다. */
	failedLabel?: string;

	/** 복사에 성공한 뒤 */
	onCopied?: () => void;
} & Omit<TextInputProps, "value" | "defaultValue" | "onChange" | "readonly" | "prefix" | "suffix" | "inputFieldStyle">;

/** 한 번 보이는 링크나 토큰처럼 **읽기만 하는 값**과 복사 단추. */
const CopyField = ({
	value,
	copyLabel = "복사",
	copiedLabel = "복사됨",
	failedLabel = "복사하지 못했습니다. 골라 둔 값을 직접 복사해 주세요.",
	onCopied,
	className,
	size,
	...rest
}: CopyFieldProps) => {
	const { state, copy, reset } = useCopy();
	const root = useRef<HTMLDivElement>(null);

	// 토큰을 다시 만들면 새 값 옆에 앞 값의 「복사됨」이 남으면 안 된다.
	const [copiedValue, setCopiedValue] = useState(value);
	if (copiedValue !== value) {
		setCopiedValue(value);
		reset();
	}

	const copyValue = async () => {
		if (await copy(value)) onCopied?.();
		else root.current?.querySelector("input")?.select();
	};

	const isCopied = state === "copied";

	return (
		<div ref={root} className={twMerge("ui:flex ui:flex-col ui:gap-1", className)}>
			<ControlGroup size={size}>
				<TextInput
					{...rest}
					readonly
					value={value}
					className="ui:grow"
					onFocus={(event) => {
						event.currentTarget.select();
						rest.onFocus?.(event);
					}}
				/>
				<Button
					color="neutral"
					disabled={rest.disabled}
					startIcon={<SystemIcon name={isCopied ? "check" : "copy"} />}
					onClick={() => void copyValue()}
				>
					<SwapLabel labels={[copyLabel, copiedLabel]} shown={isCopied ? 1 : 0} />
				</Button>
			</ControlGroup>
			<span role="status" className={state === "failed" ? "ui:text-sub ui:text-danger-text" : "ui:sr-only"}>
				{state === "failed" ? failedLabel : isCopied ? copiedLabel : ""}
			</span>
		</div>
	);
};

export { CopyField };
export type { CopyFieldProps };
