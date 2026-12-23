import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import uiCss from "../../styles/ui.css?raw";

/**
 * 컴파일이 부품 소스 전체를 훑는가. 폴더를 하나씩 적으면 새 폴더의 부품이 모양 없이 배포되고,
 * 저장소 안에서는 아무 증상이 없다.
 */
const meta = {
	parameters: { controls: { disable: true } },
	render: () => <p>ui.css 의 @source 를 읽는다 — 렌더할 것이 없다.</p>,
} satisfies Meta;
export default meta;

export const SourceCoversEveryLayer: StoryObj = {
	play: async () => {
		const sources = [...uiCss.matchAll(/^@source\s+(not\s+)?"([^"]+)"/gm)].map((m) => `${m[1] ? "not " : ""}${m[2]}`);
		await expect(sources).toEqual(["../**/*.{ts,tsx}", "not ../stories", "not ../css"]);
	},
};
