import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Kbd } from "../../../primitives/typography/Kbd.tsx";

const meta: Meta<typeof Kbd> = {
	component: Kbd,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "children"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		children: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Kbd>;

export const Playground: Story = {
	args: { children: "⌘" },
};

/**
 * `<kbd>` 요소·키캡 배치·등폭 글꼴을 실측한다.
 *
 * 컨테이너가 **블록 `<div>`** 인 것은 가드의 일부다 — 키캡은 `inline-flex` 라서 부모가
 * flex/grid 면 `flex` 로 계산되고, 그러면 이 단언이 컴포넌트와 무관하게 통과한다.
 *
 * 등폭 글꼴은 `Code` 와 같은 이유로 계산값만으로는 못 지킨다 — Tailwind preflight 가
 * `code, kbd, samp, pre` 에 이미 등폭 스택을 깔아 둔다. 결과와 명시 클래스를 함께 잰다.
 */
export const Semantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Kbd data-testid="kbd">⌘</Kbd>
			<span className="font-mono" data-testid="mono-swatch">
				swatch
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const kbd = canvas.getByTestId("kbd");

		await expect(kbd.tagName).toBe("KBD");
		await expect(getComputedStyle(kbd).display).toBe("inline-flex");
		await expect(getComputedStyle(kbd).fontFamily).toBe(getComputedStyle(canvas.getByTestId("mono-swatch")).fontFamily);
		await expect(kbd).toHaveClass("ui:font-mono");
	},
};

/** 크기 축 2단 — `Code` 와 같은 역할 토큰 2개를 공유한다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<Kbd size="md" data-testid="size-md">
				md
			</Kbd>
			<Kbd size="sm" data-testid="size-sm">
				sm
			</Kbd>
			<Kbd data-testid="size-default">생략</Kbd>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "size-md", fontSize: "14px" },
			{ id: "size-sm", fontSize: "12px" },
			{ id: "size-default", fontSize: "14px" },
		];

		for (const { id, fontSize } of expected) {
			await expect(getComputedStyle(canvas.getByTestId(id)).fontSize).toBe(fontSize);
		}
	},
};

/**
 * 조합은 HTML 표준 마크업(`<kbd><kbd>⌘</kbd>+<kbd>K</kbd></kbd>`)을 그대로 낸다.
 * **키가 1개면 감싸지 않는다** — 감싸면 키캡이 이중으로 그려진다.
 */
export const Combo: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<Kbd keys={["⌘", "K"]} data-testid="combo" />
			<Kbd keys={["K"]} data-testid="single" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const combo = canvas.getByTestId("combo");
		await expect(combo.tagName).toBe("KBD");

		const inner = Array.from(combo.querySelectorAll("kbd"));
		await expect(inner.length).toBe(2);
		await expect(inner.map((el) => el.textContent)).toEqual(["⌘", "K"]);

		// 구분자는 접근성 트리에서 지우지 않는다 — "Control plus N" 이 정확한 낭독이다.
		await expect(combo.textContent).toBe("⌘+K");

		// 1키는 중첩하지 않는다.
		const single = canvas.getByTestId("single");
		await expect(single.tagName).toBe("KBD");
		await expect(single.querySelectorAll("kbd").length).toBe(0);
		await expect(single.textContent).toBe("K");
	},
};

/** 구분자는 교체 가능하다 — mac 표기(`⌘K`)처럼 붙여 쓰는 관례도 있다. */
export const Separator: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<Kbd keys={["⌘", "K"]} separator="·" data-testid="dot" />
			<Kbd keys={["⌘", "K"]} separator="" data-testid="empty" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByTestId("dot").textContent).toBe("⌘·K");
		await expect(canvas.getByTestId("empty").textContent).toBe("⌘K");
	},
};

/** 호출자 `className` 이 기본 축을 이기되 등폭 글꼴은 유실되지 않는다 + rest 는 DOM 에 닿는다. */
export const ClassNameMergeAndRestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Kbd id="single-key" aria-label="커맨드 키" className="text-sub bg-transparent" data-testid="single">
				⌘
			</Kbd>
			<Kbd keys={["⌘", "K"]} id="combo-key" data-testid="combo" />
			<span className="font-mono" data-testid="mono-swatch">
				swatch
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const single = canvas.getByTestId("single");
		const style = getComputedStyle(single);

		await expect(style.fontSize).toBe("12px");
		await expect(style.backgroundColor).toBe("rgba(0, 0, 0, 0)");
		await expect(style.fontFamily).toBe(getComputedStyle(canvas.getByTestId("mono-swatch")).fontFamily);
		await expect(single).toHaveClass("ui:font-mono");

		await expect(single.getAttribute("id")).toBe("single-key");
		await expect(single.getAttribute("aria-label")).toBe("커맨드 키");

		// 조합형에서는 rest 가 바깥 <kbd> 로 간다.
		const combo = canvas.getByTestId("combo");
		await expect(combo.getAttribute("id")).toBe("combo-key");
		await expect(combo.getAttribute("data-testid")).toBe("combo");
	},
};
