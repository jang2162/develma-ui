import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes } from "react";
import { expect, within } from "storybook/test";

import { Box } from "../../../primitives/layout/Box.tsx";
import { LAYOUT_TAGS } from "../../../primitives/layout/layout.styles.ts";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { plainValue } from "../../test-utils/engine.ts";

const meta: Meta<typeof Box> = {
	component: Box,

	tags: ["autodocs"],

	argTypes: {
		as: { control: "select", options: LAYOUT_TAGS },
		padding: { control: "select", options: ["none", "xs", "sm", "md", "lg", "xl"] },
		radius: { control: "select", options: ["none", "sm", "md", "lg", "full"] },
	},

	parameters: { controls: { include: ["as", "padding", "radius"] } },
};

export default meta;

type Story = StoryObj<typeof Box>;

/** 간격 램프의 기대 px. `layout.styles.ts` 의 `PADDING_CLASS` 와 독립적인 기대값 표다. */
const PADDING_PX = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

const PADDING_KEYS = ["none", "xs", "sm", "md", "lg", "xl"] as const;

/**
 * `radius` 램프의 기대값. Tailwind v4 기본 `--radius-*` 를 그대로 소비하므로
 * 이 표는 **그 값이 우리 API 에 어떻게 대응되는지**를 고정한다.
 * `full` 의 계산값은 이 환경에서 직접 재서 적었다(아래 `RadiusRamp` 참조).
 */
const RADIUS_KEYS = ["none", "sm", "md", "lg", "full"] as const;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/**
 * 참조 스와치용 미지 prop. 우리 컴포넌트가 아니라 맨 `<div>` 에 일부러 흘려,
 * 싱크와 필터가 실제로 살아 있는지 먼저 단언한다.
 *
 * 이름은 이 파일에서 **유일**해야 한다 — React 는 prop 이름당 경고를 한 번만 낸다.
 * 불리언 값을 쓰는 이유: 불리언 미지 prop 은 DOM 속성이 아예 안 쓰이므로 **속성 전수로는
 * 원리적으로 못 잡고** console 팔만 잡는다. 즉 이 스와치는 console 팔을 검증한다.
 */
const LEAK_PROBE_NAME = "boxleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLDivElement>;

/**
 * variant prop 이 DOM 으로 새지 않는다.
 *
 * **이 스토리는 파일의 첫 export 여야 한다.** React 는 같은 prop 이름의 경고를 프로세스당 한 번만
 * 낸다(`test-utils/consoleErrors.ts` 의 "경고 예산"). 앞선 스토리가 같은 이름의 prop 을 먼저
 * 흘리면 예산이 소진돼 이 가드가 조용해진다 — `Stack` 에서 실제로 그랬다.
 *
 * `tags: ["!autodocs"]` — 순수 가드라 문서 페이지에서 뺀다. autodocs 의 primary 스토리는
 * **첫 export** 로 정해지므로, 이게 없으면 `Playground` 대신 이 스토리가 문서 대표가 된다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			{/* 측정 수단 검증용 — 우리 컴포넌트가 아니다. 일부러 불리언 미지 prop 을 흘린다. */}
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Box data-testid="box" as="section" padding="md" radius="lg">
				내용
			</Box>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다 — 일부러 흘린 불리언 미지 prop 이 싱크와 필터를 모두 통과한다.
		//    (스와치도 속성으로는 안 쓰인다 — 그래서 속성 전수만으로는 이 갈래를 못 잡는다.)
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist. 길이 + 각 이름으로 고정한다(denylist 는 목록에 없는 이름을 통과시킨다).
		const attributeNames = canvas.getByTestId("box").getAttributeNames();
		await expect(attributeNames).toHaveLength(2);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { padding: "md", radius: "md" },

	render: (args) => (
		<Box {...args} className="bg-track">
			상자 안 내용
		</Box>
	),
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-wrap items-start gap-4">
			{PADDING_KEYS.map((padding) => (
				<Box key={padding} padding={padding} radius="md" className="bg-track">
					{padding}
				</Box>
			))}
		</div>
	),
};

/**
 * `padding` 램프 6값. **참조 스와치**를 함께 둔다 — `none` 은 `p-0` 을 방출하는데 그 계산값은
 * 클래스가 하나도 없는 `<div>` 와 같다(둘 다 `0px`). 스와치가 없으면 "우리가 읽는 프로퍼티가
 * 차이를 드러내는가"를 아무것도 보증하지 못한다.
 *
 * 사방을 다 재는 이유 — `PADDING_CLASS` 를 실수로 `px-*` 로 채우면 좌우만 재는 가드는 통과한다.
 */
export const PaddingRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{PADDING_KEYS.map((padding) => (
				<Box key={padding} data-testid={`pad-${padding}`} padding={padding} />
			))}

			{/* 클래스 없는 div — 측정 수단 검증용 */}
			<div data-testid="bare" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단 접지 — 맨 div 는 사방 0px 이다.
		const bare = getComputedStyle(canvas.getByTestId("bare"));
		await expect(bare.paddingTop, "맨 div 의 padding 이 0px 이 아닙니다.").toBe("0px");
		await expect(bare.paddingLeft, "맨 div 의 padding 이 0px 이 아닙니다.").toBe("0px");

		// ② 램프 6값 절대치.
		for (const padding of PADDING_KEYS) {
			const expected = `${PADDING_PX[padding]}px`;
			const style = getComputedStyle(canvas.getByTestId(`pad-${padding}`));

			await expect(style.paddingTop, `padding="${padding}" 위쪽이 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style.paddingRight, `padding="${padding}" 오른쪽이 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style.paddingBottom, `padding="${padding}" 아래쪽이 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style.paddingLeft, `padding="${padding}" 왼쪽이 ${expected} 가 아닙니다.`).toBe(expected);
		}
	},
};

/**
 * `radius` 램프 5값. 절대치로 고정한다.
 *
 * 참조 스와치(맨 div = `0px`)가 필요한 이유는 `PaddingRamp` 와 같다 — `none` 의 계산값이
 * 기본값과 같아서, 스와치가 없으면 그 칸이 아무것도 안 지킨다.
 */
export const RadiusRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{RADIUS_KEYS.map((radius) => (
				<Box key={radius} data-testid={`radius-${radius}`} radius={radius} />
			))}

			<div data-testid="bare" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const radiusOf = (id: string) => plainValue(getComputedStyle(canvas.getByTestId(id)).borderTopLeftRadius);

		// ① 측정 수단 접지.
		await expect(radiusOf("bare"), "맨 div 의 반경이 0px 이 아닙니다.").toBe("0px");

		// ② 절대치. 값은 Tailwind v4 기본 --radius-* 이고, 우리는 선택지만 5단계로 좁힌다.
		await expect(radiusOf("radius-none")).toBe("0px");
		await expect(radiusOf("radius-sm")).toBe("4px");
		await expect(radiusOf("radius-md")).toBe("6px");
		await expect(radiusOf("radius-lg")).toBe("8px");
		await expect(radiusOf("radius-full")).toBe("끝없음");
	},
};

/**
 * **`Box` 는 색을 소유하지 않는다.** 배경·테두리·글자색을 방출하지 않는다.
 *
 * 이것이 이 컴포넌트의 경계선이다 — 표면이 붙는 순간 `Box` 는 `Panel` 이 되고, 그때 필요한 것은
 * 조합의 **prop** 이 아니라 조합의 **이름**이다(`SURFACE_BASE` 를 흡수하지 않는 이유).
 *
 * 단언은 전부 **절대값**이다. "맨 div 와 같다"는 상대 비교로는 둘이 함께 바뀌는 회귀를 못 잡는다.
 * 스와치는 그 절대값이 이 환경에서 실제 기본값이라는 접지용이다.
 *
 * `borderTopStyle` 은 재지 않는다 — Tailwind preflight 가 모든 요소에 `border-style: solid` 를
 * 깔아서 맨 `<div>` 도 `"solid"` 다(실측). "테두리가 없다"의 증거는 **두께 0** 뿐이다.
 */
export const NoSurface: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Box data-testid="box" padding="md" radius="lg">
				내용
			</Box>

			<div data-testid="bare">내용</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const id of ["bare", "box"]) {
			const style = getComputedStyle(canvas.getByTestId(id));

			await expect(style.backgroundColor, `${id} 가 배경색을 갖습니다.`).toBe("rgba(0, 0, 0, 0)");
			await expect(style.borderTopWidth, `${id} 가 테두리를 갖습니다.`).toBe("0px");
			await expect(style.boxShadow, `${id} 가 그림자를 갖습니다.`).toBe("none");
		}
	},
};

/**
 * 다형 `as` — 유니온 10태그가 실제로 요소를 바꾼다.
 *
 * 기본이 `<div>` 라는 것도 함께 잰다. `as` 배선을 통째로 지우는 변이는 기본값만 재는 가드로는
 * 무증상 통과한다(기본이 이미 `div` 이므로).
 *
 * `as` 가 DOM 속성으로 새지 않는지는 `NoDomPropLeak` 이 잡는다 — 소문자 문자열 값이라
 * React 가 속성으로 **기록**하기 때문에 경고 없이 조용히 샌다.
 */
export const PolymorphicTag: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Box data-testid="default">기본</Box>

			{LAYOUT_TAGS.map((tag) => (
				<Box key={tag} as={tag} data-testid={`as-${tag}`}>
					{tag}
				</Box>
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
 * `className` 계약 — **호출자가 우리를 이긴다.**
 *
 * 두 조각이다 — ① 충돌하는 클래스는 호출자가 이기고 ② 충돌하지 않는 우리 클래스는 살아남는다.
 * ②가 없으면 "우리 클래스를 전부 버린다"는 반대 방향 회귀를 못 잡는다.
 *
 * 반응형 조각(③)이 `Box` 의 존재 이유와 직결된다 — prop 으로 받았다면 `sm:p-8` 을 표현할 방법이
 * 없다. `className` 이 그대로 통과하므로 표현력을 잃지 않는다.
 */
export const ClassNameOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Box data-testid="override" padding="sm" radius="sm" className="rounded-lg p-8" />

			<Box data-testid="additive" padding="md" className="outline-2" />

			<Box data-testid="responsive" padding="sm" className="sm:p-8" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 충돌 — 호출자의 p-8·rounded-lg 가 우리 p-2·rounded-sm 을 이긴다.
		const override = getComputedStyle(canvas.getByTestId("override"));
		await expect(override.paddingTop).toBe("32px");
		await expect(override.borderTopLeftRadius).toBe("8px");

		// ② 비충돌 — 호출자 클래스가 얹혀도 우리 padding 은 살아남는다.
		const additive = getComputedStyle(canvas.getByTestId("additive"));
		await expect(additive.outlineWidth).toBe("2px");
		await expect(additive.paddingTop).toBe("16px");

		// ③ 반응형 변형은 접두사가 달라 충돌이 아니다 — 둘 다 살아남는다(그래서 표현력을 잃지 않는다).
		const responsive = canvas.getByTestId("responsive");
		await expect(responsive).toHaveClass("ui:p-2");
		await expect(responsive).toHaveClass("sm:p-8");
	},
};

/**
 * 레이아웃은 **시맨틱을 소유하지 않는다.** `role` 을 임의로 붙이지 않는다.
 * 동시에 호출자가 준 `role`/`aria-*` 는 막지 않는다.
 */
export const NoImplicitSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Box data-testid="plain" padding="md">
				내용
			</Box>

			<Box data-testid="caller-role" role="group" aria-label="도구 모음">
				내용
			</Box>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = canvas.getByTestId("plain");
		await expect(plain.getAttribute("role")).toBeNull();
		await expect(plain.getAttribute("aria-label")).toBeNull();

		const withRole = canvas.getByTestId("caller-role");
		await expect(withRole.getAttribute("role")).toBe("group");
		await expect(withRole.getAttribute("aria-label")).toBe("도구 모음");
	},
};
