import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { ReorderList } from "../../components/reorder-list/ReorderList.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { PasswordInput } from "../../primitives/input/PasswordInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { engine } from "../test-utils/engine.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * 다른 것 안에 든 작은 단추는 손가락으로 누를 때 보이는 것보다 넓게 받는다. 보이는 크기는 그대로다.
 *
 * 입력창 안의 단추와 손잡이는 36px, 알림과 창 머리의 것은 32px 로 보인다. 사방 4px 씩 더 받아 44px 과 40px 이 된다. 칩의 × 는 칩들이
 * 맞붙어 있어 넓히지 않는다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const noop = () => {};

/** 가운데에서 `step` 씩 나가며 이 단추가 받는 끝까지의 길이 */
const reachOf = (button: HTMLElement) => {
	const { left, right, top, bottom } = button.getBoundingClientRect();
	const [x, y] = [(left + right) / 2, (top + bottom) / 2];
	const until = (dx: number, dy: number) => {
		let far = 0;
		while (far < 60 && button.contains(document.elementFromPoint(x + dx * (far + 0.5), y + dy * (far + 0.5)))) far += 1;
		return far;
	};
	return [until(-1, 0) + until(1, 0), until(0, -1) + until(0, 1)];
};

export const WiderForFingers: Story = {
	render: () => (
		<div className="flex w-80 flex-col gap-4 p-4">
			<SearchInput aria-label="찾기" defaultValue="글" />
			<PasswordInput aria-label="비밀번호" />
			<ReorderList label="목록" items={["가"]} getKey={(name) => name} getText={(name) => name} onReorder={noop}>
				{(name) => name}
			</ReorderList>
			<Alert title="알림" onClose={noop} />
		</div>
	),
	play: async ({ canvasElement }) => {
		const commands = await browserCommands();
		// 터치 흉내는 CDP 라 Chromium 에만 있다.
		if (commands === null || engine() !== "chromium") return;
		const buttons = within(canvasElement).getAllByRole("button");
		await expect(buttons).toHaveLength(4);
		const sizes = () => buttons.map((button) => [button.offsetWidth, button.offsetHeight]);
		const expectReach = async (sides: number[]) => {
			for (const [index, button] of buttons.entries()) {
				// 가운데가 소수 자리면 1px 을 더 센다.
				for (const reach of reachOf(button)) await expect(Math.abs(reach - sides[index]!)).toBeLessThanOrEqual(1);
			}
		};
		await expect(sizes()).toEqual([28, 28, 28, 24].map((side) => [side, side]));
		await expectReach([28, 28, 28, 24]);
		await commands.emulateTouchDevice(true);
		try {
			await expect(sizes()).toEqual([36, 36, 36, 32].map((side) => [side, side]));
			await expectReach([44, 44, 44, 40]);
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};
