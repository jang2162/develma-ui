import { useEffect, useRef, useState } from "react";

/** 「복사됨」이 남는 시간(ms) */
const COPIED_MS = 2000;

type CopyState = "idle" | "copied" | "failed";

/** 복사하고, 성공하면 `duration` 동안 `copied` 로 둔다. `Infinity` 면 `reset` 할 때까지 둔다. `CopyField` 와 `CopyButton` 이 함께 쓴다. */
const useCopy = (duration = COPIED_MS) => {
	const [state, setState] = useState<CopyState>("idle");
	const [times, setTimes] = useState(0);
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
		setTimes((count) => count + 1);
		// `setTimeout` 은 `Infinity` 를 0 으로 읽는다.
		if (Number.isFinite(duration)) timer.current = setTimeout(() => setState("idle"), duration);
		return true;
	};

	/** 낭독기가 읽을 글. 같은 글이면 다시 복사해도 읽지 않으므로 번갈아 보이지 않는 칸을 붙인다. */
	const announce = (label: string) => (times % 2 === 0 ? `${label}\u00A0` : label);

	return { state, copy, announce, reset: () => setState("idle") };
};

export { useCopy };
export type { CopyState };
