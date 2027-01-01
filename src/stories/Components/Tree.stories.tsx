import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
import { ButtonContext, RouterProvider, type Selection } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Tree } from "../../components/tree/Tree.tsx";
import { TreeExpandButton } from "../../components/tree/TreeExpandButton.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { expectHoverOverlay, expectSelectedLook } from "../test-utils/selectedLook.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

const meta: Meta<typeof Tree> = {
	component: Tree,

	tags: ["autodocs"],

	// autodocs 는 모든 prop 에 컨트롤을 자동 생성한다(핸들러·ReactNode·className 까지).
	// 조작 가능한 스타일·상태 축만 화이트리스트로 노출한다.
	parameters: {
		controls: { include: ["size", "selectionMode", "showCheckbox"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		selectionMode: { control: "select", options: ["none", "single", "multiple"] },
		showCheckbox: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Tree>;

/** args 로 구동되는 유일한 스토리 — 컨트롤 패널에서 축을 직접 만져 볼 수 있다. */
export const Playground: Story = {
	args: {
		// 접근명은 args 안에 둔다 — 판별 유니온이라 스프레드 뒤에 또 주면 타입이 충돌한다
		// (`aria-label?: never` 갈래로 추론된 뒤 string 을 얹는 꼴이 된다).
		"aria-label": "플레이그라운드",
		size: "md",
		selectionMode: "multiple",
		showCheckbox: true,
	},

	render: (args) => (
		<Tree {...args} defaultExpandedKeys={["docs"]}>
			<TreeItem id="docs" title="문서" icon={<StoryIcon name="folder" />}>
				<TreeItem id="spec" title="스펙.md" icon={<StoryIcon name="fileText" />} />
				<TreeItem id="plan" title="계획.md" icon={<StoryIcon name="fileText" />} />
			</TreeItem>
			<TreeItem id="img" title="이미지" icon={<StoryIcon name="image" />} />
		</Tree>
	),
};

/** 행 기준 제목 시작 x — leaf spacer 계약(`SpacerAlignment`)의 측정 함수. */
const titleLeft = (row: HTMLElement) =>
	(row.querySelector("span.ui\\:truncate") as HTMLElement).getBoundingClientRect().left -
	row.getBoundingClientRect().left;

/** 두 단계 정적 트리 — 여러 스토리가 공유한다. */
const StaticTree = ({ defaultExpandedKeys }: { defaultExpandedKeys?: string[] }) => (
	<Tree aria-label="파일 트리" defaultExpandedKeys={defaultExpandedKeys}>
		<TreeItem id="docs" title="문서">
			<TreeItem id="spec" title="스펙.md" />
			<TreeItem id="plan" title="계획.md" />
		</TreeItem>
		<TreeItem id="img" title="이미지" />
	</Tree>
);

export const Default: Story = {
	parameters: { controls: { disable: true } },

	render: () => <StaticTree />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접힌 상태 — 자식은 렌더되지 않는다
		await expect(canvas.getByRole("row", { name: "문서" })).toBeInTheDocument();
		await expect(canvas.queryByRole("row", { name: "스펙.md" })).toBeNull();

		// chevron 을 눌러 펼친다.
		// 접근명이 정확일치가 아닌 이유: RAC 가 aria-labelledby 에 <자기 id> + <행 id> 를
		// 병합해 접근명이 "펼치기 문서" 가 된다. 오염이 아니라 의도된 동작 —
		// 버튼이 어느 항목의 것인지 알려 준다.
		await userEvent.click(canvas.getByRole("button", { name: /펼치기/ }));

		await expect(canvas.getByRole("row", { name: "스펙.md" })).toBeInTheDocument();
		await expect(canvas.getByRole("row", { name: "계획.md" })).toBeInTheDocument();

		// 다시 눌러 접는다
		await userEvent.click(canvas.getByRole("button", { name: /접기/ }));
		await expect(canvas.queryByRole("row", { name: "스펙.md" })).toBeNull();
	},
};

/**
 * 회귀 가드 — role·aria 는 전부 RAC 소유다. 하드코딩·폴백 없이 **실측**으로 고정한다.
 * 값은 실측한 것이다.
 *
 * **이 스토리의 단언은 대부분 "우리 코드"가 아니라 RAC 출력을 잠근다.** 우리 코드를 지워도 값이
 * 변하지 않으므로 장식 가드처럼 보이지만 성격이 다르다 — 잠그는 대상이 **업스트림 계약**이고, RAC
 * 업그레이드에서 값이 바뀌면 깨지는 것이 목적이다. 특히 셀의 `display: contents`(RAC 가 인라인
 * style 로 써 준다)는 "레이아웃을 셀이 아니라 행에 건다"는 우리 결정의 전제라, 전제가 무너지면
 * 즉시 알아야 한다.
 */
export const Roles: Story = {
	parameters: { controls: { disable: true } },

	render: () => <StaticTree defaultExpandedKeys={["docs"]} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 컨테이너는 단일 열 treegrid
		await expect(canvas.getByRole("treegrid", { name: "파일 트리" })).toBeInTheDocument();

		const parent = canvas.getByRole("row", { name: "문서" });
		const child = canvas.getByRole("row", { name: "스펙.md" });
		const leaf = canvas.getByRole("row", { name: "이미지" });

		// 계층은 aria-level 로 노출된다(1-based)
		await expect(parent).toHaveAttribute("aria-level", "1");
		await expect(child).toHaveAttribute("aria-level", "2");
		await expect(leaf).toHaveAttribute("aria-level", "1");

		// 펼침 상태는 aria-expanded — 자식이 없는 행에는 아예 붙지 않는다
		await expect(parent).toHaveAttribute("aria-expanded", "true");
		await expect(leaf).not.toHaveAttribute("aria-expanded");

		// 각 행은 gridcell 을 갖는다(단일 열)
		await expect(within(parent).getByRole("gridcell")).toBeInTheDocument();

		// RAC 가 level 을 CSS 커스텀 프로퍼티로도 써 준다 — 들여쓰기 계산의 근거다
		await expect(parent.style.getPropertyValue("--tree-item-level")).toBe("1");
		await expect(child.style.getPropertyValue("--tree-item-level")).toBe("2");

		// 형제 그룹 안 위치 — level 별로 따로 매겨진다(전체 행 수가 아니다. 실측)
		await expect(parent).toHaveAttribute("aria-posinset", "1");
		await expect(parent).toHaveAttribute("aria-setsize", "2");
		await expect(child).toHaveAttribute("aria-posinset", "1");
		await expect(child).toHaveAttribute("aria-setsize", "2");
		await expect(canvas.getByRole("row", { name: "계획.md" })).toHaveAttribute("aria-posinset", "2");
		await expect(leaf).toHaveAttribute("aria-posinset", "2");

		// data-level 은 aria-level 과 같은 값을 CSS 훅으로도 낸다
		await expect(parent).toHaveAttribute("data-level", "1");
		await expect(child).toHaveAttribute("data-level", "2");

		// 단일 열 treegrid — 셀은 항상 1열이고 자체 박스를 만들지 않는다.
		// 후자가 "flex 를 셀이 아니라 행에 건다"는 우리 레이아웃 결정의 전제다.
		const cell = within(parent).getByRole("gridcell");
		await expect(cell).toHaveAttribute("aria-colindex", "1");
		await expect(getComputedStyle(cell).display, "셀이 display:contents 가 아닙니다.").toBe("contents");
	},
};

/** 크기 3단계의 줄 높이와 글자, 한 단의 들여쓰기 20px. 앞 아이콘은 크기를 따라간다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{(["md", "sm"] as const).map((size) => (
				<div key={size} className="w-48">
					<Tree aria-label={size} size={size} defaultExpandedKeys={["docs"]}>
						<TreeItem id="docs" title="문서" icon={<StoryIcon name="folder" />}>
							<TreeItem id="spec" title="스펙.md" />
						</TreeItem>
					</Tree>
				</div>
			))}
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (size: string) =>
			readDensities(canvasElement, (row) => {
				const tree = within(row.getByRole("treegrid", { name: size }));
				const parent = tree.getByRole("row", { name: "문서" });
				const child = tree.getByRole("row", { name: "스펙.md" });
				const indent = (el: Element) => Number.parseFloat(getComputedStyle(el).paddingInlineStart);
				const icon = parent.querySelector("[data-tree-icon] [data-icon]")!;
				return [boxOf(parent), indent(child) - indent(parent), icon.getBoundingClientRect().height];
			});
		await expect(read("md")).toEqual([
			["28px/13px/4px/3px", 20, 16],
			["36px/14px/4px/4px", 20, 16],
			["44px/16px/4px/6px", 20, 20],
		]);
		await expect(read("sm")).toEqual([
			["24px/13px/4px/3px", 20, 14],
			["32px/14px/4px/4px", 20, 14],
			["40px/16px/4px/6px", 20, 18],
		]);
	},
};

/**
 * 회귀 가드 — leaf 의 chevron 자리 공백(spacer) 계약.
 *
 * leaf 는 chevron 이 없으므로 같은 폭의 빈 `<span>` 으로 자리를 유지한다. 없으면 flex 자식이 하나
 * 줄고 `gap-1` 도 하나 줄어 leaf 제목이 20px 앞으로 당겨져 **형제 행끼리 계층이 눈으로 읽히지
 * 않는다**.
 *
 * 장식이 아님을 실증했다 — spacer 를 지우면 leaf 제목 시작 x 가 24 → 4 로 실제로 변한다.
 */
export const SpacerAlignment: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="공백 정렬" defaultExpandedKeys={["docs"]}>
			<TreeItem id="docs" title="문서">
				<TreeItem id="spec" title="스펙.md" />
			</TreeItem>
			<TreeItem id="img" title="이미지" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const folder = canvas.getByRole("row", { name: "문서" });
		const leaf = canvas.getByRole("row", { name: "이미지" });

		const spacer = leaf.querySelector<HTMLElement>("[data-tree-spacer]");
		const chevron = within(folder).getByRole("button");

		await expect(spacer, "leaf 에 chevron 자리 공백이 없습니다.").not.toBeNull();

		// 절대값 — 펼침 단추와 같은 24px.
		await expect((spacer as HTMLElement).getBoundingClientRect().width, "spacer 폭이 24px 이 아닙니다.").toBe(24);
		await expect(chevron.getBoundingClientRect().width, "chevron 폭이 24px 이 아닙니다.").toBe(24);

		// 계약의 본체 — level 이 같은 두 행의 제목이 같은 x 에서 시작한다.
		await expect(titleLeft(folder), "폴더 행 제목 시작점이 34px 이 아닙니다.").toBe(34);
		await expect(titleLeft(leaf), "leaf 제목이 폴더 행과 같은 x 에서 시작하지 않습니다.").toBe(titleLeft(folder));
	},
};

/** 회귀 가드 — 3단계 중첩에서 들여쓰기가 level 에 선형으로 비례한다(md 기본값). */
export const Indentation: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="깊은 트리" defaultExpandedKeys={["l1", "l2"]}>
			<TreeItem id="l1" title="1단계">
				<TreeItem id="l2" title="2단계">
					<TreeItem id="l3" title="3단계" />
				</TreeItem>
			</TreeItem>
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const indentOf = (name: string) =>
			Number.parseFloat(getComputedStyle(canvas.getByRole("row", { name })).paddingInlineStart);

		// base 4px + (level - 1) * 20px
		await expect(indentOf("1단계")).toBe(4);
		await expect(indentOf("2단계")).toBe(24);
		await expect(indentOf("3단계")).toBe(44);
	},
};

/**
 * 회귀 가드 — chevron 의 방향. 접히면 오른쪽, 펴면 아래다. 자식은 아래로 늘어나므로 아코디언처럼 위아래로 뒤집지 않는다.
 *
 * Tailwind v4 에서 `rotate-90` 은 `transform` 이 아니라 **독립 `rotate` 프로퍼티**다.
 * `toHaveClass("ui:rotate-90")` 이나 `.transform` 으로는 원리적으로 못 잡는다
 * (`transform` 은 "none" 그대로다).
 *
 * `waitFor` 로 감싸는 이유는 `transition-[rotate]` 다 — 클릭 직후에 읽으면 보간 중간값
 * (`0deg`)이 나온다. 기다리는 것이지 단언을 무르게 하는 것이 아니다: 최종값은 여전히
 * `"90deg"` 절대값으로 고정된다.
 */
export const ChevronRotation: Story = {
	parameters: { controls: { disable: true } },

	render: () => <StaticTree />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const glyph = () => canvasElement.querySelector<HTMLElement>("[data-tree-chevron]") as HTMLElement;

		// 접힘 — 오른쪽을 보는 그림, 회전 없음
		await expect(glyph().dataset.icon).toBe("chevronRight");
		await expect(getComputedStyle(glyph()).rotate).toBe("none");

		// **소비 경로 가드** — 회전 전이가 `--ui-motion-disclosure` 을 경유해야 한다.
		// 우리 `prefers-reduced-motion` 처리는 토큰 값에서만 이뤄지므로(`ui.css` 의 media
		// 블록은 커스텀 프로퍼티만 재선언한다), `duration-150` 같은 리터럴을 쓰면 모션이 그대로
		// 남는다. 토큰 값 자체는 `tests/ReducedMotion` 이 잠그고, **여기서는 Tree 가 그 토큰을
		// 실제로 쓰는지**를 잠근다 — 값 가드만으로는 리터럴 회귀를 원리적으로 못 잡는다.
		const tokenDuration = getComputedStyle(document.documentElement).getPropertyValue("--ui-motion-disclosure").trim();
		await expect(tokenDuration, "--ui-motion-disclosure 토큰이 없다").toBe("200ms");
		await expect(getComputedStyle(glyph()).transitionDuration).toBe("0.2s");

		await userEvent.click(canvas.getByRole("button", { name: /펼치기/ }));

		// 펼침 — 아래를 본다
		await waitFor(() => expect(getComputedStyle(glyph()).rotate).toBe("90deg"));
	},
};

/** 회귀 가드 — 단일 선택. `aria-selected` 는 RAC 소유이므로 실측한다. */
export const SelectionSingle: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="단일 선택" selectionMode="single" defaultExpandedKeys={["docs"]}>
			<TreeItem id="docs" title="문서">
				<TreeItem id="spec" title="스펙.md" />
				<TreeItem id="plan" title="계획.md" />
			</TreeItem>
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const spec = canvas.getByRole("row", { name: "스펙.md" });
		const plan = canvas.getByRole("row", { name: "계획.md" });

		await expect(spec).toHaveAttribute("aria-selected", "false");

		await userEvent.click(spec);
		await expect(spec).toHaveAttribute("aria-selected", "true");

		// 단일 선택 — 다른 항목을 고르면 앞의 것이 풀린다
		await userEvent.click(plan);
		await expect(plan).toHaveAttribute("aria-selected", "true");
		await expect(spec).toHaveAttribute("aria-selected", "false");
	},
};

/** 회귀 가드 — 다중 선택은 키 집합이 누적된다. */
export const SelectionMultiple: Story = {
	parameters: { controls: { disable: true } },

	render: function Render() {
		const [keys, setKeys] = useState<Selection>(new Set());

		return (
			<>
				<Tree
					aria-label="다중 선택"
					selectionMode="multiple"
					selectedKeys={keys}
					onSelectionChange={setKeys}
					defaultExpandedKeys={["docs"]}
				>
					<TreeItem id="docs" title="문서">
						<TreeItem id="spec" title="스펙.md" />
						<TreeItem id="plan" title="계획.md" />
					</TreeItem>
				</Tree>
				{/* 순서에 의존하지 않도록 크기와 포함 여부를 찍는다 — 정렬 없이도 절대값으로 잠긴다 */}
				<output data-testid="selected">
					{keys === "all" ? "all" : `${keys.size}:${String(keys.has("spec"))}:${String(keys.has("plan"))}`}
				</output>
			</>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.click(canvas.getByRole("row", { name: "스펙.md" }));
		await expect(canvas.getByTestId("selected")).toHaveTextContent("1:true:false");

		// 두 번째 항목은 앞의 것을 밀어내지 않고 누적된다
		await userEvent.click(canvas.getByRole("row", { name: "계획.md" }));
		await expect(canvas.getByTestId("selected")).toHaveTextContent("2:true:true");
	},
};

/** 고른 줄과 올린 줄의 모양. 라이트와 다크를 다 잰다. */
export const SelectedLook: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-8">
			{(["light", "dark"] as const).map((mode) => (
				<div key={mode} data-ui-theme={mode} className="ui-root p-4">
					<Tree aria-label={mode} selectionMode="single" defaultSelectedKeys={["spec"]}>
						<TreeItem id="spec" title="스펙.md" />
						<TreeItem id="plain" title="미선택.md" />
					</Tree>
				</div>
			))}
		</div>
	),
	play: async ({ canvas }) => {
		for (const mode of ["light", "dark"]) {
			const tree = within(canvas.getByRole("treegrid", { name: mode }));
			await expectSelectedLook(tree.getByRole("row", { name: "스펙.md" }), mode);
			await expectHoverOverlay(tree.getByRole("row", { name: "미선택.md" }), mode);
		}
	},
};

/**
 * 회귀 가드 — 포커스 링(WCAG 2.4.7).
 *
 * Tailwind v4 에서 `outline-none` 은 `--tw-outline-style` 을 `none` 으로 **고정**하므로
 * `outline-2` 를 나중에 줘도 링이 영영 안 켜진다. 클래스는 전부 붙은 채로 숨는 결함이라
 * `toHaveClass` 로는 원리적으로 못 잡는다 — `outlineStyle` 을 실측해야 한다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="포커스 링" selectionMode="single">
			<TreeItem id="spec" title="스펙.md" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const row = canvas.getByRole("row", { name: "스펙.md" });

		await userEvent.tab();

		await expect(row).toHaveAttribute("data-focus-visible", "true");
		await expect(getComputedStyle(row).outlineStyle).toBe("solid");
		await expect(getComputedStyle(row).outlineWidth).toBe("2px");
	},
};

/**
 * 회귀 가드 — 체크박스 + **cascade 없음 계약**.
 *
 * 부모를 체크해도 자식은 선택되지 않는다. RAC 가 제공하지 않는 동작이고 v1 범위
 * 밖이므로, 나중에 누가 "편의로" 넣지 못하도록 계약으로 못박는다.
 */
export const WithCheckbox: Story = {
	parameters: { controls: { disable: true } },

	render: function Render() {
		const [keys, setKeys] = useState<Selection>(new Set());

		return (
			<>
				<Tree
					aria-label="체크박스"
					selectionMode="multiple"
					showCheckbox
					selectedKeys={keys}
					onSelectionChange={setKeys}
					defaultExpandedKeys={["docs"]}
				>
					<TreeItem id="docs" title="문서">
						<TreeItem id="spec" title="스펙.md" />
						<TreeItem id="plan" title="계획.md" />
					</TreeItem>
				</Tree>
				<output data-testid="checked">
					{keys === "all" ? "all" : `${keys.size}:${String(keys.has("docs"))}:${String(keys.has("spec"))}`}
				</output>
			</>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 행마다 체크박스가 하나씩 렌더된다
		await expect(canvas.getAllByRole("checkbox")).toHaveLength(3);

		const docsRow = canvas.getByRole("row", { name: "문서" });
		await userEvent.click(within(docsRow).getByRole("checkbox"));

		// 부모만 선택된다 — 자식으로 전파되지 않는다(cascade 없음)
		await expect(canvas.getByTestId("checked")).toHaveTextContent("1:true:false");
		await expect(canvas.getByRole("row", { name: "스펙.md" })).toHaveAttribute("aria-selected", "false");
	},
};

/** 회귀 가드 — `selectionMode` 가 없으면 `showCheckbox` 를 줘도 체크박스가 없다. */
export const CheckboxRequiresSelection: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="선택 없음" showCheckbox>
			<TreeItem id="spec" title="스펙.md" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.queryByRole("checkbox")).toBeNull();
	},
};

type FileNode = { id: string; name: string; children?: FileNode[] };

const FILE_NODES: FileNode[] = [
	{
		id: "docs",
		name: "문서",
		children: [
			{ id: "spec", name: "스펙.md" },
			{ id: "sub", name: "하위", children: [{ id: "deep", name: "깊은.md" }] },
		],
	},
	{ id: "img", name: "이미지" },
];

/** 회귀 가드 — 동적 컬렉션이 임의 깊이까지 재귀 전개된다. */
export const Dynamic: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="동적 트리" items={FILE_NODES} defaultExpandedKeys={["docs", "sub"]}>
			{(node: FileNode) => <TreeItem title={node.name} childItems={node.children} />}
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getAllByRole("row")).toHaveLength(5);

		// 3단계까지 level 이 정확히 매겨진다
		await expect(canvas.getByRole("row", { name: "문서" })).toHaveAttribute("aria-level", "1");
		await expect(canvas.getByRole("row", { name: "하위" })).toHaveAttribute("aria-level", "2");
		await expect(canvas.getByRole("row", { name: "깊은.md" })).toHaveAttribute("aria-level", "3");

		// leaf 는 자식이 없으므로 aria-expanded 가 붙지 않는다 — childItems 가 undefined 인 경로
		await expect(canvas.getByRole("row", { name: "이미지" })).not.toHaveAttribute("aria-expanded");
	},
};

/**
 * 회귀 가드 — 정적 `Tree` 에서 `childItems` 는 무시되고 `children` 으로 폴백한다.
 *
 * `TreeItem.tsx` 의 조건은 `childItems !== undefined && renderItem !== null` 이고 `renderItem` 은
 * `Tree` 의 children 이 **함수일 때만** 채워진다. 즉 "`childItems` 가 이긴다"는 동적 컬렉션에서만
 * 참인데 JSDoc 이 그걸 무조건으로 적어 두어 리뷰가 부정확으로 이월했다. 문서만 고치면
 * 다음 리팩터가 조건을 바꿔도 아무도 모르므로 계약으로 잠근다.
 */
export const StaticChildItemsFallback: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="정적 폴백" defaultExpandedKeys={["docs"]}>
			<TreeItem id="docs" title="문서" childItems={[{ id: "dyn", name: "동적 자식" }]}>
				<TreeItem id="static" title="정적 자식.md" />
			</TreeItem>
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(
			canvas.getByRole("row", { name: "정적 자식.md" }),
			"children 폴백이 렌더되지 않았습니다.",
		).toBeInTheDocument();
		await expect(
			canvas.queryByRole("row", { name: "동적 자식" }),
			"정적 Tree 에서 childItems 가 렌더됐습니다.",
		).toBeNull();
		await expect(canvas.getAllByRole("row"), "행 수가 2(부모+정적 자식)가 아닙니다.").toHaveLength(2);
	},
};

/**
 * 회귀 가드 — 비동기 자식 로딩의 **표시** 계약.
 *
 * 상태(fetch·캐시·에러)는 소비자 소유다. 여기서는 `isLoading` 을 prop 으로
 * 고정해 **동기적으로** 잰다 — 실제 비동기를 태우면 비결정적 테스트가 된다.
 *
 * 로딩 표시는 자식 자리의 별도 행이 아니라 **부모 행의 chevron 자리**를 대체한다.
 * treegrid 안에 임의 div 를 넣으면 row/gridcell 구조가 깨지고, 행으로 만들면 그 행이
 * 선택·포커스 대상이 되기 때문이다.
 */
export const AsyncChildren: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="비동기 트리">
			{/* 자식이 아직 없어도 hasChildItems 로 펼침 가능해진다 */}
			<TreeItem id="idle" title="대기 폴더" hasChildItems />
			<TreeItem id="busy" title="로딩 폴더" hasChildItems isLoading />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const idle = canvas.getByRole("row", { name: "대기 폴더" });
		const busy = canvas.getByRole("row", { name: "로딩 폴더" });

		// 자식이 아직 없어도 펼침 가능 항목으로 표시된다.
		//
		// `aria-expanded` 를 단언하지 않는 이유(실측): RAC 는 collection 에 **실제 자식 노드가
		// 있을 때만** 그 속성을 낸다(`useTreeItem` → `useGridListItem` 의 rowProps).
		// `props.hasChildItems` 는 chevron 표시와 `data-has-child-items` 에만 영향을 준다
		// (`react-aria-components/dist/private/Tree.mjs:417-419`). 자식이 로드되고 나면
		// `aria-expanded` 가 정상적으로 붙는다 — 로딩 이전 구간에만 있는 업스트림 갭이다.
		await expect(idle).toHaveAttribute("data-has-child-items", "true");
		await expect(within(idle).getByRole("button", { name: /펼치기/ })).toBeInTheDocument();

		// 로딩 중에는 **글리프만** 스피너로 바뀌고 확장 버튼은 남는다.
		// 버튼을 통째로 교체하면 RAC 의 expandButtonRef 가 null 이 되어 접근성 경고가 뜨고
		// (`Expandable tree items must contain a expand button…`) 그 구간 동안 마우스로
		// 접을 수 없다 — 실제로 그렇게 구현했다가 리뷰에서 잡혔다.
		const busyButton = within(busy).getByRole("button", { name: /펼치기/ });
		await expect(busyButton).toBeInTheDocument();
		await expect(busy.querySelector("[data-tree-loading]")).not.toBeNull();
		await expect(busy.querySelector("[data-tree-chevron]")).toBeNull();

		// 스피너는 **장식**이어야 한다. `decorative` 를 빼면 `role="status"` live region 이 되어
		// 여러 항목이 동시에 로딩 중일 때 스크린리더가 "로딩 중"을 항목 수만큼 반복 발화한다
		// (`Skeleton` 이 항상 `aria-hidden` 인 것과 같은 이유).
		//
		// 근거를 정확히 적어 둔다: 이 단언이 막는 것은 **반복 발화**이지 행 접근명 오염이
		// 아니다. 행 접근명은 RAC 가 `aria-label`(= textValue)로 고정하므로
		// 스피너가 그것을 오염시킬 경로는 애초에 없다 — 실제로 `decorative` 를 떼는 변이가
		// 접근명 단언만으로는 통과했다.
		await expect(busy.querySelector('[role="status"]')).toBeNull();

		// RAC 가 행 접근명을 textValue 로 고정한다는 계약도 함께 잠근다
		await expect(busy).toHaveAccessibleName("로딩 폴더");
	},
};

/**
 * 회귀 가드 — 아이콘 슬롯 계약.
 *
 * `icon` 은 `ReactNode` 라 `Icon` 의 자체 보호(라벨 없으면 `aria-hidden`)를 못 받는 노드도
 * 온다. 그래서 슬롯이 **항상** `aria-hidden` 래퍼를 씌운다.
 *
 * 근거를 정확히 적어 둔다: 행 접근명은 RAC 가 `aria-label`(= textValue)로 고정하므로
 * 아이콘이 접근명을 오염시킬 경로는 없다. 이 래퍼가 지키는 것은 **접근성 트리에서 의미 없는
 * 노드가 행의 자식으로 노출되지 않는 것**이다. 그래서 가드도 접근명이 아니라 래퍼 자체를 잰다.
 */
export const IconSlot: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="아이콘 트리">
			<TreeItem id="docs" title="문서" icon={<StoryIcon name="folder" />} />
			{/* Icon 의 자체 보호를 못 받는 노드 — 슬롯 계약이 아니면 그대로 노출된다 */}
			<TreeItem id="img" title="이미지" icon={<span>IMG</span>} />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const [id, name] of [
			["docs", "문서"],
			["img", "이미지"],
		] as const) {
			const row = canvas.getByRole("row", { name });
			const slot = row.querySelector(`[data-tree-icon]`);

			await expect(slot, `${id} 아이콘 슬롯`).not.toBeNull();
			await expect(slot).toHaveAttribute("aria-hidden", "true");
		}

		// 행 접근명은 title 텍스트 그대로다(RAC 가 aria-label 로 고정)
		await expect(canvas.getByRole("row", { name: "이미지" })).toHaveAccessibleName("이미지");
	},
};

/** `RouterProvider` 가 받는 navigate 스파이 — 아래 `Links` 가드가 클릭·Enter 양쪽에서 검사한다. */
const navigateSpy = fn();

/**
 * 회귀 가드 — `href` 항목.
 *
 * **실측 한계(RAC·ARIA 양쪽)**: 행은 `<a>` 로 렌더되지 **않는다**. `role="row"` 가 링크 role 을
 * 덮으므로 treegrid 안에서는 원리적으로 링크 시맨틱을 낼 수 없기 때문이다. RAC 는 대신
 * `data-href` 를 붙이고 활성화를 라우터 navigate 로 연결한다.
 *
 * 결과적으로 스크린리더에 "링크"로 읽히지 않고, 새 탭 열기·중간 클릭 같은 브라우저 기본
 * 동작도 없다. 그 시맨틱이 꼭 필요하면 `title` 안에 실제 `<a>` 를 넣어야 한다.
 *
 * `data-href`·`tagName` 만 재면 **활성화가 실제로 navigate 로 이어지는지**는 무가드다(5-D 최종
 * 리뷰가 `RouterProvider` 하에서 실측해 놓고 가드로 남기지 않은 부분). 마우스와 키보드는 RAC 안에서
 * 서로 다른 경로이므로 **둘 다** 잰다. `selectionMode` 를 주지 않는 이유: 선택이 켜지면 Enter 가
 * 선택으로 먼저 소비된다.
 */
export const Links: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<RouterProvider navigate={navigateSpy}>
			<Tree aria-label="링크 트리">
				<TreeItem id="spec" title="스펙 문서" href="/docs/spec" />
			</Tree>
		</RouterProvider>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const row = canvas.getByRole("row", { name: "스펙 문서" });

		await expect(row).toHaveAttribute("data-href", "/docs/spec");

		// 위 한계를 계약으로 못박는다 — 언젠가 RAC 가 <a> 를 내면 이 단언이 깨지고,
		// 그때는 위 JSDoc 과 함께 정정하면 된다(무증상으로 지나가지 않는다).
		await expect(row.tagName).toBe("DIV");

		// 키보드 경로를 **먼저** 잰다 — 마우스를 먼저 쓰면 그 뒤 `tab()` 이 트리를 지나쳐
		// 행에 닿지 않는다(RAC 가 클릭 시점에 focusedKey 를 잡아 두기 때문. 실측).
		navigateSpy.mockClear();
		await userEvent.tab();
		await expect(row, "탭이 행에 닿지 않았습니다.").toHaveFocus();
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(navigateSpy, "Enter 가 navigate 로 이어지지 않았습니다.").toHaveBeenCalledTimes(1));
		await expect(navigateSpy.mock.calls[0]?.[0], "Enter navigate 경로가 다릅니다.").toBe("/docs/spec");

		// 마우스 경로 — RAC 안에서 키보드와 다른 핸들러다.
		navigateSpy.mockClear();
		await userEvent.click(row);
		await waitFor(() => expect(navigateSpy, "클릭이 navigate 로 이어지지 않았습니다.").toHaveBeenCalledTimes(1));
		await expect(navigateSpy.mock.calls[0]?.[0], "클릭 navigate 경로가 다릅니다.").toBe("/docs/spec");
	},
};

/** 회귀 가드 — 비활성 행은 시각·상호작용이 모두 막힌다. */
export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: function Render() {
		const [keys, setKeys] = useState<Selection>(new Set());

		return (
			<>
				<Tree
					aria-label="비활성"
					selectionMode="single"
					selectedKeys={keys}
					onSelectionChange={setKeys}
					disabledKeys={["off"]}
				>
					<TreeItem id="off" title="비활성 항목" />
					<TreeItem id="on" title="활성 항목" />
				</Tree>
				<output data-testid="disabled-selected">{keys === "all" ? "all" : String(keys.size)}</output>
			</>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const off = canvas.getByRole("row", { name: "비활성 항목" });

		// 상태는 RAC 소유 — 실측한다
		await expect(off).toHaveAttribute("data-disabled", "true");

		// 흐려지지 않고 비활성 글자색이 된다
		await expect(getComputedStyle(off).opacity).toBe("1");
		await expect(getComputedStyle(off).color).toBe(uiColor("disabled-fg"));

		// 클릭해도 선택되지 않는다
		await userEvent.click(off);
		await expect(canvas.getByTestId("disabled-selected")).toHaveTextContent("0");

		// 활성 항목은 정상 동작한다(가드가 "전부 막힘"을 통과시키지 않도록)
		await userEvent.click(canvas.getByRole("row", { name: "활성 항목" }));
		await expect(canvas.getByTestId("disabled-selected")).toHaveTextContent("1");
	},
};

/**
 * 회귀 가드 — chevron 어댑터가 RAC 슬롯 props 를 **통째로** 넘긴다.
 *
 * `TreeExpandButton` 은 `useSlottedContext(ButtonContext, "chevron")` 의 결과를 스프레드한다.
 * 손으로 고른 부분집합으로 바꾸면 아래 ①·③ 이 사라진다 — 서로 다른 슬롯 키의 관측 가능한 결과다.
 *
 * **`preventFocusOnPress` 는 여기서 재지 않는다 — `ChevronPressKeepsRowFocus` 가 잰다.**
 * ① 의 `data-react-aria-prevent-focus` 는 RAC 가 **별개 키로** 따로 넣는 DOM 속성이라,
 * 슬롯에서 `preventFocusOnPress` 하나만 떨어져 나가도 **그대로 `"true"` 로 남는다**(실측).
 * 즉 이 속성만으로는 그 유실을 원리적으로 못 잡는다. ① 이 잡는 것은 "스프레드가 통째로 끊겼다"
 * 뿐이고, 그 목적에서는 유효하므로 남긴다.
 */
export const ChevronSlotProps: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="슬롯">
			<TreeItem id="docs" title="문서">
				<TreeItem id="spec" title="스펙.md" />
			</TreeItem>
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const row = canvas.getByRole("row", { name: "문서" });
		const chevron = within(row).getByRole("button");

		// ① RAC 가 슬롯에 직접 넣는 DOM 속성 — 스프레드가 끊기면 바로 사라진다.
		await expect(chevron, "슬롯의 data-react-aria-prevent-focus 가 유실됐습니다.").toHaveAttribute(
			"data-react-aria-prevent-focus",
			"true",
		);

		// ② excludeFromTabOrder 소비 결과.
		await expect(chevron, "슬롯의 excludeFromTabOrder 가 유실됐습니다.").toHaveAttribute("tabindex", "-1");

		// ③ labelProps 소비 결과 — RAC 가 `<자기 id> <행 id>` 를 병합한다(실측).
		const labelledBy = (chevron.getAttribute("aria-labelledby") ?? "").split(/\s+/);
		const rowId = row.getAttribute("id") ?? "";
		const ownId = chevron.getAttribute("id") ?? "";

		await expect(rowId, "행 id 전제가 깨졌습니다.").not.toBe("");
		await expect(ownId, "chevron id 전제가 깨졌습니다.").not.toBe("");
		await expect(labelledBy, "aria-labelledby 에 chevron 자기 id 가 없습니다.").toContain(ownId);
		await expect(labelledBy, "aria-labelledby 에 행 id 가 없습니다.").toContain(rowId);

		// ④ onPress 소비 결과 — 눌러서 실제로 펼쳐진다.
		await userEvent.click(chevron);
		await expect(row, "chevron 클릭이 펼침으로 이어지지 않았습니다.").toHaveAttribute("aria-expanded", "true");
	},
};

/**
 * 회귀 가드 — chevron 을 눌러도 **포커스는 행에 남는다**(슬롯 `preventFocusOnPress` 소비 결과).
 *
 * RAC 의 `preventFocus()` 는 press 중 일어난 focus 를 **직전 activeElement 로 되돌린다**
 * (`react-aria` `interactions/utils.mjs`). 어댑터가 이 키를 유실하면 마우스로 chevron 을 한 번
 * 누른 뒤 DOM 포커스가 `tabindex="-1"` 인 chevron 에 갇히고, treegrid 의 roving 포커스가 죽어
 * **그 뒤 방향키 내비게이션이 통째로 끊긴다.**
 *
 * **측정 조건이 결과를 만든다 — 사전 포커스를 반드시 만들어야 한다.** 사전 포커스 없이
 * (`<body>` 상태에서) chevron 을 클릭하면 되돌릴 대상이 `<body>` 라 **원본·변이 모두 chevron 이
 * activeElement 가 되어 차이가 없다.** 실측(슬롯 스프레드에서 `preventFocusOnPress` **한 키만**
 * 제거하는 변이 + 두 조건을 각각 재는 임시 프로브):
 *
 * | 측정 조건                            | 원본        | 그 키만 제거   |
 * | ------------------------------------ | ----------- | -------------- |
 * | 사전 포커스 없음(`<body>`)           | chevron     | chevron (동일) |
 * | **행에 포커스를 준 뒤 chevron 클릭** | **행**      | **chevron**    |
 *
 * 전에는 앞줄만 보고 "이 환경에서 관측 불가 — 포커스 단언을 추가하지
 * 말 것"이라고 적혀 있었다. **틀린 실측이었다.** 그래서 이 가드는 행 포커스를 **실제 클릭으로**
 * 만든 뒤 잰다.
 */
export const ChevronPressKeepsRowFocus: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="포커스 유지" selectionMode="single">
			<TreeItem id="docs" title="문서">
				<TreeItem id="spec" title="스펙.md" />
			</TreeItem>
			<TreeItem id="img" title="이미지" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const docs = canvas.getByRole("row", { name: "문서" });

		// 사전 포커스를 **실제 사용자 이벤트로** 만든다(합성 `focus()` 가 아니라 클릭 경로).
		await userEvent.click(docs);
		await expect(document.activeElement, "전제: 행을 클릭해도 행에 포커스가 가지 않았습니다.").toBe(docs);

		const chevron = within(docs).getByRole("button");
		await userEvent.click(chevron);

		// ① 클릭이 실제로 일을 했다 — "아무 일도 안 함"으로 ②가 통과하지 않도록 먼저 못박는다.
		await expect(docs, "chevron 클릭이 펼침으로 이어지지 않았습니다.").toHaveAttribute("aria-expanded", "true");

		// ② 포커스는 행에 남는다. 슬롯의 `preventFocusOnPress` 가 유실되면 여기서 chevron 이 된다.
		await expect(document.activeElement, "chevron 클릭 후 포커스가 행을 떠났습니다.").toBe(docs);

		// ③ 그래서 방향키 내비게이션이 이어진다. 포커스가 chevron 에 갇히면 ArrowDown 이
		//    activeElement 를 움직이지 못한다(그게 이 결함의 실제 사용자 영향이다).
		await userEvent.keyboard("{ArrowDown}");
		await expect(document.activeElement, "chevron 클릭 후 방향키 내비게이션이 끊겼습니다.").toBe(
			canvas.getByRole("row", { name: "스펙.md" }),
		);
	},
};

/**
 * 회귀 가드 — 비활성 행의 chevron 도 비활성이다.
 *
 * **RAC 는 이 값을 슬롯으로 주지 않는다**(실측: `react-aria@3.50.0` `useTreeItem.mjs:33-45` 의
 * `expandButtonProps` 는 `onPress`·`excludeFromTabOrder`·`preventFocusOnPress`·
 * `data-react-aria-prevent-focus`·labelProps 뿐이다). RAC 는 `onPress` 안에서 `if (!isDisabled)` 로
 * 토글을 무시할 뿐이라, 우리가 배선하지 않으면 비활성 행의 chevron 이 **hover/press 피드백과
 * pointer 커서를 그대로 내면서 아무 일도 하지 않는다** — 잘못된 어포던스다. 그래서
 * `TreeItemContent` 의 render prop `isDisabled` 를 `TreeExpandButton` 에 직접 내려준다.
 *
 * `disabledBehavior="selection"` 갈래를 함께 재는 것이 핵심이다 — 그 모드에서는 비활성이 선택에만
 * 걸리고 **펼침은 살아 있어야** 한다(실측: 그 모드의 행에는 `data-disabled` 가 붙지 않고 render
 * prop `isDisabled` 도 false 다). 무조건 비활성으로 굳히는 회귀는 이 두 번째 케이스가 잡는다.
 *
 * ### 부수 효과 — 비활성 chevron 은 `tabindex` 를 잃는다
 *
 * | 대상                       | `tabindex` | `element.focus()` | 비고                          |
 * | -------------------------- | ---------- | ----------------- | ----------------------------- |
 * | 활성 chevron               | `-1`       | 포커스됨          | `excludeFromTabOrder` 소비 결과 |
 * | **비활성 chevron**         | **없음**   | **포커스 안 됨**  | 네이티브 `disabled` 의 결과   |
 * | 비활성 행(`behavior=all`) | **없음**   | —                 | RAC 가 roving 대상에서 뺀다   |
 *
 * `useFocusable` 이 `excludeFromTabOrder && !isDisabled` 일 때만 `tabIndex: -1` 을 주기 때문이다.
 * **이대로 둔다 — `aria-disabled` + 포커스 유지로 바꾸지 않는다.** 근거 셋(전부 위 표의 실측):
 *
 * 1. chevron 은 활성일 때도 **탭 순서에 없다**(`excludeFromTabOrder`). 탭으로 도달하던 것이
 *    사라지는 상황이 아니라, 프로그래밍 포커스 가능 여부만 바뀐다.
 * 2. `disabledBehavior="all"` 에서는 **행 자체가** roving 포커스 대상에서 빠진다. 그 안의 chevron 만
 *    포커스 가능하게 두면 도달 경로 없는 고아 포커스 대상이 된다.
 * 3. 비활성이라는 **정보는 행이 `aria-disabled="true"` 로 이미 노출**한다(실측). 잃는 정보가 없다.
 *
 * `aria-disabled` + 포커스 유지가 관행인 자리는 그 컨트롤이 **탭/roving 순서의 일원**이라
 * 사라지면 발견 자체가 불가능해지는 경우(툴바 버튼·메뉴 항목)다. 여기는 셋 다 해당하지 않는다.
 */
export const DisabledChevron: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Tree aria-label="비활성 all" selectionMode="single" disabledKeys={["docs"]}>
				<TreeItem id="docs" title="문서">
					<TreeItem id="spec" title="스펙.md" />
				</TreeItem>
			</Tree>
			<Tree aria-label="비활성 selection" selectionMode="single" disabledBehavior="selection" disabledKeys={["docs"]}>
				<TreeItem id="docs" title="문서">
					<TreeItem id="spec" title="스펙.md" />
				</TreeItem>
			</Tree>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const allTree = canvas.getByRole("treegrid", { name: "비활성 all" });
		const allRow = within(allTree).getByRole("row", { name: "문서" });
		const allChevron = within(allRow).getByRole("button");

		// 전제 — RAC 가 이 행을 비활성으로 판정했다(실측 대상).
		await expect(allRow).toHaveAttribute("data-disabled", "true");
		await expect(allChevron, "비활성 행의 chevron 이 비활성이 아닙니다.").toBeDisabled();
		await expect(getComputedStyle(allChevron).cursor, "비활성 chevron 이 pointer 커서를 냅니다.").toBe("default");

		// 부수 효과 — `tabindex` 가 사라진다(위 JSDoc 의 표). 의도된 결과이므로 값으로 못박는다.
		await expect(
			allChevron,
			"비활성 chevron 에 tabindex 가 남았습니다(부수 효과 표를 갱신하세요).",
		).not.toHaveAttribute("tabindex");
		allChevron.focus();
		await expect(document.activeElement, "비활성 chevron 이 프로그래밍 포커스를 받았습니다.").not.toBe(allChevron);

		// 잃은 것이 없다는 근거 — 상태는 **행**이 노출하고, 그 행 역시 포커스 순서에서 함께 빠진다.
		await expect(allRow, "비활성 행이 aria-disabled 를 노출하지 않습니다.").toHaveAttribute("aria-disabled", "true");
		await expect(allRow, "비활성 행에 tabindex 가 남았습니다(전제가 바뀌었습니다).").not.toHaveAttribute("tabindex");

		// disabledBehavior="selection" — 비활성은 선택에만 걸리고 펼침은 살아 있다.
		const selTree = canvas.getByRole("treegrid", { name: "비활성 selection" });
		const selRow = within(selTree).getByRole("row", { name: "문서" });
		const selChevron = within(selRow).getByRole("button");

		await expect(selRow, "selection 모드 행에 data-disabled 가 붙었습니다.").not.toHaveAttribute("data-disabled");
		await expect(selChevron, "selection 모드에서 chevron 이 잠겼습니다.").toBeEnabled();

		// 대조군 — 활성 chevron 은 `tabindex="-1"` 로 남아 프로그래밍 포커스를 받는다.
		// (위 부재 단언이 "원래 아무 chevron 에도 tabindex 가 없다"로 통과하지 않게 한다.)
		await expect(selChevron, "활성 chevron 의 tabindex 가 -1 이 아닙니다.").toHaveAttribute("tabindex", "-1");
		selChevron.focus();
		await expect(document.activeElement, "활성 chevron 이 프로그래밍 포커스를 못 받습니다.").toBe(selChevron);

		await userEvent.click(selChevron);
		await expect(selRow, "selection 모드에서 chevron 으로 펼치지 못했습니다.").toHaveAttribute("aria-expanded", "true");
	},
};

/**
 * 슬롯이 우리와 **같은 키**(`disabled`)를 보내는 가상의 업스트림.
 *
 * `ButtonProps` 에 `disabled` 가 없어(RAC 는 `isDisabled` 를 쓴다) 캐스트가 필요하다. 함께 넣는
 * `aria-controls` 는 **주입이 실제로 버튼까지 닿았는지**를 확인하는 접지용이다 — 이게 없으면
 * 프로바이더가 통째로 안 먹는 상태에서도 아래 가드가 통과한다.
 */
const CHEVRON_SLOT_OVERRIDE = {
	slots: { chevron: { disabled: false, "aria-controls": "chevron-slot-probe" } },
} as unknown as ComponentProps<typeof ButtonContext.Provider>["value"];

/**
 * 회귀 가드 — chevron 의 비활성은 **우리 계산값이 이긴다**(슬롯이 덮지 못한다).
 *
 * `TreeExpandButton` 은 슬롯 props 를 통째로 스프레드하면서 `disabled` 만 우리가 계산해 넣는다.
 * 그 둘의 **순서가 계약**이다 — 스프레드 뒤에 두면 우리가 이기고, 앞에 두면 슬롯이 이긴다.
 * 순서는 리팩터에서 조용히 뒤집히는 종류의 것이라(둘 다 "돌아가는" 코드로 보인다) 값으로 잠근다.
 *
 * **어느 쪽이 옳은가 — 우리가 이긴다.** 비활성 여부는 `TreeItemContent` 의 render prop 에서 오고,
 * 그 값은 RAC 가 `disabledBehavior` 까지 반영해 계산한 **행의 상태**다. 슬롯은 그 상태의 출처가
 * 아니다(오늘 RAC 1.19.0 은 이 키를 아예 보내지 않는다 — 실측 `useTreeItem.mjs:33-45`). 업스트림이
 * 나중에 같은 이름의 키를 보내기 시작해도 **행의 상태가 조용히 뒤집혀서는 안 된다.** 계약을 정말
 * 지켜야 하면 스프레드 **뒤에** 명시하는 것이 이 저장소 표준이다(`IconButton` 의 `aria-label`).
 *
 * **왜 실물 `Tree` 가 아니라 어댑터를 직접 렌더하는가**: 오늘 RAC 는 이 키를 보내지 않으므로
 * 실물 렌더로는 두 순서가 **관측상 동일**하다(그래서 지금까지 무가드였다). 슬롯을 직접 주입해야
 * 계약이 관측 가능해진다.
 */
export const ChevronDisabledPrecedence: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ButtonContext.Provider value={CHEVRON_SLOT_OVERRIDE}>
			<TreeExpandButton isExpanded={false} isDisabled />
		</ButtonContext.Provider>
	),

	play: async ({ canvasElement }) => {
		const button = within(canvasElement).getByRole("button");

		// ⓪ 접지 — 슬롯 주입이 실제로 버튼까지 닿았다. 스프레드가 통째로 끊기면 여기서 먼저 잡힌다.
		await expect(button, "슬롯 주입이 버튼에 닿지 않았습니다(스프레드가 끊겼습니다).").toHaveAttribute(
			"aria-controls",
			"chevron-slot-probe",
		);

		// ① 슬롯이 `disabled: false` 를 보내도 우리 계산값(비활성)이 이긴다.
		await expect(
			button,
			"슬롯의 disabled 가 우리 계산값을 덮었습니다(스프레드 앞뒤 순서를 확인하세요).",
		).toBeDisabled();
	},
};

/**
 * 회귀 가드 — 빈 상태.
 *
 * RAC 는 빈 상태도 `role="row"` 로 감싸 렌더한다(실측) — treegrid 구조를 유지하기 위함이다.
 * 그래서 "행이 0개"가 아니라 "우리 `TreeItem` 이 만든 행 크롬이 없다"로 잰다.
 */
export const EmptyState: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Tree aria-label="빈 트리" items={[] as FileNode[]} renderEmptyState={() => "항목이 없습니다"}>
				{(node: FileNode) => <TreeItem title={node.name} />}
			</Tree>
			<span data-testid="ref-caption" className="text-muted" />
		</>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const tree = canvas.getByRole("treegrid", { name: "빈 트리" });
		await expect(tree).toBeInTheDocument();
		await expect(canvas.getByText("항목이 없습니다")).toBeInTheDocument();

		// 빈 상태 행은 데이터 행이 아니다 — 우리 행 크롬(chevron 자리·아이콘 슬롯)이 없어야 한다
		await expect(tree.querySelector("[data-tree-icon]")).toBeNull();
		await expect(tree.querySelector("[data-tree-spacer]")).toBeNull();
		await expect(within(tree).queryByRole("button")).toBeNull();
		await expect(tree.querySelectorAll('[role="row"]')).toHaveLength(1);

		/*
		 * 빈 상태 **스타일**(`treeEmptyCva`)도 잠근다 — 위 단언은 "행 크롬이 없다"만 보므로 cva 를
		 * 통째로 비워도 통과했다. 중앙 정렬은 우리 것이다: RAC 가 씌운 `gridcell` 의 `text-align` 은
		 * `start` 로 실측됐으므로 상속으로 얻은 값이 아니다.
		 */
		const empty = canvas.getByText("항목이 없습니다");
		const s = getComputedStyle(empty);

		await expect(s.textAlign, "빈 상태가 중앙 정렬이 아닙니다.").toBe("center");
		await expect(s.paddingTop, "빈 상태 세로 패딩이 py-6(24px)이 아닙니다.").toBe("24px");
		await expect(s.paddingLeft, "빈 상태 가로 패딩이 12px 이 아닙니다.").toBe("12px");
		await expect(s.fontSize, "빈 상태 글자가 본문(14px)이 아닙니다.").toBe("14px");
		await expect(s.color, "빈 상태 색이 text-muted 이 아닙니다.").toBe(
			getComputedStyle(canvas.getByTestId("ref-caption")).color,
		);
	},
};

/**
 * 회귀 가드 — `Tree`/`TreeItem` 의 `className` 합성(`twMerge`).
 *
 * 계산값만 재면 `twMerge` 를 문자열 결합으로 바꿔도 CSS 소스 순서에 따라 통과할 수 있다. 그래서
 * **결과(computed) + 명시(충돌 클래스가 실제로 제거됐는가)** 두 조각으로 잰다. 리뷰가 "twMerge
 * 유실 가드가 Tree 엔 없다"로 이월한 자리다.
 *
 * 덮어쓰기(`w-full`→`w-1/2`, `pe-2`→`pe-8`)와 가산(`opacity-50`, `underline`)을 함께 본다 —
 * 컨테이너와 행은 합성 지점이 다르다(`Tree.tsx` 의 `twMerge(treeCva(), …)` vs `TreeItem.tsx` 의
 * render-prop 안 `twMerge(treeRowCva(), token.row, …)`).
 */
export const ClassNameComposition: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-[600px]">
			<Tree aria-label="합성" className="w-1/2 opacity-50" data-testid="tree-root">
				<TreeItem id="spec" title="스펙.md" className="pe-8 underline" />
			</Tree>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tree = canvas.getByTestId("tree-root");
		const row = canvas.getByRole("row", { name: "스펙.md" });

		// 컨테이너 — 덮어쓰기.
		await expect(tree.getBoundingClientRect().width, "className 의 w-1/2 가 반영되지 않았습니다.").toBe(300);

		// 컨테이너 — 가산.
		await expect(getComputedStyle(tree).opacity, "className 의 opacity-50 이 반영되지 않았습니다.").toBe("0.5");

		// 행 — 덮어쓰기.
		await expect(getComputedStyle(row).paddingInlineEnd, "행 className 의 pe-8 이 반영되지 않았습니다.").toBe("32px");

		// 행 — 가산.
		await expect(getComputedStyle(row).textDecorationLine, "행 className 의 underline 이 반영되지 않았습니다.").toBe(
			"underline",
		);
	},
};

/**
 * 회귀 가드 — rest passthrough.
 *
 * 3-A 가 "타입은 통과하고 런타임은 조용히 버린다"는 불일치를 다섯 컴포넌트에 남겼다.
 * 같은 결함을 여기서 반복하지 않는다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="rest" data-testid="tree-root" id="my-tree">
			<TreeItem id="spec" title="스펙.md" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tree = canvas.getByTestId("tree-root");

		await expect(tree).toHaveAttribute("id", "my-tree");
		await expect(tree).toHaveAttribute("role", "treegrid");
	},
};

/**
 * 회귀 가드 — 키보드 내비게이션.
 *
 * 전부 RAC 소유 동작이지만, 행 안에 chevron 버튼과 체크박스를 넣은 **우리 마크업**이 그
 * 동작을 깨뜨릴 수 있다. 특히 chevron 이 탭 순서를 훔치면 첫 `tab()` 이 행이 아니라 버튼에
 * 닿는다 — 그건 어댑터가 RAC 의 `excludeFromTabOrder` 를 유실했다는 뜻이다.
 */
export const KeyboardNavigation: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="키보드" selectionMode="single">
			<TreeItem id="docs" title="문서">
				<TreeItem id="spec" title="스펙.md" />
			</TreeItem>
			<TreeItem id="img" title="이미지" />
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.tab();

		const docs = canvas.getByRole("row", { name: "문서" });
		await expect(docs).toHaveAttribute("data-focus-visible", "true");

		// 오른쪽 화살표로 펼친다(마우스와 별개인 키보드 경로)
		await userEvent.keyboard("{ArrowRight}");
		await expect(docs).toHaveAttribute("aria-expanded", "true");
		await expect(canvas.getByRole("row", { name: "스펙.md" })).toBeInTheDocument();

		// chevron 은 탭 순서에서 빠져야 한다. RAC 가 `excludeFromTabOrder` 를 슬롯으로 주는데,
		// 어댑터가 그 props 를 유실하면 항목 수만큼 탭이 걸려 키보드 탐색이 망가진다.
		// (첫 `tab()` 단언만으로는 이걸 못 잡는다 — 컨테이너가 DOM 순서상 먼저라 그대로
		//  행에 닿기 때문이다. 변이 테스트로 확인한 사실이라 별도 단언을 둔다.)
		await expect(within(docs).getByRole("button", { name: /접기/ })).toHaveAttribute("tabindex", "-1");

		// 아래 화살표로 자식으로 이동
		await userEvent.keyboard("{ArrowDown}");
		await expect(canvas.getByRole("row", { name: "스펙.md" })).toHaveAttribute("data-focus-visible", "true");

		// 왼쪽 화살표로 부모로 복귀
		await userEvent.keyboard("{ArrowLeft}");
		await expect(docs).toHaveAttribute("data-focus-visible", "true");

		// 다시 왼쪽 — 접힌다
		await userEvent.keyboard("{ArrowLeft}");
		await expect(docs).toHaveAttribute("aria-expanded", "false");

		// End 로 마지막 행
		await userEvent.keyboard("{End}");
		await expect(canvas.getByRole("row", { name: "이미지" })).toHaveAttribute("data-focus-visible", "true");

		// Enter 로 선택
		await userEvent.keyboard("{Enter}");
		await expect(canvas.getByRole("row", { name: "이미지" })).toHaveAttribute("aria-selected", "true");
	},
};

/** 회귀 가드 — typeahead. `title` 이 ReactNode 여도 `textValue` 로 찾을 수 있다. */
export const Typeahead: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Tree aria-label="타이프어헤드" selectionMode="single">
			<TreeItem id="a" title="가나다" />
			<TreeItem
				id="b"
				title={
					<>
						<strong>라마바</strong>
					</>
				}
				textValue="라마바"
			/>
		</Tree>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.tab();
		await userEvent.keyboard("라");

		await expect(canvas.getByRole("row", { name: "라마바" })).toHaveAttribute("data-focus-visible", "true");
	},
};
