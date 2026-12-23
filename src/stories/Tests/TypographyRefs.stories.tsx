import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef } from "react";
import { expect } from "storybook/test";

import { Code } from "../../primitives/typography/Code.tsx";
import { CodeBlock } from "../../primitives/typography/CodeBlock.tsx";
import { Heading } from "../../primitives/typography/Heading.tsx";
import { Kbd } from "../../primitives/typography/Kbd.tsx";
import { Link } from "../../primitives/typography/Link.tsx";
import { Text } from "../../primitives/typography/Text.tsx";

/** 글자 부품의 `ref` 는 그린 요소다. 화면을 바꾼 뒤 제목으로 포커스를 옮길 때 쓴다. 타입이 없으면 여기서 컴파일이 멈춘다. */
const meta = {} satisfies Meta;
export default meta;

const refs = {
	H2: createRef<HTMLHeadingElement>(),
	P: createRef<HTMLParagraphElement>(),
	CODE: createRef<HTMLElement>(),
	PRE: createRef<HTMLPreElement>(),
	KBD: createRef<HTMLElement>(),
	A: createRef<HTMLAnchorElement>(),
};
const group = createRef<HTMLElement>();

export const ReachTheElement: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Heading ref={refs.H2} level={2} tabIndex={-1}>
				제목
			</Heading>
			<Text ref={refs.P} as="p" tabIndex={-1}>
				본문
			</Text>
			<Code ref={refs.CODE} tabIndex={-1}>
				코드
			</Code>
			<CodeBlock ref={refs.PRE} tabIndex={-1}>
				여러 줄
			</CodeBlock>
			<Kbd ref={refs.KBD} tabIndex={-1}>
				K
			</Kbd>
			<Kbd ref={group} keys={["Ctrl", "K"]} />
			<Link ref={refs.A} href="#link">
				링크
			</Link>
		</>
	),
	play: async () => {
		for (const [tag, { current }] of Object.entries(refs)) {
			current?.focus();
			await expect(document.activeElement, tag).toBe(current);
			await expect(current?.tagName).toBe(tag);
		}
		// 조합이면 키 하나가 아니라 바깥 묶음이다.
		await expect(group.current).toHaveTextContent("Ctrl+K");
	},
};
