import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { SearchInput } from "../../../primitives/input/SearchInput.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];
const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];
const FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof SearchInput> = {
	component: SearchInput,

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
				"clearLabel",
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
		placeholder: { control: "text" },
		clearLabel: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof SearchInput>;

export const Playground: Story = {
	args: { "aria-label": "검색", placeholder: "검색어 입력" },

	render: (args) => <SearchInput {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("searchbox", { name: "검색" });

		await userEvent.type(input, "쿼리");
		await expect(input).toHaveValue("쿼리");

		const clear = canvas.getByRole("button", { name: "검색어 지우기" });

		await expect(getComputedStyle(clear).color).toBe(uiColor("muted"));
		await userEvent.click(clear);
		await expect(input).toHaveValue("");
	},
};

export const EscapeClears: Story = {
	parameters: { controls: { disable: true } },

	args: { "aria-label": "검색2" },

	render: (args) => <SearchInput {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("searchbox", { name: "검색2" });
		await userEvent.type(input, "abc");
		await expect(input).toHaveValue("abc");
		await userEvent.type(input, "{Escape}");
		await expect(input).toHaveValue("");
	},
};

// controlled 모드: value 가 주어지면 내부 state 를 우회하고 부모가 값을 소유한다.
// clear() 는 내부 state 를 건드리지 않으므로 onClear 가 값을 비우는 유일한 통로다.
const ControlledSearch = () => {
	const [value, setValue] = useState("초기값");

	return (
		<SearchInput
			aria-label="controlled"
			value={value}
			onChange={(e) => setValue(e.target.value)}
			onClear={() => setValue("")}
		/>
	);
};

export const Controlled: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ControlledSearch />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("searchbox", { name: "controlled" });

		// 부모 state 가 초기값을 소유한다
		await expect(input).toHaveValue("초기값");

		// 타이핑 → onChange 경유로 부모가 갱신 → 값 반영
		await userEvent.clear(input);
		await userEvent.type(input, "쿼리");
		await expect(input).toHaveValue("쿼리");

		// clear 버튼 → onClear 경유로 비워진다
		await userEvent.click(canvas.getByRole("button", { name: "검색어 지우기" }));
		await expect(input).toHaveValue("");

		// Escape → 역시 onClear 경유
		await userEvent.type(input, "다시");
		await expect(input).toHaveValue("다시");
		await userEvent.type(input, "{Escape}");
		await expect(input).toHaveValue("");
	},
};

// 부모가 value 를 갱신하지 않으면 입력값은 절대 바뀌지 않아야 한다.
// 내부 state 로 새면(controlled 판별이 깨지면) 여기서 값이 바뀌며 실패한다.
export const ControlledValueWins: Story = {
	parameters: { controls: { disable: true } },

	args: { "aria-label": "고정검색", value: "고정", onChange: fn() },

	render: (args) => <SearchInput {...args} />,

	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("searchbox", { name: "고정검색" });

		await expect(input).toHaveValue("고정");

		await userEvent.type(input, "추가");

		// 값은 그대로 — 부모가 소유한다
		await expect(input).toHaveValue("고정");
		// 하지만 변경 의도는 onChange 로 전달된다
		await expect(args.onChange).toHaveBeenCalled();
	},
};

const queries = fn<(query: string) => void>();
const NoClearHandler = () => {
	const [value, setValue] = useState("회의");
	return (
		<SearchInput
			aria-label="찾기"
			value={value}
			onChange={(event) => {
				queries(event.target.value);
				setValue(event.target.value);
			}}
		/>
	);
};

/** `onClear` 를 안 줘도 × 와 Escape 가 듣는다. 빈 값이 `onChange` 로 간다. 포커스는 입력에 남는다. */
export const ClearsThroughOnChange: Story = {
	parameters: { controls: { disable: true } },
	render: () => <NoClearHandler />,
	play: async ({ canvas }) => {
		queries.mockClear();
		const input = canvas.getByRole("searchbox", { name: "찾기" });
		await userEvent.click(input);
		await userEvent.click(canvas.getByRole("button", { name: "검색어 지우기" }));
		await expect(input).toHaveValue("");
		await expect(queries.mock.calls).toEqual([[""]]);
		await expect(input).toHaveFocus();

		await userEvent.type(input, "가");
		queries.mockClear();
		await userEvent.keyboard("{Escape}");
		await expect(input).toHaveValue("");
		await expect(queries.mock.calls).toEqual([[""]]);
	},
};
