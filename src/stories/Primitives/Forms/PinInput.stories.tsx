import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { PinInput } from "../../../primitives/input/PinInput.tsx";

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];
const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];
const INPUT_FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof PinInput> = {
	component: PinInput,

	tags: ["autodocs"],

	// 스타일·상태·범위 prop 만 컨트롤로 노출한다(value·onChange·cellLabel 등 비시각 prop 제외).
	parameters: {
		controls: {
			include: [
				"length",
				"type",
				"mask",
				"color",
				"size",
				"shape",
				"inputFieldStyle",
				"disabled",
				"readonly",
				"required",
			],
		},
	},

	argTypes: {
		length: { control: "number" },
		type: { control: "select", options: ["numeric", "alphanumeric"] },
		mask: { control: "boolean" },
		color: { control: "select", options: COLOR },
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		inputFieldStyle: { control: "select", options: INPUT_FIELD_STYLE },
		disabled: { control: "boolean" },
		readonly: { control: "boolean" },
		required: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof PinInput>;

export const Playground: Story = {
	args: { "aria-label": "인증번호" },

	render: (args) => <PinInput {...args} />,
};

/**
 * 회귀 가드 — 자릿수만큼 칸이 나고, 루트가 role="group" 이며, 각 칸이 1글자 제한 + 고유 접근명을
 * 갖는다. 개수·속성은 전부 절대값으로 단언한다.
 */
export const CellsRendered: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PinInput aria-label="인증번호" length={4} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const group = canvas.getByRole("group");
		await expect(group).toHaveAttribute("aria-label", "인증번호");

		const cells = canvas.getAllByRole("textbox");
		await expect(cells).toHaveLength(4);

		await expect(cells[0]).toHaveAttribute("maxlength", "1");
		await expect(cells[0]).toHaveAttribute("inputmode", "numeric");
		await expect(cells[0]).toHaveAttribute("autocomplete", "one-time-code");
		// 두 번째 칸부터는 OTP 자동입력 힌트를 주지 않는다(브라우저가 첫 칸에만 전체 코드를 채운다).
		await expect(cells[1]).not.toHaveAttribute("autocomplete", "one-time-code");

		const labels = cells.map((c) => c.getAttribute("aria-label"));
		await expect(labels).toEqual(["1번째 자리", "2번째 자리", "3번째 자리", "4번째 자리"]);
	},
};

const onChange = fn();
const onComplete = fn();

/**
 * 회귀 가드 — 실제 키 입력으로 자동 이동/역이동/문자 필터를 검증한다.
 * 속성만 보는 tautology 를 피하려고 전부 userEvent 로 친다.
 */
export const TypingAndNavigation: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PinInput aria-label="입력" length={4} onChange={onChange} onComplete={onComplete} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onChange.mockClear();
		onComplete.mockClear();

		const cells = canvas.getAllByRole("textbox") as HTMLInputElement[];

		await userEvent.click(cells[0]);
		await userEvent.keyboard("1");

		// 자동 이동: 다음 칸이 포커스를 받는다
		await waitFor(() => expect(document.activeElement).toBe(cells[1]));
		await expect(cells[0].value).toBe("1");
		await expect(onChange).toHaveBeenLastCalledWith("1");

		// 숫자 모드에서 문자는 무시된다(값·포커스 모두 불변)
		await userEvent.keyboard("a");
		await expect(cells[1].value).toBe("");
		await expect(document.activeElement).toBe(cells[1]);

		await userEvent.keyboard("234");
		await expect(cells.map((c) => c.value)).toEqual(["1", "2", "3", "4"]);
		// 마지막 칸에서는 더 이동하지 않는다
		await expect(document.activeElement).toBe(cells[3]);
		await expect(onComplete).toHaveBeenCalledTimes(1);
		await expect(onComplete).toHaveBeenLastCalledWith("1234");

		// 값이 있는 칸의 Backspace: 그 칸만 지우고 이동하지 않는다
		await userEvent.keyboard("{Backspace}");
		await expect(cells[3].value).toBe("");
		await expect(document.activeElement).toBe(cells[3]);

		// 빈 칸의 Backspace: 이전 칸으로 이동하며 그 칸을 지운다
		await userEvent.keyboard("{Backspace}");
		await waitFor(() => expect(document.activeElement).toBe(cells[2]));
		await expect(cells[2].value).toBe("");
		await expect(onChange).toHaveBeenLastCalledWith("12");

		// 방향키 이동
		await userEvent.keyboard("{ArrowLeft}");
		await waitFor(() => expect(document.activeElement).toBe(cells[1]));
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(document.activeElement).toBe(cells[2]));
	},
};

/**
 * 회귀 가드 — 붙여넣기 분배. 실제 paste 이벤트로 검증한다(값 세팅 흉내 금지).
 * 커서 칸부터 채우고, 허용 문자만 남기고, 남은 칸 수를 넘는 초과분은 버린다.
 */
export const PasteDistribution: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PinInput aria-label="붙여넣기" length={4} onChange={onChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onChange.mockClear();

		const cells = canvas.getAllByRole("textbox") as HTMLInputElement[];

		await userEvent.click(cells[1]);
		await userEvent.paste("12-3456");

		// 커서 칸(1)부터, 허용 문자만(1,2,3,4,5,6), 남은 칸 수(3)만큼
		await expect(cells.map((c) => c.value)).toEqual(["", "1", "2", "3"]);
		// 앞 칸이 빈 상태이므로 값은 자리를 유지한 채 공백으로 남는다(칸 = 위치).
		await expect(onChange).toHaveBeenLastCalledWith(" 123");
		// 마지막으로 채운 칸의 다음 칸(없으면 마지막 칸)으로 포커스
		await waitFor(() => expect(document.activeElement).toBe(cells[3]));
	},
};

export const States: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			<PinInput aria-label="기본" length={4} defaultValue="12" />
			<PinInput aria-label="마스킹" length={4} defaultValue="1234" mask />
			<PinInput aria-label="문자 허용" length={4} type="alphanumeric" defaultValue="A1b2" />
			<PinInput aria-label="비활성" length={4} defaultValue="12" disabled />
			<PinInput aria-label="읽기전용" length={4} defaultValue="1234" readonly />
		</div>
	),
};

export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			{(["sm", "md"] as const).map((size) => (
				<PinInput key={size} aria-label={size} length={4} size={size} defaultValue="1234" />
			))}
		</div>
	),
};

/**
 * 회귀 가드 — mask 는 실제 password 칸이어야 한다. 클래스가 아니라 DOM type 을 본다.
 * (password 인풋은 role=textbox 가 아니므로 쿼리 대신 DOM 으로 센다.)
 */
export const MaskedCells: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PinInput aria-label="마스킹" length={3} mask defaultValue="123" />,

	play: async ({ canvasElement }) => {
		const cells = [...canvasElement.querySelectorAll("input:not([type=hidden])")] as HTMLInputElement[];

		await expect(cells).toHaveLength(3);
		await expect(cells.every((c) => c.type === "password")).toBe(true);
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible). 셀 상자의 포커스 링.
 *
 * `--tw-outline-style` 을 직접 재는 이유: `@property … inherits:false` 라 조상의 `outline-none`
 * 은 자손에 전파되지 않고, 포커스되지 않은 요소의 계산 `outlineStyle` 은 유틸리티 유무와 무관하게
 * `none` 이라 그것만으로는 `outline-none` 회귀가 잡히지 않는다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <PinInput aria-label="포커스" length={3} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cells = canvas.getAllByRole("textbox") as HTMLInputElement[];
		const box = cells[0].closest(".input-field-wrapper") as HTMLElement;

		await expect(getComputedStyle(box).getPropertyValue("--tw-outline-style").trim()).toBe("solid");

		await userEvent.tab();
		await waitFor(() => expect(document.activeElement).toBe(cells[0]));
		await waitFor(() => expect(getComputedStyle(box).outlineWidth).not.toBe("0px"));
		await expect(getComputedStyle(box).outlineStyle).toBe("solid");
	},
};

/**
 * 회귀 가드 — color prop 이 실제 셀 테두리 색에 닿는다.
 * "다르다≠옳다" 회피: 같은 화면의 `border-danger-text` 참조 스와치와 절대 대조한다.
 */
export const ColorBorder: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<PinInput aria-label="색" length={2} color="danger" />
			<div data-ref="border-danger-text" className="border-danger-text rounded border px-3 py-1">
				ref
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const box = (canvas.getAllByRole("textbox")[0] as HTMLElement).closest(".input-field-wrapper") as HTMLElement;
		const ref = canvasElement.querySelector('[data-ref="border-danger-text"]') as HTMLElement;

		// 참조 스와치 자체가 실제로 danger 로 resolve 됐는지 접지(transparent 가 아님).
		await expect(getComputedStyle(ref).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
		await expect(getComputedStyle(box).borderTopColor, "color prop 이 셀 테두리에 닿지 않습니다.").toBe(
			getComputedStyle(ref).borderTopColor,
		);
	},
};

/**
 * 회귀 가드 — size prop 이 실제 셀 폭에 닿는다(절대값, 상대비교 금지).
 * `pin-input.styles.ts` 의 sm=w-8(32px) / xl=w-14(56px) — `InputBox` 의 min-h 와 같은 눈금.
 */
export const SizeWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			<div data-probe="sm">
				<PinInput aria-label="sm" length={2} size="sm" />
			</div>
			<div data-probe="md">
				<PinInput aria-label="md" length={2} size="md" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const cellOf = (probe: string) =>
			canvasElement.querySelector(`[data-probe="${probe}"] .input-field-wrapper`) as HTMLElement;

		await expect(cellOf("sm").getBoundingClientRect().width).toBe(32);
		await expect(cellOf("md").getBoundingClientRect().width).toBe(36);
	},
};
