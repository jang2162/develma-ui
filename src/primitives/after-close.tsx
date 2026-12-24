import { useEffect, useRef } from "react";

/** 닫힌 상자가 포커스를 되돌린 뒤. react-aria 는 다음 그림에서 되돌린다. */
const afterFocusReturn = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run));

/**
 * 상자 안에 두면 그 상자가 닫히는 움직임까지 끝나 화면에서 사라지고, 포커스가 돌아간 뒤에 부른다.
 *
 * `onOpenChange(false)` 에서 다른 곳에 포커스를 주거나 다음 창을 열면 닫히는 상자가 포커스를 되가져간다. 잠금: `Tests/AfterClose`.
 */
const AfterClose = ({ run }: { run: (() => void) | undefined }) => {
	const latest = useRef(run);
	useEffect(() => {
		latest.current = run;
	});

	// StrictMode 는 화면에 둔 채 정리하고 다시 붙인다. 그때 예약한 것은 버린다.
	const mounts = useRef(0);
	useEffect(() => {
		mounts.current += 1;
		const mine = mounts.current;
		return () =>
			void afterFocusReturn(() => {
				if (mounts.current === mine) latest.current?.();
			});
	}, []);

	return null;
};

export { AfterClose, afterFocusReturn };
