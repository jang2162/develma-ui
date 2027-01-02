import { type ReactNode, useId } from "react";
import { Checkbox as AriaCheckbox, CheckboxGroup as AriaCheckboxGroup } from "react-aria-components";

import { FieldContext, useFieldToggleControl, useFieldValidatedControl } from "../../FieldContext.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import { BoxAndText } from "./BoxAndText.tsx";
import { checkboxBoxCva, selectionGroupCva, selectionLabelCva } from "./selection.styles.ts";

type CheckboxProps = {
	/** 안의 `<input>` 의 id. 밖에 둔 `<label htmlFor>` 와 잇는다. */
	id?: string;

	/** 일부만 켜짐 */
	isIndeterminate?: boolean;
	children?: ReactNode;
	className?: string;
	isSelected?: boolean;
	defaultSelected?: boolean;
	onChange?: (isSelected: boolean) => void;
	isDisabled?: boolean;
	isInvalid?: boolean;
	value?: string;
	name?: string;

	/**
	 * RAC 슬롯. 컬렉션 컴포넌트가 `CheckboxContext` 의 슬롯으로 선택 상태·핸들러를 내려보내는
	 * 자리에 꽂을 때 쓴다 — `Table` 의 `slot="selection"`(헤더 전체선택·행 선택), `Tree` 행의
	 * `slot="selection"` 등. `AriaCheckbox` 가 `useContextProps` 로 소비하며, 컨텍스트 값은
	 * `mergeProps` 로 병합되어 우리 쪽 `undefined` 는 덮지 않는다. `null` 은 기본 슬롯 opt-out.
	 */
	slot?: string | null;
};

const Checkbox = ({ children, className, ...rest }: CheckboxProps) => {
	const textId = useId();
	// `Field` 나 설정 줄 안이면 라벨, 설명, 오류, 막힘을 받는다. 묶음과 표는 안쪽에 필드가 없다고 알린다.
	const control = useFieldToggleControl(rest, hasContent(children) ? textId : undefined, true);

	return (
		<AriaCheckbox {...control} className={twMerge(selectionLabelCva(), className)}>
			<BoxAndText box={checkboxBoxCva()} textId={textId}>
				{children}
			</BoxAndText>
		</AriaCheckbox>
	);
};

type CheckboxGroupProps = {
	orientation?: "vertical" | "horizontal";
	value?: string[];
	defaultValue?: string[];
	onChange?: (value: string[]) => void;
	name?: string;
	isDisabled?: boolean;
	isInvalid?: boolean;
	isRequired?: boolean;
	/** `Field` 없이 쓸 때의 이름 */
	"aria-label"?: string;
	"aria-labelledby"?: string;
	className?: string;
	children: ReactNode;
};

// 라벨·설명·에러는 Field가 제공한다. Field 없이 단독으로 사용하면 레이블 없는 그룹이 된다.
const CheckboxGroup = ({ orientation = "vertical", className, children, ...rest }: CheckboxGroupProps) => {
	const control = useFieldValidatedControl(rest);

	return (
		<AriaCheckboxGroup {...control} className={twMerge(selectionGroupCva({ orientation }), className)}>
			{/* 라벨과 id 는 묶음의 것이다. 항목까지 내려가면 같은 id 가 여럿 생긴다. */}
			<FieldContext value={null}>{children}</FieldContext>
		</AriaCheckboxGroup>
	);
};

export { Checkbox, CheckboxGroup };

export type { CheckboxGroupProps, CheckboxProps };
