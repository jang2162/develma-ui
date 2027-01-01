import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Badge } from "../../../primitives/badge/Badge.tsx";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { TRANSPARENT, uiColor } from "../../test-utils/uiColor.ts";

const COLORS = ["default", "primary", "danger", "warn", "success", "info"] as const;

const meta: Meta<typeof Badge> = {
	component: Badge,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["color", "variant", "shape"] },
	},

	argTypes: {
		color: { control: "select", options: COLORS },
		variant: { control: "select", options: ["soft", "outline"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
	},
};

export default meta;

type Story = StoryObj<typeof Badge>;

/** 글은 말줄임하려고 한 겹 안에 있다. */
const badgeOf = (text: HTMLElement) => text.parentElement!;

export const Playground: Story = {
	args: { children: "배지" },

	render: (args) => <Badge {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("배지")).toBeInTheDocument();
	},
};

/** `soft` 는 옅은 바탕에 같은 색 글자, `outline` 은 테두리만. */
export const Variants: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			{(["soft", "outline"] as const).map((variant) => (
				<div key={variant} className="flex gap-2">
					{COLORS.map((color) => (
						<Badge key={color} color={color} variant={variant} data-testid={`${variant}-${color}`}>
							{color}
						</Badge>
					))}
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const EXPECTED = {
			default: { soft: "track", text: "fg", line: "control" },
			primary: { soft: "accent-soft", text: "accent-text", line: "accent-text" },
			danger: { soft: "danger-soft", text: "danger-text", line: "danger-text" },
			warn: { soft: "warn-soft", text: "warn-text", line: "warn-text" },
			success: { soft: "success-soft", text: "success-text", line: "success-text" },
			info: { soft: "info-soft", text: "info-text", line: "info-text" },
		};
		for (const color of COLORS) {
			const { soft, text, line } = EXPECTED[color];
			const softStyle = getComputedStyle(canvas.getByTestId(`soft-${color}`));
			await expect([softStyle.backgroundColor, softStyle.color], color).toEqual([uiColor(soft), uiColor(text)]);
			const outline = getComputedStyle(canvas.getByTestId(`outline-${color}`));
			await expect([outline.backgroundColor, outline.color, outline.borderTopColor], color).toEqual([
				TRANSPARENT,
				uiColor(text),
				uiColor(line),
			]);
		}
	},
};

/** 크기 3단계. 두 모양의 높이가 같다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<Badge>soft</Badge>
			<Badge variant="outline">outline</Badge>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		await expect(readDensities(canvasElement, (row) => boxOf(badgeOf(row.getByText("soft"))))).toEqual([
			"18px/12px/6px/3px",
			"20px/12px/8px/4px",
			"24px/14px/8px/6px",
		]);
		const heights = readDensities(
			canvasElement,
			(row) => badgeOf(row.getByText("outline")).getBoundingClientRect().height,
		);
		await expect(heights).toEqual([18, 20, 24]);
	},
};

const radiusOf = (el: Element) => getComputedStyle(el).borderTopLeftRadius;

/**
 * 회귀 가드 — 세 shape 이 실제 `border-radius` 를 만든다.
 */
export const Shapes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<Badge shape="rounded">rounded</Badge>
			<Badge shape="pill">pill</Badge>
			<Badge shape="sharp-corner">sharp</Badge>
			<span data-testid="ref-rounded" style={{ borderRadius: "var(--ui-radius-sm)" }} />
			<span data-testid="ref-pill" className="rounded-full" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const refRounded = radiusOf(canvas.getByTestId("ref-rounded"));
		const refPill = radiusOf(canvas.getByTestId("ref-pill"));

		// sanity — 두 참조가 서로 달라야 아래 대조가 구별력을 갖는다(측정 수단 검증).
		await expect(refRounded, "rounded 와 rounded-full 참조가 같습니다 — 대조가 무의미합니다.").not.toBe(refPill);

		await expect(radiusOf(badgeOf(canvas.getByText("rounded"))), "shape=rounded 가 --ui-radius-sm 이 아닙니다.").toBe(
			refRounded,
		);
		await expect(radiusOf(badgeOf(canvas.getByText("pill"))), "shape=pill 이 rounded-full 유틸리티와 다릅니다.").toBe(
			refPill,
		);

		// sharp-corner 는 아무 둥글기도 주지 않는다(cva 에서 빈 문자열).
		await expect(radiusOf(badgeOf(canvas.getByText("sharp"))), "shape=sharp-corner 가 각지지 않았습니다.").toBe("0px");
	},
};
