import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Switch } from "../../../primitives/selection/Switch.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectFocusRingAtRest, expectFocusRingVisible, readDsFocusRingColor } from "../../test-utils/focusRing.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Switch> = {
	component: Switch,

	tags: ["autodocs"],

	argTypes: {
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Switch>;

export const Playground: Story = {
	args: { children: "알림 받기" },

	render: (args) => <Switch {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const sw = canvas.getByRole("switch", { name: "알림 받기" });
		await expect(sw).not.toBeChecked();
		await userEvent.click(sw);
		await expect(sw).toBeChecked();
	},
};

const trackOf = (root: HTMLElement, name: string) =>
	within(root)
		.getByRole("switch", { name })
		.closest("label")
		?.querySelector('[class*="appearance-none"]') as HTMLElement;

/** 상태를 한눈에. */
export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-1">
			<Switch>꺼짐</Switch>
			<Switch defaultSelected>켜짐</Switch>
			<Switch isDisabled>막힘</Switch>
			<Switch isDisabled defaultSelected>
				켜진 채 막힘
			</Switch>
		</div>
	),

	play: async ({ canvasElement }) => {
		const look = (name: string) => {
			const track = trackOf(canvasElement, name);
			const { backgroundColor, borderTopColor } = getComputedStyle(track);
			return {
				track: backgroundColor,
				border: borderTopColor,
				thumb: getComputedStyle(track, "::before").backgroundColor,
			};
		};

		await expect(look("켜짐")).toEqual({
			track: uiColor("accent"),
			border: uiColor("accent"),
			thumb: uiColor("on-accent"),
		});
		// 꺼진 트랙만으로는 카드와 3:1 이 안 된다. 테두리와 손잡이가 그 경계를 만든다.
		await expect(look("꺼짐")).toEqual({
			track: uiColor("track"),
			border: uiColor("control"),
			thumb: uiColor("control"),
		});
		for (const name of ["막힘", "켜진 채 막힘"]) {
			await expect(look(name), name).toMatchObject({ track: uiColor("disabled-bg"), thumb: uiColor("disabled-fg") });
		}
	},
};

/** 크기 3단계: 28×16 · 34×20 · 44×26. 손잡이는 양 끝에서 같은 틈을 둔다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<Switch defaultSelected>알림</Switch>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const sizes = readDensities(canvasElement, (row) => {
			const label = row.getByRole("switch").closest("label") as HTMLElement;
			const track = label.querySelector('[class*="appearance-none"]') as HTMLElement;
			const { width, height } = track.getBoundingClientRect();
			const thumb = getComputedStyle(track, "::before");
			const inner = track.clientWidth;
			const travelled = Number.parseFloat(thumb.translate);
			const rightGap = inner - Number.parseFloat(thumb.left) - travelled - Number.parseFloat(thumb.width);
			return [label.getBoundingClientRect().height, width, height, rightGap - Number.parseFloat(thumb.left)];
		});
		await expect(sizes).toEqual([
			[24, 28, 16, 0],
			[32, 34, 20, 0],
			[40, 44, 26, 0],
		]);
	},
};

/**
 * 회귀 가드 — **포커스 링 색이 rest 에서 이미 확정돼 있다.**
 *
 * 근거는 `Checkbox` 의 같은 이름 스토리와 `test-utils/focusRing.ts` 주석에 있다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Switch>알림 받기</Switch>,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const sw = canvas.getByRole("switch", { name: "알림 받기" });

		// RAC Switch 는 label > (VisuallyHidden span > input) + 트랙 순으로 그린다.
		const track = sw.parentElement?.nextElementSibling as HTMLElement;
		await expect(track, "트랙을 찾지 못했습니다.").toBeTruthy();
		await expect(getComputedStyle(track).borderRadius, "트랙이 아닌 요소를 잡았습니다.").not.toBe("0px");

		const ringColor = readDsFocusRingColor();
		await expectFocusRingAtRest(track, ringColor);

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세운다.
		await userEvent.tab();
		await expect(sw).toHaveFocus();
		// 링 굵기는 0 → 2px 로 **자란다**(base 의 `transition-focus`). 전이가 끝나기 전에
		// 읽으면 보간 중간값이 잡힌다 — `settleTransitions` 의 docblock 이 그 함정이다.
		await settleTransitions(track);
		await expectFocusRingVisible(track, ringColor);
	},
};
