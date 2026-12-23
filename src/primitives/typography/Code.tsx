import type { HTMLAttributes, ReactNode, Ref } from "react";

import { twMerge } from "../../tw.ts";
import { codeCva, type MONO_SIZE, type TEXT_COLOR } from "./typography.styles.ts";

type CodeProps = {
	/** 안의 `<code>` */
	ref?: Ref<HTMLElement>;

	/** 크기 — `md`=`text-code`(14) · `sm`=`text-caption`(12). */
	size?: MONO_SIZE;

	/** 글자색 — `Text` 와 같은 축(`default`·`muted`·`strong`·`inherit`·semantic 6색). */
	color?: TEXT_COLOR;

	/** className */
	className?: string;

	/** children */
	children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children" | "color">;

/**
 * 인라인 코드 primitive — 항상 `<code>` 다.
 *
 * **`as` 다형이 없다.** `<code>` 는 요소가 곧 의미라서 다형을 열면 "시맨틱 없는 코드"를
 * 만드는 길이 생긴다. `Text` 가 다형인 이유(`<span>`/`<p>`/`<strong>` 이 전부 "본문"이다)가
 * 여기엔 없다.
 *
 * **여러 줄은 `CodeBlock` 이다.** `<code>` 는 `white-space` 를 `<pre>` 에서 상속하므로
 * `<pre><Code>…</Code></pre>` 도 그대로 동작한다(회귀 가드: `InPre`).
 *
 * 배경·패딩·라운드는 고정이다 — 코드 칩은 "중립 표면 위의 글자색 변형" 한 가지 해석만
 * 갖는다. 색 표면(`Alert`·`Toast`) 안에서는 `color="inherit"`.
 */
const Code = ({ size = "md", color = "default", className, children, ...rest }: CodeProps) => {
	return (
		// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
		<code {...rest} className={twMerge(codeCva({ size, color }), className)}>
			{children}
		</code>
	);
};

export { Code };

export type { CodeProps };
