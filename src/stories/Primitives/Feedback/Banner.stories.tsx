import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { Banner } from "../../../primitives/banner/Banner.tsx";
import { Button } from "../../../primitives/Button.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const closeSpy = fn();

const meta = {
	component: Banner,
	tags: ["autodocs"],
	parameters: { controls: { include: ["color", "title", "children"] } },
	argTypes: {
		color: { control: "select", options: ["default", "danger", "warn", "success", "info"] },
		title: { control: "text" },
		children: { control: "text" },
	},
} satisfies Meta<typeof Banner>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: { color: "info", title: "점검 안내", children: "오늘 밤 11시부터 10분 동안 멈춥니다." },
};

/** 색, 아이콘, 닫기, 낭독은 `Alert` 의 시험이 지킨다. 여기서는 그것과 다른 것만 잰다. */
export const FullWidth: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<div className="w-96">
				<Banner color="warn" data-testid="banner" onClose={closeSpy} action={<Button size="sm" label="자세히" />}>
					저장 공간이 거의 찼습니다.
				</Banner>
			</div>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		closeSpy.mockClear();
		const rows = readDensities(canvasElement, (row) => {
			const banner = row.getByTestId("banner");
			const style = getComputedStyle(banner);
			return [banner.getBoundingClientRect().width, style.borderTopLeftRadius, style.paddingLeft, style.paddingTop];
		});
		await expect(rows).toEqual([
			[384, "0px", "10px", "6px"],
			[384, "0px", "12px", "8px"],
			[384, "0px", "16px", "12px"],
		]);
		const first = within(canvasElement).getAllByTestId("banner")[0]!;
		await expect(getComputedStyle(first).backgroundColor).toBe(uiColor("warn-soft"));
		await userEvent.click(within(first).getByRole("button", { name: "닫기" }));
		await expect(closeSpy).toHaveBeenCalledTimes(1);
	},
};
