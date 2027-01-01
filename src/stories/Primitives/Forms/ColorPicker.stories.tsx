import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { ColorPicker } from "../../../primitives/color-picker/ColorPicker.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";
import { trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];
const INPUT_FIELD_STYLE = ["default", "plain"];

const meta: Meta<typeof ColorPicker> = {
	component: ColorPicker,

	tags: ["autodocs"],

	// 스타일·구성 prop 만 컨트롤로 노출한다(value·onChange·swatches 등 비시각 prop 제외).
	parameters: {
		controls: {
			include: [
				"size",
				"shape",
				"inputFieldStyle",
				"layout",
				"showInput",
				"showPreview",
				"opensNativePicker",
				"isDisabled",
				"isInvalid",
			],
		},
	},

	argTypes: {
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		inputFieldStyle: { control: "select", options: INPUT_FIELD_STYLE },
		layout: { control: "select", options: ["grid", "stack"] },
		showInput: { control: "boolean" },
		showPreview: { control: "boolean" },
		opensNativePicker: { control: "boolean" },
		isDisabled: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof ColorPicker>;

export const Playground: Story = {
	args: { "aria-label": "브랜드 색", defaultValue: "#F43F5E" },

	render: (args) => <ColorPicker {...args} />,
};

const SWATCHES = [
	{ color: "#EF4444", name: "빨강" },
	{ color: "#3B82F6", name: "파랑" },
	{ color: "#22C55E", name: "초록" },
];

/**
 * 회귀 가드 — RAC 실측 구조(1.19.0): 팔레트는 role="listbox", 각 항목은 role="option",
 * 스와치는 role="img" + aria-roledescription="color swatch".
 * 한국어 기본 접근명과 `colorName` 배선을 함께 고정한다(RAC 기본값은 영문이라 회귀하면 여기서 잡힌다).
 */
export const PaletteStructure: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ColorPicker aria-label="색" swatches={SWATCHES} defaultValue="#EF4444" />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const group = canvas.getByRole("group");
		await expect(group).toHaveAttribute("aria-label", "색");

		const listbox = canvas.getByRole("listbox");
		await expect(listbox).toHaveAttribute("aria-label", "색상 팔레트");

		const options = canvas.getAllByRole("option");
		await expect(options).toHaveLength(3);
		// 실측: RAC 이 키를 8자리 대문자 HEX(알파 포함)로 정규화한다.
		await expect(options.map((o) => o.getAttribute("data-key"))).toEqual(["#EF4444FF", "#3B82F6FF", "#22C55EFF"]);

		// colorName 이 스와치 접근명이 된다(기본값은 영문 자동 생성이라 배선이 끊기면 여기서 FAIL).
		const swatchNames = options.map((o) => o.querySelector('[role="img"]')?.getAttribute("aria-label"));
		await expect(swatchNames).toEqual(["빨강", "파랑", "초록"]);

		// defaultValue 가 팔레트 선택으로 반영된다
		await expect(options[0]).toHaveAttribute("aria-selected", "true");

		const hex = canvas.getByRole("textbox") as HTMLInputElement;
		await expect(hex).toHaveAttribute("aria-label", "HEX 색상 값");
		await expect(hex.value).toBe("#EF4444");
	},
};

const onChange = fn();

/**
 * 회귀 가드 — 팔레트 선택이 실제 사용자 클릭으로 값·HEX 입력에 전파된다(RAC ColorPicker 동기화).
 */
export const SelectSwatch: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ColorPicker aria-label="선택" swatches={SWATCHES} defaultValue="#EF4444" onChange={onChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onChange.mockClear();

		const options = canvas.getAllByRole("option");
		await userEvent.click(options[1]);

		await waitFor(() => expect(options[1]).toHaveAttribute("aria-selected", "true"));
		await expect(options[0]).toHaveAttribute("aria-selected", "false");

		await expect(onChange).toHaveBeenCalled();
		await expect(onChange.mock.calls.at(-1)?.[0].toString("hex")).toBe("#3B82F6");

		const hex = canvas.getByRole("textbox") as HTMLInputElement;
		await waitFor(() => expect(hex.value).toBe("#3B82F6"));
	},
};

/**
 * 회귀 가드 — HEX 입력이 팔레트 선택을 갱신한다(양방향 동기화).
 */
export const HexInputSyncsPalette: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ColorPicker aria-label="입력" swatches={SWATCHES} defaultValue="#EF4444" />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const hex = canvas.getByRole("textbox") as HTMLInputElement;

		await userEvent.clear(hex);
		await userEvent.type(hex, "#22C55E");
		await userEvent.tab();

		const options = canvas.getAllByRole("option");
		await waitFor(() => expect(options[2]).toHaveAttribute("aria-selected", "true"));
		await expect(options[0]).toHaveAttribute("aria-selected", "false");
	},
};

/**
 * 회귀 가드 — 선택된 스와치 항목의 표시 링. 스와치 색면은 임의 색이라 선택을 배경으로 못 그리므로
 * primary 테두리로 표시한다. "다르다≠옳다" 회피: 참조 스와치와 절대 대조 + 비선택 항목 대조.
 */
export const SelectedRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<ColorPicker aria-label="선택 강조" swatches={SWATCHES} defaultValue="#3B82F6" showInput={false} />
			<div data-ref="primary" className="border-accent-text rounded border px-3 py-1">
				ref
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const options = canvas.getAllByRole("option");
		const selected = options[1];

		await expect(selected).toHaveAttribute("data-selected", "true");

		const ref = canvasElement.querySelector('[data-ref="primary"]') as HTMLElement;
		await expect(getComputedStyle(ref).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");

		await expect(getComputedStyle(selected).borderTopColor, "선택 스와치 링이 border-accent-text 가 아닙니다.").toBe(
			getComputedStyle(ref).borderTopColor,
		);
		// 비선택 항목은 같은 링을 갖지 않는다(선택 표시가 장식이 아님을 접지)
		await expect(getComputedStyle(options[0]).borderTopColor).not.toBe(getComputedStyle(ref).borderTopColor);
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible). 스와치 항목의 포커스 링.
 * `--tw-outline-style` 을 직접 재야 `outline-none` 회귀가 잡힌다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ColorPicker aria-label="포커스" swatches={SWATCHES} defaultValue="#EF4444" showInput={false} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const option = canvas.getAllByRole("option")[0];

		await expect(getComputedStyle(option).getPropertyValue("--tw-outline-style").trim()).toBe("solid");

		await userEvent.tab();
		await waitFor(() => expect(option).toHaveAttribute("data-focus-visible", "true"));

		await expect(getComputedStyle(option).outlineStyle).toBe("solid");
		await expect(getComputedStyle(option).outlineWidth).not.toBe("0px");
	},
};

/** 막힌 팔레트도 Tab 이 선다. 고를 칸이 없어 상자가 포커스를 받고, 그때 링이 보인다. */
export const DisabledPaletteRing: Story = {
	parameters: { controls: { disable: true } },
	args: { isDisabled: true, showInput: false },
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const palette = screen.getByRole("listbox");
		await user.keyboard("{Tab}");
		await expect(palette).toHaveFocus();
		const { outlineStyle, outlineWidth } = getComputedStyle(palette);
		await expect([outlineStyle, outlineWidth]).toEqual(["solid", "2px"]);
	},
};

/** 색 칸과 미리보기가 크기 3단계를 따른다. 촘촘에서도 손가락과 마우스로 고를 만한 20px, 24px 아래로 내려가지 않는다. */
export const SwatchSize: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			{(["sm", "md"] as const).map((size) => (
				<ColorPicker key={size} aria-label={size} swatches={SWATCHES} size={size} />
			))}
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const sizes = (name: string) =>
			readDensities(canvasElement, (row) => {
				const widths = within(row.getByRole("group", { name }))
					.getAllByRole("img")
					.map((swatch) => swatch.getBoundingClientRect().width);
				return [...new Set(widths)];
			});
		await expect(sizes("sm")).toEqual([[20], [20], [24]]);
		await expect(sizes("md")).toEqual([[24], [24], [28]]);
	},
};

/** 바탕과 비슷한 색도 칸이 보인다. 색마다 테두리가 있고, 그 색은 바탕과 3:1 을 지키는 `control` 이다. */
export const SwatchBorder: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			{(["light", "dark"] as const).map((mode) => (
				<div key={mode} data-ui-theme={mode} data-testid={mode} className="ui-root p-4">
					<ColorPicker aria-label={mode} defaultValue="#0F172A" />
				</div>
			))}
		</>
	),
	play: async ({ canvas }) => {
		for (const mode of ["light", "dark"]) {
			const scope = canvas.getByTestId(mode);
			const swatches = within(scope).getAllByRole("img");
			await expect(swatches.length).toBeGreaterThan(8);
			for (const swatch of swatches) {
				const { borderTopColor, borderTopWidth } = getComputedStyle(swatch);
				await expect([borderTopColor, borderTopWidth], `${mode} ${swatch.ariaLabel}`).toEqual([
					uiColor("control", scope),
					"1px",
				]);
			}
		}
	},
};

/**
 * 회귀 가드 — `layout="stack"` 의 스와치 항목이 줄 폭으로 늘어나지 않는다.
 *
 * `stack` 은 팔레트를 `flex-col` 로 세운다. 교차축 정렬을 주지 않으면 flex 기본값
 * `align-items: stretch` 가 항목을 팔레트 폭 전체로 늘려, 선택 테두리(`border-accent-text`)와
 * 포커스 링이 색면이 아니라 가로줄 전체를 감쌌다(업데이트
 * 전 판에서도 같았다). 항목은 `grid` 와 같은 정사각형이어야 한다.
 */
export const StackItemsKeepSwatchWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex w-80 flex-col">
			<ColorPicker aria-label="세로 배치" layout="stack" defaultValue="#3B82F6" showInput={false} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const items = [...canvasElement.querySelectorAll<HTMLElement>('[role="option"]')];

		// 접지 — 항목을 실제로 잡았다. 0개면 아래 비교가 공허하다.
		await expect(items.length, "스와치 항목을 못 찾았습니다.").toBeGreaterThan(1);

		for (const item of items) {
			const { width, height } = item.getBoundingClientRect();
			await expect(width, `항목 폭 ${width}px 이 높이 ${height}px 과 다릅니다 — 줄 폭으로 늘어났습니다.`).toBe(height);
		}
	},
};

export const States: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-4">
			<ColorPicker aria-label="기본" defaultValue="#3B82F6" />
			<ColorPicker aria-label="세로 배치" layout="stack" defaultValue="#3B82F6" />
			<ColorPicker aria-label="입력 없음" showInput={false} defaultValue="#3B82F6" />
			<ColorPicker aria-label="비활성" defaultValue="#3B82F6" isDisabled />
		</div>
	),
};

/** 미리보기가 브라우저의 색 창을 여는 칸이 된다. 거기서 고른 색이 값과 HEX 입력에 함께 간다. 팔레트에서 골라도 칸이 따라간다. */
export const NativePicker: Story = {
	parameters: { controls: { disable: true } },
	args: { "aria-label": "브랜드 색", defaultValue: "#3B82F6", opensNativePicker: true, onChange: fn() },
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const native = canvas.getByLabelText<HTMLInputElement>("색 직접 선택");
		const hex = canvas.getByRole<HTMLInputElement>("textbox", { name: "HEX 색상 값" });
		await expect(native).toHaveValue("#3b82f6");
		const { width, height } = native.getBoundingClientRect();
		await expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
		await fireEvent.input(native, { target: { value: "#123456" } });
		await waitFor(() => expect(hex).toHaveValue("#123456"));
		await expect(args.onChange).toHaveBeenCalled();
		await userEvent.click(canvas.getByRole("option", { name: "빨강" }));
		await waitFor(() => expect(native).toHaveValue("#ef4444"));
		await userEvent.tab({ shift: true });
		native.focus();
		await expect(getComputedStyle(native.parentElement!).outlineStyle).toBe("solid");
	},
};
