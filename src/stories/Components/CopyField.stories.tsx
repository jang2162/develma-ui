import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { CopyField } from "../../components/copy-field/CopyField.tsx";
import { Field } from "../../form/Field.tsx";

const meta: Meta<typeof CopyField> = {
	component: CopyField,
	tags: ["autodocs"],
	parameters: { controls: { include: ["value", "copyLabel", "copiedLabel", "failedLabel", "size"] } },
	argTypes: {
		value: { control: "text" },
		copyLabel: { control: "text" },
		copiedLabel: { control: "text" },
		failedLabel: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
	},
	args: { value: "https://example.com/invite/8f2c" },
	render: (args) => (
		<Field label="초대 링크" description="한 번만 쓸 수 있습니다.">
			<CopyField {...args} />
		</Field>
	),
};
export default meta;
type Story = StoryObj<typeof CopyField>;

/** 시험이 브라우저의 클립보드를 건드리지 않게 바꿔 끼운다. */
const withClipboard = async (writeText: () => Promise<void>, run: () => Promise<void>) => {
	Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
	try {
		await run();
	} finally {
		Reflect.deleteProperty(navigator, "clipboard");
	}
};

/** 복사하면 2초 동안 「복사됨」이고 낭독기가 읽는다. 단추의 폭은 그대로다. */
export const Playground: Story = {
	play: async ({ args }) => {
		const writeText = fn<() => Promise<void>>().mockResolvedValue();
		const input = screen.getByRole("textbox", { name: "초대 링크" });
		await expect(input).toHaveAttribute("readonly");
		await expect(input).toHaveAccessibleDescription("한 번만 쓸 수 있습니다.");

		const copy = screen.getByRole("button", { name: "복사" });
		const width = copy.getBoundingClientRect().width;
		await withClipboard(writeText, async () => {
			await userEvent.click(copy);
			await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
			await expect(writeText).toHaveBeenCalledWith(args.value);
			await expect(screen.getByRole("status")).toHaveTextContent("복사됨");
			await expect(copy.getBoundingClientRect().width).toBe(width);
			await waitFor(() => expect(copy).toHaveAccessibleName("복사"), { timeout: 3000 });
		});
	},
};

/** 브라우저가 막으면 까닭을 보이고, 직접 복사할 수 있게 값을 골라 둔다. */
export const Blocked: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await withClipboard(
			() => Promise.reject(new DOMException("막힘", "NotAllowedError")),
			async () => {
				await userEvent.click(screen.getByRole("button", { name: "복사" }));
				await expect(await screen.findByText(/복사하지 못했습니다/)).toBeVisible();
				const input = screen.getByRole<HTMLInputElement>("textbox");
				await expect([input.selectionStart, input.selectionEnd]).toEqual([0, args.value.length]);
			},
		);
	},
};

const Renew = () => {
	const [value, setValue] = useState("token-1");
	return (
		<>
			<CopyField aria-label="토큰" value={value} />
			<CopyField aria-label="막힌 토큰" value="x" disabled copyLabel="막힌 복사" />
			<button type="button" onClick={() => setValue("token-2")}>
				다시 만들기
			</button>
		</>
	);
};

/** 값이 바뀌면 앞 값의 「복사됨」이 남지 않고, 막으면 복사도 안 된다. */
export const NewValueResets: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Renew />,
	play: async () => {
		await expect(screen.getByRole("button", { name: "막힌 복사" })).toBeDisabled();
		await withClipboard(
			() => Promise.resolve(),
			async () => {
				const copy = screen.getByRole("button", { name: "복사" });
				await userEvent.click(copy);
				await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
				await userEvent.click(screen.getByRole("button", { name: "다시 만들기" }));
				await expect(copy).toHaveAccessibleName("복사");
			},
		);
	},
};
