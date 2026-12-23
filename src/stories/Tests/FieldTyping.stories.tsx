import { parseDate, parseTime } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { I18nProvider } from "react-aria-components";
import { expect, fn, waitFor, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { Form } from "../../form/Form.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox, CheckboxGroup } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { casesOf } from "../test-utils/cases.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * `Field name` 안에서 진짜 키로 치고 보낼 때를 잰다.
 *
 * 합성 이벤트로는 못 잡는다. 브라우저가 보낸 이벤트는 리스너와 리스너 사이에 React 가 다시 그릴 틈이 있고, 그때 상태를 바꾸면
 * 입력이 옛 값으로 돌아가 친 글자가 사라진다. `NumberInput` 에 20 을 치면 50 이 나갔었다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const onSubmit = fn<(value: FormDataEntryValue | null) => void>();
const button = (root: HTMLElement, name: string) => within(root).getByRole("button", { name });
const errorOf = (root: HTMLElement) => root.querySelector('[id][class*="text-danger-text"]')?.textContent ?? null;

/** 칸의 테두리가 오류의 색인가. 사라지는 중의 색은 세지 않는다. */
const hasBorder = (root: HTMLElement, color: string) => {
	return [...root.querySelectorAll<HTMLElement>("*")].some((each) => {
		const { borderTopColor, borderTopWidth } = getComputedStyle(each);
		return borderTopWidth !== "0px" && borderTopColor === color;
	});
};

const Controlled = ({ render }: { render: (value: string, set: (value: string) => void) => ReactNode }) => {
	const [value, setValue] = useState("5");
	return render(value, setValue);
};

const CITIES = ["서울", "부산", "5"].map((city) => (
	<ComboboxItem key={city} id={city}>
		{city}
	</ComboboxItem>
));

const TYPED: Record<string, ReactNode> = {
	NumberInput: <NumberInput name="x" defaultValue={5} />,
	Combobox: (
		<Combobox name="x" defaultInputValue="5" allowsCustomValue>
			{CITIES}
		</Combobox>
	),
	"TextInput 제어": (
		<Controlled
			render={(value, set) => <TextInput name="x" value={value} onChange={(event) => set(event.target.value)} />}
		/>
	),
	"Textarea 제어": (
		<Controlled
			render={(value, set) => <Textarea name="x" value={value} onChange={(event) => set(event.target.value)} />}
		/>
	),
	"SearchInput 제어": (
		<Controlled
			render={(value, set) => <SearchInput name="x" value={value} onChange={(event) => set(event.target.value)} />}
		/>
	),
};

/** 고쳐 쓴 첫 글자가 남고, 보낸 뒤에 다시 쳐도 남는다. */
export const FirstKeyStays: Story = {
	render: () => (
		<>
			{Object.entries(TYPED).map(([name, control]) => (
				<Form key={name} onSubmit={(values) => onSubmit(values["x"] ?? null)}>
					<div data-case={name}>
						<Field label={name} name="x">
							{control}
						</Field>
						<button type="submit">보내기</button>
					</div>
				</Form>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		for (const root of casesOf(canvasElement)) {
			const name = root.dataset["case"]!;
			const field = root.querySelector<HTMLInputElement>('input:not([type="hidden"], [hidden]), textarea')!;
			for (const text of ["20", "31"]) {
				onSubmit.mockClear();
				await user.click(field);
				field.select();
				await user.keyboard(text);
				await expect(field.value, `${name} 에 ${text}`).toBe(text);
				await user.click(button(root, "보내기"));
				await waitFor(() => expect(onSubmit, `${name} 에 ${text}`).toHaveBeenLastCalledWith(text));
			}
		}
	},
};

/** 치고 바로 보내도 앱의 `validate` 를 지나치지 않는다. `NumberInput` 은 칸을 떠나거나 Enter 를 칠 때 값을 굳힌다. */
export const ValidateSeesFreshNumber: Story = {
	render: () => (
		<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
			<Field label="수" name="x" validate={(value) => (Number(value) > 10 ? "10 까지입니다." : null)}>
				<NumberInput name="x" defaultValue={1} />
			</Field>
			<button type="submit">보내기</button>
		</Form>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const field = within(canvasElement).getByRole<HTMLInputElement>("textbox", { name: "수" });
		const write = async (text: string) => {
			await user.click(field);
			field.select();
			await user.keyboard(text);
		};
		const ways = {
			클릭: () => user.click(button(canvasElement, "보내기")),
			Enter: () => user.keyboard("{Enter}"),
		};
		for (const [way, send] of Object.entries(ways)) {
			onSubmit.mockClear();
			await write("57");
			await send();
			await waitFor(() => expect(errorOf(canvasElement), way).toBe("10 까지입니다."));
			await expect(onSubmit, way).not.toHaveBeenCalled();
			await write("7");
			await send();
			await waitFor(() => expect(onSubmit, way).toHaveBeenLastCalledWith("7"));
			await waitFor(() => expect(errorOf(canvasElement), way).toBeNull());
		}
	},
};

const SERVER: Record<string, { control: ReactNode; value: string }> = {
	TextInput: { control: <TextInput name="x" defaultValue="글" />, value: "글" },
	NumberInput: { control: <NumberInput name="x" defaultValue={5} />, value: "5" },
	DatePicker: { control: <DatePicker name="x" defaultValue={parseDate("2024-01-15")} />, value: "2024-01-15" },
	TimeInput: { control: <TimeInput name="x" defaultValue={parseTime("09:30")} />, value: "09:30:00" },
	Select: {
		control: (
			<Select name="x" defaultSelectedKey="a">
				<SelectItem id="a">가</SelectItem>
			</Select>
		),
		value: "a",
	},
	Combobox: {
		control: (
			<Combobox name="x" defaultSelectedKey="서울">
				{CITIES}
			</Combobox>
		),
		value: "서울",
	},
	RadioGroup: {
		control: (
			<RadioGroup name="x" defaultValue="a">
				<Radio value="a">가</Radio>
				<Radio value="b">나</Radio>
			</RadioGroup>
		),
		value: "a",
	},
	CheckboxGroup: {
		control: (
			<CheckboxGroup name="x" defaultValue={["a"]}>
				<Checkbox value="a">가</Checkbox>
				<Checkbox value="b">나</Checkbox>
			</CheckboxGroup>
		),
		value: "a",
	},
	Switch: {
		control: (
			<Switch name="x" value="on" defaultSelected>
				켜기
			</Switch>
		),
		value: "on",
	},
	Checkbox: {
		control: (
			<Checkbox name="x" value="yes" defaultSelected>
				동의
			</Checkbox>
		),
		value: "yes",
	},
};

const REASON = "끝나는 날이 시작하는 날보다 빠릅니다.";

const ServerForm = ({ control }: { control: ReactNode }) => {
	const [errors, setErrors] = useState<Record<string, string>>({});
	return (
		<Form
			validationErrors={errors}
			onSubmit={(values) => {
				onSubmit(values["x"] ?? null);
				setErrors({ x: REASON });
			}}
		>
			<Field label="값" name="x">
				{control}
			</Field>
			<button type="submit">보내기</button>
			<button type="button" onClick={() => setErrors({})}>
				비우기
			</button>
		</Form>
	);
};

/**
 * 서버가 준 오류는 보이기만 하고 다음 전송을 막지 않는다. 고칠 곳이 다른 칸일 수 있다. react-aria 에 `isInvalid` 로 내려주면 그
 * 칸을 고칠 때까지 폼이 막힌다.
 */
export const ServerErrorDoesNotBlock: Story = {
	render: () => (
		<>
			{Object.entries(SERVER).map(([name, { control }]) => (
				<div key={name} data-case={name}>
					<ServerForm control={control} />
				</div>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const red = uiColor("danger-text");
		for (const root of casesOf(canvasElement)) {
			const name = root.dataset["case"]!;
			const { value } = SERVER[name]!;
			onSubmit.mockClear();
			for (const times of [1, 2]) {
				await user.click(button(root, "보내기"));
				await waitFor(() => expect(onSubmit, `${name} ${times}번째`).toHaveBeenCalledTimes(times));
				await expect(onSubmit, name).toHaveBeenLastCalledWith(value);
				await waitFor(() => expect(errorOf(root), name).toBe(REASON));
				// 글은 `Field` 가 한 번만 적고, 칸에는 빨간 테두리가 있다.
				await expect(root.textContent!.split(REASON), name).toHaveLength(2);
				await waitFor(() => expect(hasBorder(root, red), name).toBe(true));
			}
			await user.click(button(root, "비우기"));
			await waitFor(() => expect(errorOf(root), name).toBeNull());
			await waitFor(() => expect(hasBorder(root, red), name).toBe(false));
			await expect(root.querySelector("[aria-invalid=true]"), name).toBeNull();
		}
	},
};

/** 「시작」 을 늦추면 「끝」 이 범위를 벗어난다. 끝에 서버의 답이 보이고 있어도 막혀야 한다. */
const RANGES: Record<string, { bound: (isLate: boolean) => ReactNode; fix: string }> = {
	DatePicker: {
		bound: (isLate) => (
			<DatePicker
				name="x"
				defaultValue={parseDate("2024-01-10")}
				minValue={parseDate(isLate ? "2024-01-20" : "2024-01-01")}
			/>
		),
		fix: "20240125",
	},
	TimeInput: {
		bound: (isLate) => (
			<TimeInput
				name="x"
				hourCycle={24}
				defaultValue={parseTime("09:30")}
				minValue={parseTime(isLate ? "10:00" : "08:00")}
			/>
		),
		fix: "1130",
	},
};

const RangeForm = ({ bound }: { bound: (isLate: boolean) => ReactNode }) => {
	const [isLate, setIsLate] = useState(false);
	const [errors, setErrors] = useState<Record<string, string[]>>({});
	return (
		<Form
			validationErrors={errors}
			onSubmit={(values) => {
				onSubmit(values["x"] ?? null);
				setErrors({ x: [REASON, "둘째 까닭"] });
			}}
		>
			<Field label="끝" name="x">
				{bound(isLate)}
			</Field>
			<button type="button" onClick={() => setIsLate(true)}>
				시작을 늦추기
			</button>
			<button type="submit">보내기</button>
		</Form>
	);
};

export const ServerErrorKeepsRange: Story = {
	render: () => (
		<I18nProvider locale="ko-KR">
			{Object.entries(RANGES).map(([name, { bound }]) => (
				<div key={name} data-case={name}>
					<RangeForm bound={bound} />
				</div>
			))}
		</I18nProvider>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		for (const root of casesOf(canvasElement)) {
			const name = root.dataset["case"]!;
			const spins = () => [...root.querySelectorAll<HTMLElement>("[role=spinbutton]")];
			onSubmit.mockClear();
			await user.click(button(root, "보내기"));
			await waitFor(() => expect(errorOf(root), name).toBe(REASON));
			for (const spin of spins()) await expect(spin, name).toHaveAttribute("aria-invalid", "true");

			await user.click(button(root, "시작을 늦추기"));
			await user.click(button(root, "보내기"));
			await waitFor(() => expect(errorOf(root), name).not.toBe(REASON));
			await expect(errorOf(root), name).toBeTruthy();
			await expect(onSubmit, `${name}: 범위 밖의 값이 나갔다`).toHaveBeenCalledTimes(1);
			// 서버의 답이 지워지면서 부품이 스스로 단 표시까지 지우지 않는다.
			for (const spin of spins()) await expect(spin, name).toHaveAttribute("aria-invalid", "true");

			// 칸에 머문 채 다 고치면 글이 사라진다. 서버의 글이 다른 자리에서 되살아나지 않는다.
			await user.click(spins()[0]!);
			await user.keyboard(RANGES[name]!.fix);
			await user.click(button(root, "보내기"));
			await waitFor(() => expect(onSubmit, name).toHaveBeenCalledTimes(2));
			await waitFor(() => expect(errorOf(root), name).toBe(REASON));
			const last = spins().at(-1)!;
			await user.click(last);
			await user.keyboard("{ArrowUp}");
			await waitFor(() => expect(errorOf(root), name).toBeNull());
			await expect(root.textContent, name).not.toContain("까닭");
			await expect(last, name).toHaveFocus();
			await expect(last, name).not.toHaveAttribute("aria-invalid");
		}
	},
};

const Shrinking = () => {
	const [count, setCount] = useState(400);
	return (
		<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
			<Select aria-label="항목" name="x" defaultSelectedKey="1">
				{Array.from({ length: count }, (_, index) => (
					<SelectItem key={index} id={String(index)}>
						{`항목${index}`}
					</SelectItem>
				))}
			</Select>
			<button type="button" onClick={() => setCount(5)}>
				줄이기
			</button>
			<button type="reset">되돌리기</button>
			<button type="submit">보내기</button>
		</Form>
	);
};

/** react-aria 는 항목이 300개를 넘으면 `<select>` 를 안 쓴다. 줄어든 뒤에 되돌려도 보이는 값이 나간다. */
export const ResetAfterShrinking: Story = {
	render: () => <Shrinking />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		onSubmit.mockClear();
		await user.click(button(canvasElement, "줄이기"));
		await user.click(button(canvasElement, "되돌리기"));
		await user.click(button(canvasElement, "보내기"));
		await waitFor(() => expect(onSubmit).toHaveBeenLastCalledWith("1"));
	},
};

const VALIDATED: Record<string, ReactNode> = {
	RadioGroup: (
		<RadioGroup name="x" defaultValue="a">
			<Radio value="a">가</Radio>
			<Radio value="b">나</Radio>
		</RadioGroup>
	),
	Checkbox: (
		<Checkbox name="x" value="a" defaultSelected>
			나
		</Checkbox>
	),
};

/** 마우스로 누른 스위치도 고친 것으로 친다. 그때는 `input` 이벤트가 나지 않는다. */
export const SwitchClearsAnswer: Story = {
	render: () => <ServerForm control={SERVER["Switch"]!.control} />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(button(canvasElement, "보내기"));
		await waitFor(() => expect(errorOf(canvasElement)).toBe(REASON));
		await user.click(within(canvasElement).getByText("켜기"));
		await expect(within(canvasElement).getByRole("switch")).not.toBeChecked();
		await waitFor(() => expect(errorOf(canvasElement)).toBeNull());
	},
};

/** 라디오와 체크박스의 `validate` 는 고른 값을 받는다. 아무것도 안 골랐으면 빈 글이다. */
export const ValidateSeesChosen: Story = {
	render: () => (
		<>
			{Object.entries(VALIDATED).map(([name, control]) => (
				<div key={name} data-case={name}>
					<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
						<Field label={name} name="x" validate={(value) => (value === "a" ? null : `「${value}」 은 안 됩니다.`)}>
							{control}
						</Field>
						<button type="submit">보내기</button>
					</Form>
				</div>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		for (const root of casesOf(canvasElement)) {
			const name = root.dataset["case"]!;
			onSubmit.mockClear();
			await user.click(button(root, "보내기"));
			await waitFor(() => expect(onSubmit, name).toHaveBeenLastCalledWith("a"));
			// 라디오는 「나」 로 옮기고, 체크박스는 끈다.
			await user.click(within(root).getByText("나"));
			await user.click(button(root, "보내기"));
			await waitFor(() => expect(errorOf(root), name).toBe(`「${name === "RadioGroup" ? "b" : ""}」 은 안 됩니다.`));
			await expect(onSubmit, name).toHaveBeenCalledTimes(1);
		}
	},
};

/** 되돌리면 되돌린 값으로 다시 검사하고, 화면에 보이는 값이 나간다. */
export const ResetChecksAgain: Story = {
	render: () => (
		<>
			<div data-case="validate">
				<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
					<Field label="글" name="x" validate={(value) => (value === "틀림" ? "틀렸습니다." : null)}>
						<TextInput name="x" defaultValue="틀림" />
					</Field>
					<button type="submit">보내기</button>
					<button type="reset">되돌리기</button>
				</Form>
			</div>
			<div data-case="select">
				<Form onSubmit={(values) => onSubmit(values["x"] ?? null)}>
					<Field label="고르기" name="x">
						<Select name="x" defaultSelectedKey="a">
							<SelectItem id="a">가</SelectItem>
							<SelectItem id="b">나</SelectItem>
						</Select>
					</Field>
					<button type="submit">보내기</button>
					<button type="reset">되돌리기</button>
				</Form>
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const [text, select] = casesOf(canvasElement) as [HTMLElement, HTMLElement];

		onSubmit.mockClear();
		const field = within(text).getByRole<HTMLInputElement>("textbox");
		await user.click(field);
		field.select();
		await user.keyboard("ok");
		await user.click(button(text, "되돌리기"));
		await expect(field.value).toBe("틀림");
		await user.click(button(text, "보내기"));
		await waitFor(() => expect(errorOf(text)).toBe("틀렸습니다."));
		await expect(onSubmit).not.toHaveBeenCalled();

		const open = select.querySelector<HTMLElement>("button[aria-haspopup]")!;
		await user.click(open);
		await user.click(await within(document.body).findByRole("option", { name: "나" }));
		await waitFor(() => expect(open).toHaveTextContent("나"));
		await user.click(button(select, "되돌리기"));
		await waitFor(() => expect(open).toHaveTextContent("가"));
		await user.click(button(select, "보내기"));
		await waitFor(() => expect(onSubmit).toHaveBeenLastCalledWith("a"));
	},
};
