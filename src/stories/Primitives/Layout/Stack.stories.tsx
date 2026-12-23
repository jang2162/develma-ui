import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes, ReactNode } from "react";
import { expect, within } from "storybook/test";

import { LAYOUT_TAGS } from "../../../primitives/layout/layout.styles.ts";
import { Stack } from "../../../primitives/Stack.tsx";
import { normalizeBoxAlignment } from "../../test-utils/boxAlignment.ts";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

const meta: Meta<typeof Stack> = {
	component: Stack,

	tags: ["autodocs"],

	argTypes: {
		as: { control: "select", options: LAYOUT_TAGS },
		direction: { control: "select", options: ["column", "row"] },
		gap: { control: "select", options: ["none", "xs", "sm", "md", "lg", "xl"] },
		align: { control: "select", options: ["start", "center", "end", "stretch"] },
		justify: { control: "select", options: ["start", "center", "end", "between", "around"] },
		wrap: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Stack>;

const DemoBox = ({ children }: { children: ReactNode }) => <div className="bg-track rounded px-3 py-2">{children}</div>;

/**
 * 간격 램프의 기대 px. `stackCva` 의 `gap` variant 와 짝이다
 * (none→gap-0, xs→gap-1, sm→gap-2, md→gap-4, lg→gap-6, xl→gap-8).
 * 값을 바꾸려면 이 표와 cva 를 함께 고쳐야 한다 — 그게 이 표의 목적이다.
 */
const GAP_PX = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

const GAP_KEYS = ["none", "xs", "sm", "md", "lg", "xl"] as const;

/**
 * `align`/`justify` prop → 계산값. Tailwind 유틸리티가 `flex-start`/`flex-end` 로 내려가므로
 * prop 이름과 계산값이 1:1 이 아니다 — 그래서 표가 필요하다.
 *
 * 두 프로퍼티 모두 **초깃값이 `normal`** 이라, 값을 지우는 변이도 계산값 단언에 잡힌다.
 */
const ALIGN_COMPUTED = {
	start: "flex-start",
	center: "center",
	end: "flex-end",
	stretch: "stretch",
} as const;

const JUSTIFY_COMPUTED = {
	start: "flex-start",
	center: "center",
	end: "flex-end",
	between: "space-between",
	around: "space-around",
} as const;

/**
 * 기하 가드용 고정 크기 자식. `shrink-0` 이 없으면 nowrap 에서 자식이 줄어들어
 * 높이·간격 계산이 컨테이너 폭에 의존하게 된다.
 */
const Cell = ({ testId }: { testId?: string }) => <div data-testid={testId} className="bg-track size-8 shrink-0" />;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/**
 * `NoDomPropLeak` 의 **참조 스와치**용 미지 prop. 우리 컴포넌트가 아니라 맨 `<div>` 에
 * 일부러 흘려, 싱크와 regex 가 실제로 살아 있는지 먼저 단언한다.
 *
 * 이름은 이 파일에서 **유일**해야 한다 — React 는 prop 이름당 경고를 한 번만 낸다.
 */
const LEAK_PROBE_NAME = "stackleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLDivElement>;

/**
 * variant prop 이 DOM 으로 새지 않는다.
 *
 * **이 스토리는 파일의 첫 export 여야 한다.** React 는 같은 prop 이름의 경고를 프로세스당
 * 한 번만 낸다(`test-utils/consoleErrors.ts` 의 "한계"). 앞선 스토리가 같은 이름의 prop 을
 * 먼저 흘리면 예산이 소진돼 이 가드가 조용해진다 — 실제로 그랬다. 이 스토리가 파일
 * **마지막**이던 동안 `wrap` 누출 변이는 8번째 `WrapToggle` 에서 예산을 먼저 써 버려
 * 여기서 **거짓 초록**이 났다(격리 실행하면 잡혔다).
 *
 * **React 19.2.8 실측**(이 워크트리 · chromium — 미지 prop 8종을 맨 `<div>` 에 직접 흘려
 * `getAttributeNames()` 와 `console.error` 싱크를 동시에 찍었다):
 *
 * | 넘긴 prop            | DOM 속성                  | `console.error`                                 |
 * | -------------------- | ------------------------- | ----------------------------------------------- |
 * | 소문자 + 문자열/숫자 | **쓴다**(이름 그대로)     | 없음                                            |
 * | camelCase + 문자열   | **쓴다** — 소문자화해서   | `React does not recognize the ... prop`         |
 * | camelCase + 불리언   | 안 쓴다                   | `React does not recognize the ... prop`         |
 * | 소문자 + 불리언      | 안 쓴다                   | ``Received `true` for a non-boolean attribute`` |
 * | 값이 `undefined`     | 안 쓴다                   | 없음                                            |
 *
 * 세 갈래가 아니라 **직교하는 두 축**이다. **값의 타입**이 속성 기록 여부를 정하고
 * (string·number 는 쓰고 boolean 은 안 쓴다), **이름의 casing** 은 경고 *문구*만 바꾼다.
 * 결정적으로 **버려지는 모든 경우에 경고가 난다** — `console.error` 캡처는 "미래 보험"이
 * 아니라 불리언 variant(`wrap`)를 잡는 **유일한 수단**이다.
 *
 * 그래서 조각이 둘이다.
 *
 * - **속성 allowlist** — 문자열·숫자 값 prop 의 누출(`as`·`direction`·`gap`·`align`·`justify`).
 * - **`domPropWarnings`** — camelCase 갈래와 불리언 갈래(`wrap`) 둘 다.
 *
 * 전에는 불리언 갈래를 보는 지역 필터(`nonBooleanAttributeWarnings`)가 여기 있었다.
 * 공용 필터가 `for a non-boolean attribute` 를 포함하도록 넓어졌으므로(`consoleErrors.ts` 의
 * `DOM_PROP_WARNING_PATTERNS`) 예고대로 지웠다. 재현으로 확인했다 — 이 파일의 참조 스와치는
 * 불리언 미지 prop 이고 `domPropWarnings` 가 그것을 1건으로 잡는다(①).
 *
 * 참조 스와치를 함께 두는 이유는 `DisplayIsFlex` 와 같다 — 싱크와 regex 가 실제로 살아 있는지
 * 먼저 단언하지 않으면 아무것도 못 읽는 상태에서도 통과한다. 스와치가 일부러 낸 경고는
 * 이름으로 걸러 내므로, 공용 regex 가 나중에 넓어져도 이 스토리는 깨지지 않는다.
 *
 * `tags: ["!autodocs"]` — 순수 가드라 문서 페이지에서 뺀다. autodocs 의 primary 스토리는
 * **첫 export** 로 정해지므로(`usePrimaryStory`), 이게 없으면 `Playground` 대신 이 스토리가
 * 문서 대표가 된다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			{/* 측정 수단 검증용 — 우리 컴포넌트가 아니다. 일부러 불리언 미지 prop 을 흘린다. */}
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Stack data-testid="stack" as="section" direction="row" gap="md" align="center" justify="between" wrap>
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다 — 일부러 흘린 불리언 미지 prop 이 싱크와 regex 를 모두 통과한다.
		//    (스와치도 속성으로는 안 쓰인다 — 그래서 속성 전수만으로는 이 갈래를 못 잡는다.)
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist. 길이 + 각 이름으로 고정한다(React 의 속성 출력 순서에 기대지 않는다).
		const attributeNames = canvas.getByTestId("stack").getAttributeNames();
		await expect(attributeNames).toHaveLength(2);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0 — camelCase 갈래와 불리언 갈래(`wrap`) 둘 다 이 한 줄이 본다.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { direction: "row", gap: "md", align: "center" },

	render: (args) => (
		<Stack data-testid="stack-row" {...args}>
			<DemoBox>1</DemoBox>
			<DemoBox>2</DemoBox>
			<DemoBox>3</DemoBox>
		</Stack>
	),

	// 이 세 단언은 **가드가 아니라 데모의 sanity check** 다. `flex-direction` 초깃값이 `row` 고
	// `gap` 의 계산값은 `display` 와 무관하게 남아서, 셋 다 통과하는 채로 Stack 이 flex 이길
	// 그만둘 수 있다(실측). 실제 계약은 아래 `DisplayIsFlex` 이하 가드 10종이 잠근다.
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const stack = canvas.getByTestId("stack-row");
		await expect(getComputedStyle(stack).flexDirection).toBe("row");
		await expect(getComputedStyle(stack).gap).toBe("16px");
		await expect(getComputedStyle(stack).alignItems).toBe("center");
	},
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Stack gap="lg">
			<Stack direction="row" gap="sm">
				<DemoBox>a</DemoBox>
				<DemoBox>b</DemoBox>
			</Stack>
			<Stack direction="row" gap="md" justify="between">
				<DemoBox>left</DemoBox>
				<DemoBox>right</DemoBox>
			</Stack>
		</Stack>
	),
};

/**
 * `Stack` 의 가장 근본 계약 — **flex 컨테이너다.**
 *
 * 이 가드가 없으면 `stackCva.base` 의 `flex` 를 통째로 지워도 전 테스트가 통과한다(실측).
 * `flex-direction` 의 초깃값이 `row` 고, `gap` 의 **계산값은 `display` 와 무관하게 남기** 때문에
 * 위 `Playground` 의 세 단언(flexDirection·gap·alignItems)이 전부 `display` 를 못 본다.
 *
 * 참조 스와치(`plain`)를 함께 두는 이유 — "우리가 읽는 프로퍼티가 실제로 차이를 드러내는지"를
 * 먼저 단언하지 않으면, 가드가 아무것도 못 읽는 상태에서도 통과할 수 있다.
 */
export const DisplayIsFlex: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="stack" gap="none">
				<Cell />
			</Stack>

			{/* Stack 클래스가 없는 같은 형태의 div — 측정 수단 검증용 */}
			<div data-testid="plain">
				<Cell />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단이 차이를 드러낸다 — 우리 클래스가 없으면 block 이다.
		await expect(getComputedStyle(canvas.getByTestId("plain")).display).toBe("block");

		// ② 우리는 flex 를 방출한다.
		await expect(getComputedStyle(canvas.getByTestId("stack")).display).toBe("flex");
	},
};

/**
 * `direction` 두 값. **계산값 + 방출 클래스 두 조각**으로 잠근다.
 *
 * `flex-direction` 의 초깃값이 `row` 라, `row: "flex-row"` 를 `""` 로 지우는 변이는
 * 계산값 단언만으로는 무증상 통과한다. 반대로 `row: "flex-col"` 같은 오매핑은 클래스 단언만으로는
 * 잡히지만 실제 렌더를 안 본다. 둘 다 필요하다.
 */
export const DirectionRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="column" direction="column" gap="none">
				<Cell />
				<Cell />
			</Stack>

			<Stack data-testid="row" direction="row" gap="none">
				<Cell />
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const column = canvas.getByTestId("column");
		const row = canvas.getByTestId("row");

		await expect(getComputedStyle(column).flexDirection).toBe("column");
		await expect(getComputedStyle(row).flexDirection).toBe("row");

		await expect(column).toHaveClass("ui:flex-col");
		await expect(row).toHaveClass("ui:flex-row");
	},
};

/**
 * `gap` 램프 6값 전부. `Playground` 는 `md` 하나만 잰다.
 *
 * 계산값과 **실기하** 두 조각인 이유 — `gap` 의 계산값은 `display` 와 무관하게 남는다
 * (`display:block` 인 요소도 `gap-4` 가 붙어 있으면 `"16px"` 로 읽힌다). 자식 사이의 실제 거리는
 * flex 로 배치돼야만 나온다.
 */
export const GapRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{GAP_KEYS.map((gap) => (
				<Stack key={gap} data-testid={`gap-${gap}`} direction="row" gap={gap}>
					<Cell testId={`gap-${gap}-a`} />
					<Cell testId={`gap-${gap}-b`} />
				</Stack>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const gap of GAP_KEYS) {
			const expected = GAP_PX[gap];

			await expect(getComputedStyle(canvas.getByTestId(`gap-${gap}`)).columnGap).toBe(`${expected}px`);

			const a = canvas.getByTestId(`gap-${gap}-a`).getBoundingClientRect();
			const b = canvas.getByTestId(`gap-${gap}-b`).getBoundingClientRect();
			await expect(b.left - a.right).toBeCloseTo(expected, 1);
		}
	},
};

/** `align` 4값. 초깃값 `normal` 과 전부 달라 계산값 단언만으로 이빨이 선다. */
export const AlignRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{(Object.keys(ALIGN_COMPUTED) as (keyof typeof ALIGN_COMPUTED)[]).map((align) => (
				<Stack key={align} data-testid={`align-${align}`} direction="row" gap="none" align={align}>
					<Cell />
				</Stack>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const [align, expected] of Object.entries(ALIGN_COMPUTED)) {
			await expect(normalizeBoxAlignment(getComputedStyle(canvas.getByTestId(`align-${align}`)).alignItems)).toBe(
				expected,
			);
		}
	},
};

/**
 * `justify` 5값. 이 축은 이 가드 이전까지 **완전 무가드**였다 —
 * `between: "justify-between"` 을 `"justify-start"` 로 바꿔도 594개가 전부 통과했다(실측).
 */
export const JustifyRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{(Object.keys(JUSTIFY_COMPUTED) as (keyof typeof JUSTIFY_COMPUTED)[]).map((justify) => (
				<Stack key={justify} data-testid={`justify-${justify}`} direction="row" gap="none" justify={justify}>
					<Cell />
				</Stack>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const [justify, expected] of Object.entries(JUSTIFY_COMPUTED)) {
			await expect(
				normalizeBoxAlignment(getComputedStyle(canvas.getByTestId(`justify-${justify}`)).justifyContent),
			).toBe(expected);
		}
	},
};

/**
 * `wrap` 토글. **절대 높이**로 잰다.
 *
 * `flex-wrap` 의 초깃값이 `nowrap` 이라 계산값 단언은 `wrap={false}` 쪽에서 이빨이 없다
 * (`wrap.true` 를 `""` 로 지우는 변이가 594개를 전부 통과했다 — 실측). 폭 80px 안에 32px 자식 셋을
 * 넣으면 줄바꿈 여부가 컨테이너 높이 32/64px 로 갈린다 — 상대 비교가 아니라 절대값이다.
 */
export const WrapToggle: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="wrapped" direction="row" gap="none" wrap className="w-20">
				<Cell />
				<Cell />
				<Cell />
			</Stack>

			<Stack data-testid="nowrapped" direction="row" gap="none" className="w-20">
				<Cell />
				<Cell />
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const wrapped = canvas.getByTestId("wrapped");
		await expect(getComputedStyle(wrapped).flexWrap).toBe("wrap");
		await expect(wrapped.getBoundingClientRect().height).toBeCloseTo(64, 1);

		const nowrapped = canvas.getByTestId("nowrapped");
		await expect(getComputedStyle(nowrapped).flexWrap).toBe("nowrap");
		await expect(nowrapped.getBoundingClientRect().height).toBeCloseTo(32, 1);
	},
};

/**
 * `className` 계약 — **호출자가 우리를 이긴다.**
 *
 * `twMerge(ourClasses, className)` 의 인자 순서를 뒤집는 변이는 이 가드 이전에는 무증상이었다(실측).
 * 두 조각이다 — ① 충돌하는 클래스는 호출자가 이기고 ② 충돌하지 않는 우리 클래스는 살아남는다.
 * ②가 없으면 "우리 클래스를 전부 버린다"는 반대 방향 회귀를 못 잡는다.
 */
export const ClassNameOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="override" direction="column" gap="md" className="flex-row gap-8">
				<Cell />
				<Cell />
			</Stack>

			<Stack data-testid="additive" gap="md" className="rounded-lg">
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 충돌 — 호출자의 gap-8·flex-row 가 우리 gap-4·flex-col 을 이긴다.
		const override = canvas.getByTestId("override");
		await expect(getComputedStyle(override).columnGap).toBe("32px");
		await expect(getComputedStyle(override).flexDirection).toBe("row");

		// ② 비충돌 — 호출자 클래스가 얹혀도 우리 base·gap 은 살아남는다.
		const additive = canvas.getByTestId("additive");
		await expect(getComputedStyle(additive).borderTopLeftRadius).toBe("8px");
		await expect(getComputedStyle(additive).display).toBe("flex");
		await expect(getComputedStyle(additive).rowGap).toBe("16px");
	},
};

/**
 * 기본값 렌더(`<Stack>` 무 prop)가 `column`·`gap="md"` 인지.
 *
 * 다른 램프 가드는 전부 **명시 값**을 넘겨 대조하므로 기본값이 바뀌어도 전부 통과한다
 * .
 */
export const DefaultVariants: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="bare">
				<Cell />
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const bare = within(canvasElement).getByTestId("bare");

		await expect(getComputedStyle(bare).flexDirection).toBe("column");
		await expect(getComputedStyle(bare).rowGap).toBe("16px");

		// 초깃값 함정 — direction 기본값은 클래스 방출로도 확인한다.
		await expect(bare).toHaveClass("ui:flex-col");
	},
};

/**
 * 레이아웃은 **시맨틱을 소유하지 않는다.**
 *
 * `Divider` 가 `role="separator"` 를 방출하는 것과 대비된다 — 그쪽은 의미가 있는 요소다.
 * `Stack` 이 임의로 `role` 을 붙이면 접근성 트리에 없는 그룹이 생긴다. 동시에 호출자가 준
 * `role`/`aria-*` 는 **막지 않아야** 한다(`{...rest}` 통과).
 */
export const NoImplicitSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="plain-layout">
				<Cell />
			</Stack>

			<Stack data-testid="caller-role" role="group" aria-label="도구 모음">
				<Cell />
			</Stack>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = canvas.getByTestId("plain-layout");
		await expect(plain.tagName).toBe("DIV");
		await expect(plain.getAttribute("role")).toBeNull();
		await expect(plain.getAttribute("aria-label")).toBeNull();

		// 호출자 시맨틱은 통과한다.
		const withRole = canvas.getByTestId("caller-role");
		await expect(withRole.getAttribute("role")).toBe("group");
		await expect(withRole.getAttribute("aria-label")).toBe("도구 모음");
	},
};

/**
 * 다형 `as` — 유니온 10태그가 실제로 요소를 바꾼다.
 *
 * **기본이 `<div>` 라는 것도 함께 잰다.** `as` 배선을 통째로 지우는 변이는 기본값만 재는
 * 가드로는 무증상 통과한다(기본이 이미 `div` 이므로). 위 `NoImplicitSemantics` 가 기본 태그를
 * 재고 있어 그 함정이 실재한다.
 *
 * `as` 가 DOM 속성으로 새지 않는지는 `NoDomPropLeak` 이 잡는다 — 소문자 문자열 값이라 React 가
 * 속성으로 **기록**해서 경고 없이 조용히 샌다.
 *
 * **`role` 은 여전히 방출하지 않는다.** `as="ul"` 은 태그만 바꾸고 시맨틱 계약(자식이 `<li>` 여야
 * 한다 등)을 우리가 보증하지 않는다 — 그 보증이 필요하면 `List` 를 쓴다.
 */
export const PolymorphicTag: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Stack data-testid="default">
				<Cell />
			</Stack>

			{LAYOUT_TAGS.map((tag) => (
				<Stack key={tag} as={tag} data-testid={`as-${tag}`}>
					<Cell />
				</Stack>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByTestId("default").tagName, "as 를 안 주면 div 여야 합니다.").toBe("DIV");

		for (const tag of LAYOUT_TAGS) {
			const element = canvas.getByTestId(`as-${tag}`);

			await expect(element.tagName, `as="${tag}" 가 반영되지 않았습니다.`).toBe(tag.toUpperCase());

			// 태그가 바뀌어도 우리 레이아웃 계약은 유지된다.
			await expect(getComputedStyle(element).display, `as="${tag}" 가 flex 를 잃었습니다.`).toBe("flex");
			await expect(element.getAttribute("role"), `as="${tag}" 가 role 을 방출합니다.`).toBeNull();
		}
	},
};
