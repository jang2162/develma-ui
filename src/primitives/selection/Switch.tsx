import { type ReactNode, useEffect, useId, useRef } from "react";
import { Switch as AriaSwitch } from "react-aria-components";

import { useFieldToggleControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { selectionLabelCva, switchBoxCva } from "./selection.styles.ts";

type SwitchProps = {
	children?: ReactNode;
	className?: string;
	isSelected?: boolean;
	defaultSelected?: boolean;
	onChange?: (isSelected: boolean) => void;
	isDisabled?: boolean;
	isInvalid?: boolean;
	name?: string;
	value?: string;
};

const Switch = ({ children, className, ...rest }: SwitchProps) => {
	const textId = useId();
	// `Field` 나 설정 줄 안이면 라벨, 설명, 막힘을 받는다.
	const {
		isInvalid,
		isRequired: _isRequired,
		...control
	} = useFieldToggleControl(rest, hasContent(children) ? textId : undefined, false);

	// react-aria 의 스위치는 오류를 받지 않는다. 바깥의 `data-invalid` 가 모양을, 입력의 `aria-invalid` 가 뜻을 나른다.
	const inputRef = useRef<HTMLInputElement>(null);
	useEffect(() => {
		if (isInvalid) inputRef.current?.setAttribute("aria-invalid", "true");
		else inputRef.current?.removeAttribute("aria-invalid");
	}, [isInvalid]);

	return (
		<AriaSwitch
			{...control}
			// react-aria 가 `data-invalid` 를 제 값으로 덮으므로 마지막에 단다.
			render={(props) => <label {...props} data-invalid={isInvalid || undefined} />}
			inputRef={inputRef}
			className={twMerge(selectionLabelCva(), className)}
		>
			<span className={switchBoxCva()} />
			{hasContent(children) ? <span id={textId}>{children}</span> : null}
		</AriaSwitch>
	);
};

export { Switch };

export type { SwitchProps };
