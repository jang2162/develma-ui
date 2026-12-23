import { parseDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 표 칸 안의 입력이 제 키를 받는지 본다.
 *
 * react-aria 의 표는 칸 안에서 누른 화살표를 자식에게 주지 않고 옆 칸으로 옮기는 데 쓴다. 단추만 든 칸에서는 맞지만, 글을 치거나
 * 값을 고르는 부품은 그 키가 없으면 쓸 수 없다.
 *
 * 합성 이벤트는 네이티브 입력의 커서와 값을 움직이지 않아서 신뢰 이벤트로 잰다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const NAMES = ["가람", "나래", "Dana"];

const Members = ({ selectionMode = "none" }: { selectionMode?: "none" | "multiple" }) => (
	<Table aria-label="멤버" selectionMode={selectionMode}>
		<TableHeader>
			<Column isRowHeader>이름</Column>
			<Column>역할</Column>
			<Column>메모</Column>
			<Column>수량</Column>
			<Column>날짜</Column>
			<Column>도시</Column>
			<Column>보기</Column>
			<Column>설명</Column>
			<Column>동작</Column>
		</TableHeader>
		<TableBody>
			{NAMES.map((name) => (
				<Row key={name} id={name}>
					<Cell>{name}</Cell>
					<Cell>
						<NativeSelect aria-label={`${name} 역할`} defaultValue="b">
							<option value="a">관리자</option>
							<option value="b">편집자</option>
							<option value="c">손님</option>
						</NativeSelect>
					</Cell>
					<Cell>
						<TextInput aria-label={`${name} 메모`} defaultValue="abc" />
					</Cell>
					<Cell>
						<NumberInput aria-label={`${name} 수량`} defaultValue={5} />
					</Cell>
					<Cell>
						<DatePicker aria-label={`${name} 날짜`} defaultValue={parseDate("2024-01-15")} />
					</Cell>
					<Cell>
						<Combobox aria-label={`${name} 도시`}>
							<ComboboxItem id="seoul">서울</ComboboxItem>
							<ComboboxItem id="busan">부산</ComboboxItem>
						</Combobox>
					</Cell>
					<Cell>
						<SegmentedControl aria-label={`${name} 보기`} defaultValue="list">
							<Segment value="list">목록</Segment>
							<Segment value="grid">격자</Segment>
						</SegmentedControl>
					</Cell>
					<Cell>
						<Textarea aria-label={`${name} 설명`} defaultValue={"첫째\n둘째"} rows={2} />
					</Cell>
					<Cell>
						<Menu trigger={<Button label={`${name} 더 보기`} />}>
							<MenuItem>지우기</MenuItem>
						</Menu>
					</Cell>
				</Row>
			))}
		</TableBody>
	</Table>
);

const input = (name: string) => screen.getByRole<HTMLInputElement>("textbox", { name });

/**
 * 표에 들어간다. 밖에서 `focus()` 로 곧장 넣으면 react-aria 가 첫 줄로 돌리므로, 먼저 그 줄의 이름을 눌러 들어간 뒤 옮긴다.
 */
const enter = async (user: TrustedUser, name: string, field: HTMLElement) => {
	await user.click(screen.getByRole("rowheader", { name }));
	field.focus();
	await waitFor(() => expect(field).toHaveFocus());
};

type TrustedUser = NonNullable<Awaited<ReturnType<typeof trustedUserEvent>>>;

/** 누른 키가 막히지 않고 브라우저에 닿았는가. 네이티브 선택 상자는 운영체제마다 하는 일이 달라 값 대신 이것을 잰다. */
const reaches = async (key: string, press: () => Promise<void>) => {
	const seen: boolean[] = [];
	const watch = (event: KeyboardEvent) => {
		if (event.key === key) seen.push(!event.defaultPrevented);
	};
	window.addEventListener("keydown", watch);
	try {
		await press();
	} finally {
		window.removeEventListener("keydown", watch);
	}
	return seen;
};

export const NativeSelectKeys: Story = {
	render: () => <Members />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const select = screen.getByRole("combobox", { name: "나래 역할" });
		await enter(user, "나래", select);
		for (const key of ["ArrowDown", "ArrowUp"]) {
			expect(await reaches(key, () => user.keyboard(`{${key}}`)), key).toEqual([true]);
			expect(select, key).toHaveFocus();
			// macOS 는 화살표로 목록을 연다. 닫고 다음 키를 본다.
			await user.keyboard("{Escape}");
			await waitFor(() => expect(select).toHaveFocus());
		}
	},
};

/** 좌우와 Home, End 는 커서를 옮기고, 위아래로도 옆 줄로 새지 않는다. 친 글자로 줄을 찾아가지도 않는다. */
export const TextKeys: Story = {
	render: () => <Members selectionMode="multiple" />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const memo = input("나래 메모");
		await user.click(memo);
		memo.setSelectionRange(3, 3);
		await user.keyboard("{ArrowLeft}");
		expect([memo.selectionStart, document.activeElement]).toEqual([2, memo]);
		await user.keyboard("{ArrowRight}");
		expect([memo.selectionStart, document.activeElement]).toEqual([3, memo]);
		await user.keyboard("{ArrowUp}{ArrowDown}{PageDown}{PageUp}");
		expect(memo).toHaveFocus();
		// 한 줄 입력에서 위의 키가 커서를 어디로 옮기는지는 운영체제마다 다르다. Linux 의 Firefox 는 PageUp 에서 맨 앞으로 간다.
		memo.setSelectionRange(3, 3);
		// 줄 이름의 첫 글자와 같아도 그 줄로 가지 않는다.
		await user.keyboard("Da");
		expect(memo).toHaveFocus();
		expect(memo.value).toBe("abcDa");

		// 모두 고르기는 글을 고른다. 표의 줄이 다 골라지면 안 된다.
		await user.keyboard("{ControlOrMeta>}a{/ControlOrMeta}");
		expect(memo).toHaveFocus();
		expect([memo.selectionStart, memo.selectionEnd]).toEqual([0, memo.value.length]);
		expect(within(screen.getByRole("grid")).queryAllByRole("row", { selected: true })).toHaveLength(0);

		const note = input("나래 설명");
		await user.click(note);
		note.setSelectionRange(0, 0);
		await user.keyboard("{ArrowDown}");
		expect(note).toHaveFocus();
		expect(note.selectionStart).toBeGreaterThan(2);
	},
};

/** 위아래로 값을 바꾸는 부품과 목록을 여는 부품. */
export const SpinAndList: Story = {
	render: () => <Members />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const count = input("나래 수량");
		await enter(user, "나래", count);
		await user.keyboard("{ArrowUp}{ArrowUp}");
		await waitFor(() => expect(count).toHaveValue("7"));
		expect(count).toHaveFocus();

		const parts = within(screen.getByRole("group", { name: /나래 날짜/ })).getAllByRole("spinbutton");
		const [first, second] = parts as [HTMLElement, HTMLElement];
		first.focus();
		const before = Number(first.getAttribute("aria-valuenow"));
		await user.keyboard("{ArrowUp}");
		await waitFor(() => expect(Number(first.getAttribute("aria-valuenow"))).toBe(before + 1));
		await user.keyboard("{ArrowRight}");
		expect(second).toHaveFocus();

		const city = screen.getByRole("combobox", { name: "나래 도시" });
		city.focus();
		await user.keyboard("{ArrowDown}");
		await screen.findByRole("option", { name: "서울" });
		expect(city).toHaveFocus();
		await user.keyboard("{ArrowDown}{Enter}");
		await waitFor(() => expect(city).not.toHaveValue(""));
		expect(city).toHaveFocus();

		const list = within(screen.getByRole("radiogroup", { name: "나래 보기" }));
		list.getByRole("radio", { name: "목록" }).focus();
		await user.keyboard("{ArrowRight}");
		await waitFor(() => expect(list.getByRole("radio", { name: "격자" })).toHaveFocus());
		await user.keyboard(" ");
		await waitFor(() => expect(list.getByRole("radio", { name: "격자" })).toBeChecked());
	},
};

/** 화살표를 입력에 내주었으니 나가는 길은 Tab 이다. 표를 통째로 벗어나지 않고 다음 부품으로 간다. */
export const TabMovesOn: Story = {
	render: () => (
		<Dialog title="멤버 관리" defaultOpen size="xl">
			<Table aria-label="메모">
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column>메모</Column>
				</TableHeader>
				<TableBody>
					{NAMES.map((name) => (
						<Row key={name} id={name}>
							<Cell>{name}</Cell>
							<Cell>
								<TextInput aria-label={`${name} 메모`} />
							</Cell>
						</Row>
					))}
				</TableBody>
			</Table>
		</Dialog>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const dialog = await screen.findByRole("dialog");
		await user.click(input("가람 메모"));
		await user.keyboard("{Tab}");
		await waitFor(() => expect(input("나래 메모")).toHaveFocus());
		await user.keyboard("{Tab}");
		await waitFor(() => expect(input("Dana 메모")).toHaveFocus());
		await user.keyboard("{Shift>}{Tab}{/Shift}");
		await waitFor(() => expect(input("나래 메모")).toHaveFocus());

		// 창의 마지막 입력에서 눌러도 창 밖으로 나가지 않는다.
		input("Dana 메모").focus();
		await user.keyboard("{Tab}");
		await waitFor(() => expect(input("Dana 메모")).not.toHaveFocus());
		expect(dialog.contains(document.activeElement)).toBe(true);
	},
};

/** 화살표를 안 쓰는 칸은 전과 같다. 줄과 칸을 옮긴다. */
export const StillNavigates: Story = {
	render: () => <Members />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const more = (name: string) => screen.getByRole("button", { name: `${name} 더 보기` });
		await enter(user, "가람", more("가람"));
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(more("나래")).toHaveFocus());
		await user.keyboard("{ArrowUp}");
		await waitFor(() => expect(more("가람")).toHaveFocus());
		expect(screen.queryByRole("menu")).toBeNull();

		// 선택 상자는 좌우를 안 쓰므로 옆 칸으로 간다.
		await enter(user, "나래", screen.getByRole("combobox", { name: "나래 역할" }));
		await user.keyboard("{ArrowLeft}");
		await waitFor(() => expect(screen.getByRole("rowheader", { name: "나래" })).toHaveFocus());
		await user.keyboard("{ArrowDown}");
		await waitFor(() => expect(screen.getByRole("rowheader", { name: "Dana" })).toHaveFocus());
	},
};

/** 머리글 칸에 둔 거르기 입력도 같다. */
export const HeaderField: Story = {
	render: () => (
		<Table aria-label="거르기">
			<TableHeader>
				<Column isRowHeader>
					<TextInput aria-label="이름 거르기" defaultValue="abc" />
				</Column>
				<Column>역할</Column>
			</TableHeader>
			<TableBody>
				<Row id="1">
					<Cell>Dana</Cell>
					<Cell>편집자</Cell>
				</Row>
			</TableBody>
		</Table>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		const filter = input("이름 거르기");
		await user.click(filter);
		filter.setSelectionRange(3, 3);
		await user.keyboard("{ArrowLeft}");
		expect([filter.selectionStart, document.activeElement]).toEqual([2, filter]);
		await user.keyboard("{ArrowRight}{ArrowDown}Da");
		expect(filter).toHaveFocus();
		expect(filter.value).toBe("abcDa");
	},
};

const onSort = fn();
const onSelect = fn();

/** 고르고 정렬하는 표에서도 입력의 Space 와 Enter 는 입력의 것이다. 줄을 고르거나 정렬하지 않는다. */
export const SpaceAndEnterStay: Story = {
	render: () => (
		<Table aria-label="고르기" selectionMode="multiple" onSelectionChange={onSelect} onSortChange={onSort}>
			<TableHeader>
				<Column id="name" isRowHeader allowsSorting>
					<TextInput aria-label="이름 거르기" />
				</Column>
				<Column id="memo">메모</Column>
				<Column id="note">설명</Column>
			</TableHeader>
			<TableBody>
				{NAMES.map((name) => (
					<Row key={name} id={name}>
						<Cell>{name}</Cell>
						<Cell>
							<TextInput aria-label={`${name} 메모`} />
						</Cell>
						<Cell>
							<Textarea aria-label={`${name} 설명`} />
						</Cell>
					</Row>
				))}
			</TableBody>
		</Table>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		onSort.mockClear();
		const filter = input("이름 거르기");
		await user.click(filter);
		await expect(filter).toHaveFocus();
		await user.keyboard("a b{Enter}");
		await expect(filter.value).toBe("a b");
		await expect(onSort).not.toHaveBeenCalled();

		for (const [name, text] of [
			["가람 메모", "a b"],
			["가람 설명", "a b\n"],
		] as const) {
			const field = input(name);
			await user.click(field);
			await expect(field).toHaveFocus();
			onSelect.mockClear();
			await user.keyboard("a b{Enter}");
			await expect(field.value, name).toBe(text);
			await expect(onSelect, name).not.toHaveBeenCalled();
		}

		// 고르기 체크박스를 지나 다음 줄의 입력까지 간다.
		await user.keyboard("{Tab}{Tab}");
		await waitFor(() => expect(input("나래 메모")).toHaveFocus());
		await user.keyboard("{Shift>}{Tab}{/Shift}{Shift>}{Tab}{/Shift}");
		await waitFor(() => expect(input("가람 설명")).toHaveFocus());

		// 머리글의 다른 자리를 누르면 정렬한다.
		const header = filter.closest("th")!.getBoundingClientRect();
		await user.click(filter.closest("th")!, { position: { x: header.width - 4, y: 4 } } as never);
		await waitFor(() => expect(onSort).toHaveBeenCalledTimes(1));
	},
};

/** 붙박이 머리글의 쌓임은 표 안에서 끝난다. 앱이 표 위에 띄운 것이 머리글에 가리지 않는다. */
export const HeaderStaysInside: Story = {
	render: () => (
		<div style={{ position: "relative" }}>
			<div data-testid="above" style={{ position: "absolute", inset: 0, zIndex: 1 }} />
			<Members />
		</div>
	),
	play: async ({ canvas }) => {
		const header = screen.getAllByRole("columnheader")[0]!.getBoundingClientRect();
		const top = document.elementFromPoint(header.x + header.width / 2, header.y + header.height / 2);
		await expect(top).toBe(canvas.getByTestId("above"));
	},
};
