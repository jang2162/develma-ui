import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { CopyField } from "../../components/copy-field/CopyField.tsx";
import { EditableText } from "../../components/editable-text/EditableText.tsx";
import { ColorPicker } from "../../primitives/color-picker/ColorPicker.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { PasswordInput } from "../../primitives/input/PasswordInput.tsx";
import { PinInput } from "../../primitives/input/PinInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { TagInput } from "../../primitives/input/TagInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { type Density, UIScope } from "../../UIScope.tsx";
import { engine } from "../test-utils/engine.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * iOS Safari 는 글자가 16px 보다 작은 입력에 포커스가 가면 화면을 확대하고 되돌리지 않는다. 터치가 주된 입력인 기기에서는 작은 크기도,
 * 크기를 잠근 자리도 16px 다. 그 밖의 기기에서는 그대로다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const Inputs = ({ size }: { size: "sm" | "md" }) => (
	<div className="flex flex-col items-start gap-1">
		<TextInput size={size} aria-label="글" />
		<TextInput size={size} aria-label="날짜 칸" type="date" />
		<PasswordInput size={size} aria-label="비밀번호" />
		<SearchInput size={size} aria-label="검색" />
		<NumberInput size={size} aria-label="수" />
		<PinInput size={size} aria-label="번호" length={2} />
		<Textarea size={size} aria-label="긴 글" rows={1} />
		<TagInput size={size} aria-label="태그" defaultValue={["가"]} />
		<NativeSelect size={size} aria-label="고르기">
			<option>가</option>
		</NativeSelect>
		<Select size={size} aria-label="목록" defaultSelectedKey="a">
			<SelectItem id="a">가</SelectItem>
		</Select>
		<Combobox size={size} aria-label="찾기">
			<ComboboxItem id="a">가</ComboboxItem>
		</Combobox>
		<DatePicker size={size} aria-label="날짜" />
		<TimeInput size={size} aria-label="시각" />
		<CopyField size={size} aria-label="주소" value="a" />
		<ColorPicker size={size} aria-label="색" />
		<EditableText size={size} label="이름" value="가" onSave={() => {}} isEditing onEditingChange={() => {}} />
	</div>
);

const SCOPES: { density: Density; lock?: boolean }[] = [
	{ density: "compact" },
	{ density: "regular" },
	{ density: "compact", lock: true },
	{ density: "regular", lock: true },
];

/** 사람이 글을 넣는 요소. 고르는 단추(`Select`)는 확대되지 않지만 옆의 입력과 글자가 같아야 한다. */
const FIELDS =
	"input:not([type=checkbox], [type=color], [type=hidden], [hidden]), textarea, select, [contenteditable=true], [aria-haspopup=listbox]";

const read = (root: Element) =>
	[...root.querySelectorAll<HTMLElement>(FIELDS)]
		// react-aria 가 폼에 값을 실으려고 숨겨 둔 것은 포커스를 받지 않는다.
		.filter((element) => element.closest("[data-react-aria-prevent-focus]") === null)
		.map((element) => {
			const style = getComputedStyle(element);
			const shell = element.closest<HTMLElement>('[class*="ui:border-control"]') ?? element;
			return {
				name: element.getAttribute("aria-label") ?? element.tagName,
				text: Number.parseFloat(style.fontSize),
				height: Math.round(shell.getBoundingClientRect().height * 100) / 100,
			};
		});

const Everything = () => (
	<div className="flex gap-4">
		{SCOPES.map(({ density, lock }) => (
			<UIScope key={`${density}-${lock}`} density={density} lock={lock}>
				<div data-testid={`${density}-${lock ? "lock" : "free"}`} className="flex gap-2">
					<Inputs size="sm" />
					<Inputs size="md" />
				</div>
			</UIScope>
		))}
	</div>
);

export const NoSmallTextOnTouch: Story = {
	render: () => <Everything />,
	play: async ({ canvas }) => {
		const commands = await browserCommands();
		// 터치 흉내는 CDP 라 Chromium 에만 있다.
		if (commands === null || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			for (const { density, lock } of SCOPES) {
				const id = `${density}-${lock ? "lock" : "free"}`;
				const fields = read(canvas.getByTestId(id));
				await expect(fields.length).toBeGreaterThan(24);
				await expect(
					fields.filter(({ text }) => text < 16),
					id,
				).toEqual([]);
			}
			// 크기를 잠근 자리에서도 한 줄짜리 칸의 높이는 크기 표 그대로다.
			const locked = read(canvas.getByTestId("compact-lock")).filter(({ name }) => name === "글");
			await expect(locked.map(({ height }) => height)).toEqual([24, 28]);
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};

/** 마우스를 쓰는 기기에서는 글자와 높이가 크기 표 그대로다. */
export const DesktopIsUnchanged: Story = {
	render: () => <Everything />,
	play: async ({ canvas }) => {
		const expected = { compact: { sm: [12, 24], md: [13, 28] }, regular: { sm: [12, 32], md: [14, 36] } } as const;
		for (const { density, lock } of SCOPES) {
			if (density === "comfortable") continue;
			const fields = read(canvas.getByTestId(`${density}-${lock ? "lock" : "free"}`)).filter(
				({ name }) => name === "글",
			);
			await expect(fields.map(({ text, height }) => [text, height])).toEqual([
				expected[density].sm,
				expected[density].md,
			]);
		}
	},
};

export const CommandPaletteOnTouch: Story = {
	render: () => (
		<UIScope density="compact" lock>
			<CommandPalette isOpen onOpenChange={() => {}} shortcut={null}>
				<CommandItem id="a" onAction={() => {}}>
					가
				</CommandItem>
			</CommandPalette>
		</UIScope>
	),
	play: async () => {
		const commands = await browserCommands();
		if (commands === null || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			const input = (await screen.findByRole("dialog")).querySelector("input")!;
			await expect(Number.parseFloat(getComputedStyle(input).fontSize)).toBeGreaterThanOrEqual(16);
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};
