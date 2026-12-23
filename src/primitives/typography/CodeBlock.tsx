import type { HTMLAttributes, ReactNode, Ref } from "react";

import { twMerge } from "../../tw.ts";
import { codeBlockCva } from "./typography.styles.ts";

type CodeBlockProps = {
	/** 안의 `<pre>` */
	ref?: Ref<HTMLPreElement>;

	/** `plain` 은 표 칸이나 알림 안에 넣는 작은 글이다. 상자가 없고 긴 줄을 꺾으며 글자색은 둘레를 따른다. */
	variant?: "box" | "plain";

	className?: string;

	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLPreElement>, "className" | "children">;

/** 여러 줄 코드나 로그. 줄바꿈과 빈칸을 그대로 보인다. 복사 단추가 필요하면 `CopyField` 를 쓴다. */
const CodeBlock = ({ variant = "box", className, children, ...rest }: CodeBlockProps) => (
	<pre {...rest} className={twMerge(codeBlockCva({ variant }), className)}>
		{children}
	</pre>
);

export { CodeBlock };

export type { CodeBlockProps };
