import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within, waitFor } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { Form } from "../../form/Form.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";

const meta: Meta<typeof Form> = {
	component: Form,

	tags: ["autodocs"],
};

export default meta;

type Story = StoryObj<typeof Form>;

// 통과 제출 → onSubmit(values). values 는 FormData 평면객체(절대값).
export const SubmitValues: Story = {
	args: { onSubmit: fn() },

	parameters: { controls: { disable: true } },

	render: (args) => (
		<Form {...args}>
			<Field label="이메일" name="email">
				<TextInput name="email" defaultValue="a@b.com" />
			</Field>
			<Field label="이름" name="username">
				<TextInput name="username" defaultValue="홍길동" />
			</Field>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "제출" }));

		await expect(args.onSubmit).toHaveBeenCalledTimes(1);
		const [values] = (args.onSubmit as ReturnType<typeof fn>).mock.calls[0];
		await expect(values).toEqual({ email: "a@b.com", username: "홍길동" });
	},
};

// 네이티브 required 빈 제출 → onSubmit 미호출 + Field 에러 표시 + 첫 무효 필드 포커스.
export const NativeRequired: Story = {
	args: { onSubmit: fn() },

	parameters: { controls: { disable: true } },

	render: (args) => (
		<Form {...args}>
			<Field label="이메일" name="email" isRequired>
				<TextInput name="email" type="email" />
			</Field>
			<Field label="이름" name="username" isRequired>
				<TextInput name="username" />
			</Field>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const emailInput = canvas.getByRole("textbox", { name: /이메일/ });

		await userEvent.click(canvas.getByRole("button", { name: "제출" }));

		// 브라우저 네이티브 제약이 제출을 막았다 — onSubmit 미호출.
		await expect(args.onSubmit).not.toHaveBeenCalled();

		// email Field 에 (브라우저) 에러 메시지가 표시되고 aria-invalid 가 걸린다.
		await expect(emailInput).toHaveAttribute("aria-invalid", "true");
		const describedBy = emailInput.getAttribute("aria-describedby");
		await expect(describedBy).toBeTruthy();
		const errorNode = document.getElementById(describedBy as string);
		await expect(errorNode?.textContent?.trim()).toBeTruthy();

		// 첫 무효 필드(email)가 포커스됐다.
		await expect(document.activeElement).toBe(emailInput);
	},
};

// 서버 에러 자동 표시 — validationErrors → 해당 Field. aria 배선은 RAC/Field 실제 출력으로 실측.
export const ServerError: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Form validationErrors={{ email: "이미 사용 중인 이메일입니다" }}>
			<Field label="이메일" name="email">
				<TextInput name="email" defaultValue="a@b.com" />
			</Field>
			<Field label="이름" name="username">
				<TextInput name="username" defaultValue="홍길동" />
			</Field>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const emailInput = canvas.getByRole("textbox", { name: "이메일" });
		const usernameInput = canvas.getByRole("textbox", { name: "이름" });

		// email Field 에만 서버 에러가 뜬다.
		await expect(emailInput).toHaveAttribute("aria-invalid", "true");
		const errorId = emailInput.getAttribute("aria-describedby");
		await expect(errorId).toBeTruthy();
		await expect(document.getElementById(errorId as string)?.textContent).toBe("이미 사용 중인 이메일입니다");

		// 다른 Field 는 무에러.
		await expect(usernameInput).not.toHaveAttribute("aria-invalid", "true");
		await expect(canvas.queryByText("이미 사용 중인 이메일입니다")).toBe(document.getElementById(errorId as string));
	},
};

// 커스텀 validate — 위반 값 차단 + 표시, 통과 값 제출.
export const CustomValidate: Story = {
	args: { onSubmit: fn() },

	parameters: { controls: { disable: true } },

	render: (args) => (
		<Form {...args}>
			<Field label="비밀번호" name="password" validate={(v) => (v.length < 8 ? "8자 이상 입력하세요" : null)}>
				<TextInput name="password" />
			</Field>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "비밀번호" });
		const submit = canvas.getByRole("button", { name: "제출" });

		// 위반 값 → 차단 + 메시지.
		await userEvent.type(input, "short");
		await userEvent.click(submit);
		await expect(args.onSubmit).not.toHaveBeenCalled();
		const errorId = input.getAttribute("aria-describedby");
		await expect(document.getElementById(errorId as string)?.textContent).toBe("8자 이상 입력하세요");

		// 통과 값 → onSubmit 호출 + values.
		await userEvent.clear(input);
		await userEvent.type(input, "longenough");
		await userEvent.click(submit);
		await expect(args.onSubmit).toHaveBeenCalledTimes(1);
		const [values] = (args.onSubmit as ReturnType<typeof fn>).mock.calls[0];
		await expect(values).toEqual({ password: "longenough" });
	},
};

// 수동 override 우선 — 수동 isInvalid+errorMessage 가 서버 에러(같은 name)를 덮는다.
export const ManualOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Form validationErrors={{ email: "서버 에러(가려져야 함)" }}>
			<Field label="이메일" name="email" isInvalid errorMessage="수동 에러가 이긴다">
				<TextInput name="email" defaultValue="a@b.com" />
			</Field>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이메일" });
		const errorId = input.getAttribute("aria-describedby");
		await expect(document.getElementById(errorId as string)?.textContent).toBe("수동 에러가 이긴다");
		await expect(canvas.queryByText("서버 에러(가려져야 함)")).toBeNull();
	},
};

// 에러 색 = text-danger-text — 참조 스와치 대조("다르다≠옳다" 금지).
export const ErrorColor: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Form validationErrors={{ email: "에러 텍스트" }}>
			<Field label="이메일" name="email">
				<TextInput name="email" defaultValue="a@b.com" />
			</Field>
			<span data-ref-danger className="text-danger-text">
				참조
			</span>
			<button type="submit">제출</button>
		</Form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이메일" });
		const errorNode = document.getElementById(input.getAttribute("aria-describedby") as string) as HTMLElement;
		const reference = canvasElement.querySelector<HTMLElement>("[data-ref-danger]") as HTMLElement;

		await expect(errorNode.textContent).toBe("에러 텍스트");
		await expect(getComputedStyle(errorNode).color).toBe(getComputedStyle(reference).color);
	},
};

// reset → 표시된 에러가 사라진다.
export const ResetClearsError: Story = {
	args: { onSubmit: fn() },

	parameters: { controls: { disable: true } },

	render: (args) => (
		<Form {...args}>
			<Field label="이름" name="username" isRequired>
				<TextInput name="username" />
			</Field>
			<button type="submit">제출</button>
			<button type="reset">초기화</button>
		</Form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: /이름/ });

		await userEvent.click(canvas.getByRole("button", { name: "제출" }));
		await expect(input).toHaveAttribute("aria-invalid", "true");

		await userEvent.click(canvas.getByRole("button", { name: "초기화" }));
		await expect(input).not.toHaveAttribute("aria-invalid", "true");
	},
};

// 서버 에러: 사용자 편집으로 숨긴 뒤 무관한 부모 리렌더가 되살리지 않는다(내용 gate).
// 새 서버 메시지(다른 문자열)로 바뀌면 다시 표시한다.
export const ServerErrorPersistsAcrossRerender: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		// 인라인 validationErrors={{...}} 는 RAC Form 이 매 렌더 새 객체로 준다 — 실제 사용 패턴.
		const RerenderHarness = () => {
			const [tick, setTick] = useState(0);
			const [serverMessage, setServerMessage] = useState<string | undefined>("이미 사용 중인 이메일입니다");
			return (
				<div className="flex flex-col gap-2">
					<Form validationErrors={serverMessage ? { email: serverMessage } : {}}>
						<Field label="이메일" name="email">
							<TextInput name="email" defaultValue="a@b.com" />
						</Field>
						<button type="submit">제출</button>
					</Form>
					<button type="button" data-testid="rerender" onClick={() => setTick((value) => value + 1)}>
						부모 리렌더 {tick}
					</button>
					<button
						type="button"
						data-testid="new-server-error"
						onClick={() => setServerMessage("다른 이메일을 사용하세요")}
					>
						새 서버에러
					</button>
				</div>
			);
		};
		return <RerenderHarness />;
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이메일" });

		// (0) 서버 에러가 표시된다.
		await expect(input).toHaveAttribute("aria-invalid", "true");

		// (1) 사용자가 편집하면 숨겨진다.
		await userEvent.type(input, "z");
		await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid", "true"));

		// (2) 무관한 부모 리렌더(새 validationErrors 객체 identity)로는 되살아나지 않는다.
		await userEvent.click(canvas.getByTestId("rerender"));
		await expect(input).not.toHaveAttribute("aria-invalid", "true");
		await userEvent.click(canvas.getByTestId("rerender"));
		await expect(input).not.toHaveAttribute("aria-invalid", "true");

		// (3) 새 서버 메시지(다른 문자열)로 바뀌면 다시 표시하고, 텍스트도 새 값.
		await userEvent.click(canvas.getByTestId("new-server-error"));
		await expect(input).toHaveAttribute("aria-invalid", "true");
		const errorId = input.getAttribute("aria-describedby");
		await expect(document.getElementById(errorId as string)?.textContent).toBe("다른 이메일을 사용하세요");
	},
};

// 같은-메시지 재제출: 서버가 동일 문자열을 또 반환해도 재제출마다 다시 표시된다(제출 generation).
// 내용 gate 만으로는 못 잡는 invisible-rejection 가드.
export const SameServerMessageOnResubmit: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const ResubmitHarness = () => {
			// 서버가 매 제출마다 "같은" 거부 메시지를 반환하는 상황(예: 이미 쓰인 이메일 → 다른 이미
			// 쓰인 이메일로 바꿔 재제출). 제출 때마다 동일 내용을 새 객체로 세팅한다.
			const message = "이미 사용 중인 이메일입니다";
			const [errors, setErrors] = useState<Record<string, string>>({ email: message });
			return (
				<Form validationErrors={errors} onSubmit={() => setErrors({ email: message })}>
					<Field label="이메일" name="email">
						<TextInput name="email" defaultValue="a@b.com" />
					</Field>
					<button type="submit">제출</button>
				</Form>
			);
		};
		return <ResubmitHarness />;
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "이메일" });
		const message = "이미 사용 중인 이메일입니다";

		// (0) 서버 에러 표시.
		await expect(input).toHaveAttribute("aria-invalid", "true");

		// (1) 사용자 편집으로 숨김.
		await userEvent.type(input, "z");
		await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid", "true"));

		// (2) 동일 validationErrors(같은 문자열)로 재제출 → 에러 재표시(거부가 조용히 삼켜지면 안 됨).
		await userEvent.click(canvas.getByRole("button", { name: "제출" }));
		await expect(input).toHaveAttribute("aria-invalid", "true");
		const errorId = input.getAttribute("aria-describedby");
		await expect(document.getElementById(errorId as string)?.textContent).toBe(message);
	},
};
