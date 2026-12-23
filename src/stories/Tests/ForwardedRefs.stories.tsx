import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef } from "react";
import { expect } from "storybook/test";

import { CardMedia } from "../../primitives/card/Card.tsx";
import { AspectRatio } from "../../primitives/layout/AspectRatio.tsx";
import { Skeleton } from "../../primitives/Skeleton.tsx";

/** 안에서 `ref` 를 쓰는 부품이 앱이 준 `ref` 를 덮지 않는다. */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

const refs = { skeleton: createRef<HTMLElement>(), ratio: createRef<HTMLElement>(), media: createRef<HTMLElement>() };
// 타입에는 없다. 그래도 넘기던 앱이 있다.
const pass = (ref: React.RefObject<HTMLElement | null>) => ({ ref }) as object;

export const KeepsAppRef: StoryObj = {
	render: () => (
		<>
			<Skeleton {...pass(refs.skeleton)} />
			<AspectRatio ratio="1 / 1" {...pass(refs.ratio)}>
				비율
			</AspectRatio>
			<CardMedia src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="" {...pass(refs.media)} />
		</>
	),
	play: async () => {
		for (const [name, { current }] of Object.entries(refs)) await expect(current, name).toBeInstanceOf(HTMLElement);
	},
};
