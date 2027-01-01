import type { ReactNode } from "react";

/** 일이 실패했을 때 보일 글. 앱이 정한 것, 던진 `Error` 의 글, 기본값의 차례다. */
const describeError = (
	error: unknown,
	message: ReactNode | ((error: unknown) => ReactNode),
	fallback: string,
): ReactNode => {
	if (typeof message === "function") return message(error);
	return message ?? ((error instanceof Error && error.message) || fallback);
};

export { describeError };
