import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { PasswordInput } from "../../../primitives/input/PasswordInput.tsx";

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];
const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];
const FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof PasswordInput> = {
	component: PasswordInput,

	tags: ["autodocs"],

	// 스타일·상태 prop 만 컨트롤로 노출한다(핸들러·className·prefix/suffix 등 비시각 prop 은 제외).
	parameters: {
		controls: {
			include: [
				"color",
				"size",
				"shape",
				"inputFieldStyle",
				"readonly",
				"disabled",
				"placeholder",
				"prefix",
				"suffix",
				"showLabel",
				"hideLabel",
			],
		},
	},

	argTypes: {
		prefix: { control: "text" },
		suffix: { control: "text" },

		color: { control: "select", options: COLOR },
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		inputFieldStyle: { control: "select", options: FIELD_STYLE },
		readonly: { control: "boolean" },
		disabled: { control: "boolean" },
		placeholder: { control: "text" },
		showLabel: { control: "text" },
		hideLabel: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof PasswordInput>;

export const Playground: Story = {
	args: { "aria-label": "비밀번호", defaultValue: "secret" },

	render: (args) => <PasswordInput {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByLabelText("비밀번호");
		await expect(input).toHaveAttribute("type", "password");

		const toggle = canvas.getByRole("button", { name: "비밀번호 표시" });
		await expect(toggle).toHaveAttribute("aria-pressed", "false");

		await userEvent.click(toggle);
		await expect(input).toHaveAttribute("type", "text");

		const pressed = canvas.getByRole("button", { name: "비밀번호 숨기기" });
		await expect(pressed).toBeInTheDocument();
		await expect(pressed).toHaveAttribute("aria-pressed", "true");
	},
};

export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PasswordInput aria-label="비활성" defaultValue="secret" disabled />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "비밀번호 표시" })).toBeDisabled();
	},
};
