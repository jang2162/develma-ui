import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { costlySelectors, selectorsOf } from "../../../scripts/css-cost.mjs";
import uiCss from "../../styles/ui.css?inline";

/**
 * 부품의 CSS 에 앱 전체를 느리게 하는 선택자가 없는가. 시간을 재면 기계마다 흔들려서 선택자의 모양을 본다.
 *
 * 0.10.0 까지 단추 묶음의 규칙 둘(Chromium)과 줄 사이의 선, 타임라인의 규칙 다섯(WebKit)이 그랬다. 툴팁이나 창이 뜰 때마다 요소 1만 3천 개 화면에서
 * 13~50ms 가 더 들었다. 부품을 안 쓰는 화면도 그랬다. 잰 값은 `scripts/css-cost.mjs` 에 있다. `pnpm build` 도 같은 검사를 한다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
	render: () => <p>컴파일된 CSS 의 선택자를 읽는다. 그릴 것이 없다.</p>,
};

export default meta;

type Story = StoryObj;

export const NothingCostly: Story = {
	play: async () => {
		const selectors = selectorsOf(uiCss);
		expect(selectors.length).toBeGreaterThan(500);
		expect(costlySelectors(selectors)).toEqual([]);
	},
};

const COSTLY = [
	".x > :not(:last-child) > *",
	".x > :not(:first-child):not(template:first-child + *) > *",
	".x:has(:focus-visible) > *",
	".x > li + li > *",
	".x :nth-child(2) span",
	":where(.x > :not(:last-child))",
	":where(.x > *):not(:last-child)",
	":where(:not(:last-child)):where(.x > *)",
	":is(:where(.x):last-child .y)",
	"div:last-child .y",
	"[id]:last-child .y",
	":nth-last-child(2) .y",
	"div:not(:last-child) > main .y",
	"body:has(> div:last-child) .y",
	":not(.x > :last-child)",
	':where(input):where([class^="x"], [class*=" x"])::placeholder',
	// 처음에는 괜찮다가, 창 위에 창을 띄우거나 명령 창을 한 번 열면 WebKit 에서 비싸진다.
	".x > :not(:last-child)",
	".x > :last-child",
	".x > :nth-last-child(1)",
	".x > :only-child",
	".x > div:not(:last-child)",
	".x > [class]:not(:last-child)",
	":where(.x) > :where(:not(:last-child))",
	".x > :not(:first-child)",
	".x > :first-child",
	".x > div:first-child:has(> button)",
	".x > :not(:first-child):not(template:first-child + *)",
	// 목록에 하나만 섞여 있어도 걸린다.
	".y, .x > :first-child *",
];

const CHEAP = [
	"*",
	".x > *",
	".x > * > *",
	".x > :nth-last-child(n+2)",
	".x > :nth-last-child(n + 2)",
	".x > :nth-child(n+2)",
	".x > :not(:nth-child(n+2))",
	".x > :nth-child(n + 2 of :not(template))",
	".x > .y:not(:last-child)",
	".x > .y:not(:first-child)",
	".x > li:not(:last-child)",
	".x > li + li",
	".x > li + li::before",
	".x > :has(:focus-visible)",
	".x:has(input:focus)",
	":where(.x) > :where(:nth-last-child(n + 2))",
	"tr:last-child > .x",
	"li:last-child > * > .x",
	".x:last-child > .y",
	":where(input)::placeholder",
	".x::placeholder",
	":is(.x .y):focus",
	// 클래스 이름 안의 글자는 가상 클래스가 아니다.
	".ui\\:\\[\\&\\>\\*\\:not\\(\\:last-child\\)\\]\\:p-0 > *",
];

export const TellsThemApart: Story = {
	play: async () => {
		expect(costlySelectors(COSTLY)).toEqual(COSTLY);
		expect(costlySelectors(CHEAP)).toEqual([]);
	},
};
