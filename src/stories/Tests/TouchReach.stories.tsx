import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { ReorderList } from "../../components/reorder-list/ReorderList.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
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

const WIDTHS = [300, 220, 140, 96, 80] as const;

/**
 * 숫자 칸의 두 단추는 터치에서 40px 씩 옆으로 선다. 칸이 좁으면 숫자의 자리를 먼저 지키고, 단추가 좁아지다가 위아래로 돌아간다.
 *
 * 조건은 크기 3단계가 바뀌는 것과 같은 `pointer: coarse` 하나다. 터치와 마우스가 함께 있는 기기에서 마우스를 움직이거나 눌러도 배치가
 * 바뀌지 않는다.
 */
export const NumberSteppers: Story = {
	render: () => (
		<div className="flex flex-col items-start gap-2 p-4">
			{WIDTHS.map((width) => (
				<div key={width} data-width={width} style={{ width }}>
					<NumberInput aria-label={`${width}`} defaultValue={123} className="w-full" />
				</div>
			))}
			<div data-width="단위" style={{ width: 300 }}>
				<NumberInput aria-label="단위" defaultValue={71} suffix="kg" prefix="₩" className="w-full" />
			</div>
			<div data-width="제 폭">
				<NumberInput aria-label="제 폭" defaultValue={123} className="w-24" />
			</div>
			<div data-width="촘촘" data-ui-density="compact" data-ui-density-lock="" style={{ width: 300 }}>
				<NumberInput aria-label="촘촘" defaultValue={71} className="w-full" />
			</div>
		</div>
	),
	play: async ({ canvasElement }) => {
		const commands = await browserCommands();
		if (commands === null || engine() !== "chromium") return;
		const read = (width: number | string) => {
			const box = canvasElement.querySelector<HTMLElement>(`[data-width="${width}"]`)!;
			const [plus, minus] = [/증가/, /감소/].map((name) =>
				within(box).getByRole("button", { name, hidden: true }).getBoundingClientRect(),
			);
			const shell = box.querySelector(".input-field-wrapper")!;
			const input = box.querySelector("input")!;
			const { paddingLeft, paddingRight } = getComputedStyle(input);
			return {
				plus: plus!,
				minus: minus!,
				shell: shell.getBoundingClientRect(),
				/** 글이 들어갈 폭 */
				room: input.offsetWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight),
				layout: plus!.top === minus!.top ? "옆" : "위아래",
				overflow: shell.scrollWidth - shell.clientWidth,
			};
		};
		const all = [...WIDTHS, "단위", "제 폭", "촘촘"] as const;
		const layouts = () => all.map((width) => read(width).layout);
		const MOUSE = all.map(() => "위아래");

		await expect(layouts()).toEqual(MOUSE);
		await expect([read(300).plus.width, read(300).shell.height]).toEqual([20, 36]);
		await commands.emulateTouchDevice(true);
		try {
			await expect(layouts()).toEqual(["옆", "옆", "위아래", "위아래", "위아래", "옆", "위아래", "옆"]);
			for (const width of all) {
				const { plus, minus, shell, overflow, room } = read(width);
				await expect(overflow, `${width}: 넘침`).toBe(0);
				if (typeof width === "number") await expect(shell.width, `${width}: 폭`).toBeLessThanOrEqual(width);
				await expect(shell.height, `${width}: 높이`).toBe(width === "촘촘" ? 28 : 44);
				// 세 자리 수는 어디서나 보인다.
				await expect(room, `${width}: 숫자의 자리`).toBeGreaterThanOrEqual(28);
				await expect(Math.min(plus.width, minus.width), `${width}: 단추의 폭`).toBeGreaterThanOrEqual(20);
				if (read(width).layout === "위아래") {
					await expect(plus.bottom, `${width}: 위가 늘리기`).toBeLessThanOrEqual(minus.top + 0.5);
					continue;
				}
				await expect([plus.width, minus.width, plus.height], `${width}: 단추`).toEqual([40, 40, shell.height - 2]);
				await expect(minus.right, `${width}: 왼쪽이 줄이기`).toBeLessThanOrEqual(plus.left);
			}

			// 터치 기기에 이은 마우스
			const before = JSON.stringify(all.map(read));
			const input = within(canvasElement).getByRole("textbox", { name: "300" });
			const mouse = { pointerType: "mouse", bubbles: true, isPrimary: true } as const;
			for (const type of ["pointerover", "pointermove", "pointerdown", "pointerup"])
				input.dispatchEvent(new PointerEvent(type, mouse));
			input.focus();
			await expect(JSON.stringify(all.map(read))).toBe(before);
			input.blur();
		} finally {
			await commands.emulateTouchDevice(false);
		}
		await expect(layouts()).toEqual(MOUSE);
	},
};
