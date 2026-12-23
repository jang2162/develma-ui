import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes } from "react";
import { expect, within } from "storybook/test";

import { Grid } from "../../../primitives/layout/Grid.tsx";
import { LAYOUT_TAGS } from "../../../primitives/layout/layout.styles.ts";
import { normalizeBoxAlignment } from "../../test-utils/boxAlignment.ts";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

const meta: Meta<typeof Grid> = {
	component: Grid,

	tags: ["autodocs"],

	argTypes: {
		as: { control: "select", options: LAYOUT_TAGS },
		cols: { control: "select", options: [1, 2, 3, 4, 5, 6] },
		gap: { control: "select", options: ["none", "xs", "sm", "md", "lg", "xl"] },
		align: { control: "select", options: ["start", "center", "end", "stretch"] },
		justify: { control: "select", options: ["start", "center", "end", "stretch"] },
	},

	parameters: { controls: { include: ["as", "cols", "gap", "align", "justify"] } },
};

export default meta;

type Story = StoryObj<typeof Grid>;

const COLS = [1, 2, 3, 4, 5, 6] as const;

const GAP_KEYS = ["none", "xs", "sm", "md", "lg", "xl"] as const;

/** 간격 램프의 기대 px. `layout.styles.ts` 의 `GAP_CLASS` 와 독립적인 기대값 표다. */
const GAP_PX = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/**
 * `align` prop → `align-items` 계산값. Tailwind 의 `items-start`/`items-end` 는 **`flex-start`/
 * `flex-end`** 로 내려간다(실측) — prop 이름과 계산값이 1:1 이 아니라서 표가 필요하다.
 */
const ALIGN_ITEMS_COMPUTED = {
	start: "flex-start",
	center: "center",
	end: "flex-end",
	stretch: "stretch",
} as const;

/**
 * `justify` prop → **`justify-items`** 계산값. 같은 `start` 인데 `align-items` 와 달리
 * `flex-` 접두사가 붙지 않는다(실측) — 두 축의 표를 하나로 합칠 수 없는 이유다.
 */
const JUSTIFY_ITEMS_COMPUTED = {
	start: "start",
	center: "center",
	end: "end",
	stretch: "stretch",
} as const;

/**
 * 기하 가드용 고정 폭. 240 은 1~6 **전부로 나누어떨어지는 최소 폭**이라 트랙 폭이 소수점 없이
 * 떨어진다(240/5 = 48). 192 로 잡았더니 5열이 `38.3906px` 로 읽혀 절대 문자열 단언이 깨졌다.
 */
const GRID_WIDTH = 240;

/** 기하 가드용 고정 크기 자식. */
const Cell = ({ testId }: { testId?: string }) => <div data-testid={testId} className="bg-track size-8" />;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/** 참조 스와치용 미지 prop. 이 파일에서 유일해야 한다 — React 는 이름당 한 번만 경고한다. */
const LEAK_PROBE_NAME = "gridleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLDivElement>;

/**
 * variant prop 이 DOM 으로 새지 않는다.
 *
 * **이 스토리는 파일의 첫 export 여야 한다** — React 는 prop 이름당 경고를 한 번만 내므로,
 * 앞선 스토리가 같은 이름을 먼저 흘리면 예산이 소진돼 이 가드가 조용해진다.
 *
 * `cols` 는 **숫자 값**이라 React 가 속성으로 기록하고 경고는 내지 않는다 — 속성 팔이 잡는다.
 * 참조 스와치는 불리언 값이라 속성이 안 쓰이고 경고만 난다 — console 팔을 검증한다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Grid data-testid="grid" as="section" cols={3} gap="md" align="center" justify="start">
				<Cell />
			</Grid>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다.
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist.
		const attributeNames = canvas.getByTestId("grid").getAttributeNames();
		await expect(attributeNames).toHaveLength(2);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { cols: 3, gap: "md" },

	render: (args) => (
		<Grid {...args}>
			{["a", "b", "c", "d", "e", "f"].map((key) => (
				<div key={key} className="bg-track rounded px-3 py-2">
					{key}
				</div>
			))}
		</Grid>
	),
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Grid cols={3} gap="md">
			{["1", "2", "3", "4", "5"].map((key) => (
				<div key={key} className="bg-track rounded px-3 py-2">
					{key}
				</div>
			))}
		</Grid>
	),
};

/**
 * `cols` 램프 1~6. **트랙 폭 절대치 + 실기하** 두 조각이다.
 *
 * 참조 스와치(`plain`)가 필요한 이유 — `display:grid` 를 지우는 변이는 트랙 단언만으로는
 * 무증상 통과할 수 있다. 맨 `<div>` 는 `display:block`·`gridTemplateColumns: none` 이라는 것을
 * 먼저 단언해 "우리가 읽는 프로퍼티가 차이를 드러낸다"를 보증한다.
 *
 * 실기하 조각(`cols=3` 에서 4번째 자식이 두 번째 줄로 내려간다)이 필요한 이유는 `Stack` 의
 * `gap` 과 같다 — 프로퍼티 값이 남아 있는 것과 실제로 그렇게 배치되는 것은 다르다.
 */
export const ColsRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{COLS.map((cols) => (
				<Grid key={cols} data-testid={`cols-${cols}`} cols={cols} gap="none" style={{ width: GRID_WIDTH }}>
					<Cell />
				</Grid>
			))}

			{/* 클래스 없는 div — 측정 수단 검증용 */}
			<div data-testid="plain" style={{ width: GRID_WIDTH }}>
				<Cell />
			</div>

			{/* 실기하 — 3열에 4개를 넣으면 4번째가 두 번째 줄이다 */}
			<Grid data-testid="flow" cols={3} gap="none" style={{ width: GRID_WIDTH }}>
				<Cell testId="flow-0" />
				<Cell testId="flow-1" />
				<Cell testId="flow-2" />
				<Cell testId="flow-3" />
			</Grid>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단이 차이를 드러낸다.
		const plain = getComputedStyle(canvas.getByTestId("plain"));
		await expect(plain.display, "맨 div 가 block 이 아닙니다.").toBe("block");
		await expect(plain.gridTemplateColumns, "맨 div 가 트랙을 갖습니다.").toBe("none");

		// ② 트랙 폭 절대치. GRID_WIDTH 를 n 등분한다.
		for (const cols of COLS) {
			const style = getComputedStyle(canvas.getByTestId(`cols-${cols}`));
			const expected = Array.from({ length: cols }, () => `${GRID_WIDTH / cols}px`).join(" ");

			await expect(style.display, `cols=${cols} 가 grid 가 아닙니다.`).toBe("grid");
			await expect(style.gridTemplateColumns, `cols=${cols} 의 트랙이 다릅니다.`).toBe(expected);
		}

		// ③ 실기하 — 4번째 자식이 정확히 한 줄(32px) 아래에 온다.
		const first = canvas.getByTestId("flow-0").getBoundingClientRect();
		const third = canvas.getByTestId("flow-2").getBoundingClientRect();
		const fourth = canvas.getByTestId("flow-3").getBoundingClientRect();

		await expect(third.top - first.top, "3번째 자식이 첫 줄에 없습니다.").toBeCloseTo(0, 1);
		await expect(fourth.top - first.top, "4번째 자식이 두 번째 줄에 없습니다.").toBeCloseTo(32, 1);
		await expect(fourth.left - first.left, "4번째 자식이 첫 열로 돌아오지 않았습니다.").toBeCloseTo(0, 1);
	},
};

/**
 * `gap` 램프 6값. 계산값 절대치 + 자식 사이 **실거리** 두 조각이다.
 *
 * `gap` 의 계산값은 `display` 와 무관하게 남는다(`display:block` 인 요소도 `gap-4` 가 붙어
 * 있으면 `"16px"` 로 읽힌다). 실거리는 grid 로 배치돼야만 나온다.
 */
export const GapRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{GAP_KEYS.map((gap) => (
				<Grid key={gap} data-testid={`gap-${gap}`} cols={2} gap={gap} style={{ width: GRID_WIDTH }}>
					<Cell testId={`gap-${gap}-a`} />
					<Cell testId={`gap-${gap}-b`} />
				</Grid>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const gap of GAP_KEYS) {
			const expected = GAP_PX[gap];
			const style = getComputedStyle(canvas.getByTestId(`gap-${gap}`));

			await expect(style.columnGap, `gap="${gap}" 계산값이 다릅니다.`).toBe(`${expected}px`);
			await expect(style.rowGap, `gap="${gap}" 의 rowGap 이 다릅니다.`).toBe(`${expected}px`);

			// 두 열의 트랙 시작 사이 거리 = 트랙 폭 + gap. 트랙 폭은 (GRID_WIDTH - gap) / 2 다.
			const a = canvas.getByTestId(`gap-${gap}-a`).getBoundingClientRect();
			const b = canvas.getByTestId(`gap-${gap}-b`).getBoundingClientRect();
			await expect(b.left - a.left, `gap="${gap}" 실기하가 다릅니다.`).toBeCloseTo((GRID_WIDTH + expected) / 2, 1);
		}
	},
};

/**
 * `align`(align-items) 4값 · `justify`(**justify-items**) 4값.
 *
 * **`justify` 가 `Stack` 과 다른 프로퍼티를 가리키는 것은 의도다.** 그리드에서
 * `justify-content` 는 트랙이 컨테이너를 다 채우지 않을 때만 보이는 드문 축이고, 실제로 쓰는
 * 축은 셀 안 정렬(`justify-items`)이다. 그래서 `justifyItems` 를 잰다 — `justifyContent` 를
 * 재면 오매핑 변이를 못 잡는다.
 */
export const AlignJustifyRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{(Object.keys(ALIGN_ITEMS_COMPUTED) as (keyof typeof ALIGN_ITEMS_COMPUTED)[]).map((value) => (
				<div key={value}>
					<Grid data-testid={`align-${value}`} cols={1} gap="none" align={value}>
						<Cell />
					</Grid>

					<Grid data-testid={`justify-${value}`} cols={1} gap="none" justify={value}>
						<Cell />
					</Grid>
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const [value, expected] of Object.entries(ALIGN_ITEMS_COMPUTED)) {
			await expect(
				normalizeBoxAlignment(getComputedStyle(canvas.getByTestId(`align-${value}`)).alignItems),
				`align="${value}" 가 다릅니다.`,
			).toBe(expected);
		}

		for (const [value, expected] of Object.entries(JUSTIFY_ITEMS_COMPUTED)) {
			await expect(
				getComputedStyle(canvas.getByTestId(`justify-${value}`)).justifyItems,
				`justify="${value}" 가 justify-items 로 내려가지 않았습니다.`,
			).toBe(expected);
		}
	},
};

/**
 * **`Grid` 는 표현력을 빼앗지 않는다.** 이것이 이 컴포넌트의 존재 이유다.
 *
 * 전에는 `<Grid cols={2}>` 가 `className="grid grid-cols-2"` 대비 `md:grid-cols-3`·
 * 임의 트랙을 잃는다는 이유로 미도입을 결론냈다. `twMerge(ours, className)` 아래에서는 사실이
 * 아니라는 것을 두 조각으로 잠근다.
 *
 * - **임의 트랙** — 충돌이므로 호출자가 이긴다.
 * - **변형 접두사** — 충돌이 아니므로 둘 다 살아남고, 조건이 맞으면 호출자 것이 적용된다.
 *   `md:` 대신 **항상 참인** `min-[1px]:` 을 쓴다. 뷰포트 폭에 의존하는 단언은 환경이 결과를
 *   만들어 가드가 조용히 뒤집힌다.
 */
export const ClassNameExpressiveness: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Grid data-testid="arbitrary" cols={2} gap="none" className="grid-cols-[8rem_1fr]" style={{ width: GRID_WIDTH }}>
				<Cell testId="arbitrary-a" />
				<Cell testId="arbitrary-b" />
			</Grid>

			<Grid data-testid="variant" cols={2} gap="none" className="min-[1px]:grid-cols-3" style={{ width: GRID_WIDTH }}>
				<Cell />
			</Grid>

			<Grid data-testid="additive" cols={2} gap="none" className="outline-2" style={{ width: GRID_WIDTH }}>
				<Cell />
			</Grid>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 임의 트랙 — 호출자가 이긴다. 첫 열이 8rem(128px) 이라 두 번째 셀이 128px 에서 시작한다.
		await expect(getComputedStyle(canvas.getByTestId("arbitrary")).gridTemplateColumns).toBe("128px 112px");

		const a = canvas.getByTestId("arbitrary-a").getBoundingClientRect();
		const b = canvas.getByTestId("arbitrary-b").getBoundingClientRect();
		await expect(b.left - a.left, "임의 트랙이 실제 배치에 반영되지 않았습니다.").toBeCloseTo(128, 1);

		// ② 변형 접두사 — 충돌이 아니라 둘 다 살아남고, 조건이 참이라 호출자 것이 적용된다.
		const variant = canvas.getByTestId("variant");
		await expect(variant).toHaveClass("ui:grid-cols-2");
		await expect(variant).toHaveClass("min-[1px]:grid-cols-3");
		await expect(getComputedStyle(variant).gridTemplateColumns).toBe("80px 80px 80px");

		// ③ 비충돌 클래스가 얹혀도 우리 것은 살아남는다.
		const additive = getComputedStyle(canvas.getByTestId("additive"));
		await expect(additive.outlineWidth).toBe("2px");
		await expect(additive.gridTemplateColumns).toBe("120px 120px");
	},
};

/** 다형 `as` — 유니온 10태그가 실제로 요소를 바꾼다. 기본은 `<div>`. */
export const PolymorphicTag: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Grid data-testid="default" />

			{LAYOUT_TAGS.map((tag) => (
				<Grid key={tag} as={tag} data-testid={`as-${tag}`} />
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByTestId("default").tagName, "as 를 안 주면 div 여야 합니다.").toBe("DIV");

		for (const tag of LAYOUT_TAGS) {
			await expect(canvas.getByTestId(`as-${tag}`).tagName, `as="${tag}" 가 반영되지 않았습니다.`).toBe(
				tag.toUpperCase(),
			);
		}
	},
};

/**
 * 기본값 렌더(`<Grid>` 무 prop)가 `cols=1`·`gap="md"` 인지.
 *
 * 다른 램프 가드는 전부 **명시 값**을 넘겨 대조하므로 기본값이 바뀌어도 전부 통과한다.
 */
export const DefaultVariants: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Grid data-testid="bare" style={{ width: GRID_WIDTH }}>
			<Cell />
		</Grid>
	),

	play: async ({ canvasElement }) => {
		const bare = getComputedStyle(within(canvasElement).getByTestId("bare"));

		await expect(bare.display).toBe("grid");
		await expect(bare.gridTemplateColumns, "기본 cols 가 1 이 아닙니다.").toBe(`${GRID_WIDTH}px`);
		await expect(bare.rowGap, "기본 gap 이 md(16px) 가 아닙니다.").toBe("16px");
	},
};

/** `minColWidth` 는 놓인 자리에 들어가는 만큼 칸을 놓고, 최소 폭보다 좁은 자리에서도 넘치지 않는다. */
export const MinColWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			{[180, 420, 900].map((width) => (
				<div key={width} style={{ width }}>
					<Grid data-testid={`w${width}`} minColWidth="sm" cols={3}>
						<Cell />
						<Cell />
					</Grid>
					<Grid data-testid={`w${width}-md`} minColWidth="md" />
					<Grid data-testid={`w${width}-lg`} minColWidth="lg" />
				</div>
			))}
		</>
	),

	play: async ({ canvasElement }) => {
		const columns = (id: number | string) => {
			const grid = within(canvasElement).getByTestId(`w${id}`);
			return getComputedStyle(grid).gridTemplateColumns.split(" ").map(Number.parseFloat);
		};
		await expect(columns(180)).toEqual([180]);
		await expect(columns(420)).toEqual([202, 202]);
		await expect(columns(900)).toEqual([213, 213, 213, 213]);
		await expect(columns("900-md")).toHaveLength(3);
		await expect(columns("900-lg")).toHaveLength(2);
		await expect(columns("180-lg")).toEqual([180]);
	},
};

/** 레이아웃은 시맨틱을 소유하지 않는다. 호출자가 준 `role`/`aria-*` 는 막지 않는다. */
export const NoImplicitSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Grid data-testid="plain" />

			<Grid data-testid="caller-role" role="list" aria-label="카드 목록" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = canvas.getByTestId("plain");
		await expect(plain.getAttribute("role")).toBeNull();
		await expect(plain.getAttribute("aria-label")).toBeNull();

		const withRole = canvas.getByTestId("caller-role");
		await expect(withRole.getAttribute("role")).toBe("list");
		await expect(withRole.getAttribute("aria-label")).toBe("카드 목록");
	},
};
