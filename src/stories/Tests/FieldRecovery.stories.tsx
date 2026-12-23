import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { Form } from "../../form/Form.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox, CheckboxGroup } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { casesOf } from "../test-utils/cases.ts";

/**
 * `Field name` 안에서 한 번 막힌 폼이, 값을 고치면 다시 나가는지 잰다.
 *
 * `Field` 는 컨트롤의 입력에서 오류를 읽는다. 그것을 컨트롤에 `isInvalid` 로 되돌려주면 react-aria 가 `Invalid value.` 로 다시 적어
 * 고쳐도 영영 막힌다. 날짜와 시각은 `Tests/DateSubmit` 이 잰다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const onSubmit = fn<(value: FormDataEntryValue | null) => void>();
const send = (root: HTMLElement) => userEvent.click(within(root).getByRole("button", { name: "보내기" }));
const errorOf = (root: HTMLElement) => root.querySelector('[id][class*="text-danger-text"]')?.textContent ?? null;

const pick = async (open: HTMLElement) => {
	await userEvent.click(open);
	await userEvent.click(await screen.findByRole("option", { name: "가" }));
};

const CASES: Record<string, { control: ReactNode; fill: (root: HTMLElement) => Promise<void>; value: string }> = {
	Select: {
		control: (
			<Select name="x" isRequired>
				<SelectItem id="a">가</SelectItem>
			</Select>
		),
		fill: (root) => pick(root.querySelector<HTMLElement>("button[aria-haspopup]")!),
		value: "a",
	},
	Combobox: {
		control: (
			<Combobox name="x" isRequired>
				<ComboboxItem id="a">가</ComboboxItem>
			</Combobox>
		),
		fill: (root) => pick(root.querySelector<HTMLElement>("button[aria-haspopup]")!),
		value: "a",
	},
	NumberInput: {
		control: <NumberInput name="x" isRequired />,
		fill: async (root) => {
			await userEvent.type(within(root).getByRole("textbox"), "3");
			await userEvent.tab();
		},
		value: "3",
	},
	RadioGroup: {
		control: (
			<RadioGroup name="x" isRequired>
				<Radio value="a">가</Radio>
				<Radio value="b">나</Radio>
			</RadioGroup>
		),
		fill: (root) => userEvent.click(within(root).getByRole("radio", { name: "나" })),
		value: "b",
	},
	CheckboxGroup: {
		control: (
			<CheckboxGroup name="x" isRequired>
				<Checkbox value="a">가</Checkbox>
				<Checkbox value="b">나</Checkbox>
			</CheckboxGroup>
		),
		fill: (root) => userEvent.click(within(root).getByRole("checkbox", { name: "나" })),
		value: "b",
	},
	TextInput: {
		control: <TextInput name="x" required />,
		fill: (root) => userEvent.type(within(root).getByRole("textbox"), "글"),
		value: "글",
	},
};

export const RequiredThenFilled: Story = {
	render: () => (
		<>
			{Object.entries(CASES).map(([name, { control }]) => (
				<div key={name} data-case={name}>
					<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
						<Field label={name} name="x">
							{control}
						</Field>
						<Button type="submit">보내기</Button>
					</Form>
				</div>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		for (const root of casesOf(canvasElement)) {
			const name = root.dataset["case"]!;
			const { fill, value } = CASES[name]!;
			onSubmit.mockClear();
			// 두 번 보내도 같은 까닭이다. 두 번째에 `Invalid value.` 로 바뀌었었다.
			await send(root);
			await waitFor(() => expect(errorOf(root), `${name}: 까닭`).toBeTruthy());
			const reason = errorOf(root);
			await send(root);
			await expect(onSubmit, name).not.toHaveBeenCalled();
			await expect(errorOf(root), `${name}: 두 번째 까닭`).toBe(reason);
			await expect(reason, name).not.toBe("Invalid value.");

			await fill(root);
			await waitFor(() => expect(errorOf(root), `${name}: 고쳐도 오류가 남는다`).toBeNull());
			await send(root);
			await expect(onSubmit, `${name}: 고쳤는데 안 나간다`).toHaveBeenCalledTimes(1);
			await expect(onSubmit, name).toHaveBeenLastCalledWith(value);
		}
	},
};

/** 앱의 `validate` 는 부품이 값을 바꿀 때마다 다시 잰다. 처음 답이 남으면 틀린 값이 나간다. */
const ValidatedDemo = () => {
	const [memo, setMemo] = useState("");
	return (
		<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
			<Field label="수" name="x" validate={(value) => (Number(value) > 10 ? "10 까지입니다." : null)}>
				<NumberInput name="x" defaultValue={1} />
			</Field>
			<TextInput aria-label="메모" value={memo} onChange={(event) => setMemo(event.target.value)} />
			<Button type="submit">보내기</Button>
		</Form>
	);
};

export const ValidateFollowsValue: Story = {
	render: () => <ValidatedDemo />,
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		const number = within(canvasElement).getByRole("textbox", { name: "수" });
		const write = async (text: string) => {
			await userEvent.clear(number);
			await userEvent.type(number, text);
			await userEvent.tab();
		};
		await write("20");
		await send(canvasElement);
		await expect(onSubmit).not.toHaveBeenCalled();
		await waitFor(() => expect(errorOf(canvasElement)).toBe("10 까지입니다."));
		await write("7");
		await waitFor(() => expect(errorOf(canvasElement)).toBeNull());
		await send(canvasElement);
		await expect(onSubmit).toHaveBeenLastCalledWith("7");
	},
};
