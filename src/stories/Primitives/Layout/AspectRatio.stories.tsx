import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes } from "react";
import { expect, within } from "storybook/test";

import { AspectRatio } from "../../../primitives/layout/AspectRatio.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

const meta: Meta<typeof AspectRatio> = {
	component: AspectRatio,

	tags: ["autodocs"],

	argTypes: {
		ratio: { control: "text" },
	},

	parameters: { controls: { include: ["ratio"] } },
};

export default meta;

type Story = StoryObj<typeof AspectRatio>;

/** 비율 가드용 고정 폭. 16/9·1/1·4/3 이 전부 정수 높이로 떨어진다(135·240·180). */
const BOX_WIDTH = 240;

/**
 * "자식이 상자를 밀어내는가" 가드용 폭. 자식 높이(160px)와 같게 잡아 밀렸을 때의 높이가
 * 비율 높이(90px)와 확실히 갈리게 한다.
 */
const PUSH_WIDTH = 160;

const RATIO_HEIGHT = {
	"16 / 9": 135,
	"1 / 1": 240,
	"4 / 3": 180,
} as const;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/** 참조 스와치용 미지 prop. 이 파일에서 유일해야 한다 — React 는 이름당 한 번만 경고한다. */
const LEAK_PROBE_NAME = "aspectleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLDivElement>;

/**
 * `ratio` 가 DOM 속성으로 새지 않는다. **파일의 첫 export 여야 한다**(경고 예산).
 *
 * `ratio` 는 소문자 문자열이라 React 가 **속성으로 기록**하고 경고는 내지 않는다 — 속성 팔이
 * 잡는다. allowlist 에 `style` 이 있는 것은 이 컴포넌트가 인라인 스타일로 비율을 주기 때문이다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<AspectRatio data-testid="box" ratio="16 / 9" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다.
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist — style 은 비율을 나르는 정당한 속성이다.
		const attributeNames = canvas.getByTestId("box").getAttributeNames();
		await expect(attributeNames).toHaveLength(3);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("style");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { ratio: "16 / 9" },

	render: (args) => (
		<div className="w-80">
			<AspectRatio {...args} className="bg-track grid place-items-center">
				{args.ratio}
			</AspectRatio>
		</div>
	),
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-start gap-4">
			{(Object.keys(RATIO_HEIGHT) as (keyof typeof RATIO_HEIGHT)[]).map((ratio) => (
				<div key={ratio} className="w-40">
					<AspectRatio ratio={ratio} className="bg-track grid place-items-center">
						{ratio}
					</AspectRatio>
				</div>
			))}
		</div>
	),
};

/**
 * **이 컴포넌트의 존재 이유** — 고유 크기를 가진 자식이 비율 상자를 밀어내지 못하게 한다.
 *
 * `aspect-ratio` 만 걸어 둔 상자는 자식이 크면 **비율이 깨진다**. 폭 160px 상자에 160px 높이
 * 자식을 넣으면 160×160 이 된다(실측). `overflow-hidden` 이 그것을 막아 160×90 을 유지한다.
 *
 * 전에는 "고유 크기 자식 문제는 `CardMedia` 가 `w-full object-cover` 로 이미 푼다"를
 * 근거로 `AspectRatio` 를 미도입했는데, 그 문장은 **`<img>` 에 대해서만** 맞다. 임의 자식을
 * 담는 상자에서는 문제가 그대로 살아 있고, 그 차이가 이 스토리다.
 *
 * 참조 스와치(`pushed`)가 곧 "우리 코드가 없을 때"의 값이다 — 이 가드는 `overflow-hidden` 을
 * 지우면 반드시 FAIL 한다.
 */
export const RatioHolds: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div style={{ width: PUSH_WIDTH }}>
			{/* 참조 스와치 — aspect-ratio 만 있고 overflow-hidden 이 없다 */}
			<div data-testid="pushed" style={{ aspectRatio: "16 / 9" }}>
				<div className="bg-track h-40 w-4" />
			</div>

			<AspectRatio data-testid="held" ratio="16 / 9">
				<div className="bg-track h-40 w-4" />
			</AspectRatio>

			{/* 자식이 없으면 둘 다 비율을 지킨다 — 차이를 만드는 것이 자식임을 고정한다 */}
			<div data-testid="empty-plain" style={{ aspectRatio: "16 / 9" }} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const box = (id: string) => canvas.getByTestId(id).getBoundingClientRect();

		// ① 측정 수단이 차이를 드러낸다 — overflow-hidden 이 없으면 자식이 상자를 밀어낸다.
		await expect(box("pushed").width, "참조 스와치 폭이 160px 이 아닙니다.").toBeCloseTo(PUSH_WIDTH, 1);
		await expect(box("pushed").height, "참조 스와치가 밀리지 않았습니다 — 이 가드는 무의미합니다.").toBeCloseTo(160, 1);

		// ② 자식이 없으면 비율이 유지된다 — 즉 ①의 원인은 자식이지 aspect-ratio 자체가 아니다.
		await expect(box("empty-plain").height, "빈 상자의 비율이 깨졌습니다.").toBeCloseTo(90, 1);

		// ③ 우리는 자식이 있어도 비율을 지킨다.
		await expect(box("held").width).toBeCloseTo(PUSH_WIDTH, 1);
		await expect(box("held").height, "자식이 비율 상자를 밀어냈습니다.").toBeCloseTo(90, 1);
	},
};

/** `ratio` 여러 값의 실기하. 폭 240px 기준 절대 높이다. */
export const RatioValues: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div style={{ width: BOX_WIDTH }}>
			{(Object.keys(RATIO_HEIGHT) as (keyof typeof RATIO_HEIGHT)[]).map((ratio) => (
				<AspectRatio key={ratio} data-testid={`ratio-${ratio}`} ratio={ratio} />
			))}

			{/* 클래스·스타일 없는 div — 측정 수단 검증용(높이 0) */}
			<div data-testid="bare" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단 접지 — 빈 div 는 높이가 0 이다.
		await expect(canvas.getByTestId("bare").getBoundingClientRect().height).toBeCloseTo(0, 1);

		// ② 비율별 절대 높이.
		for (const [ratio, height] of Object.entries(RATIO_HEIGHT)) {
			const rect = canvas.getByTestId(`ratio-${ratio}`).getBoundingClientRect();

			await expect(rect.width, `ratio="${ratio}" 폭이 다릅니다.`).toBeCloseTo(BOX_WIDTH, 1);
			await expect(rect.height, `ratio="${ratio}" 높이가 ${height}px 이 아닙니다.`).toBeCloseTo(height, 1);
		}
	},
};

/**
 * 호출자가 우리를 이긴다 — 인라인 `style` 과 `className` 두 경로 모두.
 *
 * `style` 은 `{ aspectRatio: ratio, ...style }` 순서라 호출자가 뒤에 온다(`CardMedia` 와 같은
 * 순서). `className` 은 `twMerge(ours, className)` 다.
 */
export const CallerOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div style={{ width: BOX_WIDTH }}>
			<AspectRatio data-testid="style-override" ratio="16 / 9" style={{ aspectRatio: "1 / 1" }} />

			<AspectRatio data-testid="class-override" ratio="16 / 9" className="overflow-visible">
				<div className="bg-track h-40 w-4" />
			</AspectRatio>

			<AspectRatio data-testid="additive" ratio="16 / 9" className="outline-2" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① style 충돌 — 호출자의 1/1 이 이긴다.
		await expect(canvas.getByTestId("style-override").getBoundingClientRect().height).toBeCloseTo(BOX_WIDTH, 1);

		// ② className 충돌 — 호출자의 overflow-visible 이 우리 overflow-hidden 을 이긴다.
		//    그 결과 자식이 상자를 다시 밀어낸다(= 우리 클래스가 실제로 그 일을 하고 있었다는 증거).
		const classOverride = canvas.getByTestId("class-override");
		await expect(getComputedStyle(classOverride).overflow).toBe("visible");
		await expect(classOverride.getBoundingClientRect().height).toBeCloseTo(160, 1);

		// ③ 비충돌 — 호출자 클래스가 얹혀도 우리 것은 살아남는다.
		const additive = canvas.getByTestId("additive");
		await expect(getComputedStyle(additive).outlineWidth).toBe("2px");
		await expect(getComputedStyle(additive).overflow).toBe("hidden");
		await expect(additive.getBoundingClientRect().height).toBeCloseTo(135, 1);
	},
};

/** 레이아웃은 시맨틱을 소유하지 않는다. 호출자가 준 `role`/`aria-*` 는 막지 않는다. */
export const NoImplicitSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<AspectRatio data-testid="plain" ratio="16 / 9" />

			<AspectRatio data-testid="caller-role" ratio="16 / 9" role="img" aria-label="지도" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = canvas.getByTestId("plain");
		await expect(plain.tagName).toBe("DIV");
		await expect(plain.getAttribute("role")).toBeNull();

		const withRole = canvas.getByTestId("caller-role");
		await expect(withRole.getAttribute("role")).toBe("img");
		await expect(withRole.getAttribute("aria-label")).toBe("지도");
	},
};
