import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { DiffView } from "../../components/diff-view/DiffView.tsx";
import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { SettingsGroup } from "../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../components/settings/SettingsRow.tsx";
import { Stat } from "../../components/stat/Stat.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Button } from "../../primitives/Button.tsx";
import { ColorPicker } from "../../primitives/color-picker/ColorPicker.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Tabs } from "../../primitives/tabs/Tabs.tsx";
import { densityValue } from "../../theme/density.ts";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { settleMotion } from "../test-utils/motion.ts";

/**
 * 나란히 서야 할 것이 나란한지 잰다. 몇 px 어긋나도 오류가 나지 않고, 따로 보면 안 보이다가 함께 두면 보인다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const noop = () => {};
const rect = (element: Element) => element.getBoundingClientRect();
const middle = (element: Element) => (rect(element).top + rect(element).bottom) / 2;
/** 그 요소에 바로 든 글의 상자. 요소의 여백과 앞의 아이콘은 빼고 잰다. */
const textBox = (element: Element) => {
	const range = document.createRange();
	range.selectNode([...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).at(-1)!);
	return range.getBoundingClientRect();
};
const textStart = (element: Element) => textBox(element).left;
const textEnd = (element: Element) => textBox(element).right;
const near = async (actual: number, expected: number, what: string) =>
	expect(Math.abs(actual - expected), `${what}: ${actual} 와 ${expected}`).toBeLessThanOrEqual(0.6);

const LONG = "변경한 내용을 모두 저장하고 닫기";

/** 좁은 단추의 긴 글은 말줄임한다. 아이콘은 줄지 않고 여백도 남는다. 넉넉하면 글이 그대로다. */
export const LongButtonLabel: Story = {
	render: () => (
		<>
			<div style={{ width: 140 }}>
				<Button label={LONG} />
			</div>
			<Button label="저장" />
			<Button>
				설정 {3}
				{"개"}
			</Button>
		</>
	),
	play: async () => {
		const [narrow, short, mixed] = screen.getAllByRole("button");
		await expect(narrow).toHaveAccessibleName(LONG);
		const text = screen.getByText(LONG);
		await expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
		await expect(getComputedStyle(text).textOverflow).toBe("ellipsis");
		const { paddingRight } = getComputedStyle(narrow!);
		await expect(rect(narrow!).right - rect(text).right).toBeGreaterThanOrEqual(Number.parseFloat(paddingRight));
		const plain = screen.getByText("저장");
		await expect(plain.scrollWidth).toBe(plain.clientWidth);
		await expect(short).toHaveAccessibleName("저장");
		// 이어 쓴 글 사이에 간격이 끼지 않는다.
		await expect(mixed!.textContent).toBe("설정 3개");
		await expect(mixed!.querySelectorAll("span > span")).toHaveLength(1);
	},
};

/** 색 칸이 위의 미리보기와 같은 자리에서 시작한다. */
export const PaletteUnderPreview: Story = {
	render: () => <ColorPicker aria-label="색" defaultValue="#ff0000" />,
	play: async ({ canvasElement }) => {
		const [preview, first] = within(canvasElement).getAllByRole("img");
		await near(rect(first!).left, rect(preview!).left, "첫 색 칸");
	},
};

/** 막힌 칸에는 크기를 바꾸는 손잡이가 없다. */
export const DisabledTextarea: Story = {
	render: () => (
		<>
			<Textarea aria-label="막힘" disabled />
			<Textarea aria-label="열림" />
		</>
	),
	play: async () => {
		await expect(getComputedStyle(screen.getByRole("textbox", { name: "막힘" })).resize).toBe("none");
		await expect(getComputedStyle(screen.getByRole("textbox", { name: "열림" })).resize).toBe("vertical");
	},
};

/** 접힌 표에서 머리글과 줄의 이름이 나란하다. 고르는 칸이 있을 때도 그렇다. */
export const StackedHeader: Story = {
	render: () => (
		<div style={{ width: 360 }}>
			<Table
				aria-label="표"
				narrow="stack"
				selectionMode="multiple"
				sortDescriptor={{ column: "이름", direction: "ascending" }}
			>
				<TableHeader>
					<Column id="이름" isRowHeader allowsSorting>
						이름
					</Column>
					<Column id="값">값</Column>
				</TableHeader>
				<TableBody>
					<Row>
						<Cell>배포 서버</Cell>
						<Cell>켜짐</Cell>
					</Row>
				</TableBody>
			</Table>
		</div>
	),
	play: async () => {
		const header = await screen.findByText("이름");
		await near(textStart(header), textStart(screen.getByText("배포 서버")), "머리글");
	},
};

/** 체크박스가 있어도 줄 높이는 크기 3단계의 값 그대로다. */
export const TreeRowHeight: Story = {
	render: () => (
		<DensityRows>
			<Tree aria-label="트리" selectionMode="multiple" showCheckbox>
				<TreeItem id="a" title="문서" />
			</Tree>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const heights = await readDensities(canvasElement, (row) => rect(row.getByRole("row")).height);
		await expect(heights).toEqual(
			(["compact", "regular", "comfortable"] as const).map((each) => densityValue("h", each)),
		);
	},
};

const DOCS = [
	{ id: "a", name: "회의록" },
	{ id: "b", name: "할 일" },
];

/** 배지가 없는 탭은 배지를 안 쓰는 띠의 탭과 폭이 같다. */
export const TabWithoutBadge: Story = {
	render: () => (
		<>
			{[undefined, ({ id }: { id: string }) => (id === "b" ? "3" : null)].map((getBadge, index) => (
				<Tabs key={index} defaultSelectedKey="a">
					<DocTabList
						label={`띠 ${index}`}
						items={DOCS}
						getKey={(doc) => doc.id}
						getText={(doc) => doc.name}
						getBadge={getBadge}
						onClose={noop}
					/>
				</Tabs>
			))}
		</>
	),
	play: async () => {
		const [plain, badged] = screen.getAllByRole("tab", { name: /회의록/ });
		await near(rect(badged!).width, rect(plain!).width, "배지 없는 탭");
	},
};

/** 상자가 넘친 것을 자르는 자리의 링은 안쪽에 그린다. */
export const FoldedDiffRing: Story = {
	render: () => (
		<DiffView aria-label="비교" maxRows={1} rows={["가", "나"].map((text) => ({ kind: "added" as const, text }))} />
	),
	play: async ({ canvasElement }) => {
		const more = canvasElement.querySelector("summary")!;
		more.focus({ focusVisible: true } as FocusOptions);
		const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(more);
		await expect([outlineStyle, outlineWidth, outlineOffset]).toEqual(["solid", "2px", "-2px"]);
	},
};

/** 오르내림의 화살표가 글에 닿지 않는다. */
export const StatArrowGap: Story = {
	render: () => <Stat label="매출" value="10" change="0%" trend="flat" />,
	play: async ({ canvasElement }) => {
		const text = within(canvasElement).getByText("0%");
		await near(textStart(text) - rect(canvasElement.querySelector("svg")!).right, 4, "화살표");
	},
};

/** 명령 창의 단축키가 줄의 가운데에 선다. */
export const CommandShortcut: Story = {
	render: () => (
		<CommandPalette isOpen onOpenChange={noop} shortcut={null}>
			<CommandItem id="a" shortcut="⌘N" onAction={noop}>
				새 문서
			</CommandItem>
		</CommandPalette>
	),
	play: async () => {
		const key = await screen.findByText("⌘N");
		await settleMotion();
		await near(middle(key), middle(key.closest('[role="menuitem"], [role="option"]')!), "단축키");
	},
};

/** 고르는 칸 셋의 화살표가 세로로 나란하다. */
export const SelectArrows: Story = {
	render: () => (
		<DensityRows>
			<div className="flex w-60 flex-col gap-2">
				<Select aria-label="고르기" defaultSelectedKey="a">
					<SelectItem id="a">가</SelectItem>
				</Select>
				<Combobox aria-label="찾아 고르기" defaultSelectedKey="a">
					<ComboboxItem id="a">가</ComboboxItem>
				</Combobox>
				<NativeSelect aria-label="기본 고르기">
					<option>가</option>
				</NativeSelect>
			</div>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		for (const box of canvasElement.querySelectorAll(".w-60")) {
			const [select, combobox] = box.querySelectorAll("svg");
			const center = (element: Element) => rect(box).right - (rect(element).left + rect(element).right) / 2;
			await near(center(combobox!), center(select!), "찾아 고르기");
			const native = box.querySelector<HTMLSelectElement>("select:not([aria-hidden] *)")!;
			// 화살표는 바탕 그림 두 칸이다. 오른쪽 끝에서 두 칸까지의 거리로 가운데를 셈한다.
			const { backgroundPosition, backgroundSize, borderRightWidth } = getComputedStyle(native);
			const [far, close] = [...backgroundPosition.matchAll(/100% - ([\d.]+)px/g)].map(([, px]) => Number(px));
			const side = Number.parseFloat(backgroundSize);
			const arrow = Number.parseFloat(borderRightWidth) + (far! + side + close!) / 2;
			await near(rect(box).right - rect(native).right + arrow, center(select!), "기본 고르기");
			// 글은 화살표에 닿지 않는다.
			await expect(Number.parseFloat(getComputedStyle(native).paddingRight)).toBeGreaterThan(far! + side + 8);
		}
	},
};

/** 고르는 칸의 목록이 칸의 양 끝에 맞고 4px 아래에 뜬다. 칸은 테두리까지가 칸이다. */
export const ListUnderField: Story = {
	render: () => (
		// 화면 끝에 붙으면 react-aria 가 목록을 안으로 민다.
		<div className="m-5 flex w-60 flex-col gap-2">
			<Select aria-label="고르기" defaultSelectedKey="a">
				<SelectItem id="a">가</SelectItem>
			</Select>
			<Combobox aria-label="찾아 고르기" defaultSelectedKey="a">
				<ComboboxItem id="a">가</ComboboxItem>
			</Combobox>
		</div>
	),
	play: async ({ canvasElement }) => {
		const box = canvasElement.querySelector(".w-60")!;
		const [select, arrow] = box.querySelectorAll("button");
		const fields = [
			[select!, select!, "고르기"],
			[arrow!.parentElement!, arrow!, "찾아 고르기"],
		] as const;
		for (const [field, trigger, name] of fields) {
			await userEvent.click(trigger);
			const list = (await screen.findByRole("listbox")).parentElement!;
			await settleMotion();
			await near(rect(list).left, rect(field).left, `${name} 의 왼쪽`);
			await near(rect(list).right, rect(field).right, `${name} 의 오른쪽`);
			await near(rect(list).top - rect(field).bottom, 4, `${name} 과의 사이`);
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
		}
	},
};

const Ages = () => (
	<Table aria-label="나이" sortDescriptor={{ column: "age", direction: "ascending" }}>
		<TableHeader>
			<Column id="name" isRowHeader allowsSorting>
				이름
			</Column>
			<Column id="age" align="end" allowsSorting>
				나이
			</Column>
		</TableHeader>
		<TableBody>
			<Row>
				<Cell>김하늘</Cell>
				<Cell align="end">32</Cell>
			</Row>
		</TableBody>
	</Table>
);

/** 정렬 표시는 정한 크기(작은 아이콘)이고, 숫자 열의 이름은 표시가 있어도 숫자의 끝에 맞는다. */
export const SortIcons: Story = {
	render: () => (
		<DensityRows>
			<Ages />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const sizes = readDensities(canvasElement, (row) =>
			row.getAllByRole("columnheader").map((header: HTMLElement) => rect(header.querySelector("svg")!).width),
		);
		await expect(sizes).toEqual(
			(["compact", "regular", "comfortable"] as const).map((each) => Array(2).fill(densityValue("icon-sm", each))),
		);
		for (const table of within(canvasElement).getAllByRole("grid"))
			await near(textEnd(within(table).getByText("나이")), textEnd(within(table).getByText("32")), "숫자 열의 이름");
	},
};

/** 접힌 표의 머리에서는 모든 열이 「이름, 표시」 순서다. 아래에 맞출 숫자가 없다. */
export const StackedSortIcons: Story = {
	render: () => (
		<div style={{ width: 360 }}>
			<Table aria-label="접힌 표" narrow="stack">
				<TableHeader>
					<Column id="name" isRowHeader allowsSorting>
						이름
					</Column>
					<Column id="age" align="end" allowsSorting>
						나이
					</Column>
				</TableHeader>
				<TableBody>{[]}</TableBody>
			</Table>
		</div>
	),
	play: async ({ canvasElement }) => {
		for (const header of within(canvasElement).getAllByRole("columnheader"))
			await expect(rect(header.querySelector("svg")!).left).toBeGreaterThan(textStart(header.querySelector("span")!));
	},
};

/** 명령 창의 아이콘은 크기를 안 줘도 다른 메뉴와 같은 크기다. */
export const CommandIcon: Story = {
	render: () => (
		<CommandPalette isOpen onOpenChange={noop} shortcut={null}>
			<CommandItem id="a" icon={<SystemIcon name="plus" />} onAction={noop}>
				새 문서
			</CommandItem>
		</CommandPalette>
	),
	play: async () => {
		const item = await screen.findByRole("menuitem", { name: "새 문서" });
		await settleMotion();
		await expect(rect(item.querySelector("svg")!).width).toBe(densityValue("icon", "regular"));
	},
};

/** 좁아서 내려온 할 일 단추는 글의 왼쪽에 맞는다. 넓으면 첫 줄의 오른쪽 끝이다. */
export const AlertActionUnderText: Story = {
	render: () => (
		<>
			{[240, 600].map((width) => (
				<div key={width} data-testid={`${width}`} style={{ width }}>
					<Alert
						color="warn"
						title="저장 공간이 거의 찼습니다."
						action={<Button size="sm" color="neutral" label="자세히" />}
						onClose={noop}
					/>
				</div>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		const parts = (width: number) => {
			const box = within(within(canvasElement).getByTestId(`${width}`));
			const [text, action, close] = [
				box.getByText("저장 공간이 거의 찼습니다."),
				box.getByRole("button", { name: "자세히" }),
				box.getByRole("button", { name: "닫기" }),
			].map(rect);
			return { text: text!, action: action!, close: close! };
		};
		const narrow = parts(240);
		await expect(narrow.action.top).toBeGreaterThanOrEqual(narrow.text.bottom);
		await near(narrow.action.left, narrow.text.left, "내려온 단추");
		await expect(narrow.close.bottom, "닫기는 첫 줄에 남는다").toBeLessThanOrEqual(narrow.action.top + 1);
		const wide = parts(600);
		await near((wide.action.top + wide.action.bottom) / 2, (wide.text.top + wide.text.bottom) / 2, "넓을 때의 줄");
		await expect(wide.close.left - wide.action.right).toBeLessThanOrEqual(13);
	},
};

const Language = ({ isChanged, label = "언어" }: { isChanged: boolean; label?: string }) => (
	<SettingsGroup title={`${label} ${isChanged}`}>
		<SettingsRow label={label} status={isChanged ? "changed" : undefined} onReset={isChanged ? noop : undefined}>
			<Select aria-label="언어" defaultSelectedKey="ko">
				<SelectItem id="ko">한국어</SelectItem>
			</Select>
		</SettingsRow>
	</SettingsGroup>
);

/** 되돌리기 단추는 이름 옆이라, 값을 바꾸는 순간 줄이 둘로 접히거나 높아지지 않는다. */
export const SettingsResetKeepsRow: Story = {
	render: () => (
		<>
			{[300, 700].map((width) => (
				<DensityRows key={width}>
					{[false, true].map((isChanged) => (
						<div key={String(isChanged)} data-row={`${width} ${isChanged}`} style={{ width, flex: "none" }}>
							<Language isChanged={isChanged} />
						</div>
					))}
				</DensityRows>
			))}
			<div data-row="긴 이름" style={{ width: 300 }}>
				<Language isChanged label="화면에 보이는 모든 글의 언어와 지역" />
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		const rows = (name: string) => [...canvasElement.querySelectorAll(`[data-row="${name}"]`)];
		const fieldOf = (row: Element) => rect(within(row as HTMLElement).getByRole("button", { name: /한국어/ }));
		const resetOf = (row: Element) => within(row as HTMLElement).getByRole("button", { name: "기본값으로" });
		for (const width of [300, 700])
			for (const [index, before] of rows(`${width} false`).entries()) {
				const after = rows(`${width} true`)[index]!;
				await near(rect(after).height, rect(before).height, `${width} 의 높이`);
				await near(rect(after).right - fieldOf(after).right, rect(before).right - fieldOf(before).right, "값의 자리");
				await near(middle(resetOf(after)), middle(within(after as HTMLElement).getByText("언어")), "되돌리기의 높이");
			}
		// 이름이 길어 다음 줄로 가도 아이콘이 글의 왼쪽에 맞는다.
		const [long] = rows("긴 이름");
		const label = within(long as HTMLElement).getByText("화면에 보이는 모든 글의 언어와 지역");
		const status = within(long as HTMLElement).getByText("변경됨");
		if (rect(status).top > rect(label).top + 4) await near(rect(status).left, rect(label).left, "둘째 줄");
	},
};

/** 화면 양 끝까지 닿는 칸의 목록은 화면 안에 든다. 칸만큼 넓으면 문서가 옆으로 넘치고, Firefox 는 그때 목록을 닫는다. */
export const ListInsideScreen: Story = {
	parameters: { layout: "fullscreen" },
	render: () => (
		<>
			<Select aria-label="고르기" defaultSelectedKey="a" className="w-full">
				<SelectItem id="a">가</SelectItem>
			</Select>
			<Combobox aria-label="찾아 고르기" defaultSelectedKey="a">
				<ComboboxItem id="a">가</ComboboxItem>
			</Combobox>
		</>
	),
	play: async ({ canvasElement }) => {
		const page = document.documentElement;
		for (const button of canvasElement.querySelectorAll("button")) {
			await expect(rect(button.closest("[data-rac]:not(button)") ?? button).width).toBeGreaterThan(
				page.clientWidth - 2,
			);
			await userEvent.click(button);
			const list = (await screen.findByRole("listbox")).parentElement!;
			await settleMotion();
			await expect(rect(list).right).toBeLessThanOrEqual(page.clientWidth - 11);
			await expect(rect(list).left).toBeGreaterThanOrEqual(11);
			await expect(page.scrollWidth).toBe(page.clientWidth);
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
		}
	},
};
