import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes } from "react";
import { expect, within } from "storybook/test";

import { Container } from "../../../primitives/layout/Container.tsx";
import { LAYOUT_TAGS } from "../../../primitives/layout/layout.styles.ts";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

const meta: Meta<typeof Container> = {
	component: Container,

	tags: ["autodocs"],

	argTypes: {
		as: { control: "select", options: LAYOUT_TAGS },
		size: { control: "select", options: ["sm", "md", "lg", "full"] },
		gutter: { control: "select", options: ["none", "xs", "sm", "md", "lg", "xl"] },
	},

	parameters: { controls: { include: ["as", "size", "gutter"] } },
};

export default meta;

type Story = StoryObj<typeof Container>;

/**
 * `size` → `max-width` 계산값. `theme-names.css` 의 `--container-content-*` 와 **독립적인** 기대값이다.
 * 토큰을 참조해 만들면 토큰이 바뀔 때 기대값도 따라 바뀌어 아무것도 못 잡는다.
 */
const SIZE_MAX_WIDTH = {
	sm: "640px",
	md: "1024px",
	lg: "1280px",
	full: "none",
} as const;

const GUTTER_KEYS = ["none", "xs", "sm", "md", "lg", "xl"] as const;

/** 간격 램프의 기대 px. `layout.styles.ts` 의 `PADDING_X_CLASS` 와 독립적인 기대값 표다. */
const GUTTER_PX = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/** 중앙정렬 가드용 부모 폭. `size="sm"`(640px) 보다 충분히 넓어야 여백이 생긴다. */
const WIDE_PARENT = 1400;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/** 참조 스와치용 미지 prop. 이 파일에서 유일해야 한다 — React 는 이름당 한 번만 경고한다. */
const LEAK_PROBE_NAME = "containerleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLDivElement>;

/**
 * variant prop 이 DOM 으로 새지 않는다. **파일의 첫 export 여야 한다**(경고 예산).
 *
 * `size`·`gutter` 는 소문자 문자열이라 React 가 **속성으로 기록**하고 경고는 내지 않는다 —
 * 속성 팔이 잡는다. 참조 스와치는 불리언이라 반대다 — console 팔이 잡는다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Container data-testid="container" as="main" size="lg" gutter="lg">
				내용
			</Container>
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
		const attributeNames = canvas.getByTestId("container").getAttributeNames();
		await expect(attributeNames).toHaveLength(2);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { size: "md", gutter: "md" },

	render: (args) => (
		<Container {...args} className="bg-sunken">
			페이지 콘텐츠
		</Container>
	),
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["sm", "md", "lg", "full"] as const).map((size) => (
				<Container key={size} size={size} className="bg-sunken py-2">
					size={size}
				</Container>
			))}
		</div>
	),
};

/**
 * `size` 램프 4값. `--container-content-*` 토큰을 실제로 소비하는지 계산값 절대치로 잰다.
 *
 * 참조 스와치(맨 `<div>` = `none`)가 필요한 이유 — `size="full"` 의 기대값이 `none` 이라
 * "유틸리티가 아예 안 붙은 상태"와 계산값이 같다. 스와치 없이는 그 칸이 아무것도 안 지킨다.
 *
 * 토큰 값 자체가 맞는지는 `tests/LayoutTokens` 의 `ContainerRamp` 가 따로 잰다. 여기서는
 * **컴포넌트가 그 토큰에 연결돼 있는지**를 잰다.
 */
export const SizeRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{(Object.keys(SIZE_MAX_WIDTH) as (keyof typeof SIZE_MAX_WIDTH)[]).map((size) => (
				<Container key={size} data-testid={`size-${size}`} size={size} />
			))}

			<div data-testid="bare" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단 접지.
		await expect(getComputedStyle(canvas.getByTestId("bare")).maxWidth, "맨 div 가 최대폭을 갖습니다.").toBe("none");

		// ② 램프 4값 절대치.
		for (const [size, expected] of Object.entries(SIZE_MAX_WIDTH)) {
			await expect(
				getComputedStyle(canvas.getByTestId(`size-${size}`)).maxWidth,
				`size="${size}" 의 최대폭이 ${expected} 가 아닙니다.`,
			).toBe(expected);
		}
	},
};

/**
 * `gutter` 램프 6값. **좌우만** 만들고 위아래는 만들지 않는다.
 *
 * 세로를 함께 재는 이유 — `PADDING_X_CLASS` 를 실수로 `PADDING_CLASS` 로 채우면 가로만 재는
 * 가드는 통과한다. 페이지 셸이 위아래 여백까지 소유하는 것은 다른 결정이다.
 */
export const GutterRamp: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{GUTTER_KEYS.map((gutter) => (
				<Container key={gutter} data-testid={`gutter-${gutter}`} gutter={gutter} />
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const gutter of GUTTER_KEYS) {
			const expected = `${GUTTER_PX[gutter]}px`;
			const style = getComputedStyle(canvas.getByTestId(`gutter-${gutter}`));

			await expect(style.paddingLeft, `gutter="${gutter}" 왼쪽이 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style.paddingRight, `gutter="${gutter}" 오른쪽이 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style.paddingTop, `gutter="${gutter}" 가 세로 여백을 만듭니다.`).toBe("0px");
			await expect(style.paddingBottom, `gutter="${gutter}" 가 세로 여백을 만듭니다.`).toBe("0px");
		}
	},
};

/**
 * `mx-auto` 가 실제로 **중앙정렬**한다. 계산 `marginLeft` 는 `auto` 를 그대로 돌려주지 않고
 * 사용값(px)으로 내려오므로, 넓은 부모 안에서의 **실기하**로 잰다.
 *
 * 절대값이다 — 부모 1400px, `size="sm"`(640px) 이면 양쪽 여백이 각각 380px 다.
 * 참조 스와치(`mx-auto` 없는 같은 폭 상자)는 왼쪽 여백이 0 이어야 한다.
 */
export const Centering: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div data-testid="parent" style={{ width: WIDE_PARENT }}>
			<Container data-testid="centered" size="sm" gutter="none" />

			{/* mx-auto 가 없는 같은 폭 상자 — 측정 수단 검증용 */}
			<div data-testid="left-aligned" className="max-w-content-sm w-full" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const parent = canvas.getByTestId("parent").getBoundingClientRect();
		const centered = canvas.getByTestId("centered").getBoundingClientRect();
		const leftAligned = canvas.getByTestId("left-aligned").getBoundingClientRect();

		// ① 측정 수단이 차이를 드러낸다 — mx-auto 가 없으면 왼쪽에 붙는다.
		await expect(leftAligned.width, "참조 스와치 폭이 640px 이 아닙니다.").toBeCloseTo(640, 1);
		await expect(leftAligned.left - parent.left, "참조 스와치가 왼쪽에 붙어 있지 않습니다.").toBeCloseTo(0, 1);

		// ② 우리는 중앙정렬한다 — (1400 - 640) / 2 = 380.
		await expect(centered.width, "컨테이너 폭이 640px 이 아닙니다.").toBeCloseTo(640, 1);
		await expect(centered.left - parent.left, "왼쪽 여백이 380px 이 아닙니다.").toBeCloseTo(380, 1);
		await expect(parent.right - centered.right, "오른쪽 여백이 380px 이 아닙니다.").toBeCloseTo(380, 1);
	},
};

/** 앱이 넘긴 폭이 우리 값을 이긴다. 근거는 병합이 아니라 레이어다(`Tests/LegacyLayer`). */
export const MaxWidthOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div style={{ width: WIDE_PARENT }}>
			{/* 우리 max-w-content-md(1024px)를 호출자의 max-w-sm(384px)이 이겨야 한다 */}
			<Container data-testid="override" size="md" className="max-w-sm" />

			{/* 같은 네임스페이스 안에서의 충돌 — CSS 소스 순서는 우리(lg) 편이다 */}
			<Container data-testid="same-namespace" size="lg" className="max-w-content-sm" />

			<Container data-testid="additive" size="sm" gutter="md" className="outline-2" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 충돌 — 호출자가 이긴다. 계산값과 실폭 두 조각으로 잠근다.
		const override = canvas.getByTestId("override");
		await expect(getComputedStyle(override).maxWidth, "호출자의 max-w-sm 이 이기지 못했습니다.").toBe("384px");
		await expect(override.getBoundingClientRect().width, "실폭이 384px 이 아닙니다.").toBeCloseTo(384, 1);

		// ② 앱의 값이 더 좁아도 이긴다.
		const sameNamespace = canvas.getByTestId("same-namespace");
		await expect(getComputedStyle(sameNamespace).maxWidth, "같은 네임스페이스 충돌에서 호출자가 졌습니다.").toBe(
			"640px",
		);

		// ③ 비충돌 — 호출자 클래스가 얹혀도 우리 것은 살아남는다.
		const additive = canvas.getByTestId("additive");
		const style = getComputedStyle(additive);
		await expect(style.outlineWidth).toBe("2px");
		await expect(style.maxWidth).toBe("640px");
		await expect(style.paddingLeft).toBe("16px");
	},
};

/** 다형 `as` — 유니온 10태그가 실제로 요소를 바꾼다. 기본은 `<div>`. */
export const PolymorphicTag: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Container data-testid="default" />

			{LAYOUT_TAGS.map((tag) => (
				<Container key={tag} as={tag} data-testid={`as-${tag}`} />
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

/** 기본값 렌더(`<Container>` 무 prop)가 `size="md"`·`gutter="md"` 인지. */
export const DefaultVariants: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Container data-testid="bare" />,

	play: async ({ canvasElement }) => {
		const bare = getComputedStyle(within(canvasElement).getByTestId("bare"));

		await expect(bare.maxWidth, "기본 size 가 md(1024px) 가 아닙니다.").toBe("1024px");
		await expect(bare.paddingLeft, "기본 gutter 가 md(16px) 가 아닙니다.").toBe("16px");
	},
};

/** 레이아웃은 시맨틱을 소유하지 않는다. 호출자가 준 `role`/`aria-*` 는 막지 않는다. */
export const NoImplicitSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Container data-testid="plain" />

			<Container data-testid="caller-role" role="region" aria-label="본문" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = canvas.getByTestId("plain");
		await expect(plain.getAttribute("role")).toBeNull();
		await expect(plain.getAttribute("aria-label")).toBeNull();

		const withRole = canvas.getByTestId("caller-role");
		await expect(withRole.getAttribute("role")).toBe("region");
		await expect(withRole.getAttribute("aria-label")).toBe("본문");
	},
};
