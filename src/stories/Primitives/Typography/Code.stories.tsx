import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Code } from "../../../primitives/typography/Code.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Code> = {
	component: Code,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "color", "children"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		color: {
			control: "select",
			options: ["default", "muted", "strong", "inherit", "primary", "danger", "warn", "success", "info"],
		},
		children: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Code>;

export const Playground: Story = {
	args: { children: "pnpm install" },
};

/**
 * `<code>` 요소·인라인 성질·등폭 글꼴을 실측한다.
 *
 * 컨테이너가 **블록 `<div>`** 인 것은 가드의 일부다 — flex/grid 컨테이너는 자식을
 * blockify 해서 `display === "inline"` 단언을 장식으로 만든다.
 *
 * **등폭 글꼴은 `getComputedStyle` 만으로 못 지킨다.** Tailwind v4 preflight 가
 * `code, kbd, samp, pre { font-family: --theme(--default-mono-font-family, …) }` 를
 * 이미 깔아 두므로, `codeCva` 에서 `font-mono` 를 지워도 계산값은 그대로다(변이 시험이
 * 무증상 통과로 이걸 드러냈다). 그래서 두 조각으로 나눠 잰다 — ① 결과(등폭으로 그려진다)
 * ② 컴포넌트가 명시 클래스를 방출한다(preflight 를 끈 소비자를 위한 이중 방어).
 */
export const Semantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Code data-testid="code">npm run build</Code>
			{/* 등폭 스택은 토큰 문자열을 하드코딩하지 않고 참조 스와치와 대조한다. */}
			<span className="font-mono" data-testid="mono-swatch">
				swatch
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const code = canvas.getByTestId("code");
		const swatch = canvas.getByTestId("mono-swatch");

		await expect(code.tagName).toBe("CODE");
		await expect(getComputedStyle(code).display).toBe("inline");

		const fontFamily = getComputedStyle(code).fontFamily;
		await expect(fontFamily).toBe(getComputedStyle(swatch).fontFamily);
		await expect(fontFamily).toContain("monospace");
		await expect(code).toHaveClass("ui:font-mono");
	},
};

/** 크기 축 2단 — 역할 토큰 `text-base`(14) 와 `text-sub`(12) 을 그대로 노출한다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<Code size="md" data-testid="size-md">
				md — code 14
			</Code>
			<Code size="sm" data-testid="size-sm">
				sm — caption 12
			</Code>
			<Code data-testid="size-default">생략 = md</Code>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "size-md", fontSize: "14px", lineHeight: "21px" },
			{ id: "size-sm", fontSize: "12px", lineHeight: "18px" },
			{ id: "size-default", fontSize: "14px", lineHeight: "21px" },
		];

		for (const { id, fontSize, lineHeight } of expected) {
			const style = getComputedStyle(canvas.getByTestId(id));
			await expect(style.fontSize).toBe(fontSize);
			await expect(style.lineHeight).toBe(lineHeight);
		}
	},
};

/**
 * 색 축은 `Text` 의 매핑을 **그대로 재사용**한다(새 매핑 0).
 *
 * 그래서 전수 대조는 `Text` `Colors` 가 이미 담당하고, 여기서는 재사용이 실제로 이뤄졌는지를
 * 대표값 3개로 잰다 — 기본색(자기 것)·의미색 하나·상속 opt-out.
 */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<Code data-testid="c-default">default</Code>
			<Code color="danger" data-testid="c-danger">
				danger
			</Code>

			{/* inherit 은 부모가 정한 색을 그대로 받는다 — 부모 실측색과 3중 대조한다. */}
			<p className="text-success-text" data-testid="c-parent">
				부모(success) 안의{" "}
				<Code color="inherit" data-testid="c-inherit">
					inherit
				</Code>
			</p>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(getComputedStyle(canvas.getByTestId("c-default")).color).toBe(uiColor("fg"));
		await expect(getComputedStyle(canvas.getByTestId("c-danger")).color).toBe(uiColor("danger-text"));

		const parent = getComputedStyle(canvas.getByTestId("c-parent")).color;
		const inherited = getComputedStyle(canvas.getByTestId("c-inherit")).color;
		await expect(parent).toBe(uiColor("success-text"));
		await expect(inherited).toBe(uiColor("success-text"));
		await expect(inherited).toBe(parent);
	},
};

/**
 * 블록 변형을 만들지 않은 근거(D7)의 **탈출구 가드**.
 *
 * `<code>` 는 `white-space` 를 `<pre>` 에서 상속하므로 감싸기만 하면 블록 코드가 된다.
 * 이 컴포넌트가 `whitespace-*` 를 방출하면 그 탈출구가 조용히 막힌다.
 */
export const InPre: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<pre>
			<Code data-testid="code">{"const a = 1;\nconst b = 2;"}</Code>
		</pre>
	),

	play: async ({ canvasElement }) => {
		const code = within(canvasElement).getByTestId("code");

		await expect(getComputedStyle(code).whiteSpace).toBe("pre");
	},
};

/** 호출자 `className` 이 기본 축을 이기되 등폭 글꼴은 유실되지 않는다 + rest 는 DOM 에 닿는다. */
export const ClassNameMergeAndRestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Code id="cmd" aria-describedby="hint" className="text-title bg-transparent font-normal" data-testid="code">
				overridden
			</Code>
			<span id="hint">설명</span>
			<span className="font-mono" data-testid="mono-swatch">
				swatch
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const code = canvas.getByTestId("code");
		const style = getComputedStyle(code);

		await expect(style.fontSize).toBe("16px");
		await expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");

		// 반대 방향 — base 의 등폭 글꼴은 살아 있다(계산값 + 명시 클래스 둘 다).
		await expect(style.fontFamily).toBe(getComputedStyle(canvas.getByTestId("mono-swatch")).fontFamily);
		await expect(code).toHaveClass("ui:font-mono");

		await expect(code.getAttribute("id")).toBe("cmd");
		await expect(code.getAttribute("aria-describedby")).toBe("hint");
		await expect(code.getAttribute("data-testid")).toBe("code");
	},
};
