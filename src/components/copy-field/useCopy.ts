import { useEffect, useRef, useState } from "react";

const COPIED_MS = 2000;

type CopyState = "idle" | "copied" | "failed";

/** 복사하고, 성공하면 2초 동안 `copied` 로 둔다. `CopyField` 와 `CopyButton` 이 함께 쓴다. */
const useCopy = () => {
	const [state, setState] = useState<CopyState>("idle");
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => () => clearTimeout(timer.current), []);

	/** 성공했는지 돌려준다. */
	const copy = async (value: string): Promise<boolean> => {
		clearTimeout(timer.current);
		try {
			// `https` 가 아닌 주소에서는 `clipboard` 자체가 없다. 그때도 아래로 떨어진다.
			await navigator.clipboard.writeText(value);
		} catch {
			setState("failed");
			return false;
		}
		setState("copied");
		timer.current = setTimeout(() => setState("idle"), COPIED_MS);
		return true;
	};

	return { state, copy, reset: () => setState("idle") };
};

export { useCopy };
export type { CopyState };
