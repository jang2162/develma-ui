import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { Form } from "../../form/Form.tsx";
import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";

/**
 * 오류가 생기면 낭독기가 읽는다. 눈에는 달라지는 것이 없다.
 *
 * 입력의 설명(`aria-describedby`)은 초점이 올 때만 읽히므로, 그 칸에 서서 치는 동안 생긴 오류는 모르고 지나간다. 읽히는 자리는 오류가
 * 없을 때부터 있어야 한다. 글과 함께 생긴 자리는 읽지 않는 낭독기가 있다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const LiveName = ({ description }: { description?: string }) => {
	const [value, setValue] = useState("");
	const isShort = value.length > 0 && value.length < 3;
	return (
		<Field
			label="이름"
			description={description}
			isInvalid={isShort}
			errorMessage={isShort ? `${3 - value.length}글자 더 적으세요` : undefined}
		>
			<TextInput value={value} onChange={(event) => setValue(event.target.value)} />
		</Field>
	);
};

const regionOf = (field: HTMLElement) => field.querySelector<HTMLElement>("[aria-live]")!;
const fieldOf = (input: HTMLElement) => input.closest<HTMLElement>('[class*="flex-col"]')!;

export const WhileTyping: Story = {
	render: () => <LiveName />,
	play: async ({ canvas }) => {
		const input = canvas.getByRole("textbox", { name: "이름" });
		const region = regionOf(fieldOf(input));
		await expect(region).toBeEmptyDOMElement();
		await expect(region).toHaveAttribute("aria-live", "polite");
		await userEvent.type(input, "가");
		await expect(region).toHaveTextContent("2글자 더 적으세요");
		await expect(input).toHaveAccessibleDescription("2글자 더 적으세요");
		await userEvent.type(input, "나");
		await expect(region).toHaveTextContent("1글자 더 적으세요");
		await expect(region.isConnected).toBe(true);
		await userEvent.type(input, "다");
		await expect(region).toBeEmptyDOMElement();
	},
};

/** 빈 자리가 칸을 벌리지 않는다. */
export const TakesNoRoom: Story = {
	render: () => (
		<>
			<LiveName />
			<LiveName description="세 글자 이상" />
		</>
	),
	play: async ({ canvas }) => {
		const [plain, described] = canvas.getAllByRole("textbox", { name: "이름" }).map(fieldOf) as [
			HTMLElement,
			HTMLElement,
		];
		const box = (element: Element) => element.getBoundingClientRect();
		const control = (field: HTMLElement) => box(field.querySelector(".input-field-wrapper")!);
		await expect(box(plain).bottom).toBe(control(plain).bottom);
		const gap = control(plain).top - box(plain.querySelector("label")!).bottom;
		await expect(gap).toBe(4);
		await expect(box(within(described).getByText("세 글자 이상")).top - control(described).bottom).toBe(gap);

		// 오류가 있을 때의 사이도 그대로다.
		await userEvent.type(within(described).getByRole("textbox"), "가");
		const error = within(described).getByText("2글자 더 적으세요");
		await expect(box(error).top - control(described).bottom).toBe(gap);
		await expect(box(within(described).getByText("세 글자 이상")).top - box(error).bottom).toBe(gap);
	},
};

const Signup = () => {
	const [errors, setErrors] = useState<Record<string, string>>();
	return (
		<Form aria-label="가입" validationErrors={errors} onSubmit={() => setErrors({ id: "이미 쓰는 아이디입니다" })}>
			<Field label="아이디" name="id" isRequired>
				<TextInput name="id" />
			</Field>
			<Field label="별명" name="nick" isRequired>
				<TextInput name="nick" />
			</Field>
			<Button type="submit" label="가입" />
		</Form>
	);
};

/**
 * 폼이 막히면 첫 틀린 칸으로 초점이 가고, 그때 그 칸의 오류가 읽힌다. 같은 글을 한 번 더 읽거나 아직 안 간 칸의 오류까지 한꺼번에 읽지
 * 않는다. 서버의 답은 초점이 안 옮겨 가므로 읽는다.
 */
export const OnSubmit: Story = {
	render: () => <Signup />,
	play: async ({ canvas }) => {
		const id = canvas.getByRole("textbox", { name: "아이디" });
		const nick = canvas.getByRole("textbox", { name: "별명" });
		const [idRegion, nickRegion] = [id, nick].map((input) => regionOf(fieldOf(input))) as [HTMLElement, HTMLElement];
		const submit = canvas.getByRole("button", { name: "가입" });

		await userEvent.click(submit);
		await waitFor(() => expect(idRegion).not.toBeEmptyDOMElement());
		await expect(id).toHaveFocus();
		await expect(id).toHaveAccessibleDescription(idRegion.textContent);
		for (const region of [idRegion, nickRegion]) await expect(region).toHaveAttribute("aria-live", "off");

		await userEvent.type(id, "shelf");
		await userEvent.type(nick, "책");
		await waitFor(() => expect(nickRegion).toBeEmptyDOMElement());
		for (const region of [idRegion, nickRegion]) await expect(region).toHaveAttribute("aria-live", "polite");

		await userEvent.click(submit);
		await waitFor(() => expect(idRegion).toHaveTextContent("이미 쓰는 아이디입니다"));
		await expect(idRegion).toHaveAttribute("aria-live", "polite");
	},
};
