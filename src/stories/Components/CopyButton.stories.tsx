import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { CopyButton } from "../../components/copy-field/CopyButton.tsx";
import { withClipboard, withoutCopyCommand } from "../test-utils/clipboard.ts";
import { eventually } from "../test-utils/eventually.ts";

const meta: Meta<typeof CopyButton> = {
	component: CopyButton,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["label", "copiedLabel", "failedLabel", "isIconOnly", "buttonStyle", "size", "disabled"] },
	},
	argTypes: {
		label: { control: "text" },
		copiedLabel: { control: "text" },
		failedLabel: { control: "text" },
		isIconOnly: { control: "boolean" },
		buttonStyle: { control: "select", options: ["outline", "plain"] },
		size: { control: "select", options: ["sm", "md"] },
		disabled: { control: "boolean" },
	},
	args: { value: "https://example.com", label: "주소 복사" },
};
export default meta;
type Story = StoryObj<typeof CopyButton>;

/** 복사하면 2초 동안 「복사됨」이고 낭독기가 읽는다. 단추의 폭은 그대로다. */
export const Playground: Story = {
	play: async ({ args }) => {
		const writeText = fn<() => Promise<void>>().mockResolvedValue();
		const copy = screen.getByRole("button", { name: "주소 복사" });
		const { width } = copy.getBoundingClientRect();
		await withClipboard(writeText, async () => {
			await userEvent.click(copy);
			await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
			await expect(writeText).toHaveBeenCalledWith(args.value);
			await expect(screen.getByRole("status")).toHaveTextContent("복사됨");
			await expect(copy.getBoundingClientRect().width).toBe(width);
			await eventually(() => expect(copy).toHaveAccessibleName("주소 복사"));
			await expect(screen.getByRole("status")).toBeEmptyDOMElement();
		});
	},
};

/** 아이콘만 보일 때도 이름이 남는다. 값이 함수면 누른 때 부른다. */
export const IconOnly: Story = {
	args: { isIconOnly: true, value: fn(() => "늦게 만든 값") },
	play: async ({ args }) => {
		const writeText = fn<() => Promise<void>>().mockResolvedValue();
		const copy = screen.getByRole("button", { name: "주소 복사" });
		await expect(args.value).not.toHaveBeenCalled();
		await withClipboard(writeText, async () => {
			await userEvent.click(copy);
			await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
			await expect(writeText).toHaveBeenCalledWith("늦게 만든 값");
		});
	},
};

/** 브라우저가 막으면 조용히 넘어가지 않는다. */
export const Blocked: Story = {
	parameters: { controls: { disable: true } },
	args: { onCopied: fn() },
	play: async ({ args }) => {
		await withClipboard(
			() => Promise.reject(new DOMException("막힘", "NotAllowedError")),
			() =>
				withoutCopyCommand(async () => {
					await userEvent.click(screen.getByRole("button", { name: "주소 복사" }));
					await expect(await screen.findByRole("button", { name: "복사하지 못했습니다" })).toBeVisible();
					await expect(screen.getByRole("status")).toHaveTextContent("복사하지 못했습니다");
					await expect(args.onCopied).not.toHaveBeenCalled();
				}),
		);
	},
};

/** 낭독용 글이 스크롤 상자의 높이도, 줄의 간격도 늘리지 않는다. */
export const TakesNoSpace: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div data-testid="scroller" style={{ height: 60, overflow: "auto" }}>
			<div data-testid="row" style={{ display: "flex", gap: 20, width: "max-content" }}>
				<CopyButton value="a" />
			</div>
		</div>
	),
	play: async () => {
		const scroller = screen.getByTestId("scroller");
		await expect(scroller.scrollHeight).toBe(scroller.clientHeight);
		await expect(screen.getByTestId("row").getBoundingClientRect().width).toBe(
			screen.getByRole("button").getBoundingClientRect().width,
		);
	},
};

/** 「복사됨」은 정한 시간만큼만 남는다. */
export const Duration: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<CopyButton value="a" label="짧게" copiedLabel="짧게 됨" copiedDuration={200} />
			<CopyButton value="a" label="계속" copiedLabel="계속 됨" copiedDuration={Number.POSITIVE_INFINITY} />
		</>
	),
	play: async () => {
		await withClipboard(
			() => Promise.resolve(),
			async () => {
				await userEvent.click(screen.getByRole("button", { name: "계속" }));
				await userEvent.click(screen.getByRole("button", { name: "짧게" }));
				await screen.findByRole("button", { name: "짧게 됨" });
				// 기본값(2초)이면 이 안에 안 돌아온다.
				await eventually(() => screen.getByRole("button", { name: "짧게" }), 1200);
				await expect(screen.getByRole("button", { name: "계속 됨" })).toBeVisible();

				// 글이 남아 있을 때 다시 복사해도 낭독기가 읽는다. 읽을 글이 그대로면 읽지 않는다.
				const spoken = () => screen.getAllByRole("status").map((status) => status.textContent)[1];
				const before = spoken();
				await userEvent.click(screen.getByRole("button", { name: "계속 됨" }));
				await waitFor(() => expect(spoken()).not.toBe(before));
				await expect(spoken()!.trim()).toBe("계속 됨");
			},
		);
	},
};
