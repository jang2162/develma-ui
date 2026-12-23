import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect } from "storybook/test";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "../../constant.ts";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { DENSITIES } from "../../theme/density.ts";
import { boxOf, DensityRows } from "../test-utils/densityRows.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { uiColor } from "../test-utils/uiColor.ts";

/**
 * 폼 안에 나란히 놓이는 입력들이 **같은 껍데기**인가 — 높이, 글자, 여백, 모서리, 테두리, 비활성, 오류.
 *
 * 부품마다 껍데기가 붙는 요소가 달라(래퍼, 단추, 루트) 하나씩 고치면 어긋난다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

type Axis = { size?: CONTROL_SIZE; shape?: DEFAULT_SHAPE; isDisabled?: boolean; isInvalid?: boolean };

const SHELLS: Record<string, { render: (axis: Axis) => ReactNode; find: string }> = {
	TextInput: {
		render: ({ isDisabled, isInvalid, ...axis }) => (
			<TextInput aria-label="입력" {...axis} disabled={isDisabled} aria-invalid={isInvalid} />
		),
		find: ".input-field-wrapper",
	},
	NativeSelect: {
		render: ({ isDisabled, ...axis }) => (
			<NativeSelect aria-label="네이티브" {...axis} disabled={isDisabled}>
				<option>가</option>
			</NativeSelect>
		),
		find: "select:not([aria-hidden] select)",
	},
	Select: {
		render: (axis) => (
			<Select aria-label="선택" {...axis}>
				<SelectItem id="a">가</SelectItem>
			</Select>
		),
		find: "button",
	},
	Combobox: {
		render: (axis) => (
			<Combobox aria-label="콤보" {...axis}>
				<ComboboxItem id="a">가</ComboboxItem>
			</Combobox>
		),
		find: ":scope > div",
	},
	DatePicker: { render: (axis) => <DatePicker aria-label="날짜" {...axis} />, find: '[role="group"]' },
	TimeInput: { render: (axis) => <TimeInput aria-label="시각" {...axis} />, find: '[role="group"]' },
};

const AllShells = (axis: Axis) => (
	<>
		{Object.entries(SHELLS).map(([name, { render }]) => (
			<div key={name} data-shell={name}>
				{render(axis)}
			</div>
		))}
	</>
);

/** 껍데기마다 재서 이름별로 돌려준다. */
const readShells = (scope: Element, read: (shell: HTMLElement) => unknown) =>
	Object.fromEntries(
		Object.entries(SHELLS).map(([name, { find }]) => [
			name,
			read(scope.querySelector(`[data-shell="${name}"]`)!.querySelector<HTMLElement>(find)!),
		]),
	);

const every = (value: unknown) => Object.fromEntries(Object.keys(SHELLS).map((name) => [name, value]));

const colorsOf = (shell: HTMLElement) => {
	const style = getComputedStyle(shell);
	return [style.backgroundColor, style.borderTopColor, style.color, style.opacity];
};

/** `InputBox` 만 좌우 여백을 안쪽 입력이 갖는다. 그 값을 껍데기의 것으로 읽는다. */
const measure = (shell: HTMLElement) => {
	const inner = shell.querySelector<HTMLElement>(":scope > div > input");
	const [height, font, padding, radius] = boxOf(shell).split("/");
	const own =
		Number.parseFloat(padding!) + (inner === null ? 0 : Number.parseFloat(getComputedStyle(inner).paddingLeft));
	return [height, font, `${own}px`, radius].join("/");
};

export const Sizes: Story = {
	render: () => (
		<>
			<DensityRows>
				<AllShells />
			</DensityRows>
			<div data-testid="small">
				<DensityRows>
					<AllShells size="sm" />
				</DensityRows>
			</div>
		</>
	),
	play: async ({ canvasElement, canvas }) => {
		const EXPECTED = {
			compact: ["28px/13px/9px/5px", "24px/12px/9px/5px"],
			regular: ["36px/14px/13px/6px", "32px/12px/13px/6px"],
			comfortable: ["44px/16px/17px/8px", "40px/14px/17px/8px"],
		} as const;
		for (const density of DENSITIES) {
			const selector = `[data-testid="density-${density}"]`;
			const [regular, small] = EXPECTED[density];
			await expect(readShells(canvasElement.querySelector(selector)!, measure), density).toEqual(every(regular));
			await expect(readShells(canvas.getByTestId("small").querySelector(selector)!, measure), `${density} sm`).toEqual(
				every(small),
			);
		}
	},
};

export const Shapes: Story = {
	render: () => (
		<>
			{(["pill", "sharp-corner"] as const).map((shape) => (
				<div key={shape} data-testid={shape}>
					<AllShells shape={shape} />
				</div>
			))}
		</>
	),
	play: async ({ canvas }) => {
		const radius = (shell: HTMLElement) => Number.parseFloat(getComputedStyle(shell).borderTopLeftRadius) > 100;
		await expect(readShells(canvas.getByTestId("pill"), radius)).toEqual(every(true));
		const corner = (shell: HTMLElement) => getComputedStyle(shell).borderTopLeftRadius;
		await expect(readShells(canvas.getByTestId("sharp-corner"), corner)).toEqual(every("0px"));
	},
};

/** 보통, 비활성, 오류의 색. 비활성은 흐리게 하지 않는다. */
export const Colors: Story = {
	render: () => (
		<>
			{(["light", "dark"] as const).map((mode) => (
				<div key={mode} data-ui-theme={mode} data-testid={mode} className="ui-root">
					<div data-testid={`${mode}-plain`}>
						<AllShells />
					</div>
					<div data-testid={`${mode}-disabled`}>
						<AllShells isDisabled />
					</div>
					<div data-testid={`${mode}-invalid`}>
						<AllShells isInvalid />
					</div>
				</div>
			))}
		</>
	),
	play: async ({ canvas }) => {
		for (const mode of ["light", "dark"]) {
			const color = (name: string) => uiColor(name, canvas.getByTestId(mode));
			const read = (state: string) => readShells(canvas.getByTestId(`${mode}-${state}`), colorsOf);
			await expect(read("plain"), mode).toEqual(every([color("card"), color("control"), color("fg"), "1"]));
			await expect(read("disabled"), `${mode} 비활성`).toEqual(
				every([color("disabled-bg"), color("disabled-bg"), color("disabled-fg"), "1"]),
			);
			await expect(read("invalid"), `${mode} 오류`).toEqual(
				every([color("card"), color("danger-text"), color("fg"), "1"]),
			);
		}
	},
};

/** 오류인 칸에 포커스가 와도 테두리는 빨갛고, 링이 포커스를 알린다. */
export const FocusOnInvalid: Story = {
	render: () => <AllShells isInvalid />,
	play: async ({ canvasElement }) => {
		for (const [name, { find }] of Object.entries(SHELLS)) {
			const host = canvasElement.querySelector(`[data-shell="${name}"]`)!;
			const shell = host.querySelector<HTMLElement>(find)!;
			const target = host.querySelector<HTMLElement>(
				'input:not([type="hidden"], [hidden]), select, [role="spinbutton"], button',
			)!;
			target.focus();
			await settleTransitions(shell);
			const style = getComputedStyle(shell);
			await expect([name, style.borderTopColor, style.outlineColor, style.outlineWidth]).toEqual([
				name,
				uiColor("danger-text"),
				uiColor("focus"),
				"2px",
			]);
			target.blur();
		}
	},
};
