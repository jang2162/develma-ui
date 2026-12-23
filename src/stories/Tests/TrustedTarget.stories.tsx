import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/** 시험이 진짜 마우스로 요소를 누르는 길 자체를 지킨다. 여기가 틀리면 다른 시험이 드물게 제한 시간까지 멈춘다. */
const meta: Meta = {
	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const onSend = fn<(name: string) => void>();

/** 같은 단추가 든 상자. 입력이 오면 한 박자 뒤에 글이 바뀐다. */
const Entry = ({ name, text }: { name: string; text: string }) => {
	const [shown, setShown] = useState(text);
	return (
		<form onSubmit={(event) => event.preventDefault()}>
			<span>{shown}</span>
			<button type="button" onClick={() => onSend(name)}>
				보내기
			</button>
			<input aria-label={`${name} 글`} onInput={() => setTimeout(() => setShown("다 적음"), 0)} />
		</form>
	);
};

/** 누르기로 한 뒤 둘레의 글이 바뀌어도 그 단추를 누른다. */
export const TextChangesMeanwhile: Story = {
	render: () => (
		<>
			<Entry name="가" text="첫째" />
			<Entry name="나" text="둘째" />
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		onSend.mockClear();
		const form = canvasElement.querySelectorAll("form")[1]!;
		const button = form.querySelector("button")!;
		form.querySelector("input")!.dispatchEvent(new InputEvent("input", { bubbles: true }));
		await user.click(button, { timeout: 5000 } as object);
		await expect(form).toHaveTextContent("다 적음");
		await expect(onSend.mock.calls).toEqual([["나"]]);
		await expect(button).not.toHaveAttribute("data-testid");
	},
};
