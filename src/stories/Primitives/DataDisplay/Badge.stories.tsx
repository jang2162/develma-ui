import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Badge } from "../../../primitives/badge/Badge.tsx";
import { contrastRatio } from "../../test-utils/colorMetrics.ts";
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

/** 수를 적는다. 넘치면 「99+」 이고 0 이면 사라진다. 낭독기는 무엇의 수인지까지 읽는다. */
export const Count: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-2">
			<a href="#home">
				홈 <Badge count={4} color="warn" label="답할 것 4개" />
			</a>
			<a href="#notice">
				공지 <Badge count={128} color="danger" variant="solid" label="읽지 않은 글 128개" />
			</a>
			<a href="#edge">
				끝 <Badge count={99} label="99개" />
			</a>
			<a href="#few">
				적게 <Badge count={10} max={9} label="10개" />
			</a>
			<a href="#none">
				없음 <Badge count={0} label="0개" />
			</a>
			<a href="#zero">
				영 <Badge count={0} showZero label="0개" />
			</a>
		</div>
	),

	play: async ({ canvasElement }) => {
		const links = within(canvasElement).getAllByRole("link");
		const seen = links.map((link) => link.querySelector('[aria-hidden="true"]')?.textContent ?? null);
		await expect(seen).toEqual(["4", "99+", "99", "9+", null, "0"]);
		for (const name of ["홈 답할 것 4개", "공지 읽지 않은 글 128개", "없음"])
			await expect(within(canvasElement).getByRole("link", { name })).toBeVisible();
	},
};

/** 숫자가 바뀌어도 폭이 흔들리지 않고, 한 자리도 높이만큼 넓다. */
export const CountKeepsWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			{[1, 8, 11, 88].map((count) => (
				<Badge
					key={count}
					count={count}
					variant="solid"
					color="danger"
					label={`${count}개`}
					data-testid={`n${count}`}
				/>
			))}
			<Badge count={1} variant="outline" label="테두리" data-testid="outline" />
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const sizes = readDensities(canvasElement, (row) =>
			["n1", "n8", "n11", "n88", "outline"].map((id) => row.getByTestId(id).getBoundingClientRect()),
		);
		for (const [one, eight, eleven, more, outline] of sizes) {
			await expect(outline!.width).toBeCloseTo(outline!.height, 0);
			await expect(one!.width).toBeCloseTo(one!.height, 0);
			await expect(eight!.width).toBeCloseTo(one!.width, 1);
			await expect(more!.width).toBeCloseTo(eleven!.width, 1);
		}
		await expect(sizes.map(([one]) => one!.height)).toEqual([18, 20, 24]);
	},
};

/** `solid` 는 진한 바탕의 알약이다. 아이콘 위의 수(`BadgeWrapper`)와 같은 색이다. */
export const SolidCount: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			{COLORS.map((color) => (
				<Badge key={color} color={color} variant="solid" count={7} label={color} data-testid={color} />
			))}
			<Badge color="danger" variant="solid" shape="rounded" count={7} label="네모" data-testid="given" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const FILL = {
			default: "muted",
			primary: "accent",
			danger: "danger-text",
			warn: "warn-text",
			success: "success-text",
			info: "info-text",
		};
		for (const color of COLORS) {
			const { backgroundColor, color: text, borderTopLeftRadius } = getComputedStyle(canvas.getByTestId(color));
			await expect(backgroundColor, color).toBe(uiColor(FILL[color]));
			await expect(contrastRatio(text, backgroundColor), color).toBeGreaterThanOrEqual(4.5);
			await expect(Number.parseFloat(borderTopLeftRadius), color).toBeGreaterThan(10);
		}
		await expect(radiusOf(canvas.getByTestId("given"))).toBe("4px");
	},
};

// @ts-expect-error 무엇의 수인지 안 적었다
void (<Badge count={3} />);
// @ts-expect-error 수와 글을 함께 줄 수 없다
void (<Badge count={3} label="셋" children="셋" />);
