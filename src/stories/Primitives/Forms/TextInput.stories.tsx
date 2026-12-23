import type { Meta, StoryObj } from "@storybook/react-vite";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { TextInput } from "../../../primitives/input/TextInput.tsx";

const meta: Meta<typeof TextInput> = {
	component: TextInput,

	tags: ["autodocs"],

	argTypes: {
		prefix: { control: "text" },
		suffix: { control: "text" },

		color: {
			control: "select",
			options: ["default", ...Object.values(SEMANTIC_COLOR_MAP)],
		},

		size: { control: "select" },

		shape: { control: "select" },

		inputFieldStyle: {
			control: "select",
			options: ["default", "plain"],
		},

		readonly: { control: "boolean" },

		disabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof TextInput>;

export const Default: Story = {
	args: {
		placeholder: "텍스트를 입력하세요",
		defaultValue: "sample text",
	},

	render: (props) => {
		return <TextInput {...props} />;
	},
};

export const States: Story = {
	render: () => {
		return (
			<div className="flex flex-col gap-3">
				<TextInput defaultValue="기본 (편집 가능)" />
				<TextInput defaultValue="readonly (포커스해도 강조 없음)" readonly />
				<TextInput defaultValue="disabled" disabled />
			</div>
		);
	},
};

export const StatesByStyle: Story = {
	render: () => {
		const styles = ["default", "plain"] as const;

		return (
			<div className="flex flex-col gap-6">
				{styles.map((inputFieldStyle) => (
					<div key={inputFieldStyle} className="flex flex-col gap-2">
						<div className="text-muted text-sm">{inputFieldStyle}</div>
						<div className="flex flex-wrap gap-3">
							<TextInput inputFieldStyle={inputFieldStyle} defaultValue="기본" />
							<TextInput inputFieldStyle={inputFieldStyle} defaultValue="readonly" readonly />
							<TextInput inputFieldStyle={inputFieldStyle} defaultValue="disabled" disabled />
						</div>
					</div>
				))}
			</div>
		);
	},
};
