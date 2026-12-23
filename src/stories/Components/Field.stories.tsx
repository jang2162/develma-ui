import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Checkbox, CheckboxGroup } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Slider } from "../../primitives/slider/Slider.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

const meta: Meta<typeof Field> = {
	component: Field,

	tags: ["autodocs"],

	argTypes: {
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Field>;

export const Playground: Story = {
	args: { label: "이름" },

	render: (args) => (
		<Field {...args}>
			<TextInput defaultValue="홍길동" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이름" });
		await expect(input).toBeInTheDocument();
		await expect(input).toHaveAccessibleName("이름");
	},
};

export const PropagatesValidationState: Story = {
	render: () => (
		<Field label="이메일" isInvalid isRequired>
			<TextInput defaultValue="x" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이메일" });
		await expect(input).toHaveAttribute("aria-invalid", "true");
		await expect(input).toBeRequired();
	},
};

export const WithDescription: Story = {
	render: () => (
		<Field label="이메일" description="회사 이메일을 입력하세요">
			<TextInput defaultValue="a@b.com" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByLabelText("이메일");
		await expect(input).toHaveAccessibleDescription("회사 이메일을 입력하세요");
	},
};

export const WithError: Story = {
	render: () => (
		<Field label="이메일" errorMessage="형식이 올바르지 않습니다" isInvalid>
			<TextInput defaultValue="invalid" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByLabelText("이메일");
		await expect(input).toHaveAccessibleDescription("형식이 올바르지 않습니다");
		await expect(input).toHaveAttribute("aria-invalid", "true");
	},
};

export const Required: Story = {
	render: () => (
		<Field label="비밀번호" isRequired>
			<TextInput defaultValue="secret" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByLabelText(/비밀번호/);
		await expect(input).toBeRequired();
		await expect(canvas.getByText("*")).toBeInTheDocument();
	},
};

export const Disabled: Story = {
	render: () => (
		<Field label="아이디" isDisabled>
			<TextInput defaultValue="user01" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByLabelText("아이디");
		await expect(input).toBeDisabled();
	},
};

export const ReadOnly: Story = {
	render: () => (
		<Field label="메모" isReadOnly>
			<TextInput defaultValue="고정" />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "메모" });
		await expect(input).toHaveAttribute("readonly");
	},
};

export const WithCheckboxGroup: Story = {
	render: () => (
		<Field label="관심사">
			<CheckboxGroup defaultValue={["a"]}>
				<Checkbox value="a">디자인</Checkbox>
				<Checkbox value="b">개발</Checkbox>
				<Checkbox value="c">기획</Checkbox>
			</CheckboxGroup>
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("관심사")).toBeInTheDocument();
		const group = canvas.getByRole("group", { name: "관심사" });
		await expect(group).toBeInTheDocument();
		await expect(canvas.getAllByRole("checkbox")).toHaveLength(3);
	},
};

export const WithRadioGroup: Story = {
	render: () => (
		<Field label="테마">
			<RadioGroup defaultValue="light">
				<Radio value="light">라이트</Radio>
				<Radio value="dark">다크</Radio>
			</RadioGroup>
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("테마")).toBeInTheDocument();
		const group = canvas.getByRole("radiogroup", { name: "테마" });
		await expect(group).toBeInTheDocument();
	},
};

// Field 는 RAC 그룹 입력(NumberInput 등)에도 aria-labelledby 로 접근명을 배선한다.
// 입력이 자체 aria-label 을 갖고 있어도 Field 의 라벨이 이겨야 한다 — react-aria 가
// 둘을 합치면서 입력 자신의 id 를 자기참조로 덧붙이면 접근명에 "값"이 섞여 오염된다.
export const WithNumberInput: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Field label="수량">
			<NumberInput aria-label="이 이름은 지면 안 된다" defaultValue={1} />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// Field 의 라벨이 접근명이 된다 (aria-labelledby > aria-label)
		const input = canvas.getByRole("textbox", { name: "수량" });
		await expect(input).toHaveAccessibleName("수량");

		// 배선이 끊겨 입력 자체 aria-label 이 살아남는 회귀도 막는다
		await expect(canvas.queryByRole("textbox", { name: "이 이름은 지면 안 된다" })).toBeNull();

		// 스텝퍼 접근명은 Field 라벨에 오염되지 않고 그대로 유지된다
		await expect(canvas.getByRole("button", { name: "증가" })).toBeInTheDocument();
		await expect(canvas.getByRole("button", { name: "감소" })).toBeInTheDocument();
	},
};

// Field 는 role=group RAC 컨트롤(Slider 등)에도 aria-labelledby 로 접근명을
// 배선한다. RAC 가 그룹 id 를 강제로 끼워 넣는 결함(값이 이름에 섞임, 예:
// "40 음량")이 있어 Slider 가 Field 의 실제 <label> id 를 직접 참조하도록
// 정정한다(Slider.tsx createCleanLabelledbyRef) — 그 결과가 깨끗한지 확인.
export const WithSlider: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Field label="음량">
			<Slider defaultValue={40} />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const thumb = canvas.getByRole("slider");
		await expect(thumb).toHaveAccessibleName("음량");
	},
};

// range(thumb 2개) + Field 조합의 접근명 오염 회귀 가드.
//
// RAC useSliderThumb 는 매 thumb 의 aria-labelledby 에 그룹(role=group) 자신의
// id 를 강제로 끼워 넣는다. Field 통합 시 그 그룹은 리터럴 aria-label 없이
// aria-labelledby 만 가지므로(Field 가 aria-labelledby 로만 라벨을 배선한다),
// 그룹이 "참조 대상"으로 재계산될 때 실측(Chromium)상 자신의 aria-labelledby
// 체인을 따라가지 못하고 콘텐츠 폴백으로 빠진다 — 그 폴백이 그룹의 자손인
// "반대쪽" thumb 의 접근명까지 끌어와 섞인다("최솟값 최댓값 가격대"처럼).
// Slider 는 이 조합에서만 group 참조를 걷어내고 자기 자신 + Field 의 실제
// <label> 엘리먼트 id 만 남기도록 aria-labelledby 를 정정한다(Slider.tsx
// createCleanLabelledbyRef). 정확일치로 단언해야 부분일치(distinctness)로는
// 못 잡는 교차오염 결함을 잡는다.
export const WithRangeSlider: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Field label="가격대">
			<Slider defaultValue={[20, 80]} minValue={0} maxValue={100} />
		</Field>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const [min, max] = canvas.getAllByRole("slider");

		await expect(min).toHaveAccessibleName("최솟값 가격대");
		await expect(max).toHaveAccessibleName("최댓값 가격대");

		// 교차오염 회귀 가드 — 반대쪽 thumb 의 역할 라벨이 섞이면 안 된다.
		await expect(min).not.toHaveAccessibleName(/최댓값/);
		await expect(max).not.toHaveAccessibleName(/최솟값/);
	},
};

export const Showcase: Story = {
	render: () => (
		<div className="flex max-w-sm flex-col gap-5">
			<Field label="기본">
				<TextInput placeholder="입력하세요" />
			</Field>
			<Field label="설명 포함" description="도움말 텍스트">
				<TextInput placeholder="입력하세요" />
			</Field>
			<Field label="필수" isRequired>
				<TextInput placeholder="입력하세요" />
			</Field>
			<Field label="필수 + 설명" isRequired description="8자 이상 입력하세요">
				<TextInput placeholder="입력하세요" />
			</Field>
			<Field label="에러" errorMessage="필수 항목입니다" isInvalid>
				<TextInput defaultValue="" />
			</Field>
			<Field
				label="에러 우선(설명 숨김)"
				description="이 설명은 에러가 있으면 숨겨진다"
				errorMessage="형식이 올바르지 않습니다"
				isInvalid
			>
				<TextInput defaultValue="invalid" />
			</Field>
			<Field label="isInvalid만(메시지 없음)" isInvalid>
				<TextInput defaultValue="x" />
			</Field>
			<Field label="읽기전용" isReadOnly>
				<TextInput defaultValue="고정" />
			</Field>
			<Field label="비활성" isDisabled>
				<TextInput defaultValue="고정값" />
			</Field>
			<Field label="필수 + 비활성" isRequired isDisabled>
				<TextInput defaultValue="고정값" />
			</Field>
			<Field label="체크박스 그룹" description="여러 개 선택 가능">
				<CheckboxGroup defaultValue={["a"]}>
					<Checkbox value="a">디자인</Checkbox>
					<Checkbox value="b">개발</Checkbox>
				</CheckboxGroup>
			</Field>
			<Field label="라디오 그룹" isRequired>
				<RadioGroup defaultValue="light" orientation="horizontal">
					<Radio value="light">라이트</Radio>
					<Radio value="dark">다크</Radio>
				</RadioGroup>
			</Field>
			<Field label="라디오 그룹 에러" errorMessage="하나를 선택하세요" isInvalid>
				<RadioGroup>
					<Radio value="a">A</Radio>
					<Radio value="b">B</Radio>
				</RadioGroup>
			</Field>
		</div>
	),
};

/** 오류는 입력 바로 아래에, 설명은 그 아래에 남는다. 낭독기에는 둘 다 전해진다. */
export const ErrorKeepsDescription: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Field label="이름" description="세 글자 이상" isInvalid errorMessage="너무 짧습니다">
			<TextInput defaultValue="ab" />
		</Field>
	),
	play: async ({ canvas }) => {
		const input = canvas.getByRole("textbox", { name: "이름" });
		const error = canvas.getByText("너무 짧습니다");
		const description = canvas.getByText("세 글자 이상");
		const top = (element: Element) => element.getBoundingClientRect().top;
		await expect(top(input) < top(error) && top(error) < top(description)).toBe(true);
		await expect(input).toHaveAccessibleDescription(/너무 짧습니다/);
		await expect(input).toHaveAccessibleDescription(/세 글자 이상/);
		await expect([getComputedStyle(error).color, getComputedStyle(description).color]).toEqual([
			uiColor("danger-text"),
			uiColor("muted"),
		]);
		await expect(getComputedStyle(input.closest(".input-field-wrapper")!).borderTopColor).toBe(uiColor("danger-text"));
	},
};
