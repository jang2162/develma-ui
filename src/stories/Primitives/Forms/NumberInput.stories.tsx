import type { Meta, StoryObj } from "@storybook/react-vite";
import { I18nProvider } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { Field } from "../../../form/Field.tsx";
import { Form } from "../../../form/Form.tsx";
import { NumberInput } from "../../../primitives/input/NumberInput.tsx";

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];
const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];
const FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof NumberInput> = {
	component: NumberInput,

	tags: ["autodocs"],

	// 스타일·상태·범위 prop 만 컨트롤로 노출한다(핸들러·formatOptions·className 등 비시각 prop 은 제외).
	parameters: {
		controls: {
			include: [
				"color",
				"size",
				"shape",
				"inputFieldStyle",
				"isDisabled",
				"isReadOnly",
				"isRequired",
				"isInvalid",
				"minValue",
				"maxValue",
				"step",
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
		isDisabled: { control: "boolean" },
		isReadOnly: { control: "boolean" },
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
		minValue: { control: "number" },
		maxValue: { control: "number" },
		step: { control: "number" },
		placeholder: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof NumberInput>;

export const Playground: Story = {
	args: { "aria-label": "수량", defaultValue: 3, minValue: 0, maxValue: 5, step: 1 },

	render: (args) => <NumberInput {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "수량" });
		await expect(input).toHaveValue("3");

		await userEvent.click(canvas.getByRole("button", { name: "증가" }));
		await expect(input).toHaveValue("4");

		// maxValue=5 클램프: 5까지 올린 뒤 한 번 더 눌러도 5 유지
		await userEvent.click(canvas.getByRole("button", { name: "증가" }));
		await userEvent.click(canvas.getByRole("button", { name: "증가" }));
		await expect(input).toHaveValue("5");
	},
};

export const Steppers: Story = {
	parameters: { controls: { disable: true } },

	render: () => <NumberInput aria-label="감소테스트" defaultValue={2} minValue={0} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "감소테스트" });
		await userEvent.click(canvas.getByRole("button", { name: "감소" }));
		await expect(input).toHaveValue("1");
	},
};

// isDisabled 가 실제로 반영됐다는 증거는 조건부로만 붙는 data-disabled 속성이다.
// (cva base 의 data-disabled:bg-track 클래스는 상시 붙어 있어 증거가 못 된다.)
export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => <NumberInput aria-label="비활성수량" defaultValue={3} isDisabled />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "비활성수량" });

		await expect(input).toBeDisabled();
		await expect(canvasElement.querySelector(".input-field-wrapper")).toHaveAttribute("data-disabled");

		// RAC ButtonContext → StepperButton → IconButton 의 native disabled 경로까지 검증
		await expect(canvas.getByRole("button", { name: "증가" })).toBeDisabled();
		await expect(canvas.getByRole("button", { name: "감소" })).toBeDisabled();
	},
};

export const ReadOnly: Story = {
	parameters: { controls: { disable: true } },

	render: () => <NumberInput aria-label="읽기전용수량" defaultValue={3} isReadOnly />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "읽기전용수량" });

		await expect(input).toHaveAttribute("readonly");
		await expect(canvasElement.querySelector(".input-field-wrapper")).toHaveAttribute("data-readonly");

		// 읽기전용에서는 스텝퍼도 값 변경 수단이므로 함께 잠긴다 — 클릭해도 값이 그대로다
		const increment = canvas.getByRole("button", { name: "증가" });
		await expect(increment).toBeDisabled();
		await userEvent.click(increment);
		await expect(input).toHaveValue("3");
	},
};

export const Invalid: Story = {
	parameters: { controls: { disable: true } },

	render: () => <NumberInput aria-label="유효하지않은수량" defaultValue={3} isInvalid />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "유효하지않은수량" });

		// 보조기술이 보는 신호
		await expect(input).toHaveAttribute("aria-invalid", "true");

		// prop 이 RAC 그룹 루트까지 닿았다는 증거 (InputBox 래퍼에는 붙지 않는다)
		await expect(canvasElement.querySelector("div[data-invalid]")).not.toBeNull();
	},
};

// formatOptions 가 RAC 에 닿지 않으면 원시 숫자("1234")가 그대로 남는다.
export const FormatOptions: Story = {
	parameters: { controls: { disable: true } },

	// 정확 문자열(₩1,234)을 단언하므로 로케일이 고정돼야 한다 — react-aria 의
	// useNumberFormatter 는 useLocale() → navigator.language 를 읽어 실행 환경의
	// 로케일을 그대로 따라간다(de-DE 등에서는 "1.234 ₩" 형태로 달라진다). 이 스토리만
	// I18nProvider 로 로케일을 못박아 실행 환경과 무관하게 결정적으로 만든다.
	render: () => (
		<I18nProvider locale="ko-KR">
			<NumberInput
				aria-label="금액"
				defaultValue={1234}
				step={1}
				formatOptions={{ style: "currency", currency: "KRW" }}
			/>
		</I18nProvider>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "금액" });

		// 통화 기호 + 천 단위 구분이 실제로 렌더된다 (원시 "1234" 가 아니다)
		await expect(input).toHaveValue("₩1,234");

		// 값이 바뀌어도 포맷이 유지된다
		await userEvent.click(canvas.getByRole("button", { name: "증가" }));
		await expect(input).toHaveValue("₩1,235");
	},
};

// 스텝퍼는 preventFocusOnPress 로 포커스를 훔치지 않는다. DOM 누출 방지(HeadlessButton
// 회귀 가드)와 달리 이건 react-aria 가 그 옵션을 실제로 "소비"했는지의 실계약이다 —
// 연속 입력 중 스텝퍼를 눌러도 커서를 잃지 않아야 한다.
export const StepperKeepsInputFocus: Story = {
	parameters: { controls: { disable: true } },

	render: () => <NumberInput aria-label="포커스유지" defaultValue={1} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("textbox", { name: "포커스유지" });

		input.focus();
		await expect(input).toHaveFocus();

		await userEvent.click(canvas.getByRole("button", { name: "증가" }));

		// 값은 올라가고, 포커스는 입력에 남는다
		await expect(input).toHaveValue("2");
		await expect(input).toHaveFocus();
	},
};

/**
 * **단위 표시 — 호출자 affix 가 스텝퍼와 공존한다.**
 *
 * `NumberInput` 은 `suffix` 슬롯을 스텝퍼에 쓴다. 호출자 affix 를 열면서 둘을 합성했는데
 * (`<>{suffix}{stepper}</>`), 합성이 잘못되면 **한쪽이 조용히 사라진다** — 스텝퍼를 덮거나
 * 단위가 안 뜨거나. 타입도 렌더도 통과하는 형태라 눈으로만 보면 놓친다. 그 자리를 잠근다.
 *
 * 단위 텍스트의 정본은 아래 `render` 그대로다:
 *
 * - 색은 **`text-muted`** — 안 주면 본문색으로 떠서 입력값과 구분되지 않는다.
 * - **스크린리더에 단위를 알리려면 라벨에 넣는다** — `<Field label="무게 (kg)">`.
 *   입력에 `aria-describedby` 를 직접 주면 `useFieldGroupControl` 이 props 우선(교체)이라
 *   **Field 의 설명·에러가 조용히 사라진다**(`FieldContext.ts` 병합 규칙).
 */
export const UnitAffix: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-3">
			<NumberInput
				aria-label="무게"
				defaultValue={70}
				suffix={<span className="text-muted">kg</span>}
				data-unit="suffix"
			/>
			<NumberInput
				aria-label="금액"
				defaultValue={1000}
				step={100}
				prefix={<span className="text-muted">₩</span>}
				data-unit="prefix"
			/>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── 접지 — 두 입력이 실제로 렌더됐다 ──
		const suffixBox = canvasElement.querySelector('[data-unit="suffix"]') as HTMLElement;
		const prefixBox = canvasElement.querySelector('[data-unit="prefix"]') as HTMLElement;

		await expect(suffixBox, "suffix 케이스가 렌더되지 않았습니다.").not.toBeNull();
		await expect(prefixBox, "prefix 케이스가 렌더되지 않았습니다.").not.toBeNull();

		// ── 단위가 뜬다 ──
		await expect(within(suffixBox).getByText("kg"), "suffix 단위가 없습니다.").toBeInTheDocument();
		await expect(within(prefixBox).getByText("₩"), "prefix 단위가 없습니다.").toBeInTheDocument();

		// ── 스텝퍼가 살아 있다 — 합성이 덮지 않았다 ──
		for (const [box, where] of [
			[suffixBox, "suffix"],
			[prefixBox, "prefix"],
		] as const) {
			const scope = within(box);
			await expect(scope.getByRole("button", { name: "증가" }), `${where}: 증가 버튼이 사라졌습니다.`).toBeVisible();
			await expect(scope.getByRole("button", { name: "감소" }), `${where}: 감소 버튼이 사라졌습니다.`).toBeVisible();
		}

		// ── 스텝퍼가 여전히 동작한다 ──
		await userEvent.click(within(suffixBox).getByRole("button", { name: "증가" }));
		await expect(canvas.getByRole("textbox", { name: "무게" }), "affix 를 붙이니 스텝퍼가 죽었습니다.").toHaveValue(
			"71",
		);

		// ── 배치 — suffix 단위는 스텝퍼보다 앞(왼쪽)이다 ──
		const unit = within(suffixBox).getByText("kg").getBoundingClientRect();
		const stepper = within(suffixBox).getByRole("button", { name: "증가" }).getBoundingClientRect();

		await expect(unit.right <= stepper.left + 1, "단위가 스텝퍼보다 뒤에 있습니다.").toBe(true);

		// ── prefix 단위는 입력값보다 앞이다 ──
		const won = within(prefixBox).getByText("₩").getBoundingClientRect();
		const amountInput = canvas.getByRole("textbox", { name: "금액" }).getBoundingClientRect();

		await expect(won.right <= amountInput.left + 1, "prefix 단위가 입력값보다 뒤에 있습니다.").toBe(true);
	},
};

/** 세로로 쌓는 자리(`Field` 등)에서 다른 입력처럼 폭을 채운다. */
export const FillsColumn: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex w-80 flex-col">
			<NumberInput aria-label="개수" defaultValue={3} />
		</div>
	),
	play: async ({ canvasElement }) => {
		const shell = within(canvasElement).getByRole("textbox").parentElement!.parentElement!;
		await expect(shell.getBoundingClientRect().width).toBe(320);
	},
};

const sent = fn<() => void>();

/** `validate` 는 친 값을 고치지 않고 폼을 막는다. 기본인 `snap` 은 가장 가까운 값으로 고친다. */
export const KeepsWhatWasTyped: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Form onSubmit={sent}>
			<Field label="보존 일수" name="days">
				<NumberInput name="days" defaultValue={10} minValue={1} maxValue={30} commitBehavior="validate" />
			</Field>
			<NumberInput aria-label="고침" defaultValue={10} minValue={1} maxValue={30} />
			<button type="submit">저장</button>
		</Form>
	),
	play: async ({ canvas }) => {
		sent.mockClear();
		const kept = canvas.getByRole("textbox", { name: "보존 일수" });
		const snapped = canvas.getByRole("textbox", { name: "고침" });
		for (const input of [kept, snapped]) {
			await userEvent.clear(input);
			await userEvent.type(input, "45");
			await userEvent.tab();
		}
		await expect(kept).toHaveValue("45");
		await expect(snapped).toHaveValue("30");
		await userEvent.click(canvas.getByRole("button", { name: "저장" }));
		await expect(sent).not.toHaveBeenCalled();
		await expect(kept).toHaveAttribute("aria-invalid", "true");

		await userEvent.clear(kept);
		await userEvent.type(kept, "20");
		await userEvent.tab();
		await userEvent.click(canvas.getByRole("button", { name: "저장" }));
		await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
	},
};
