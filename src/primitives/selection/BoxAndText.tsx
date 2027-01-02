import { type ReactNode, useLayoutEffect, useRef } from "react";

import { hasContent } from "../../utils.ts";
import { watchLines } from "./many-lines.ts";
import { FIRST_LINE } from "./selection.styles.ts";

type BoxAndTextProps = {
	/** 상자의 클래스 */
	box: string;

	/** 글의 id. 이름으로 잇는다. */
	textId?: string;

	children?: ReactNode;
};

/** 체크박스, 라디오, 스위치의 상자와 그 글. 표와 트리처럼 글이 없으면 상자뿐이다. */
const BoxAndText = ({ box, textId, children }: BoxAndTextProps) => {
	const text = useRef<HTMLSpanElement>(null);
	const hasText = hasContent(children);
	useLayoutEffect(() => (hasText ? watchLines(text.current!) : undefined), [hasText]);

	return hasText ? (
		<>
			<span data-ui-first-line="" className={FIRST_LINE}>
				<span className={box} />
			</span>
			<span ref={text} id={textId}>
				{children}
			</span>
		</>
	) : (
		<span className={box} />
	);
};

export { BoxAndText };
