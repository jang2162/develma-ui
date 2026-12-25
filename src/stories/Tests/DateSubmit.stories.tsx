import { type DateValue, parseDate, parseTime } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import type { TimeValue } from "react-aria-components";
import { I18nProvider } from "react-aria-components";
import { expect, fn, userEvent as synthetic, waitFor, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { Form } from "../../form/Form.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { casesOf } from "../test-utils/cases.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 날짜와 시각이 폼에 실리는 길을 모두 잰다. 화면과 다른 값이 나가지 않고, 막힌 뒤에 다 채우면 다시 나가야 한다.
 *
 * | 축 | 값 |
 * | --- | --- |
 * | 감싼 것 | 맨 `form`, `Field`(이름 없음), `Field name`, `Field name validate` |
 * | 값 | 비제어, 제어 |
 * | 보내는 법 | 단추 클릭, 다른 입력에서 Enter, 포커스를 둔 채 `requestSubmit()` |
 * | 상태 | 있던 값의 한 칸을 지움, 새로 적다 맒, 비었는데 필수, 막힌 뒤 완성, 되돌리기, 비활성, 읽기 전용 |
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
	// 칸의 순서와 글은 브라우저의 언어를 따른다. 기계마다 달라지지 않게 못박는다(연, 월, 일).
	decorators: [
		(Story) => (
			<I18nProvider locale="ko-KR">
				<Story />
			</I18nProvider>
		),
	],
};

export default meta;

type Story = StoryObj;

const onSubmit = fn<(value: FormDataEntryValue | null) => void>();

type Wrap = "form" | "field" | "named" | "validated";
const WRAPS: Wrap[] = ["form", "field", "named", "validated"];
type Kind = "date" | "time";

const START = { date: "2024-01-15", time: "09:30:00" };
const LABEL = { date: "날짜를 끝까지 적어 주세요.", time: "시각을 끝까지 적어 주세요." };
/** 지웠다가 다시 채우는 칸과 그 값, 그때 실릴 값 */
const PART = { date: "day", time: "minute" };
const REFILLED = { date: "2024-01-20", time: "09:20:00" };

type SubjectProps = {
	kind: Kind;
	wrap: Wrap;
	isControlled?: boolean;
	isEmpty?: boolean;
	isRequired?: boolean;
	isDisabled?: boolean;
	isReadOnly?: boolean;
	validate?: (value: string) => string | null;
};

const Control = ({ kind, isControlled = false, isEmpty = false, ...props }: Omit<SubjectProps, "wrap">) => {
	const [date, setDate] = useState<DateValue | null>(isEmpty ? null : parseDate(START.date));
	const [time, setTime] = useState<TimeValue | null>(isEmpty ? null : parseTime(START.time));
	const shared = { ...props, name: "when", "aria-label": "언제" };
	if (kind === "date") {
		return isControlled ? (
			<DatePicker {...shared} value={date} onChange={setDate} />
		) : (
			<DatePicker {...shared} defaultValue={date} />
		);
	}
	return isControlled ? (
		<TimeInput {...shared} hourCycle={24} value={time} onChange={setTime} />
	) : (
		<TimeInput {...shared} hourCycle={24} defaultValue={time} />
	);
};

const Subject = ({ wrap, validate = () => null, ...props }: SubjectProps) => {
	// 옆의 제어 입력이 폼을 다시 그린다. 그때 막음이 풀리면 안 된다.
	const [memo, setMemo] = useState("");
	const control = <Control {...props} />;
	const body: Record<Wrap, ReactNode> = {
		form: control,
		field: <Field label="언제">{control}</Field>,
		named: (
			<Field label="언제" name="when">
				{control}
			</Field>
		),
		validated: (
			<Field label="언제" name="when" validate={(value) => validate(value)}>
				{control}
			</Field>
		),
	};
	const rest = (
		<>
			{body[wrap]}
			<TextInput aria-label="메모" value={memo} onChange={(event) => setMemo(event.target.value)} />
			<button type="submit">보내기</button>
			<button type="reset">되돌리기</button>
		</>
	);
	return (
		<div data-case={[props.kind, wrap, props.isControlled ? "제어" : "비제어"].join(" ")}>
			{wrap === "form" ? (
				<form
					onSubmit={(event) => {
						event.preventDefault();
						onSubmit(new FormData(event.currentTarget).get("when"));
					}}
				>
					{rest}
				</form>
			) : (
				<Form onSubmit={(values) => onSubmit(values["when"] ?? null)}>{rest}</Form>
			)}
		</div>
	);
};

/**
 * 진짜 입력으로 누른다. 합성 입력은 창에 포커스가 없는 Firefox 에서 포커스 사건을 만들지 못해, 칸에 있는데도 떠난 것으로 보인다.
 * 스토리북 화면에서는 합성 입력으로 돈다.
 */
const act = async () => (await trustedUserEvent()) ?? synthetic;
const click = async (element: HTMLElement) => (await act()).click(element);
const press = async (keys: string) => (await act()).keyboard(keys);

const changed = fn();

const segment = (root: HTMLElement, type: string) => root.querySelector<HTMLElement>(`[data-type="${type}"]`)!;
const spin = (root: HTMLElement) => root.querySelector<HTMLElement>("[role=spinbutton]")!;

const clear = async (root: HTMLElement, type: string) => {
	await click(segment(root, type));
	// 빈 칸에서 한 번 더 누르면 앞 칸까지 지워진다.
	for (let left = 4; left > 0 && !segment(root, type).hasAttribute("data-placeholder"); left -= 1) {
		await press("{Backspace}");
	}
	await expect(segment(root, type)).toHaveAttribute("data-placeholder");
};

/** 보내는 세 가지 길. `requestSubmit` 은 포커스를 칸에 둔 채 보낸다. */
const WAYS: Record<string, (root: HTMLElement) => Promise<void>> = {
	클릭: (root) => click(within(root).getByRole("button", { name: "보내기" })),
	Enter: async (root) => {
		await click(within(root).getByRole("textbox", { name: "메모" }));
		await press("{Enter}");
	},
	requestSubmit: async (root) => root.querySelector("form")!.requestSubmit(),
};

/** 화면에 보이는 오류 글. 부품과 `Field` 가 겹쳐 적으면 둘이 된다. */
const errors = (root: HTMLElement) =>
	[...root.querySelectorAll<HTMLElement>('[class*="text-danger-text"]')]
		.filter((element) => element.textContent !== "" && element.children.length === 0)
		.map((element) => element.textContent);

const walk = async (canvasElement: HTMLElement, kind: Kind) => {
	for (const root of casesOf(canvasElement)) {
		for (const [way, send] of Object.entries(WAYS)) {
			const at = `${root.dataset["case"]} / ${way}`;
			onSubmit.mockClear();
			await clear(root, PART[kind]);
			await expect(errors(root), `${at}: 고치는 중에 나무란다`).toEqual([]);
			// 옆에서 폼이 다시 그려져도 막음이 남는다.
			await click(within(root).getByRole("textbox", { name: "메모" }));
			await press("가");
			await click(segment(root, PART[kind]));

			await send(root);
			await expect(onSubmit, `${at}: 덜 채운 값이 나갔다`).not.toHaveBeenCalled();
			await waitFor(() => expect(errors(root), `${at}: 까닭`).toEqual([LABEL[kind]]));
			await expect(segment(root, PART[kind]), `${at}: 빈 칸으로 돌아간다`).toHaveFocus();
			// 한 번 더 보내도 같은 말이다.
			await send(root);
			await expect(onSubmit, `${at}: 두 번째에 나갔다`).not.toHaveBeenCalled();
			await waitFor(() => expect(errors(root), `${at}: 두 번째 까닭`).toEqual([LABEL[kind]]));

			await click(segment(root, PART[kind]));
			await press("20");
			await waitFor(() => expect(errors(root), `${at}: 다 채워도 오류가 남는다`).toEqual([]));
			await send(root);
			await expect(onSubmit, `${at}: 다 채웠는데 안 나간다`).toHaveBeenCalledTimes(1);
			await expect(onSubmit, at).toHaveBeenLastCalledWith(REFILLED[kind]);
		}
		// 되돌리면 막음과 오류가 함께 풀린다.
		onSubmit.mockClear();
		await clear(root, PART[kind]);
		await WAYS["클릭"]!(root);
		await expect(onSubmit).not.toHaveBeenCalled();
		if (root.dataset["case"]!.includes("비제어")) {
			await click(within(root).getByRole("button", { name: "되돌리기" }));
			await waitFor(() => expect(errors(root)).toEqual([]));
			await WAYS["클릭"]!(root);
			await expect(onSubmit, `${root.dataset["case"]}: 되돌린 뒤`).toHaveBeenLastCalledWith(START[kind]);
		}
	}
};

const every = (kind: Kind, isControlled: boolean) => (
	<>
		{WRAPS.map((wrap) => (
			<Subject key={wrap} kind={kind} wrap={wrap} isControlled={isControlled} />
		))}
	</>
);

// 진짜 마우스와 키로 수백 번 누른다. 한 시험에 모으면 바쁜 기계에서 제한 시간을 넘긴다.

export const DateCleared: Story = {
	render: () => every("date", false),
	play: ({ canvasElement }) => walk(canvasElement, "date"),
};

export const DateClearedControlled: Story = {
	render: () => every("date", true),
	play: ({ canvasElement }) => walk(canvasElement, "date"),
};

export const TimeCleared: Story = {
	render: () => every("time", false),
	play: ({ canvasElement }) => walk(canvasElement, "time"),
};

export const TimeClearedControlled: Story = {
	render: () => every("time", true),
	play: ({ canvasElement }) => walk(canvasElement, "time"),
};

/** 비었는데 필수다. 막히고, 다 채우면 나간다. */
export const RequiredThenFilled: Story = {
	render: () => (
		<>
			{WRAPS.flatMap((wrap) =>
				(["date", "time"] as const).map((kind) => (
					<Subject key={wrap + kind} kind={kind} wrap={wrap} isEmpty isRequired />
				)),
			)}
		</>
	),
	play: async ({ canvasElement }) => {
		for (const root of casesOf(canvasElement)) {
			const at = root.dataset["case"]!;
			onSubmit.mockClear();
			await WAYS["클릭"]!(root);
			await expect(onSubmit, at).not.toHaveBeenCalled();
			await waitFor(() => expect(errors(root), at).toHaveLength(1));
			await expect(errors(root)[0], at).not.toBe("Invalid value.");

			await click(spin(root));
			// 첫 칸만 적고 보내면 까닭이 바뀐다.
			await press("3");
			await WAYS["클릭"]!(root);
			await expect(onSubmit, at).not.toHaveBeenCalled();
			const kind = at.startsWith("date") ? "date" : "time";
			await waitFor(() => expect(errors(root), at).toEqual([LABEL[kind]]));

			await click(spin(root));
			await press(kind === "date" ? "20240305" : "0310");
			await WAYS["클릭"]!(root);
			await expect(onSubmit, `${at}: 채운 뒤`).toHaveBeenLastCalledWith(kind === "date" ? "2024-03-05" : "03:10:00");
			await waitFor(() => expect(errors(root), at).toEqual([]));
		}
	},
};

const FilledByApp = ({ hasField }: { hasField: boolean }) => {
	const [date, setDate] = useState<DateValue | null>(null);
	const [time, setTime] = useState<TimeValue | null>(null);
	const controls = [
		<DatePicker key="date" aria-label="날짜" name="when" value={date} onChange={setDate} isRequired />,
		<TimeInput key="time" aria-label="시각" name="at" value={time} onChange={setTime} isRequired />,
	];
	return (
		<Form onSubmit={(values) => onSubmit(`${values["when"]} ${values["at"]}`)}>
			{controls.map((control) =>
				hasField ? (
					<Field key={control.key} label={control.props["aria-label"]} name={control.props.name}>
						{control}
					</Field>
				) : (
					control
				),
			)}
			<button
				type="button"
				onClick={() => {
					setDate(parseDate("2024-03-05"));
					setTime(parseTime("03:10"));
				}}
			>
				지금
			</button>
			<button type="submit">보내기</button>
		</Form>
	);
};

/** 사람이 치지 않고 앱이 값을 넣어도 보이던 오류가 풀린다. 그때는 `onChange` 가 불리지 않는다. */
export const FilledByTheApp: Story = {
	render: () => (
		<>
			<div data-case="Field">
				<FilledByApp hasField />
			</div>
			<div data-case="맨 폼">
				<FilledByApp hasField={false} />
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		const roots = casesOf(canvasElement);
		await expect(roots).toHaveLength(2);
		for (const root of roots) {
			const at = root.dataset["case"]!;
			onSubmit.mockClear();
			await WAYS["클릭"]!(root);
			await waitFor(() => expect(errors(root), at).toHaveLength(2));
			await expect(root.querySelectorAll("[data-invalid]"), at).not.toHaveLength(0);
			await click(within(root).getByRole("button", { name: "지금" }));
			await waitFor(() => expect(errors(root), at).toEqual([]));
			await waitFor(() => expect(root.querySelectorAll("[data-invalid]"), at).toHaveLength(0));
			await WAYS["클릭"]!(root);
			await expect(onSubmit, at).toHaveBeenLastCalledWith("2024-03-05 03:10:00");
		}
	},
};

/** 새 날짜에 한 칸만 적고 포커스를 둔 채 보낸다. 빈 값이 나가면 안 된다. */
export const PartialWhileFocused: Story = {
	render: () => (
		<>
			{WRAPS.map((wrap) => (
				<Subject key={wrap} kind="date" wrap={wrap} isEmpty />
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		for (const root of casesOf(canvasElement)) {
			onSubmit.mockClear();
			await click(spin(root));
			await press("3");
			await WAYS["requestSubmit"]!(root);
			await expect(onSubmit, root.dataset["case"]!).not.toHaveBeenCalled();
			await waitFor(() => expect(errors(root)).toEqual([LABEL.date]));
			// 다 지우면 빈 날짜다. 필수가 아니면 나간다.
			await clear(root, "year");
			await WAYS["requestSubmit"]!(root);
			await expect(onSubmit, root.dataset["case"]!).toHaveBeenLastCalledWith("");
		}
	},
};

/** 02/30 처럼 없는 날짜는 28일이나 29일로 바꾸지 않는다. 어떻게 보내도 막고, 다시 적으면 나간다. */
export const ImpossibleDate: Story = {
	render: () => (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(new FormData(event.currentTarget).get("when"));
			}}
		>
			<DatePicker aria-label="언제" name="when" defaultValue={parseDate("2024-01-30")} onChange={changed} />
			<TextInput aria-label="메모" />
			<button type="submit">보내기</button>
		</form>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		changed.mockClear();
		await click(segment(canvasElement, "month"));
		await press("{ArrowUp}");
		await expect(segment(canvasElement, "month")).toHaveTextContent("02");
		await WAYS["requestSubmit"]!(canvasElement);
		await expect(onSubmit).not.toHaveBeenCalled();
		await waitFor(() => expect(errors(canvasElement)).toEqual(["없는 날짜입니다. 다시 확인해 주세요."]));

		for (const way of Object.values(WAYS)) await way(canvasElement);
		await expect(onSubmit).not.toHaveBeenCalled();
		await expect(changed).not.toHaveBeenCalled();
		await expect(segment(canvasElement, "day")).toHaveTextContent("30");
		await expect(errors(canvasElement)).toEqual(["없는 날짜입니다. 다시 확인해 주세요."]);

		await click(segment(canvasElement, "day"));
		await press("29");
		await WAYS["클릭"]!(canvasElement);
		await expect(onSubmit).toHaveBeenLastCalledWith("2024-02-29");
		await waitFor(() => expect(errors(canvasElement)).toEqual([]));
	},
};

/** 앱의 규칙과 부품의 규칙이 서로를 지우지 않는다. */
export const ValidateAndRange: Story = {
	render: () => (
		<Form onSubmit={(values) => onSubmit(values["when"] ?? null)}>
			<Field label="언제" name="when" validate={(value) => (value === "2024-01-20" ? "그날은 쉽니다." : null)}>
				<DatePicker name="when" minValue={parseDate("2024-01-10")} defaultValue={parseDate("2024-01-15")} />
			</Field>
			<button type="submit">보내기</button>
		</Form>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		const write = async (day: string) => {
			await click(segment(canvasElement, "day"));
			await press(day);
		};
		// 바꾼 값으로 다시 잰다. 처음 그릴 때의 답이 남으면 그대로 나간다.
		await write("20");
		await WAYS["클릭"]!(canvasElement);
		await expect(onSubmit).not.toHaveBeenCalled();
		await waitFor(() => expect(errors(canvasElement)).toEqual(["그날은 쉽니다."]));

		// 범위 밖. 앱의 규칙은 괜찮다고 해도 부품이 막는다. 두 번 눌러도 막힌다.
		await write("05");
		for (let time = 0; time < 2; time += 1) {
			await WAYS["클릭"]!(canvasElement);
			await expect(onSubmit, "범위 밖의 날짜가 나갔다").not.toHaveBeenCalled();
			await waitFor(() => expect(errors(canvasElement)).toHaveLength(1));
			await expect(errors(canvasElement)[0]).toMatch(/2024/);
		}

		await write("16");
		await WAYS["클릭"]!(canvasElement);
		await expect(onSubmit).toHaveBeenLastCalledWith("2024-01-16");
		await waitFor(() => expect(errors(canvasElement)).toEqual([]));
	},
};

/** 막힌 부품은 실리지도 막지도 않고, 읽기 전용은 제 값이 실린다. */
export const DisabledAndReadOnly: Story = {
	render: () => (
		<>
			{(["date", "time"] as const).flatMap((kind) => [
				<Subject key={`${kind}d`} kind={kind} wrap="validated" isDisabled validate={() => "막는다"} />,
				<Subject key={`${kind}r`} kind={kind} wrap="named" isReadOnly />,
			])}
		</>
	),
	play: async ({ canvasElement }) => {
		const sent: (FormDataEntryValue | null)[] = [];
		for (const root of casesOf(canvasElement)) {
			onSubmit.mockClear();
			await WAYS["클릭"]!(root);
			await expect(onSubmit, root.dataset["case"]!).toHaveBeenCalledTimes(1);
			sent.push(onSubmit.mock.lastCall![0]);
		}
		await expect(sent).toEqual([null, START.date, null, START.time]);
	},
};

/** 12시간제에서 「오전」을 지우면 자리 글이 다시 「오전」이라 다 적은 것처럼 보인다. 무엇이 비었는지 말하고 그 칸으로 데려간다. */
export const DayPeriodMissing: Story = {
	render: () => (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit(new FormData(event.currentTarget).get("when"));
			}}
		>
			<TimeInput aria-label="언제" name="when" defaultValue={parseTime("09:30")} />
			<button type="submit">보내기</button>
		</form>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		await clear(canvasElement, "dayPeriod");
		// 글자는 묻지 않는다. 같은 `ko-KR` 이라도 브라우저의 언어 자료에 따라 「오전」 이거나 「AM」 이다.
		await expect(segment(canvasElement, "dayPeriod")).toHaveTextContent(/오전|AM/);
		await WAYS["클릭"]!(canvasElement);
		await expect(onSubmit).not.toHaveBeenCalled();
		await waitFor(() => expect(errors(canvasElement)).toEqual(["오전과 오후 가운데 골라 주세요."]));
		await expect(segment(canvasElement, "dayPeriod")).toHaveFocus();
		await press("{ArrowUp}");
		await waitFor(() => expect(errors(canvasElement)).toEqual([]));
		await WAYS["클릭"]!(canvasElement);
		await expect(onSubmit.mock.lastCall![0]).toMatch(/^(09|21):30:00$/);
	},
};
