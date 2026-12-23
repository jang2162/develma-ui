import { createContext, useContext } from "react";

/** Field 가 하위 입력요소에 내려주는 형식 중립 원시값. input/selection 소비 훅이 각자 형식으로 변환한다. */
export type FieldControlProps = {
	id?: string;
	labelId?: string;
	describedById?: string;
	isInvalid?: boolean;
	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;

	/** `isInvalid` 를 `Field` 가 스스로 찾았는가(컨트롤의 입력이나 서버의 답). 스스로 검사하는 부품에는 되돌려주지 않는다. */
	isDerived?: boolean;

	/** 값이 바뀌었다. 보이던 오류를 다시 잰다. `input` 이벤트를 내지 않는 부품이 부른다. */
	onEdited?: () => void;
};

export const FieldContext = createContext<FieldControlProps | null>(null);

/** HTML input 용: 원시값을 native/aria 속성으로 변환해 병합한다. props 가 우선, 없으면 context 값. */
export const useFieldControl = <T extends object>(props: T) => {
	const ctx = useContext(FieldContext);

	const fromCtx = ctx
		? {
				id: ctx.id,
				"aria-labelledby": ctx.labelId,
				"aria-describedby": ctx.describedById,
				"aria-invalid": ctx.isInvalid || undefined,
				required: ctx.isRequired || undefined,
				disabled: ctx.isDisabled || undefined,
				readOnly: ctx.isReadOnly || undefined,
			}
		: {};

	const p = props as Record<string, unknown>;
	const merged: Record<string, unknown> = { ...fromCtx };
	for (const key of Object.keys(p)) {
		if (p[key] !== undefined) merged[key] = p[key];
	}

	return merged as T & typeof fromCtx;
};

type FieldGroupProps = {
	id?: string;
	"aria-labelledby"?: string;
	"aria-describedby"?: string;
	isInvalid?: boolean;
	isDisabled?: boolean;
	isReadOnly?: boolean;
	isRequired?: boolean;
};

/** RAC group 용: 원시값을 RAC props 로 변환해 병합한다. props 가 우선, 없으면 context 값. */
export const useFieldGroupControl = <T extends object>(props: T) => {
	const ctx = useContext(FieldContext);

	const fromCtx = ctx
		? {
				id: ctx.id,
				"aria-labelledby": ctx.labelId,
				"aria-describedby": ctx.describedById,
				isInvalid: ctx.isInvalid,
				isDisabled: ctx.isDisabled,
				isReadOnly: ctx.isReadOnly,
				isRequired: ctx.isRequired,
			}
		: {};

	const p = props as Record<string, unknown>;
	const merged: Record<string, unknown> = { ...fromCtx };
	for (const key of Object.keys(p)) {
		if (p[key] !== undefined) merged[key] = p[key];
	}

	// react-aria 는 aria-label 과 aria-labelledby 가 함께 오면 aria-label 을 이름 계산에
	// 넣으려고 요소 자신의 id 를 aria-labelledby 에 자기참조로 덧붙인다. textbox 의
	// 자기참조는 접근명 계산에서 "자신의 값"으로 해석되므로 Field 라벨 앞에 입력값이
	// 섞여버린다("1 수량"). Field 가 라벨을 제공하고 그것이 최종 aria-labelledby 로
	// 남았다면 입력 자체의 aria-label 은 떨어뜨린다 — aria-labelledby 가 이기는 것이
	// 접근명 계산 규칙이기도 하다.
	if (ctx?.labelId && merged["aria-labelledby"] === ctx.labelId) delete merged["aria-label"];

	return merged as T & typeof fromCtx;
};

/**
 * react-aria 가 폼 검사까지 맡는 부품 용(`Select`, `RadioGroup`, `DatePicker` …).
 *
 * `Field` 가 찾은 오류를 `isInvalid` 로 되돌려주면 react-aria 가 폼까지 막는다.
 * - 컨트롤의 입력에서 읽은 오류: react-aria 가 `Invalid value.` 로 다시 적고 `Field` 가 그것을 또 읽어, 값을 채워도 영영 막힌다.
 * - 서버의 답: 고칠 곳이 다른 칸이어도 이 칸을 건드릴 때까지 다시 보낼 수 없다.
 *
 * 그래서 둘 다 빼고 준다. 빨간 테두리는 앞의 것은 react-aria 가 같은 검사로 달고, 뒤의 것은 `Field` 의 `data-ui-answered` 가 단다. 잠금:
 * `Tests/FieldRecovery`, `Tests/FieldTyping`.
 */
export const useFieldValidatedControl = <T extends object>(
	props: T,
	changeProp: "onChange" | "onSelectionChange" = "onChange",
) => {
	const ctx = useContext(FieldContext);
	const merged = useFieldGroupControl(props) as Record<string, unknown>;
	// `slot` 이 있으면 표나 트리의 것이다. 그 부품이 값과 상태를 준다.
	if (ctx === null || ("slot" in props && props.slot)) return merged as T & FieldGroupProps;

	const own = props as Record<string, unknown>;
	if (ctx.isDerived && own["isInvalid"] === undefined) delete merged["isInvalid"];
	if (ctx.onEdited) {
		merged[changeProp] = (...args: unknown[]) => {
			(own[changeProp] as ((...values: unknown[]) => void) | undefined)?.(...args);
			ctx.onEdited?.();
		};
	}
	return merged as T & FieldGroupProps;
};

/**
 * 혼자 놓인 체크박스와 스위치 용. 제 글이 있으면 그 글이 이름이다 — 「약관」 필드 안의 「동의합니다」가 「약관」으로
 * 읽히면 무엇에 동의하는지 사라진다. 설명, 오류, 막힘은 그대로 받는다.
 *
 * 필드의 `<label for>` 도 이름에 섞이므로 제 글의 id 를 `aria-labelledby` 로 못박는다.
 */
export const useFieldToggleControl = <T extends object>(
	props: T,
	ownTextId: string | undefined,
	/** react-aria 가 폼 검사까지 맡는가. 체크박스는 그렇고 스위치는 아니다. */
	isSelfValidated: boolean,
) => {
	const ctx = useContext(FieldContext);
	const validated = useFieldValidatedControl(props);
	const plain = useFieldGroupControl(props);
	// 스위치도 값이 바뀐 것은 알린다. 마우스로 누르면 `input` 이벤트가 나지 않는다.
	const { onChange } = validated as { onChange?: unknown };
	const merged = isSelfValidated ? validated : { ...plain, ...(onChange === undefined ? null : { onChange }) };
	// `slot` 이 있으면 표나 트리의 것이다. 그 부품이 이름과 상태를 준다.
	if ("slot" in props && props.slot) return props as typeof merged;
	return ownTextId !== undefined && ctx?.labelId && merged["aria-labelledby"] === ctx.labelId
		? { ...merged, "aria-labelledby": ownTextId }
		: merged;
};

/** `aria-invalid` 의 값이 오류를 뜻하는가. `"false"` 는 오류가 아니다. */
export const isAriaInvalid = (value: unknown): boolean =>
	value !== undefined && value !== null && value !== false && value !== "false" && value !== "";
