import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";

import { Field } from "../../../form/Field.tsx";
import { NativeSelect } from "../../../primitives/select/NativeSelect.tsx";

const meta: Meta<typeof NativeSelect> = {
	component: NativeSelect,
	tags: ["autodocs"],
	parameters: { controls: { include: ["size", "shape", "isInvalid", "disabled"] } },
	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
		isInvalid: { control: "boolean" },
		disabled: { control: "boolean" },
	},
};
export default meta;
type Story = StoryObj<typeof NativeSelect>;

const options = (
	<>
		<option value="7">최근 7일</option>
		<option value="30">최근 30일</option>
	</>
);

const onChange = fn();

export const Playground: Story = {
	args: { "aria-label": "기간", children: options },
	render: (args) => <NativeSelect {...args} onChange={(event) => onChange(event.target.value)} />,
	play: async ({ canvas }) => {
		const select = canvas.getByRole("combobox", { name: "기간" });
		await userEvent.selectOptions(select, "30");
		await expect(onChange).toHaveBeenLastCalledWith("30");
		await expect(select).toHaveValue("30");
		// 화살표는 CSS 그림이다. `data:` 그림이면 엄격한 CSP 가 막는다.
		const image = getComputedStyle(select).backgroundImage;
		await expect(image).toContain("linear-gradient");
		await expect(image).not.toContain("url(");
	},
};

/** `Field` 가 라벨, 설명, 오류, 막힘을 잇는다. `<select>` 에는 읽기 전용이 없어 막는 것으로 대신한다. */
export const InField: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-4">
			<Field label="기간" description="그래프에 쓰는 기간" isInvalid errorMessage="기간을 골라 주세요">
				<NativeSelect>{options}</NativeSelect>
			</Field>
			<Field label="고정" isReadOnly>
				<NativeSelect>{options}</NativeSelect>
			</Field>
		</div>
	),
	play: async ({ canvas }) => {
		const select = canvas.getByRole("combobox", { name: "기간" });
		await expect(select).toBeInvalid();
		await expect(select).toHaveAccessibleDescription(/그래프에 쓰는 기간/);
		await expect(select).toHaveAccessibleDescription(/기간을 골라 주세요/);
		await expect(canvas.getByRole("combobox", { name: "고정" })).toBeDisabled();
	},
};
