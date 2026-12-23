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
 * 혼자 놓인 체크박스와 스위치 용. 제 글이 있으면 그 글이 이름이다 — 「약관」 필드 안의 「동의합니다」가 「약관」으로
 * 읽히면 무엇에 동의하는지 사라진다. 설명, 오류, 막힘은 그대로 받는다.
 *
 * 필드의 `<label for>` 도 이름에 섞이므로 제 글의 id 를 `aria-labelledby` 로 못박는다.
 */
export const useFieldToggleControl = <T extends object>(props: T, ownTextId: string | undefined) => {
	const ctx = useContext(FieldContext);
	const merged = useFieldGroupControl(props);
	// `slot` 이 있으면 표나 트리의 것이다. 그 부품이 이름과 상태를 준다.
	if ("slot" in props && props.slot) return props as typeof merged;
	return ownTextId !== undefined && ctx?.labelId && merged["aria-labelledby"] === ctx.labelId
		? { ...merged, "aria-labelledby": ownTextId }
		: merged;
};

/** `aria-invalid` 의 값이 오류를 뜻하는가. `"false"` 는 오류가 아니다. */
export const isAriaInvalid = (value: unknown): boolean =>
	value !== undefined && value !== null && value !== false && value !== "false" && value !== "";
