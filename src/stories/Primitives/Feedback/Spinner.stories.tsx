import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { Spinner } from "../../../primitives/Spinner.tsx";

const meta: Meta<typeof Spinner> = {
	component: Spinner,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "color", "label", "decorative"] },
	},

	argTypes: {
		size: { control: "select", options: ["xs", "sm", "md", "lg", "xl"] },
		color: { control: "select", options: ["current", ...Object.values(SEMANTIC_COLOR_MAP)] },
		label: { control: "text" },
		decorative: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Spinner>;

export const Playground: Story = {
	args: {},

	render: (args) => <Spinner {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("status")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — 두 맥락의 접근성 계약이 정반대다.
 *
 * 독립 인디케이터는 role="status" + 접근명이 필요하고, 버튼 안 장식은
 * aria-hidden 이어야 한다(부모가 이미 aria-busy 와 접근명을 갖는다).
 * 하나로 합치면 버튼 로딩 때마다 중복 발화한다.
 */
export const AccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4">
			<span data-testcase="default">
				<Spinner />
			</span>
			<span data-testcase="custom">
				<Spinner label="저장 중" />
			</span>
			<span data-testcase="decorative">
				<Spinner decorative />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 기본 — role="status" 와 한국어 기본 접근명
		const statuses = canvas.getAllByRole("status");
		await expect(statuses).toHaveLength(2);
		await expect(statuses[0]).toHaveAccessibleName("불러오는 중");
		await expect(statuses[1]).toHaveAccessibleName("저장 중");

		// 장식 — role 이 없고 aria-hidden 이다
		const decorative = canvasElement.querySelector<HTMLElement>('[data-testcase="decorative"] > span');
		await expect(decorative).not.toBeNull();
		await expect(decorative).toHaveAttribute("aria-hidden", "true");
		await expect(decorative).not.toHaveAttribute("role");
	},
};

/**
 * 회귀 가드 — 애니메이션 출처.
 *
 * 이것이 핵심 가드다. Tailwind 기본 `animate-spin` 은 우리
 * reduced-motion 블록 밖이라 미디어쿼리를 무시한다. 클래스 이름만 보면
 * `animate-spin` 과 `animate-spinner` 둘 다 "붙어 있다" 로 통과하므로,
 * 반드시 computed animation-name 으로 확인한다.
 */
export const AnimationToken: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Spinner />,

	play: async ({ canvasElement }) => {
		const glyph = canvasElement.querySelector<HTMLElement>('[role="status"] [data-icon]');
		await expect(glyph).not.toBeNull();

		const animationName = getComputedStyle(glyph as HTMLElement).animationName;
		await expect(animationName, "우리 토큰이 아니라 Tailwind 기본 animate-spin 을 쓰고 있습니다.").toBe("ui-rotate");
	},
};

/**
 * 회귀 가드 — size 가 실제 geometry 에 반영된다.
 * 클래스 단언은 토큰이 해석되는지 증명하지 못한다.
 */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			{(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
				<Spinner key={size} size={size} label={size} />
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const heights = (["xs", "sm", "md", "lg", "xl"] as const).map((size) => {
			const glyph = canvas.getByRole("status", { name: size }).querySelector("[data-icon]");
			return (glyph as HTMLElement).getBoundingClientRect().height;
		});

		// 단조 증가여야 한다 — 하나라도 같으면 size 가 반영되지 않은 것이다
		for (let i = 1; i < heights.length; i++) {
			await expect(heights[i], `size 램프가 단조 증가하지 않습니다: ${heights.join(", ")}`).toBeGreaterThan(
				heights[i - 1],
			);
		}
	},
};

/**
 * 회귀 가드 — 기본 색은 부모에서 상속(currentColor)된다.
 *
 * Spinner 는 버튼 안·텍스트 옆에서 가장 많이 쓰이고 거기서 필요한 것은 상속이다.
 * `Select`/`MenuItem` 의 "default"(on-surface-body 고정)와는 다른 개념이라
 * 이름도 "current" 로 갈랐다.
 */
export const ColorInherit: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="text-success-text flex gap-4">
			<Spinner label="상속" />
			<Spinner label="지정" color="danger" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const parentColor = getComputedStyle(canvasElement.querySelector("div") as HTMLElement).color;
		const inherited = getComputedStyle(canvas.getByRole("status", { name: "상속" })).color;
		const explicit = getComputedStyle(canvas.getByRole("status", { name: "지정" })).color;

		await expect(inherited, "기본 색이 부모를 상속하지 않습니다.").toBe(parentColor);
		await expect(explicit, "color prop 이 반영되지 않습니다.").not.toBe(parentColor);
	},
};
