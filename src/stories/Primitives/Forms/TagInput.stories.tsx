import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { expect, fn, screen, waitFor } from "storybook/test";

import { Field } from "../../../form/Field.tsx";
import { Form } from "../../../form/Form.tsx";
import { Button } from "../../../primitives/Button.tsx";
import { TagInput } from "../../../primitives/input/TagInput.tsx";
import { TextInput } from "../../../primitives/input/TextInput.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { browserCommands, trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

const meta: Meta<typeof TagInput> = {
	component: TagInput,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["size", "placeholder", "splitsOn", "isDisabled", "isReadOnly", "isInvalid"] },
	},
	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		placeholder: { control: "text" },
		splitsOn: { control: "select", options: ["newline", "comma"] },
		isDisabled: { control: "boolean" },
		isReadOnly: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
	args: { "aria-label": "태그", placeholder: "태그 입력", defaultValue: ["로그인", "서울, 부산"], onChange: fn() },
	render: (args) => (
		<div style={{ width: 360 }}>
			<TagInput {...args} />
		</div>
	),
};
export default meta;
type Story = StoryObj<typeof TagInput>;

const input = () => screen.getByRole<HTMLInputElement>("textbox", { name: "태그" });
const tags = () => screen.queryAllByRole("row").map((row) => row.textContent);
const tag = (name: string) => screen.getByRole("row", { name });
const quiet = { parameters: { controls: { disable: true } } } satisfies Partial<Story>;
const changes = (args: ComponentProps<typeof TagInput>) => (args.onChange as ReturnType<typeof fn>).mock.calls;

/** Enter 로 추가한다. 쉼표가 든 값도 하나다. 앞뒤 빈칸은 떼고, 빈 글과 이미 있는 값은 추가하지 않는다. */
export const Playground: Story = {
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await expect(tags()).toEqual(["로그인", "서울, 부산"]);
		await user.click(input());
		await user.keyboard("  가, 나 {Enter}");
		await expect(tags()).toEqual(["로그인", "서울, 부산", "가, 나"]);
		await expect(input()).toHaveValue("");
		await expect(input()).toHaveFocus();
		await user.keyboard("   {Enter}");
		await user.keyboard("로그인{Enter}");
		await expect(changes(args)).toEqual([[["로그인", "서울, 부산", "가, 나"]]]);
		// 까닭을 보이고, 고치면 사라진다.
		await expect(screen.getByRole("alert")).toHaveTextContent("이미 추가했습니다");
		await expect(input()).toHaveValue("로그인");
		await expect(input()).toHaveAttribute("aria-invalid", "true");
		await user.keyboard("2{Enter}");
		await expect(screen.queryByRole("alert")).toBeNull();
		await expect(tags().at(-1)).toBe("로그인2");
	},
};

/** 키보드만으로 오가고 제거한다. 빈 칸의 Backspace 는 먼저 마지막 태그로 가고, 한 번 더 눌러야 제거한다. */
export const Keyboard: Story = {
	...quiet,
	args: { defaultValue: ["하나", "둘", "셋"] },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(input());
		await user.keyboard("{Backspace}");
		await waitFor(() => expect(tag("셋")).toHaveFocus());
		await expect(tags()).toEqual(["하나", "둘", "셋"]);
		await user.keyboard("{Backspace}");
		await expect(tags()).toEqual(["하나", "둘"]);
		await waitFor(() => expect(tag("둘")).toHaveFocus());
		await user.keyboard("{ArrowLeft}");
		await waitFor(() => expect(tag("하나")).toHaveFocus());
		await user.keyboard("{Delete}");
		await expect(tags()).toEqual(["둘"]);
		await waitFor(() => expect(tag("둘")).toHaveFocus());
		// 끝의 태그에서 → 와, 글자를 치는 것은 입력칸으로 간다.
		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(input()).toHaveFocus());
		await user.keyboard("{ArrowLeft}");
		await waitFor(() => expect(tag("둘")).toHaveFocus());
		await user.keyboard("ab{Enter}");
		await expect(tags()).toEqual(["둘", "ab"]);
		// 마지막 하나를 제거해도 포커스를 잃지 않는다.
		await user.keyboard("{Backspace}{Backspace}");
		await waitFor(() => expect(tag("둘")).toHaveFocus());
		await user.keyboard("{Backspace}");
		await waitFor(() => expect(input()).toHaveFocus());
		await expect(tags()).toEqual([]);
		// 누르고 있는 Backspace 가 태그까지 이어서 제거하지 않는다.
		await user.keyboard("가{Enter}나다{Backspace>8/}");
		await expect(tags()).toEqual(["가"]);
	},
};

/** 태그의 × 와 빈자리 누르기 */
export const Pointer: Story = {
	...quiet,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("button", { name: "로그인 제거" }));
		await expect(tags()).toEqual(["서울, 부산"]);
		await user.click(screen.getByRole("button", { name: "서울, 부산 제거" }));
		await expect(tags()).toEqual([]);
		await waitFor(() => expect(input()).toHaveFocus());
		await user.keyboard("가{Enter}");
		input().blur();
		// 태그의 오른쪽 위, 입력칸이 아닌 테두리 안쪽
		const box = canvasElement.querySelector<HTMLElement>("[data-tag-input]")!;
		await user.click(box, { position: { x: box.getBoundingClientRect().width - 2, y: 2 } });
		await expect(input()).toHaveFocus();
	},
};

/** 조합을 끝내는 Enter 로는 추가하지 않는다. Safari 는 그 키를 `keyCode` 229 로만 알린다. */
export const ComposingEnter: Story = {
	...quiet,
	args: { defaultValue: [] },
	play: async () => {
		const [commands, user] = [await browserCommands(), await trustedUserEvent()];
		if (!commands || !user) return;
		await user.click(input());
		if (navigator.userAgent.includes("Chrome/")) {
			await commands.composeAndPressEnter("회의");
			await expect(tags()).toEqual([]);
			await expect(input()).toHaveValue("회의");
		} else await user.keyboard("회의");
		const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
		Object.defineProperty(enter, "keyCode", { value: 229 });
		input().dispatchEvent(enter);
		await expect(tags()).toEqual([]);
		await user.keyboard("{Enter}");
		await expect(tags()).toEqual(["회의"]);
	},
};

/** 칸을 떠나면 치던 글도 태그가 된다. 다른 앱으로 창을 옮긴 것은 떠난 것이 아니다. */
export const LeavingAdds: Story = {
	...quiet,
	args: { defaultValue: ["가"] },
	render: (args) => (
		<>
			<TagInput {...args} />
			<Button label="다음" />
		</>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(input());
		await user.keyboard("나");
		input().dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
		await expect(tags()).toEqual(["가"]);
		await user.click(screen.getByRole("button", { name: "다음" }));
		await waitFor(() => expect(tags()).toEqual(["가", "나"]));
		// 이미 있는 값은 조용히 비운다. 잃는 것이 없다.
		await user.click(input());
		await user.keyboard("가{Tab}");
		await waitFor(() => expect(input()).toHaveValue(""));
		await expect(tags()).toEqual(["가", "나"]);
		await expect(screen.queryByRole("alert")).toBeNull();
	},
};

const paste = (text: string) => {
	const clipboardData = new DataTransfer();
	clipboardData.setData("text/plain", text);
	const event = new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true });
	// Firefox 는 만든 이벤트의 글을 비운다.
	if (event.clipboardData?.getData("text/plain") !== text)
		Object.defineProperty(event, "clipboardData", { value: clipboardData });
	return input().dispatchEvent(event);
};

/** 여러 줄을 붙여 넣으면 줄마다 태그가 된다. 받지 않은 것은 칸에 남겨 고치게 한다. 한 줄은 그냥 붙는다. */
export const Paste: Story = {
	...quiet,
	args: { defaultValue: [], validate: (value) => (value.length > 4 ? "4자 이하로 입력하세요." : undefined) },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(input());
		await expect(paste("한 줄, 쉼표")).toBe(true);
		await expect(paste("가, 나\n\n다\r\n너무 긴 값\n가, 나")).toBe(false);
		await waitFor(() => expect(tags()).toEqual(["가, 나", "다"]));
		await expect(input()).toHaveValue("너무 긴 값");
		await expect(screen.getByRole("alert")).toHaveTextContent("4자 이하로 입력하세요.");
	},
};

export const PasteByComma: Story = {
	...quiet,
	args: { defaultValue: [], splitsOn: "comma" },
	play: async () => {
		input().focus();
		await expect(paste("가, 나,,다")).toBe(false);
		await waitFor(() => expect(tags()).toEqual(["가", "나", "다"]));
	},
};

const sent = fn<(values: FormDataEntryValue[]) => void>();

const InForm = () => {
	const [value, setValue] = useState<string[]>([]);
	return (
		<Form onSubmit={(_, event) => sent(new FormData(event.currentTarget).getAll("tags"))}>
			<Field label="태그" name="tags" description="Enter로 추가합니다" isRequired>
				<TagInput
					name="tags"
					value={value}
					onChange={setValue}
					validate={(next) => (next.includes("/") ? "/는 쓸 수 없습니다." : undefined)}
				/>
			</Field>
			<Button type="submit" label="저장" />
		</Form>
	);
};

/** `Field` 의 이름, 설명, 필수, 오류를 받고 값마다 하나씩 폼에 실린다. 받지 않은 글이 남아 있으면 폼을 막는다. */
export const InFieldAndForm: Story = {
	...quiet,
	render: () => <InForm />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		sent.mockClear();
		const box = screen.getByRole<HTMLInputElement>("textbox", { name: /태그/ });
		await expect(box).toHaveAccessibleDescription("Enter로 추가합니다");
		const save = screen.getByRole("button", { name: "저장" });
		await user.click(save);
		await expect(sent).not.toHaveBeenCalled();
		await waitFor(() => expect(box).toHaveFocus());
		await waitFor(() => expect(box).toHaveAttribute("aria-invalid", "true"));

		await user.keyboard("가{Enter}");
		await waitFor(() => expect(box).not.toHaveAttribute("aria-invalid", "true"));
		await user.keyboard("나/다");
		await user.click(save);
		await expect(sent).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getAllByText("/는 쓸 수 없습니다.")).toHaveLength(1));
		await expect(box).toHaveFocus();
		await user.keyboard("{Backspace}{Backspace}");
		await expect(box).toHaveValue("나");
		// 치던 글도 함께 나간다.
		await user.click(save);
		await waitFor(() => expect(sent.mock.calls).toEqual([[["가", "나"]]]));
		// 빈 칸의 Enter 는 폼을 보낸다.
		await user.click(box);
		await user.keyboard("{Enter}");
		await waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
	},
};

/** 막힌 것과 읽기 전용. 읽기 전용은 태그를 오가며 읽을 수 있고 제거할 수 없다. */
export const DisabledAndReadOnly: Story = {
	...quiet,
	render: () => (
		<>
			<TagInput aria-label="막힘" defaultValue={["가"]} name="off" isDisabled />
			<TagInput aria-label="읽기" defaultValue={["나"]} isReadOnly />
		</>
	),
	play: async ({ canvasElement }) => {
		await expect(screen.queryByRole("button", { name: "나 제거" })).toBeNull();
		await expect(screen.getByRole("textbox", { name: "막힘" })).toBeDisabled();
		await expect(canvasElement.querySelector('[name="off"]')).toBeDisabled();
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("textbox", { name: "읽기" }));
		await user.keyboard("{Backspace}");
		await waitFor(() => expect(tag("나")).toHaveFocus());
		await user.keyboard("{Backspace}");
		await expect(tag("나")).toBeInTheDocument();
	},
};

/** 되돌리면 처음 태그로 돌아가고 치던 글이 비워진다. */
export const Reset: Story = {
	...quiet,
	render: () => (
		<form>
			<TagInput aria-label="태그" defaultValue={["가"]} name="tags" />
			<button type="reset">초기화</button>
		</form>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(input());
		await user.keyboard("나{Enter}다{Enter}");
		await user.click(screen.getByRole("button", { name: "초기화" }));
		await waitFor(() => expect(tags()).toEqual(["가"]));
	},
};

/** 한 줄일 때 높이는 글 입력과 같고, 태그가 많으면 줄이 는다. */
export const Densities: Story = {
	...quiet,
	render: () => (
		<DensityRows>
			<div style={{ display: "flex", width: 300 }}>
				<TextInput aria-label="기준" data-part="text" />
			</div>
			<TagInput aria-label="빈" />
			<TagInput aria-label="태그" defaultValue={["가"]} />
			<TagInput aria-label="많음" defaultValue={["대한민국", "서울특별시", "강남구 역삼동", "테헤란로"]} />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const rows: number[][] = readDensities(canvasElement, (row) =>
			["기준", "빈", "태그", "많음"].map((name) => {
				const shell = row.getByRole("textbox", { name }).closest('[class*="ui:border-control"]')!;
				return shell.getBoundingClientRect().height;
			}),
		);
		for (const [base, empty, one, many] of rows) {
			await expect([empty, one]).toEqual([base, base]);
			await expect(many).toBeGreaterThan(base! + 20);
		}
	},
};
