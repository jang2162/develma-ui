import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { Drawer } from "../../../primitives/modal/Drawer.tsx";
import { settleMotion } from "../../test-utils/motion.ts";
import { atViewport } from "../../test-utils/vitestBrowser.ts";

const meta: Meta<typeof Drawer> = {
	component: Drawer,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: ["title", "placement", "size", "showCloseButton", "isDismissable"],
		},
	},

	argTypes: {
		title: { control: "text" },
		placement: { control: "select", options: ["start", "end", "top", "bottom"] },
		size: { control: "select", options: ["sm", "md", "lg"] },
		showCloseButton: { control: "boolean" },
		isDismissable: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Drawer>;

export const Playground: Story = {
	args: { title: "메뉴" },

	render: (args) => (
		<Drawer {...args} trigger={<Button label="열기" />}>
			드로어 본문입니다.
		</Drawer>
	),

	play: async () => {
		await expect(screen.queryByRole("dialog")).toBeNull();

		const trigger = screen.getByRole("button", { name: "열기" });
		await userEvent.click(trigger);

		const drawer = await screen.findByRole("dialog", { name: "메뉴" });
		await expect(drawer).toBeInTheDocument();

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await waitFor(() => expect(trigger).toHaveFocus());
	},
};

export const Placements: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			{(["start", "end", "top", "bottom"] as const).map((p) => (
				<Drawer key={p} title={`placement: ${p}`} placement={p} trigger={<Button label={p} sizing="compact" />}>
					{p} 드로어입니다.
				</Drawer>
			))}
		</div>
	),

	play: async () => {
		await expect(screen.getAllByRole("button")).toHaveLength(4);

		// start 드로어는 왼쪽 가장자리에 붙는다. 테두리가 있는 바깥 상자로 잰다
		await userEvent.click(screen.getByRole("button", { name: "start" }));
		const startDrawer = await screen.findByRole("dialog", { name: "placement: start" });
		await settleMotion();
		await expect(startDrawer.parentElement!.getBoundingClientRect().left).toBe(0);
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// end 드로어는 오른쪽 가장자리에 붙는다
		await userEvent.click(screen.getByRole("button", { name: "end" }));
		const endDrawer = await screen.findByRole("dialog", { name: "placement: end" });
		await settleMotion();
		await expect(endDrawer.parentElement!.getBoundingClientRect().right).toBe(window.innerWidth);
	},
};

type Side = "Top" | "Right" | "Bottom" | "Left";
const SIDES: Side[] = ["Top", "Right", "Bottom", "Left"];
const ATTACHED = { start: "Left", end: "Right", top: "Top", bottom: "Bottom" } as const;
/** 화면의 끝에 닿는 쪽. 옆 서랍은 위아래에도, 위아래 서랍은 양옆에도 닿는다. */
const TOUCHES: Record<keyof typeof ATTACHED, Side[]> = {
	start: ["Top", "Bottom", "Left"],
	end: ["Top", "Right", "Bottom"],
	top: ["Top", "Right", "Left"],
	bottom: ["Right", "Bottom", "Left"],
};

/** 이 요소에 걸린 규칙 가운데 그 쪽의 안쪽 여백을 안전 영역으로 비운 것이 있는가. 데스크톱의 `env()` 는 0 이라 계산된 값으로는 모른다. */
const clearsSafeArea = (element: Element, side: Side) => {
	const name = `safe-area-inset-${side.toLowerCase()}`;
	const rulesOf = (rules: CSSRuleList): CSSStyleRule[] =>
		[...rules].flatMap((rule) =>
			rule instanceof CSSStyleRule ? [rule] : "cssRules" in rule ? rulesOf(rule.cssRules as CSSRuleList) : [],
		);
	return [...document.styleSheets]
		.flatMap((sheet) => rulesOf(sheet.cssRules))
		.some((rule) => rule.cssText.includes(name) && /padding/.test(rule.cssText) && element.matches(rule.selectorText));
};

const FourDrawers = () => {
	const [placement, setPlacement] = useState<keyof typeof ATTACHED | null>(null);
	showDrawer = setPlacement;
	return placement === null ? null : (
		<Drawer key={placement} isOpen title={placement} placement={placement} size="lg" onOpenChange={() => {}}>
			본문
		</Drawer>
	);
};
let showDrawer: (placement: keyof typeof ATTACHED | null) => void;

/**
 * 붙은 쪽은 모서리도 테두리도 없고, 낮거나 좁은 화면에서도 바깥을 누를 자리 48px 이 남는다. 화면의 끝에 닿는 쪽마다 안전 영역을 비워
 * 노치와 홈 막대 밑에 글이 깔리지 않는다.
 */
export const Edges: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<style>{":root { --ui-inset-top: 20px; }"}</style>
			<FourDrawers />
		</>
	),
	play: async () => {
		for (const [width, height] of [
			[390, 700],
			[700, 390],
		] as const)
			await atViewport(width, height, async () => {
				for (const placement of Object.keys(ATTACHED) as (keyof typeof ATTACHED)[]) {
					const what = `${width}×${height} ${placement}`;
					flushSync(() => showDrawer(placement));
					const dialog = await screen.findByRole("dialog", { name: placement });
					await settleMotion();
					const panel = dialog.closest<HTMLElement>(".ui\\:shadow-overlay")!;
					const style = getComputedStyle(panel);
					const attached = ATTACHED[placement];
					const { left, top, right, bottom } = panel.getBoundingClientRect();
					const gaps = { Top: top, Right: innerWidth - right, Bottom: innerHeight - bottom, Left: left };

					for (const side of TOUCHES[placement]) {
						await expect(gaps[side], `${what}: ${side} 에 붙는다`).toBeCloseTo(0, 0);
						if (side === "Top") await expect(style.paddingTop, `${what}: 위`).toBe("20px");
						else await expect(clearsSafeArea(panel, side), `${what}: ${side} 의 안전 영역`).toBe(true);
					}
					const free = SIDES.find((side) => !TOUCHES[placement].includes(side))!;
					await expect(gaps[free], `${what}: 바깥`).toBeGreaterThanOrEqual(48);

					for (const side of SIDES)
						await expect(style[`border${side}Width`], `${what}: ${side} 테두리`).toBe(
							side === attached ? "0px" : "1px",
						);
					const corners = {
						TopLeft: style.borderTopLeftRadius,
						TopRight: style.borderTopRightRadius,
						BottomLeft: style.borderBottomLeftRadius,
						BottomRight: style.borderBottomRightRadius,
					};
					for (const [corner, radius] of Object.entries(corners))
						await expect(radius === "0px", `${what}: ${corner}`).toBe(corner.includes(attached));
				}
				flushSync(() => showDrawer(null));
			});
	},
};
