import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { Textarea } from "../../../primitives/input/Textarea.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];
const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "sharp-corner"];
const FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof Textarea> = {
	component: Textarea,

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
				"rows",
				"placeholder",
				"prefix",
				"suffix",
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
		rows: { control: { type: "number", min: 1 } },
		placeholder: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Textarea>;

export const Playground: Story = {
	args: { placeholder: "여러 줄 입력", rows: 4, "aria-label": "메모" },

	render: (args) => <Textarea {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ta = canvas.getByRole("textbox", { name: "메모" });
		await userEvent.type(ta, "첫째 줄");
		await expect(ta).toHaveValue("첫째 줄");

		// 여러 줄 입력은 컨테이너 폭을 채운다(InputBox inline-flex 를 w-full 로 확장). 회귀 가드.
		const field = ta.closest(".input-field-wrapper");
		await expect(field).toHaveClass("ui:w-full");
	},
};

export const States: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-3">
			<Textarea aria-label="기본" defaultValue="기본 (편집 가능)" rows={3} />
			<Textarea aria-label="읽기전용" defaultValue="readonly" rows={3} readonly />
			<Textarea aria-label="비활성" defaultValue="disabled" rows={3} disabled />
		</div>
	),
};

/** 안 주면 세 줄이고, 위아래 여백은 크기 3단계를 따른다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Textarea aria-label="메모" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		// 테두리 2 + 위아래 여백 + 세 줄
		const heights = readDensities(canvasElement, (row) => {
			const textarea = row.getByRole("textbox", { name: "메모" });
			return textarea.closest(".input-field-wrapper")!.getBoundingClientRect().height;
		});
		await expect(heights).toEqual([2 + 8 + 19.5 * 3, 2 + 14 + 21 * 3, 2 + 20 + 24 * 3]);
	},
};
