import type { ReactNode } from "react";
import { Radio as AriaRadio, RadioGroup as AriaRadioGroup } from "react-aria-components";

import { useFieldValidatedControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { BoxAndText } from "./BoxAndText.tsx";
import { radioBoxCva, selectionGroupCva, selectionLabelCva } from "./selection.styles.ts";

type RadioProps = {
	value: string;
	children?: ReactNode;
	className?: string;
	isDisabled?: boolean;
};

const Radio = ({ children, className, ...rest }: RadioProps) => (
	<AriaRadio {...rest} className={twMerge(selectionLabelCva(), className)}>
		<BoxAndText box={radioBoxCva()}>{children}</BoxAndText>
	</AriaRadio>
);

type RadioGroupProps = {
	orientation?: "vertical" | "horizontal";
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	name?: string;
	isDisabled?: boolean;
	isInvalid?: boolean;
	isRequired?: boolean;
	className?: string;
	children: ReactNode;
};

// 라벨·설명·에러는 Field가 제공한다. Field 없이 단독으로 사용하면 레이블 없는 그룹이 된다.
const RadioGroup = ({ orientation = "vertical", className, children, ...rest }: RadioGroupProps) => {
	const control = useFieldValidatedControl(rest);

	return (
		<AriaRadioGroup {...control} className={twMerge(selectionGroupCva({ orientation }), className)}>
			{children}
		</AriaRadioGroup>
	);
};

export { Radio, RadioGroup };

export type { RadioGroupProps, RadioProps };
