import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { Button } from "../../primitives/Button.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";

const meta: Meta<typeof EmptyState> = {
	component: EmptyState,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "variant"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md", "lg"] },
		variant: { control: "select", options: ["plain", "outlined"] },
	},
};

export default meta;

type Story = StoryObj<typeof EmptyState>;

/**
 * 기본형 — 제목만으로도 성립한다. 설명은 `children` 이다.
 */
export const Playground: Story = {
	args: { size: "md", variant: "plain", title: "아직 항목이 없습니다" },

	render: (args) => (
		<EmptyState {...args} icon={<StoryIcon name="inbox" />}>
			첫 항목을 만들면 여기에 표시됩니다.
		</EmptyState>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const title = canvas.getByText("아직 항목이 없습니다");
		const description = canvas.getByText("첫 항목을 만들면 여기에 표시됩니다.");

		await expect(title).toBeVisible();
		await expect(description).toBeVisible();

		// 제목이 설명보다 앞선다 — DOM 순서 고정.
		await expect(
			title.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING,
			"설명이 제목보다 앞에 있습니다.",
		).toBeTruthy();
	},
};

/**
 * 회귀 가드 — 중앙 정렬이 컴포넌트의 존재 이유다. 클래스가 아니라 computed style 로 잰다.
 */
export const Centered: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<EmptyState data-testid="root" title="비어 있음">
			설명 문구
		</EmptyState>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = getComputedStyle(canvas.getByTestId("root"));

		await expect(style.display).toBe("flex");
		await expect(style.flexDirection).toBe("column");
		await expect(style.alignItems).toBe("center");
		await expect(style.textAlign).toBe("center");
	},
};

/**
 * 회귀 가드 — 아이콘은 **장식**이다.
 *
 * 의미는 제목·설명이 전부 지고 있으므로 아이콘이 접근성 트리에 이름을 남기면
 * 중복 소음이다. `Icon` 은 접근명 prop 이 없으면 스스로 `aria-hidden` 을 붙이지만,
 * 호출자가 `<img alt="…">` 같은 것을 넣을 수도 있으므로 **슬롯 래퍼가** 숨긴다.
 */
export const IconIsDecorative: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<EmptyState icon={<StoryIcon name="inbox" aria-label="받은편지함" />} title="비어 있음" data-testid="root">
			설명 문구
		</EmptyState>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		const iconSlot = root.querySelector("[aria-hidden='true']");
		await expect(iconSlot, "아이콘 슬롯이 aria-hidden 이 아닙니다.").not.toBeNull();
		await expect((iconSlot as HTMLElement).querySelector("[data-icon]"), "아이콘이 슬롯 안에 없습니다.").not.toBeNull();

		// 슬롯이 숨겼으므로 접근명이 있는 아이콘조차 트리에 노출되지 않는다.
		await expect(canvas.queryByRole("img", { name: "받은편지함" })).toBeNull();

		// 아이콘은 제목보다 위에 있다.
		const title = canvas.getByText("비어 있음");
		await expect((iconSlot as HTMLElement).getBoundingClientRect().bottom).toBeLessThanOrEqual(
			title.getBoundingClientRect().top,
		);
	},
};

/**
 * 회귀 가드 — 액션 버튼의 포커스 링이 살아 있다.
 *
 * 컨테이너에 `outline-none` 이 박히면 클래스는 전부 붙은 채 링만 사라진다
 * (`.ruler/30-package.md` 의 `outline-0` vs `outline-none` 함정). `toHaveClass` 로는 못 잡으므로
 * computed `outlineStyle` 을 본다.
 */
export const ActionFocusRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<EmptyState title="비어 있음" action={<Button label="새로 만들기" />}>
			설명 문구
		</EmptyState>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByRole("button", { name: "새로 만들기" });

		await userEvent.tab();
		await expect(button).toHaveFocus();

		// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에
		// 걸려 통과할 수 있으므로 전이를 끝낸 뒤 한 번만 잰다.
		await settleTransitions(button);

		const style = getComputedStyle(button);

		await expect(style.outlineStyle, "포커스 링이 outline-none 으로 죽었습니다.").toBe("solid");
		await expect(Number.parseFloat(style.outlineWidth)).toBeGreaterThan(0);
	},
};

/**
 * 회귀 가드 — size 램프를 **절대값**으로 고정한다.
 *
 * "서로 다르다"만 보면 sm↔lg 를 뒤바꾸는 스왑이 통과한다(이 저장소 반복 결함).
 * 세 축(패딩·제목/설명 폰트·아이콘)을 전부 실제 px 로 못박는다.
 */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["sm", "md", "lg"] as const).map((size) => (
				<EmptyState
					key={size}
					size={size}
					data-testid={`root-${size}`}
					icon={<StoryIcon name="inbox" />}
					title={`제목-${size}`}
				>
					{`설명-${size}`}
				</EmptyState>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = {
			sm: { padding: "24px", title: "16px", description: "12px", icon: "24px" },
			md: { padding: "40px", title: "20px", description: "14px", icon: "32px" },
			lg: { padding: "64px", title: "20px", description: "16px", icon: "40px" },
		} as const;

		for (const size of ["sm", "md", "lg"] as const) {
			const root = canvas.getByTestId(`root-${size}`);
			const icon = root.querySelector("[data-icon]") as HTMLElement;

			await expect(getComputedStyle(root).paddingTop, `${size} 세로 패딩`).toBe(expected[size].padding);
			await expect(getComputedStyle(canvas.getByText(`제목-${size}`)).fontSize, `${size} 제목 폰트`).toBe(
				expected[size].title,
			);
			await expect(getComputedStyle(canvas.getByText(`설명-${size}`)).fontSize, `${size} 설명 폰트`).toBe(
				expected[size].description,
			);
			await expect(getComputedStyle(icon).height, `${size} 아이콘 크기`).toBe(expected[size].icon);
		}

		// 제목 굵기 — text-title/heading 토큰이 굵기까지 실어 나르는지.
		await expect(getComputedStyle(canvas.getByText("제목-sm")).fontWeight).toBe("600");
	},
};

/**
 * 회귀 가드 — 표면.
 *
 * 배경을 distinctness(not.toBe)로 보면 토큰 스왑이 통과한다. `Card` 의 `Variants`
 * 가드와 같은 방식으로 **sr-only 참조 스와치**를 두고 computed 값을 정확히 대조한다.
 *
 * `plain` 이 기본인 것이 설계의 핵심이다 — Table/Tree/Card 안에 놓일 때 이중
 * 테두리가 되면 안 된다. 그래서 "테두리 두께 0" 을 명시적으로 못박는다.
 */
export const Surfaces: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="bg-sunken flex gap-4 p-6">
			<EmptyState data-testid="plain" title="plain" />
			<EmptyState data-testid="outlined" variant="outlined" title="outlined" />

			{/* 기대값 참조 스와치 — 화면엔 안 보이지만 computed 값은 읽힌다. */}
			<div className="sr-only">
				<div data-ref="surface-0" className="bg-card" />
				<div data-ref="surface-1" className="bg-sunken" />
				<div data-ref="outline-variant" className="border-border border" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const refStyle = (name: string) =>
			getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-ref="${name}"]`) as HTMLElement);

		const surface0 = refStyle("surface-0").backgroundColor;
		const surface1 = refStyle("surface-1").backgroundColor;
		const outlineVariant = refStyle("outline-variant").borderTopColor;

		// 참조끼리 서로 달라야 대조가 의미를 갖는다(둘이 같으면 어떤 값이든 통과한다).
		await expect(surface0, `surface-0 과 surface-1 참조가 같습니다: ${surface0}`).not.toBe(surface1);

		const plain = getComputedStyle(canvas.getByTestId("plain"));
		const outlined = getComputedStyle(canvas.getByTestId("outlined"));

		// plain — 표면이 전혀 없다.
		await expect(plain.backgroundColor, "plain 에 배경이 생겼습니다.").toBe("rgba(0, 0, 0, 0)");
		await expect(plain.borderTopWidth, "plain 에 테두리가 생겼습니다(이중 테두리).").toBe("0px");

		// outlined — Card 와 같은 인라인 표면 토큰에 정확히 고정.
		await expect(outlined.backgroundColor, "outlined 배경이 surface-0 이 아닙니다.").toBe(surface0);
		await expect(outlined.borderTopColor, "outlined 테두리색이 outline-variant 가 아닙니다.").toBe(outlineVariant);
		await expect(outlined.borderTopWidth).toBe("1px");
		await expect(outlined.borderTopStyle).toBe("solid");
	},
};

/**
 * 회귀 가드 — `className` 이 마지막에 이긴다(twMerge 유실 가드).
 *
 * cva 결과와 className 을 그냥 이어붙이면 소스 순서에 따라 어느 쪽이 이길지가
 * 운에 좌우된다. 호출자가 준 패딩이 size 패딩을 **덮는지**, 그러면서 기본
 * 레이아웃은 **살아남는지** 둘 다 본다.
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<EmptyState data-testid="root" className="py-2" title="비어 있음">
			설명 문구
		</EmptyState>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = getComputedStyle(canvas.getByTestId("root"));

		// 호출자 className 이 size 패딩(md=40px)을 이긴다.
		await expect(style.paddingTop, "className 이 size 패딩에 먹혔습니다.").toBe("8px");

		// 그러면서 base 레이아웃은 유실되지 않는다.
		await expect(style.display, "twMerge 가 base 레이아웃을 날렸습니다.").toBe("flex");
		await expect(style.alignItems).toBe("center");
	},
};

/**
 * 실사용 통합 — `Tree` 의 빈 상태.
 *
 * `Tree` 는 `renderEmptyState` 결과를 `<div>` 로 감싸므로 블록 콘텐츠가 유효하다.
 * (`Table` 도 같은 계약이다 — `InTable` 가드가 잰다.)
 * 표면은 기본값 `plain` 이어야 트리 테두리와 이중이 되지 않는다.
 */
export const InTree: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree
			aria-label="빈 트리"
			items={[] as { id: string; name: string }[]}
			renderEmptyState={() => (
				<EmptyState size="sm" icon={<StoryIcon name="folderOpen" />} title="항목이 없습니다" data-testid="tree-empty" />
			)}
		>
			{(node: { id: string; name: string }) => <TreeItem id={node.id} title={node.name} />}
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const empty = canvas.getByTestId("tree-empty");

		await expect(canvas.getByText("항목이 없습니다")).toBeVisible();

		// 트리 테두리와 이중이 되지 않는다.
		await expect(getComputedStyle(empty).borderTopWidth, "트리 안에서 이중 테두리가 됩니다.").toBe("0px");

		// 유효 HTML 경로: 블록 래퍼(div) 안에 있다 — span 안이면 콘텐츠 모델 위반이다.
		await expect(empty.parentElement?.tagName).toBe("DIV");
	},
};

/**
 * 실사용 통합 — `Table` 의 빈 상태. `InTree` 와 **같은 형태**의 가드다.
 *
 * `Table` 도 `renderEmptyState` 결과를 블록 래퍼로 감싸야 한다. `<span>` 은 phrasing content
 * 만 담을 수 있는데 `EmptyState` 는 `<div>`(블록)라 콘텐츠 모델 위반이었다 — `Tree` 는 처음부터
 * `<div>` 래퍼라 무해했고 `Table` 만 갈렸다.
 *
 * **RAC 실측**(이 스토리를 쓰기 전에 잰 조상 사슬):
 * `EmptyState(div) < 우리 래퍼 < td[role=rowheader] < tr[role=row] < tbody[role=rowgroup] <
 * table[role=grid]`. 빈 셀은 RAC 가 `<td>` 로 내므로 그 콘텐츠 모델은 **flow content** 다 —
 * `<div>` 가 그대로 유효하고, role 은 RAC 가 소유하므로 래퍼 태그를 바꿔도 영향을 받지 않는다.
 * 아래 role 단언이 그 실측을 못박는다(래퍼 교체가 grid 시맨틱을 건드리지 않았다는 증거).
 */
export const InTable: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Table aria-label="빈 표">
			<TableHeader>
				<Column id="name" isRowHeader>
					이름
				</Column>
				<Column id="age">나이</Column>
			</TableHeader>
			<TableBody
				items={[] as { id: number; name: string; age: number }[]}
				renderEmptyState={() => (
					<EmptyState size="sm" icon={<StoryIcon name="inbox" />} title="항목이 없습니다" data-testid="table-empty" />
				)}
			>
				{(person: { id: number; name: string; age: number }) => (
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
		const empty = canvas.getByTestId("table-empty");

		await expect(canvas.getByText("항목이 없습니다")).toBeVisible();

		// 표 테두리와 이중이 되지 않는다(기본 `plain`).
		await expect(getComputedStyle(empty).borderTopWidth, "표 안에서 이중 테두리가 됩니다.").toBe("0px");

		// 유효 HTML 경로: 블록 래퍼(div) 안에 있다 — `<span>` 안이면 콘텐츠 모델 위반이다.
		const wrapper = empty.parentElement as HTMLElement;
		await expect(wrapper.tagName, "블록 콘텐츠가 <span> 안에 있습니다(콘텐츠 모델 위반).").toBe("DIV");

		// 래퍼가 블록이어야 가운데 정렬·세로 패딩이 성립한다(인라인이면 폭이 잡히지 않는다).
		await expect(getComputedStyle(wrapper).display, "빈 상태 래퍼가 블록이 아닙니다.").toBe("block");

		// RAC 실측 고정 — 래퍼 교체가 grid 시맨틱을 건드리지 않았다.
		const cell = wrapper.parentElement as HTMLElement;
		await expect(cell.tagName).toBe("TD");
		await expect(cell).toHaveAttribute("role", "rowheader");
		await expect(cell).toHaveAttribute("colspan", "2");
		await expect(cell.parentElement).toHaveAttribute("role", "row");
		await expect(cell.parentElement?.parentElement).toHaveAttribute("role", "rowgroup");
	},
};

/**
 * 회귀 가드 — 조건부 슬롯이 **유령 간격**을 남기지 않는다.
 *
 * 호출자는 `icon={권한 && <Icon/>}` · `action={canCreate ? <Button/> : null}` 처럼
 * 쓴다. 이때 넘어오는 값은 `false`/`null` 이라 "주지 않은 것"과 같아야 하는데,
 * `!== undefined` 로만 판정하면 **빈 div 가 렌더되고 컨테이너 `gap` 이 그대로 붙어**
 * 아무것도 없는 자리에 간격이 생긴다. 높이가 아니라 형제 개수와 총 높이로 잰다.
 */
export const EmptySlotsCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{/* 기준 — 슬롯을 아예 주지 않은 것 */}
			<EmptyState data-testid="omitted" title="비어 있음" />

			{/* 조건부 렌더가 만든 값 — 위와 같은 결과여야 한다 */}
			<EmptyState data-testid="falsy" title="비어 있음" icon={false} action={null}>
				{null}
			</EmptyState>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const omitted = canvas.getByTestId("omitted");
		const falsy = canvas.getByTestId("falsy");

		// 제목 하나만 남는다 — 빈 슬롯 div 가 형제로 끼면 안 된다.
		await expect(omitted.children).toHaveLength(1);
		await expect(falsy.children, "falsy 슬롯이 빈 요소를 렌더했습니다.").toHaveLength(1);

		// 그래서 높이도 정확히 같다(유령 gap 이 없다).
		await expect(falsy.getBoundingClientRect().height).toBe(omitted.getBoundingClientRect().height);
	},
};

/**
 * 쓰임새 — 아이콘·설명·액션은 전부 선택이다. 필요한 조합만 골라 쓴다.
 *
 * 표/트리 안에는 `size="sm"` + 기본 `plain`, 페이지 안 독립 영역에는 `size="lg"` +
 * `variant="outlined"` 가 기본 조합이다.
 */
export const Compositions: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-6">
			<EmptyState title="제목만" />

			<EmptyState icon={<StoryIcon name="searchOff" />} title="검색 결과가 없습니다">
				다른 검색어로 다시 시도해 보세요.
			</EmptyState>

			<EmptyState
				variant="outlined"
				size="lg"
				icon={<StoryIcon name="inbox" />}
				title="아직 프로젝트가 없습니다"
				action={
					<>
						<Button label="새 프로젝트" />
						<Button buttonStyle="outline" color="neutral" label="가져오기" />
					</>
				}
			>
				프로젝트를 만들면 여기에 목록이 표시됩니다.
			</EmptyState>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText("제목만")).toBeVisible();
		await expect(canvas.getByText("검색 결과가 없습니다")).toBeVisible();
		await expect(canvas.getByRole("button", { name: "새 프로젝트" })).toBeVisible();
	},
};
