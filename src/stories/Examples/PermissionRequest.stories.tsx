import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Code } from "../../primitives/typography/Code.tsx";
import { settleMotion } from "../test-utils/motion.ts";

/**
 * 허락을 묻는 창. 부품이 아니라 규칙이다.
 *
 * - 허용과 거부는 같은 모양, 같은 폭이다. 어느 쪽도 권하지 않는다.
 * - 거부가 앞에 있고 첫 포커스를 받는다. Enter 로 바로 허용되지 않는다.
 * - Esc 는 거부다. 바깥을 눌러서는 닫히지 않는다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const answer = fn<(result: "allow" | "deny") => void>();

const Demo = () => {
	const [isOpen, setOpen] = useState(false);
	const reply = (result: "allow" | "deny") => {
		setOpen(false);
		answer(result);
	};
	return (
		<>
			<Button label="명령 실행" color="neutral" onClick={() => setOpen(true)} />
			<Dialog
				isOpen={isOpen}
				onOpenChange={(next) => next || reply("deny")}
				title="명령을 실행하도록 허용할까요?"
				showCloseButton={false}
				size="sm"
				footer={
					<div className="grid grow grid-cols-2 gap-2">
						<Button autoFocus label="거부" color="neutral" onClick={() => reply("deny")} />
						<Button label="허용" color="neutral" onClick={() => reply("allow")} />
					</div>
				}
			>
				도우미가 <Code>rm -rf build</Code> 를 실행하려고 합니다.
			</Dialog>
		</>
	);
};

const open = async () => {
	await userEvent.click(screen.getByRole("button", { name: "명령 실행" }));
	await screen.findByRole("dialog");
};

const look = (element: HTMLElement) => {
	const { backgroundColor, borderTopColor, color, width, height } = getComputedStyle(element);
	return { backgroundColor, borderTopColor, color, width, height };
};

export const Dialogue: Story = {
	render: () => <Demo />,
	play: async () => {
		answer.mockReset();
		await open();
		const [deny, allow] = ["거부", "허용"].map((name) => screen.getByRole("button", { name }));
		await waitFor(() => expect(deny).toHaveFocus());
		await expect(look(deny!)).toEqual(look(allow!));
		await settleMotion();
		await expect(deny!.getBoundingClientRect().left).toBeLessThan(allow!.getBoundingClientRect().left);

		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await open();
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await expect(answer.mock.calls).toEqual([["deny"], ["deny"]]);
	},
};
