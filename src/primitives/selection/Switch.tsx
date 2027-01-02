import { type ReactNode, useEffect, useId, useRef } from "react";
import { Switch as AriaSwitch } from "react-aria-components";

import { useFieldToggleControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { BoxAndText } from "./BoxAndText.tsx";
import { selectionLabelCva, switchBoxCva } from "./selection.styles.ts";

type SwitchProps = {
	children?: ReactNode;
	className?: string;
	isSelected?: boolean;
	defaultSelected?: boolean;
	onChange?: (isSelected: boolean) => void;
	isDisabled?: boolean;

	/**
	 * 막혔을 때 포커스를 어떻게 할지. `native` 는 포커스를 받지 못하고, `aria` 는 지킨다. 저장하는 동안만 막는 스위치는 `aria` 를
	 * 쓴다. 누른 스위치가 막히는 순간 포커스가 화면 처음으로 떨어지지 않는다. 폼에는 값이 그대로 실린다.
	 */
	disabledMode?: "native" | "aria";
	isInvalid?: boolean;
	name?: string;
	value?: string;
};

const Switch = ({ children, className, disabledMode = "native", ...rest }: SwitchProps) => {
	const textId = useId();
	// `Field` 나 설정 줄 안이면 라벨, 설명, 막힘을 받는다.
	const {
		isInvalid,
		isRequired: _isRequired,
		isDisabled = false,
		...control
	} = useFieldToggleControl(rest, hasContent(children) ? textId : undefined, false);

	// react-aria 의 스위치는 오류를 받지 않는다. 바깥의 `data-invalid` 가 모양을, 입력의 `aria-invalid` 가 뜻을 나른다.
	const inputRef = useRef<HTMLInputElement>(null);
	useEffect(() => {
		if (isInvalid) inputRef.current?.setAttribute("aria-invalid", "true");
		else inputRef.current?.removeAttribute("aria-invalid");
	}, [isInvalid]);

	// 읽기 전용은 포커스를 받고 값은 안 바뀐다. 모양과 뜻만 막힌 것으로 단다.
	const keepsFocus = isDisabled && disabledMode === "aria";
	useEffect(() => {
		if (keepsFocus) inputRef.current?.setAttribute("aria-disabled", "true");
		else inputRef.current?.removeAttribute("aria-disabled");
	}, [keepsFocus]);

	return (
		<AriaSwitch
			{...control}
			isDisabled={isDisabled && !keepsFocus}
			isReadOnly={keepsFocus}
			// react-aria 가 `data-invalid` 와 `data-disabled` 를 제 값으로 덮으므로 마지막에 단다.
			render={(props) => (
				<label {...props} data-invalid={isInvalid || undefined} data-disabled={isDisabled || undefined} />
			)}
			inputRef={inputRef}
			className={twMerge(selectionLabelCva(), className)}
		>
			<BoxAndText box={switchBoxCva()} textId={textId}>
				{children}
			</BoxAndText>
		</AriaSwitch>
	);
};

export { Switch };

export type { SwitchProps };
