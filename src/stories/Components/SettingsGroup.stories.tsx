import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { SettingsGroup } from "../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Slider } from "../../primitives/slider/Slider.tsx";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

const meta: Meta<typeof SettingsGroup> = {
	component: SettingsGroup,

	tags: ["autodocs"],

	parameters: { controls: { include: ["title", "description"] } },

	argTypes: {
		title: { control: "text" },
		description: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof SettingsGroup>;

export const Playground: Story = {
	args: { title: "입력", description: "글을 쓸 때의 동작입니다." },

	render: (args) => (
		<SettingsGroup {...args}>
			<SettingsRow label="자동 저장" description="입력을 멈추면 바로 저장합니다." status="saved">
				<Switch defaultSelected />
			</SettingsRow>
			<SettingsRow label="언어" status="changed" onReset={() => {}}>
				<NativeSelect defaultValue="ko">
					<option value="ko">한국어</option>
					<option value="en">English</option>
				</NativeSelect>
			</SettingsRow>
		</SettingsGroup>
	),
};

/** 라벨, 설명, 오류가 안의 입력에 이어진다. 라벨을 눌러도 값이 바뀐다. */
export const Wiring: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<SettingsGroup title="연결">
			<SettingsRow label="자동 저장" description="입력을 멈추면 저장합니다.">
				<Switch />
			</SettingsRow>
			<SettingsRow label="포트" description="1024 이상" error="이미 쓰는 포트입니다.">
				<TextInput defaultValue="80" />
			</SettingsRow>
			<SettingsRow label="언어">
				<NativeSelect>
					<option>한국어</option>
				</NativeSelect>
			</SettingsRow>
			<SettingsRow label="받기" isDisabled>
				<RadioGroup orientation="horizontal">
					<Radio value="daily">매일</Radio>
				</RadioGroup>
			</SettingsRow>
		</SettingsGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("group", { name: "연결" })).toBeInTheDocument();

		const toggle = canvas.getByRole("switch", { name: "자동 저장" });
		await expect(toggle).toHaveAccessibleDescription("입력을 멈추면 저장합니다.");
		await userEvent.click(canvas.getByText("자동 저장"));
		await expect(toggle).toBeChecked();

		const port = canvas.getByRole("textbox", { name: "포트" });
		await expect(port).toHaveAttribute("aria-invalid", "true");
		await expect(port).toHaveAccessibleDescription(/1024 이상/);
		await expect(port).toHaveAccessibleDescription(/이미 쓰는 포트입니다\./);

		await expect(canvas.getByRole("combobox", { name: "언어" })).toBeInTheDocument();
		await expect(canvas.getByRole("radiogroup", { name: "받기" })).toBeInTheDocument();
		await expect(canvas.getByRole("radio", { name: "매일" })).toBeDisabled();
	},
};

/**
 * 줄이 이어 주는 것은 어느 부품을 넣어도 같다: 이름, 설명, 오류, 막힘.
 *
 * 처음에는 `Checkbox` 와 `SegmentedControl` 이 줄의 막힘을 못 받아, 라벨은 회색인데 값이 바뀌었다.
 */
export const EveryControlIsWired: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{[false, true].map((isDisabled) => (
				<div key={String(isDisabled)} data-disabled-rows={isDisabled}>
					<SettingsGroup>
						{Object.entries({
							입력: <TextInput />,
							선택: (
								<NativeSelect>
									<option>가</option>
								</NativeSelect>
							),
							스위치: <Switch />,
							체크: <Checkbox />,
							전환: (
								<SegmentedControl defaultValue="a">
									<Segment value="a">가</Segment>
									<Segment value="b">나</Segment>
								</SegmentedControl>
							),
						}).map(([label, control]) => (
							<SettingsRow key={label} label={label} description="설명" error="오류 글" isDisabled={isDisabled}>
								{control}
							</SettingsRow>
						))}
					</SettingsGroup>
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const rows = (disabled: boolean) =>
			within(canvasElement.querySelector<HTMLElement>(`[data-disabled-rows="${disabled}"]`) as HTMLElement);
		const controls = { 입력: "textbox", 선택: "combobox", 스위치: "switch", 체크: "checkbox", 전환: "radiogroup" };

		for (const [name, role] of Object.entries(controls)) {
			const control = rows(false).getByRole(role, { name });
			await expect(control, name).toHaveAccessibleDescription(/설명/);
			await expect(control, name).toHaveAccessibleDescription(/오류 글/);
			if (role !== "radiogroup") await expect(control, name).toHaveAttribute("aria-invalid", "true");
		}

		for (const name of ["스위치", "체크"]) {
			const control = rows(false).getByRole(controls[name as "체크"], { name });
			const box = control.closest("label")?.querySelector('[class*="appearance-none"]') as HTMLElement;
			await expect(getComputedStyle(box).borderTopColor, name).toBe(uiColor("danger-text"));
			await userEvent.click(rows(false).getByText(name));
			await expect(control, `${name} 라벨을 누르면 켜진다`).toBeChecked();
		}

		for (const [name, role] of Object.entries(controls)) {
			if (role === "radiogroup") continue;
			await expect(rows(true).getByRole(role, { name }), name).toBeDisabled();
		}
		for (const cell of rows(true).getAllByRole("radio")) await expect(cell).toBeDisabled();
	},
};

/** 폭이 없는 부품도 줄 안에서 사라지지 않는다. */
export const SliderKeepsWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<SettingsGroup className="w-80">
			<SettingsRow label="소리 크기">
				<Slider aria-label="소리 크기" defaultValue={40} />
			</SettingsRow>
		</SettingsGroup>
	),

	play: async ({ canvasElement }) => {
		const slider = within(canvasElement).getByRole("group", { name: "소리 크기" });
		await expect(slider.getBoundingClientRect().width).toBeGreaterThanOrEqual(120);
	},
};

const reset = fn();

const StatusDemo = () => {
	const [changed, setChanged] = useState(false);
	return (
		<SettingsGroup title="상태">
			<SettingsRow
				label="소리"
				status={changed ? "changed" : undefined}
				onReset={
					changed
						? () => {
								reset();
								setChanged(false);
							}
						: undefined
				}
			>
				<Switch isSelected={changed} onChange={setChanged} />
			</SettingsRow>
		</SettingsGroup>
	);
};

/** 바꾸면 「변경됨」과 되돌리기가 나온다. 상태가 나타날 때 낭독기가 읽도록 자리는 먼저 있다. */
export const StatusAndReset: Story = {
	parameters: { controls: { disable: true } },

	render: () => <StatusDemo />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		reset.mockClear();
		const live = canvasElement.querySelector('[aria-live="polite"]');
		await expect(live).toHaveTextContent("");
		await expect(canvas.queryByRole("button", { name: "기본값으로" })).toBeNull();

		await userEvent.click(canvas.getByRole("switch", { name: "소리" }));
		await expect(live).toHaveTextContent("변경됨");
		await userEvent.click(canvas.getByRole("button", { name: "기본값으로" }));
		await expect(reset).toHaveBeenCalledOnce();
		await expect(canvas.getByRole("switch", { name: "소리" })).not.toBeChecked();
		await expect(live).toHaveTextContent("");
	},
};

/** 값은 오른쪽, 좁으면 라벨 아래. 오류는 언제나 줄 맨 아래다. */
export const Layout: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{[480, 280].map((width) => (
				<div key={width} data-width={width} style={{ width }}>
					<SettingsGroup>
						<SettingsRow label="이름" error="비울 수 없습니다.">
							<TextInput />
						</SettingsRow>
						<SettingsRow label="둘째">
							<Switch />
						</SettingsRow>
					</SettingsGroup>
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const parts = (width: number) => {
			const box = canvasElement.querySelector<HTMLElement>(`[data-width="${width}"]`) as HTMLElement;
			const row = within(box);
			const rect = (el: Element) => el.getBoundingClientRect();
			return {
				box: rect(box),
				label: rect(row.getByText("이름")),
				input: rect(row.getByRole("textbox")),
				error: rect(row.getByText("비울 수 없습니다.")),
			};
		};
		const wide = parts(480);
		await expect(wide.input.left).toBeGreaterThan(wide.label.right);
		await expect(wide.input.top).toBeLessThan(wide.label.bottom);
		await expect(wide.box.right - wide.input.right, "넓으면 오른쪽 끝이다").toBeLessThan(16);
		await expect(wide.error.top).toBeGreaterThanOrEqual(wide.input.bottom);

		const narrow = parts(280);
		await expect(narrow.input.top).toBeGreaterThanOrEqual(narrow.label.bottom);
		await expect(narrow.input.right).toBeLessThanOrEqual(narrow.box.right);
		// 입력 요소는 테두리 안쪽이라 1px 들어와 있다.
		await expect(narrow.input.left - narrow.label.left, "내려간 입력은 라벨과 왼쪽을 맞춘다").toBeLessThan(2);
		await expect(narrow.error.top).toBeGreaterThanOrEqual(narrow.input.bottom);
	},
};

/** 크기 3단계: 최소 높이 36·44·56, 좌우 12·12·16. 묶음은 카드 모양이다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<SettingsGroup className="w-80">
				<SettingsRow label="소리">
					<Switch />
				</SettingsRow>
			</SettingsGroup>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const read = readDensities(canvasElement, (row) => {
			const line = row.getByText("소리").closest('[class*="setting-h"]') as HTMLElement;
			const box = getComputedStyle(line.parentElement as HTMLElement);
			return [getComputedStyle(line).minHeight, getComputedStyle(line).paddingLeft, box.borderTopLeftRadius];
		});
		await expect(read).toEqual([
			["36px", "12px", "7px"],
			["44px", "12px", "8px"],
			["56px", "16px", "10px"],
		]);
		const group = canvasElement.querySelector('[class*="setting-h"]')?.parentElement as HTMLElement;
		await expect(getComputedStyle(group).backgroundColor).toBe(uiColor("card"));
	},
};
