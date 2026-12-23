import type { Meta, StoryObj } from "@storybook/react-vite";
import type { KeyboardEvent } from "react";
import { expect, fn, screen } from "storybook/test";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 단추에 `onKeyDown` 을 줘도 그 키가 바깥까지 간다. react-aria 는 처리기를 받으면 모든 키의 전파를 멈춰서, 단추 하나에 처리기를 단
 * 것만으로 앱의 단축키가 말없이 안 들었다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const outer = fn<(key: string) => void>();
const own = fn<(key: string) => void>();
const pressed = fn();

const handle = (event: KeyboardEvent) => {
	own(event.key);
	if (event.key === "Delete") event.stopPropagation();
};
const shared = { onKeyDown: handle, onKeyUp: () => {}, onClick: pressed };

export const ReachTheApp: Story = {
	render: () => (
		// 라우터가 받지 않으면 시험 페이지가 통째로 이동한다.
		<UIProvider navigate={() => {}}>
			<div role="presentation" onKeyDown={(event) => outer(event.key)}>
				<Button label="단추" {...shared} />
				<Button label="링크" href="/here" {...shared} />
				<IconButton icon={<SystemIcon name="close" />} label="아이콘" {...shared} />
			</div>
		</UIProvider>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const targets = [...screen.getAllByRole("button"), screen.getByRole("link")];
		expect(targets).toHaveLength(3);
		for (const target of targets) {
			const name = target.textContent || target.getAttribute("aria-label")!;
			for (const spy of [outer, own, pressed]) spy.mockClear();
			target.focus();
			await user.keyboard("{ArrowDown}x{Delete}{Enter}");
			expect(own.mock.calls.flat(), name).toEqual(["ArrowDown", "x", "Delete", "Enter"]);
			// 처리기가 스스로 멈춘 Delete 와, 누름으로 쓰인 Enter 는 바깥에 안 간다.
			expect(outer.mock.calls.flat(), name).toEqual(["ArrowDown", "x"]);
			expect(pressed, name).toHaveBeenCalledTimes(1);
		}
	},
};
