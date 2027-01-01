import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { StatusDot } from "../../../primitives/status-dot/StatusDot.tsx";
import { createTheme } from "../../../theme/createTheme.ts";
import { UIScope } from "../../../UIScope.tsx";
import { contrastRatio } from "../../test-utils/colorMetrics.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { APP_COLORS } from "../../test-utils/themeSamples.ts";
import { uiColor } from "../../test-utils/uiColor.ts";
import { browserCommands } from "../../test-utils/vitestBrowser.ts";

const COLORS = ["default", "primary", "success", "info", "warn", "danger"] as const;

const meta: Meta<typeof StatusDot> = {
	component: StatusDot,
	tags: ["autodocs"],
	parameters: { controls: { include: ["color", "shape", "children"] } },
	argTypes: {
		color: { control: "select", options: COLORS },
		shape: { control: "select", options: ["dot", "ring", "triangle"] },
		children: { control: "text" },
	},
};
export default meta;
type Story = StoryObj<typeof StatusDot>;

const drawing = (dot: HTMLElement) => dot.querySelector("svg")!.innerHTML;

export const Playground: Story = {
	args: { color: "success", children: "연결됨" },
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).getByText("연결됨")).toBeVisible();
		// 글이 보이므로 그림으로 한 번 더 읽지 않는다.
		await expect(within(canvasElement).queryByRole("img")).toBeNull();
	},
};

/** 점만 둘 때는 낭독기가 이름을 읽는다. */
export const DotOnly: Story = {
	render: () => (
		<span>
			<StatusDot color="danger" aria-label="실패" /> 배포
		</span>
	),
	play: async ({ canvasElement }) => {
		await expect(within(canvasElement).getByRole("img", { name: "실패" })).toBeVisible();
	},
};

/** 색을 못 가려도 꺼짐, 정상, 문제가 갈린다. 모양은 앱이 바꿀 수 있다. */
export const ShapeTellsToo: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col items-start gap-2">
			{COLORS.map((color) => (
				<StatusDot key={color} color={color} data-testid={color}>
					{color}
				</StatusDot>
			))}
			<StatusDot color="warn" shape="dot" data-testid="given">
				점으로 둔 주의
			</StatusDot>
		</div>
	),
	play: async ({ canvasElement }) => {
		const of = (id: string) => drawing(within(canvasElement).getByTestId(id));
		const [off, fine, trouble] = [of("default"), of("success"), of("danger")];
		await expect(new Set([off, fine, trouble]).size).toBe(3);
		await expect([of("primary"), of("info"), of("warn")]).toEqual([fine, fine, trouble]);
		await expect(of("given")).toBe(fine);
	},
};

/** 점은 글이 아니라 그림이라 3:1 이다. 고른 줄 위에서도 보여야 한다. */
export const VisibleOnEverySurface: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col">
			{APP_COLORS.flatMap(({ app, light, dark, bgDark, danger }) =>
				(["light", "dark"] as const).flatMap((mode) => {
					const accent = mode === "light" ? light : dark;
					if (accent === undefined) return [];
					const bg = mode === "dark" ? bgDark : undefined;
					const { vars } = createTheme({ mode, accent, adjustAccent: true, bg, danger });
					return ["bg", "sunken", "card", "popover", "accent-soft"].map((surface) => (
						<UIScope key={`${app}-${mode}-${surface}`} theme={mode} vars={vars}>
							<div
								data-surface={`${app} ${mode} ${surface}`}
								className="flex gap-2"
								style={{ background: `var(--ui-${surface})` }}
							>
								{COLORS.map((color) => (
									<StatusDot key={color} color={color} aria-label={color} />
								))}
							</div>
						</UIScope>
					));
				}),
			)}
		</div>
	),
	play: async ({ canvasElement }) => {
		const rows = [...canvasElement.querySelectorAll<HTMLElement>("[data-surface]")];
		await expect(rows.length).toBeGreaterThan(80);
		const weak = rows.flatMap((row) => {
			const behind = getComputedStyle(row).backgroundColor;
			return [...row.querySelectorAll<HTMLElement>('[role="img"]')].flatMap((dot) => {
				const ratio = contrastRatio(getComputedStyle(dot.querySelector("svg")!).color, behind);
				return ratio < 3 ? [`${row.dataset["surface"]} ${dot.getAttribute("aria-label")} ${ratio.toFixed(2)}`] : [];
			});
		});
		await expect(weak).toEqual([]);
	},
};

export const ForcedColors: Story = {
	parameters: { controls: { disable: true } },
	render: () => <StatusDot color="success" aria-label="연결됨" />,
	play: async ({ canvasElement }) => {
		const commands = await browserCommands();
		if (commands === null) return;
		const svg = canvasElement.querySelector("svg")!;
		const before = getComputedStyle(svg).color;
		await expect(before).toBe(uiColor("success-text"));
		await commands.emulateForcedColors("active");
		try {
			await settleTransitions(canvasElement, { subtree: true });
			// WebKit 에는 고대비 모드가 없다.
			if (!matchMedia("(forced-colors: active)").matches) return;
			const probe = document.createElement("span");
			probe.style.color = "CanvasText";
			canvasElement.append(probe);
			await expect(getComputedStyle(svg).color).toBe(getComputedStyle(probe).color);
			probe.remove();
		} finally {
			await commands.emulateForcedColors(null);
		}
	},
};

/** 긴 이름은 점을 밀어내지 않고 줄인다. */
export const LongName: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div data-testid="box" className="w-32">
			<StatusDot color="warn">다시 연결하는 중이라 잠시 기다려야 합니다</StatusDot>
		</div>
	),
	play: async ({ canvasElement }) => {
		const box = within(canvasElement).getByTestId("box");
		const text = within(box).getByText(/다시 연결/);
		await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
		await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
		await expect(box.querySelector("svg")!.getBoundingClientRect().width).toBe(10);
	},
};

/* 형으로 막는 것. 느슨해지면 지시가 쓸모없어져 typecheck 가 깨진다. */
// @ts-expect-error 이름이 없다
void (<StatusDot color="danger" />);
// @ts-expect-error 아무것도 안 그리는 글은 이름이 아니다
void (<StatusDot color="danger">{undefined}</StatusDot>);
// @ts-expect-error 조건이 거짓이면 이름이 없다
void (<StatusDot color="danger">{false}</StatusDot>);
// @ts-expect-error 둘을 함께 주면 어느 쪽이 읽히는지 모른다
void (<StatusDot aria-label="실패">실패</StatusDot>);
