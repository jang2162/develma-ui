import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import type { Key, Selection, SortDescriptor } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Button } from "../../primitives/Button.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { expectHoverOverlay } from "../test-utils/selectedLook.ts";
import { TRANSPARENT, uiColor } from "../test-utils/uiColor.ts";

type Person = { id: number; name: string; age: number; role: string };

const people: Person[] = [
	{ id: 1, name: "김하늘", age: 32, role: "관리자" },
	{ id: 2, name: "이바다", age: 27, role: "사용자" },
	{ id: 3, name: "박구름", age: 41, role: "사용자" },
];

const manyPeople: Person[] = Array.from({ length: 20 }, (_, i) => ({
	id: i + 1,
	name: `사람 ${i + 1}`,
	age: 20 + i,
	role: i % 2 === 0 ? "관리자" : "사용자",
}));

const columns = [
	{ id: "name", label: "이름" },
	{ id: "age", label: "나이" },
] as const;

/**
 * 스토리용 정렬. 삽입 정렬로 직접 만든다 — `Array#sort`/`Array#reverse` 는 복사본에 써도
 * oxlint(unicorn) 가 원본 변형으로 경고하고, `toSorted` 는 이 패키지의 lib(ES2020) 밖이다.
 */
const sortPeople = ({ column, direction }: SortDescriptor) => {
	const compare = (a: Person, b: Person) => (column === "age" ? a.age - b.age : a.name.localeCompare(b.name));
	const result: Person[] = [];

	for (const person of people) {
		const index = result.findIndex((existing) =>
			direction === "descending" ? compare(person, existing) > 0 : compare(person, existing) < 0,
		);
		result.splice(index === -1 ? result.length : index, 0, person);
	}

	return result;
};

/** 정렬 방향 아이콘의 이름(없으면 null). */
const indicator = (header: HTMLElement) => header.querySelector("[data-icon]")?.getAttribute("data-icon") ?? null;

const meta = {
	component: Table,
	tags: ["autodocs"],
	parameters: { controls: { include: ["selectionMode", "striped"] } },
	argTypes: {
		selectionMode: { control: "select", options: ["none", "single", "multiple"] },
		striped: { control: "boolean" },
	},
} satisfies Meta<typeof Table>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: {
		"aria-label": "사용자",
		selectionMode: "multiple",
		striped: false,
		children: null,
	},
	render: (args) => (
		<Table {...args}>
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age" align="end">
					나이
				</Column>
				<Column id="role">역할</Column>
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell align="end">{person.age}</Cell>
						<Cell>{person.role}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
};

/**
 * 회귀 가드 — RAC 가 내는 실제 구조/역할을 단언한다(하드코딩·폴백 금지).
 * grid=진짜 `<table>`, isRowHeader 컬럼의 바디 셀은 `rowheader`, 나머지는 `gridcell`.
 * 스크롤 컨테이너(overflow-auto)와 `border-collapse: separate` 도 여기서 고정한다 —
 * collapse 면 sticky 헤더에서 셀 테두리가 따라오지 않는다.
 */
export const Structure: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="사용자">
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age">나이</Column>
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell>{person.age}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const grid = canvas.getByRole("grid", { name: "사용자" });

		await expect(grid.tagName, "RAC Table 은 진짜 <table> 이어야 합니다.").toBe("TABLE");
		await expect(canvas.getAllByRole("columnheader").map((el) => el.textContent)).toEqual(["이름", "나이"]);
		await expect(canvas.getAllByRole("row")).toHaveLength(people.length + 1);
		await expect(canvas.getByRole("rowheader", { name: "김하늘" })).toBeInTheDocument();
		await expect(canvas.getAllByRole("gridcell")).toHaveLength(people.length);

		await expect(getComputedStyle(grid).borderCollapse, "sticky 헤더용 border-separate 가 풀렸습니다.").toBe(
			"separate",
		);
		await expect(getComputedStyle(grid.parentElement as HTMLElement).overflowX).toBe("auto");
	},
};

/**
 * 회귀 가드 — sticky 헤더. RAC 의 실제 DOM 에서 sticky 의 주체는 `<thead>` 가 아니라 `<th>` 이고,
 * 기준 스크롤 컨테이너는 `<table>` 의 부모다.
 *
 * `position: sticky` 만 보면 "붙어는 있는데 본문이 위로 지나가는" 결함을 못 잡는다. 그래서
 * 스크롤한 뒤 헤더 좌표의 `elementFromPoint` 가 실제로 그 `<th>` 인지까지 확인한다(= z-10 가드).
 */
export const StickyHeader: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="스크롤" className="h-48">
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age">나이</Column>
			</TableHeader>
			<TableBody items={manyPeople}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell>{person.age}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const grid = canvas.getByRole("grid", { name: "스크롤" });
		const container = grid.parentElement as HTMLElement;
		const header = canvas.getAllByRole("columnheader")[0];

		await expect(getComputedStyle(header).position, "헤더 셀이 sticky 가 아닙니다.").toBe("sticky");
		await expect(getComputedStyle(header).top).toBe("0px");
		await expect(getComputedStyle(header).zIndex, "z-index 가 없으면 본문 행이 헤더 위로 올라옵니다.").toBe("10");
		await expect(container.scrollHeight, "스크롤이 생기지 않아 sticky 를 검증할 수 없습니다.").toBeGreaterThan(
			container.clientHeight,
		);

		container.scrollTop = 150;
		await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

		const headerBox = header.getBoundingClientRect();
		await expect(
			headerBox.top - container.getBoundingClientRect().top,
			"스크롤 후 헤더가 컨테이너 상단에 붙어 있지 않습니다.",
		).toBeLessThanOrEqual(1);

		const hit = document.elementFromPoint(headerBox.left + headerBox.width / 2, headerBox.top + headerBox.height / 2);
		await expect(header.contains(hit), "스크롤된 본문 행이 헤더 위로 올라왔습니다.").toBe(true);

		container.scrollTop = 0;
	},
};

const onSortChange = fn();

const SortableTable = () => {
	const [sort, setSort] = useState<SortDescriptor>({ column: "name", direction: "ascending" });

	const rows = useMemo(() => sortPeople(sort), [sort]);

	return (
		<Table
			aria-label="정렬"
			sortDescriptor={sort}
			onSortChange={(descriptor) => {
				onSortChange(descriptor);
				setSort(descriptor);
			}}
		>
			<TableHeader>
				<Column id="name" isRowHeader allowsSorting>
					이름
				</Column>
				<Column id="age" align="end" allowsSorting>
					나이
				</Column>
				<Column id="role">역할</Column>
			</TableHeader>
			<TableBody items={rows}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell align="end">{person.age}</Cell>
						<Cell>{person.role}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	);
};

/**
 * 회귀 가드 — 정렬. `aria-sort` 는 RAC 소유이므로 하드코딩하지 않고 실제 출력을 단언하고,
 * `onSortChange` 인자는 절대값으로 본다. 지시자 아이콘은 방향에 따라 글리프가 바뀌어야 하고(정렬할 수 있지만 지금 정렬하지 않은
 * 열은 위아래 화살표), `aria-hidden` 이라 columnheader 접근명을 오염시키지 않아야 한다.
 */
export const Sorting: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <SortableTable />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onSortChange.mockClear();

		const nameHeader = () => canvas.getByRole("columnheader", { name: "이름" });
		const ageHeader = () => canvas.getByRole("columnheader", { name: "나이" });
		const roleHeader = () => canvas.getByRole("columnheader", { name: "역할" });

		// RAC 실측 — 제어된 sortDescriptor 를 그대로 반영한다.
		await expect(nameHeader()).toHaveAttribute("aria-sort", "ascending");
		await expect(ageHeader()).toHaveAttribute("aria-sort", "none");
		await expect(roleHeader(), "정렬 불가 열에는 aria-sort 가 없어야 합니다.").not.toHaveAttribute("aria-sort");

		await expect(indicator(nameHeader())).toBe("arrowUp");
		await expect(indicator(ageHeader())).toBe("chevronsUpDown");
		await expect(indicator(roleHeader()), "정렬할 수 없는 열에는 표시가 없다").toBe(null);
		const width = nameHeader().getBoundingClientRect().width;

		// 같은 열 재클릭 → 방향 토글(절대값).
		await userEvent.click(nameHeader());
		await expect(onSortChange).toHaveBeenLastCalledWith({ column: "name", direction: "descending" });
		await expect(nameHeader()).toHaveAttribute("aria-sort", "descending");
		await expect(indicator(nameHeader())).toBe("arrowDown");

		// 다른 열 클릭 → 그 열 오름차순으로 시작.
		await userEvent.click(ageHeader());
		await expect(onSortChange).toHaveBeenLastCalledWith({ column: "age", direction: "ascending" });
		await expect(ageHeader()).toHaveAttribute("aria-sort", "ascending");
		await expect(nameHeader()).toHaveAttribute("aria-sort", "none");
		await expect(indicator(nameHeader())).toBe("chevronsUpDown");
		await expect(nameHeader().getBoundingClientRect().width, "정렬을 바꿔도 열 폭이 그대로다").toBe(width);

		await expect(onSortChange).toHaveBeenCalledTimes(2);
	},
};

const onSelectionChange = fn();

const SelectableTable = () => {
	const [selected, setSelected] = useState<Selection>(new Set());

	return (
		<div className="flex items-start gap-4">
			<Table
				aria-label="선택"
				selectionMode="multiple"
				selectedKeys={selected}
				onSelectionChange={(keys) => {
					onSelectionChange(keys);
					setSelected(keys);
				}}
			>
				<TableHeader>
					<Column id="name" isRowHeader>
						이름
					</Column>
					<Column id="age">나이</Column>
				</TableHeader>
				<TableBody items={people}>
					{(person: Person) => (
						<Row>
							<Cell>{person.name}</Cell>
							<Cell>{person.age}</Cell>
						</Row>
					)}
				</TableBody>
			</Table>
		</div>
	);
};

/**
 * 회귀 가드 — 행 선택. 선택 열은 `Table` 이 자동으로 붙이고, 체크박스는 우리 `Checkbox` 를
 * `slot="selection"` 으로 RAC selection 에 배선한 것이다.
 *
 * 부분 선택은 `aria-checked="mixed"` 가 아니라 진짜 `<input>` 의 `indeterminate` 프로퍼티로
 * 표현된다(RAC 실측). 전체선택 결과는 `Set` 이 아니라 문자열 `"all"` 이다.
 */
export const RowSelection: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <SelectableTable />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onSelectionChange.mockClear();

		const boxes = () => canvas.getAllByRole("checkbox") as HTMLInputElement[];
		// RAC 의 Selection 은 anchorKey/currentKey 를 얹은 Set 서브클래스라 Set 리터럴과
		// 구조 비교가 되지 않는다. 키 배열로 펼쳐 절대 대조한다.
		const lastSelection = () => {
			const value = onSelectionChange.mock.calls.at(-1)?.[0] as Selection;
			return value === "all" ? "all" : [...value];
		};
		await expect(boxes(), "헤더 전체선택 1개 + 행 3개").toHaveLength(people.length + 1);

		const selectAll = boxes()[0];
		await expect(selectAll.checked).toBe(false);
		await expect(selectAll.indeterminate).toBe(false);

		// 행 하나 선택 → 키 집합 절대 대조.
		await userEvent.click(boxes()[2]);
		await expect(lastSelection()).toEqual([2]);

		const selectedRow = canvas.getByRole("row", { name: /이바다/ });
		await expect(selectedRow).toHaveAttribute("aria-selected", "true");
		// 바탕만 바뀐다. 글자색은 고르기 전과 같고 굵어지지도 않는다.
		const look = getComputedStyle(selectedRow);
		await expect([look.backgroundColor, look.color, look.fontWeight, look.backgroundImage]).toEqual([
			uiColor("accent-soft"),
			uiColor("fg"),
			"400",
			"none",
		]);

		// 부분 선택 → 헤더 체크박스 indeterminate (DOM 프로퍼티).
		await expect(boxes()[0].indeterminate, "부분 선택인데 전체선택 체크박스가 indeterminate 가 아닙니다.").toBe(true);
		await expect(boxes()[0].checked).toBe(false);

		// 전체선택 → "all" 문자열.
		await userEvent.click(boxes()[0]);
		await expect(lastSelection(), '전체선택은 Set 이 아니라 문자열 "all" 이어야 합니다.').toBe("all");
		await expect(boxes()[0].checked).toBe(true);
		await expect(boxes()[0].indeterminate).toBe(false);
		await expect(canvas.getAllByRole("row", { selected: true })).toHaveLength(people.length);

		// 전체해제 → 빈 선택.
		await userEvent.click(boxes()[0]);
		await expect(lastSelection()).toEqual([]);
		await expect(canvas.queryAllByRole("row", { selected: true })).toHaveLength(0);

		await expect(onSelectionChange).toHaveBeenCalledTimes(3);
	},
};

const PeopleTable = ({ label, striped }: { label: string; striped?: boolean }) => (
	<Table aria-label={label} striped={striped} selectionMode="multiple">
		<TableHeader>
			<Column id="name" isRowHeader>
				이름
			</Column>
		</TableHeader>
		<TableBody items={people}>
			{(person: Person) => (
				<Row>
					<Cell>{person.name}</Cell>
				</Row>
			)}
		</TableBody>
	</Table>
);

/** 줄 높이가 크기 3단계를 따른다. 체크박스 열이 있어도 늘어나지 않는다. */
export const Densities: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<PeopleTable label="사람" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = readDensities(canvasElement, (row) => {
			const [header, body] = row.getAllByRole("row");
			const cell = row.getAllByRole("rowheader")[0]!;
			return [header, body]
				.map((el) => el!.getBoundingClientRect().height)
				.concat(Number.parseFloat(boxOf(cell).split("/")[2]!));
		});
		await expect(read).toEqual([
			[28, 28, 8],
			[36, 36, 12],
			[44, 44, 16],
		]);
	},
};

/** 짝수 줄에 바탕색을 깐다. 켜지 않으면 카드가 그대로 보인다. 마지막 줄의 선은 바깥 테두리와 겹치지 않는다. */
export const Striped: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col items-start gap-4">
			<PeopleTable label="줄무늬" striped />
			<PeopleTable label="민무늬" />
		</div>
	),
	play: async ({ canvasElement }) => {
		const rows = (label: string) =>
			within(within(canvasElement).getByRole("grid", { name: label }))
				.getAllByRole("row")
				.slice(1);
		const backgrounds = (label: string) => rows(label).map((row) => getComputedStyle(row).backgroundColor);
		await expect(backgrounds("줄무늬")).toEqual([TRANSPARENT, uiColor("bg"), TRANSPARENT]);
		await expect(backgrounds("민무늬")).toEqual([TRANSPARENT, TRANSPARENT, TRANSPARENT]);
		const lines = rows("민무늬").map((row) => getComputedStyle(row.children[0]!).borderBottomWidth);
		await expect(lines).toEqual(["1px", "1px", "0px"]);
	},
};

/**
 * 회귀 가드 — 컬럼 정렬(align)과 고정 폭. RAC 는 진짜 `<table>` 을 내므로 정렬 메커니즘은
 * `text-align` 이다. `width` 는 RAC 의 `width` prop 이 아니라 인라인 style 로 들어간다
 * (RAC 의 것은 `ResizableTableContainer` 안에서만 동작 — 실측).
 */
export const AlignAndWidth: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="정렬과 폭" className="w-[480px]">
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age" align="end" width={120}>
					나이
				</Column>
				<Column id="role" align="center">
					역할
				</Column>
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell align="end">{person.age}</Cell>
						<Cell align="center">{person.role}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const headers = canvas.getAllByRole("columnheader");
		const firstRow = canvas.getAllByRole("row")[1];
		const cells = [...firstRow.children] as HTMLElement[];

		await expect(headers.map((el) => getComputedStyle(el).textAlign)).toEqual(["start", "end", "center"]);
		await expect(cells.map((el) => getComputedStyle(el).textAlign)).toEqual(["start", "end", "center"]);

		await expect(headers[1].offsetWidth, "Column width 가 적용되지 않았습니다.").toBe(120);
	},
};

/**
 * 회귀 가드 — empty state. RAC 는 빈 바디에 `data-empty` 를 붙이고 전체 열을 span 하는
 * 셀 하나를 낸다. 우리 `renderEmptyState` 내용이 그 안에 들어가는지 확인한다.
 */
export const EmptyState: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="빈 표">
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age">나이</Column>
			</TableHeader>
			<TableBody items={[] as Person[]} renderEmptyState={() => "데이터 없음"}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell>{person.age}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const grid = canvas.getByRole("grid", { name: "빈 표" });
		const tbody = grid.querySelector("tbody") as HTMLElement;

		await expect(tbody).toHaveAttribute("data-empty", "true");
		await expect(canvas.getByText("데이터 없음")).toBeVisible();
		await expect(tbody.querySelectorAll("tr")).toHaveLength(1);
		await expect(tbody.querySelector("td")).toHaveAttribute("colspan", "2");
	},
};

/**
 * 회귀 가드 — 포커스 링. `outline-none` 이면 `--tw-outline-style: none` 이 고정돼
 * `data-[focus-visible]:outline-2` 가 굵기만 주고 링은 안 보인다. `toHaveClass` 로는 못 잡으므로
 * computed `outlineStyle` 을 단언한다. RAC 는 Tab 시 `<tr>`, 방향키 시 셀에 포커스를 준다(실측).
 */
export const FocusVisibleRing: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col items-start gap-2">
			<button type="button">앞 요소</button>
			<Table aria-label="포커스">
				<TableHeader>
					<Column id="name" isRowHeader>
						이름
					</Column>
					<Column id="age">나이</Column>
				</TableHeader>
				<TableBody items={people}>
					{(person: Person) => (
						<Row>
							<Cell>{person.name}</Cell>
							<Cell>{person.age}</Cell>
						</Row>
					)}
				</TableBody>
			</Table>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		canvas.getByRole("button", { name: "앞 요소" }).focus();

		await userEvent.keyboard("{Tab}");
		const focusedRow = document.activeElement as HTMLElement;
		await expect(focusedRow.tagName, "Tab 은 행에 포커스를 줘야 합니다(RAC 실측).").toBe("TR");
		await expect(focusedRow).toHaveAttribute("data-focus-visible", "true");
		await expect(getComputedStyle(focusedRow).outlineStyle, "행 포커스 링이 보이지 않습니다(outline-none 회귀).").toBe(
			"solid",
		);
		await expect(getComputedStyle(focusedRow).outlineWidth).toBe("2px");

		await userEvent.keyboard("{ArrowRight}");
		const focusedCell = document.activeElement as HTMLElement;
		await expect(focusedCell.tagName).toBe("TD");
		await expect(getComputedStyle(focusedCell).outlineStyle, "셀 포커스 링이 보이지 않습니다.").toBe("solid");
		await expect(getComputedStyle(focusedCell).outlineWidth).toBe("2px");
	},
};

/**
 * 회귀 가드 — 동적 컬렉션의 key. RAC 는 `items`/`columns` 렌더프롭이 돌려준 엘리먼트를
 * `cloneElement(el, {id: key})` 로 복제한다. 우리 래퍼(`Row`·`Column`·`Cell`)가 그 `id` 를
 * RAC 원시로 **전달하지 않으면** key 가 `react-aria-N` 으로 떨어지고 선택·정렬 키가 전부 깨진다
 * (실측으로 확인한 결함). 실제 `data-key` 를 절대 대조해 고정한다.
 */
export const DynamicCollectionKeys: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="동적">
			<TableHeader columns={columns}>
				{(column) => <Column isRowHeader={column.id === "name"}>{column.label}</Column>}
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => <Row columns={columns}>{(column) => <Cell>{String(person[column.id])}</Cell>}</Row>}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const grid = canvas.getByRole("grid", { name: "동적" });
		const keys = (selector: string) => [...grid.querySelectorAll(selector)].map((el) => el.getAttribute("data-key"));

		await expect(keys("th"), "컬럼 key 가 유실됐습니다(Column 이 id 를 전달하지 않음).").toEqual(["name", "age"]);
		await expect(keys("tbody tr"), "행 key 가 유실됐습니다(Row 가 id 를 전달하지 않음).").toEqual(["1", "2", "3"]);
		await expect(keys("tbody tr:first-child td"), "셀 key 가 유실됐습니다(Cell 이 id 를 전달하지 않음).").toEqual([
			"1:name",
			"1:age",
		]);

		// 동적 렌더가 실제 값을 그리는지도 함께 본다.
		await expect(canvas.getByRole("rowheader", { name: "김하늘" })).toBeInTheDocument();
	},
};

const onSingleSelectionChange = fn();

/**
 * 회귀 가드 — `selectionMode="single"`. 전체선택 체크박스는 `multiple` 에서만 의미가 있으므로
 * 헤더에는 빈 선택 열만 남고, 다른 행을 고르면 선택이 **교체**된다(누적 아님).
 */
export const SingleSelection: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="단일 선택" selectionMode="single" onSelectionChange={onSingleSelectionChange}>
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onSingleSelectionChange.mockClear();

		const boxes = () => canvas.getAllByRole("checkbox") as HTMLInputElement[];
		await expect(boxes(), "single 모드에는 전체선택 체크박스가 없어야 합니다.").toHaveLength(people.length);

		const selected = () => [...((onSingleSelectionChange.mock.calls.at(-1) ?? [])[0] as Set<Key>)];

		await userEvent.click(boxes()[0]);
		await expect(selected()).toEqual([1]);

		await userEvent.click(boxes()[2]);
		await expect(selected(), "single 모드인데 선택이 누적됐습니다.").toEqual([3]);
		await expect(canvas.getAllByRole("row", { selected: true })).toHaveLength(1);
	},
};

/** 누를 수 있는 줄은 올림을 바탕 위에 겹친다. */
export const RowHover: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <PeopleTable label="올림" />,
	play: async ({ canvasElement }) => {
		await expectHoverOverlay(within(canvasElement).getByRole("row", { name: /이바다/ }));
	},
};

/** 좁으면 표 안에서 가로로 민다. 머리글은 줄바꿈하지 않는다. */
export const ScrollsSideways: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Table aria-label="좁은 표" className="w-40">
			<TableHeader>
				<Column id="name" isRowHeader>
					마지막으로 바꾼 사람
				</Column>
				<Column id="age" align="end">
					바뀐 파일 수
				</Column>
			</TableHeader>
			<TableBody items={people}>
				{(person: Person) => (
					<Row>
						<Cell>{person.name}</Cell>
						<Cell align="end">{person.age}</Cell>
					</Row>
				)}
			</TableBody>
		</Table>
	),
	play: async ({ canvasElement }) => {
		const grid = within(canvasElement).getByRole("grid", { name: "좁은 표" });
		const container = grid.parentElement as HTMLElement;
		await expect(container.getBoundingClientRect().width).toBe(160);
		await expect(container.scrollWidth).toBeGreaterThan(container.clientWidth);
		const [header, row] = within(grid).getAllByRole("row");
		await expect(header!.getBoundingClientRect().height, "머리글이 줄바꿈했다").toBe(36);
		await expect(getComputedStyle(header!.children[1]!).textAlign).toBe("end");
		await expect(getComputedStyle(row!.children[1]!).fontVariantNumeric).toBe("tabular-nums");
	},
};

const onKeyboardSelectionChange = fn();

/**
 * 회귀 가드 — 키보드. 행 이동·선택은 전부 RAC 소유이므로 실제 동작을 단언한다.
 * Tab 으로 첫 행 → ArrowDown 으로 다음 행 → Space 로 그 행 선택.
 */
export const KeyboardNavigation: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col items-start gap-2">
			<button type="button">앞 요소</button>
			<Table aria-label="키보드" selectionMode="multiple" onSelectionChange={onKeyboardSelectionChange}>
				<TableHeader>
					<Column id="name" isRowHeader>
						이름
					</Column>
					<Column id="age">나이</Column>
				</TableHeader>
				<TableBody items={people}>
					{(person: Person) => (
						<Row>
							<Cell>{person.name}</Cell>
							<Cell>{person.age}</Cell>
						</Row>
					)}
				</TableBody>
			</Table>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onKeyboardSelectionChange.mockClear();
		canvas.getByRole("button", { name: "앞 요소" }).focus();

		await userEvent.keyboard("{Tab}");
		await expect(document.activeElement).toBe(canvas.getByRole("row", { name: /김하늘/ }));

		await userEvent.keyboard("{ArrowDown}");
		const second = canvas.getByRole("row", { name: /이바다/ });
		await expect(document.activeElement, "ArrowDown 이 다음 행으로 이동하지 않았습니다.").toBe(second);

		await userEvent.keyboard(" ");
		await expect([...((onKeyboardSelectionChange.mock.calls.at(-1) ?? [])[0] as Set<Key>)]).toEqual([2]);
		await expect(second).toHaveAttribute("aria-selected", "true");
	},
};

const TOKENS = [
	{ id: "a", name: "배포 서버", scope: "읽기", used: "2026. 12. 22." },
	{ id: "b", name: "띄어쓰기없이아주길게적은토큰의이름입니다정말로깁니다", scope: "쓰기", used: "" },
];

const StackDemo = ({ width, label }: { width: number; label: string }) => (
	<div style={{ width }} data-testid={label}>
		<Table
			aria-label={label}
			narrow="stack"
			selectionMode="multiple"
			sortDescriptor={{ column: "name", direction: "ascending" }}
		>
			<TableHeader>
				<Column id="name" isRowHeader allowsSorting>
					이름
				</Column>
				<Column id="scope">권한</Column>
				<Column id="used" align="end">
					마지막 사용
				</Column>
				<Column id="actions">할 일</Column>
			</TableHeader>
			<TableBody>
				{TOKENS.map((token) => (
					<Row key={token.id} id={token.id}>
						<Cell>{token.name}</Cell>
						<Cell>
							<Badge>{token.scope}</Badge>
						</Cell>
						<Cell align="end" nowrap>
							{token.used}
						</Cell>
						<Cell label="">
							<Button size="sm" color="neutral" label="폐기" />
						</Cell>
					</Row>
				))}
			</TableBody>
		</Table>
	</div>
);

/**
 * `narrow="stack"` 이면 좁은 자리에서 줄마다 접힌다. 넘치지 않고, 줄 끝의 단추가 보이고, 열 이름이 값 앞에 적힌다. 낭독기에는 표로
 * 남고, 정렬할 수 있는 열은 머리에 남는다. 넓은 자리에서는 여느 표다.
 */
export const StacksWhenNarrow: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<StackDemo width={358} label="좁은 표" />
			<StackDemo width={900} label="넓은 표" />
		</>
	),
	play: async ({ canvasElement }) => {
		const frame = within(canvasElement).getByTestId("좁은 표");
		const table = within(frame).getByRole("grid", { name: "좁은 표" });
		await expect(frame.scrollWidth).toBe(358);
		await expect(table.parentElement!.scrollWidth).toBeLessThanOrEqual(358);

		// 역할은 그대로다.
		await expect(within(table).getAllByRole("row")).toHaveLength(3);
		await expect(within(table).getAllByRole("rowheader")).toHaveLength(2);
		await expect(within(table).getAllByRole("columnheader")).toHaveLength(5);

		const row = within(table).getAllByRole("row")[1]!;
		const [scope, used, actions] = within(row).getAllByRole("gridcell").slice(1);
		const nameTag = (cell: HTMLElement) => getComputedStyle(cell, "::before").content;
		await expect(nameTag(scope!)).toContain("권한");
		await expect(nameTag(used!)).toContain("마지막 사용");
		await expect(nameTag(actions!)).toBe("none");
		await expect(nameTag(within(row).getByRole("rowheader"))).toBe("none");
		await expect(used!.getBoundingClientRect().top).toBeGreaterThanOrEqual(scope!.getBoundingClientRect().bottom);

		// 값끼리 왼쪽이 맞고, 고르는 칸은 제목 왼쪽에 있다.
		const textLeft = (element: Element) => {
			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getBoundingClientRect().left;
		};
		await expect(textLeft(scope!)).toBeCloseTo(textLeft(used!), 0);
		const checkbox = within(row).getByRole("checkbox").closest("label")!.getBoundingClientRect();
		const title = within(row).getByRole("rowheader").getBoundingClientRect();
		await expect(checkbox.top + checkbox.height / 2).toBeCloseTo(title.top + title.height / 2, 0);
		await expect(checkbox.right).toBeLessThanOrEqual(textLeft(within(row).getByRole("rowheader")));
		await expect(within(row).getByRole("button").getBoundingClientRect().right).toBeLessThanOrEqual(
			frame.getBoundingClientRect().right,
		);

		const [, name, hidden] = within(table).getAllByRole("columnheader");
		await expect(name!.getBoundingClientRect().height).toBeGreaterThan(20);
		await expect(hidden!.getBoundingClientRect().width).toBeLessThanOrEqual(1);

		const wide = within(canvasElement).getByRole("grid", { name: "넓은 표" });
		await expect(getComputedStyle(within(wide).getAllByRole("gridcell")[1]!).display).toBe("table-cell");
		await expect(nameTag(within(wide).getAllByRole("gridcell")[1]!)).toBe("none");
	},
};

const RenamedTable = () => {
	const [isEnglish, setIsEnglish] = useState(false);
	return (
		<>
			<button type="button" onClick={() => setIsEnglish(true)}>
				영어로
			</button>
			<div style={{ width: 390 }}>
				<Table aria-label="사람" narrow="stack">
					<TableHeader>
						<Column isRowHeader>{isEnglish ? "Name" : "이름"}</Column>
						<Column>{isEnglish ? "Role" : "역할"}</Column>
						<Column>{isEnglish ? "Fixed" : "고정"}</Column>
					</TableHeader>
					<TableBody>
						<Row id="a">
							<Cell>가람</Cell>
							<Cell>편집자</Cell>
							<Cell label="앱이 준 이름">값</Cell>
						</Row>
					</TableBody>
				</Table>
			</div>
		</>
	);
};

/** 접힌 칸 앞의 이름은 열 머리를 따라 바뀐다. 앱이 준 이름은 그대로다. */
export const StackLabelsFollowHeader: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => <RenamedTable />,
	play: async ({ canvas }) => {
		const labels = () => canvas.getAllByRole("gridcell").map((cell) => cell.getAttribute("data-label"));
		await waitFor(() => expect(labels()).toEqual(["역할", "앱이 준 이름"]));
		await userEvent.click(canvas.getByRole("button", { name: "영어로" }));
		await waitFor(() => expect(labels()).toEqual(["Role", "앱이 준 이름"]));
	},
};

/** 접힌 표가 비었을 때의 글도 가운데에 온다. */
export const StackEmptyIsCentered: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 390 }}>
			<Table aria-label="빈 표" narrow="stack">
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column>역할</Column>
				</TableHeader>
				<TableBody renderEmptyState={() => "아직 없습니다."}>{[]}</TableBody>
			</Table>
		</div>
	),
	play: async ({ canvas }) => {
		const table = canvas.getByRole("grid").parentElement!.getBoundingClientRect();
		const empty = canvas.getByText("아직 없습니다.").getBoundingClientRect();
		await expect(empty.width).toBeGreaterThan(table.width - 10);
	},
};
