import { type FormEvent, type FormHTMLAttributes, type ReactNode, useState } from "react";
import { Form as AriaForm } from "react-aria-components";

import { FormSubmitContext } from "./FormSubmitContext.ts";

/** FormData 기반 평면 값 객체(단일 값 기준). */
type FormValues = Record<string, FormDataEntryValue>;

type FormProps = {
	/** 검증 통과 시에만 호출. values 는 FormData 기반 평면 객체. preventDefault 는 이미 처리됨. */
	onSubmit?: (values: FormValues, event: FormEvent<HTMLFormElement>) => void;

	/** 서버 검증 에러. name → 메시지. FormValidationContext 로 전달돼 name 기준 Field 에 자동 표시. */
	validationErrors?: Record<string, string | string[]>;

	/**
	 * 검증 동작. v1 은 "native" 전용(브라우저 제약 + 제출 차단 + 첫 무효 필드 포커스).
	 * "aria" 모드(제출 미차단, aria 로만 표시)는 자동 배선 브리지가 `invalid` 이벤트에 의존해
	 * 아직 반쪽이라 지원하지 않는다 — 후속. 그래서 유니온을 "native" 로 좁혀 footgun 을 막는다.
	 */
	validationBehavior?: "native";

	/** 폼 리셋 핸들러 */
	onReset?: (event: FormEvent<HTMLFormElement>) => void;

	/** 루트 className */
	className?: string;

	children: ReactNode;

	// 이름이 없는 폼은 낭독기의 폼 목록에 나오지 않는다. 한 화면에 폼이 둘 이상이면 이름을 준다. `data-*` 도 `<form>` 에 붙는다.
} & Pick<FormHTMLAttributes<HTMLFormElement>, "id" | "aria-label" | "aria-labelledby">;

const Form = ({
	onSubmit,
	validationErrors,
	validationBehavior = "native",
	onReset,
	className,
	children,
	...rest
}: FormProps) => {
	// 제출 시도(클라이언트 검증 통과분)마다 증가 — 서버 에러 재제출 재표시 신호. 리렌더엔 안 바뀐다.
	const [submitGeneration, setSubmitGeneration] = useState(0);

	return (
		<AriaForm
			{...rest}
			validationErrors={validationErrors}
			validationBehavior={validationBehavior}
			className={className}
			onReset={onReset}
			onSubmit={(event) => {
				// 여기까지 온 제출은 (native 모드에서) 브라우저 제약검증을 통과한 것이다.
				event.preventDefault();
				// 서버가 동일 메시지를 다시 반환해도 재표시되도록 generation 을 동기 증가시킨다.
				setSubmitGeneration((generation) => generation + 1);
				const values = Object.fromEntries(new FormData(event.currentTarget));
				onSubmit?.(values, event);
			}}
		>
			<FormSubmitContext value={submitGeneration}>{children}</FormSubmitContext>
		</AriaForm>
	);
};

export { Form };

export type { FormProps, FormValues };
