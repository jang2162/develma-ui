import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { Skeleton } from "../../../primitives/Skeleton.tsx";

const meta: Meta<typeof Skeleton> = {
	component: Skeleton,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["shape", "lines", "width", "height"] },
	},

	argTypes: {
		shape: { control: "select", options: ["text", "circle", "rect"] },
		lines: { control: "number" },
		width: { control: "text" },
		height: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Skeleton>;

export const Playground: Story = {
	args: { shape: "text" },

	render: (args) => (
		<div className="w-64">
			<Skeleton {...args} />
		</div>
	),

	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector('[aria-hidden="true"]')).not.toBeNull();
	},
};

/**
 * 회귀 가드 — 접근성 트리에서 감춘다.
 *
 * 목록에 12개를 렌더하면 role="status" 는 12번 발화한다. 스켈레톤은 콘텐츠가
 * 아니라 형태뿐인 placeholder 이므로 감추고, 로딩 고지는 **컨테이너의 aria-busy** 가
 * 맡는다(소비자 책임 — 이 계약을 스토리로 문서화한다).
 */
export const Hidden: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		// 소비자가 해야 하는 것: 컨테이너에 aria-busy 를 건다
		<div aria-busy="true" className="w-64">
			<Skeleton lines={3} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector<HTMLElement>('[aria-busy="true"] > div');

		await expect(root).not.toBeNull();
		await expect(root).toHaveAttribute("aria-hidden", "true");

		// 접근성 트리에 아무 role 도 노출되지 않는다
		await expect(canvasElement.querySelectorAll('[role="status"]')).toHaveLength(0);
	},
};

/**
 * 회귀 가드 — 여러 줄과 "마지막 줄만 짧게".
 *
 * 이 관례가 스켈레톤을 텍스트처럼 보이게 하는 핵심이고, 캡슐화하려고
 * className 직결 대신 프리셋을 택했다. geometry 로 확인한다.
 */
export const Lines: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Skeleton lines={3} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector<HTMLElement>('[aria-hidden="true"]');
		const lines = Array.from((root as HTMLElement).children) as HTMLElement[];

		await expect(lines).toHaveLength(3);

		const widths = lines.map((el) => el.getBoundingClientRect().width);

		await expect(widths[0]).toBe(widths[1]);
		await expect(widths[2], `마지막 줄이 짧지 않습니다: ${widths.join(", ")}`).toBeLessThan(widths[0]);
	},
};

/**
 * 회귀 가드 — 형태 프리셋이 **올바른 둥글기 토큰에 고정**된다.
 *
 * "circle 과 rect 가 서로 다르다"만 보면 circle 을 rect 와 같은 `rounded`
 * 로 바꿔도, rect 를 `rounded-full` 로 바꿔도 통과한다 — 이 저장소가 반복해 잡은
 * "서로 다르다 ≠ 옳다" 결함이다. 그래서 Progress `Colors` 의 참조 스와치 대조를
 * 차용한다: 화면 밖 `sr-only` 에 기대 둥글기(`rounded`·`rounded-full`) 참조 div 를
 * 리터럴 클래스로 두고(Tailwind 가 확실히 생성하게), 각 형태의 computed
 * borderRadius 를 같은 토큰 참조의 computed 값과 정확히 대조한다. 같은 클래스면
 * 같은 computed 문자열이 나오므로 브라우저의 border-radius 직렬화 방식(rounded-full
 * 의 calc(infinity) 등)에 무관하게 견고하다. px 하드코딩 금지.
 */
export const Shapes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 items-center gap-2">
			<span data-testcase="text">
				<Skeleton shape="text" width={64} />
			</span>
			<span data-testcase="circle">
				<Skeleton shape="circle" width={40} />
			</span>
			<span data-testcase="rect">
				<Skeleton shape="rect" width={64} height={40} />
			</span>

			{/* 기대 둥글기 참조 스와치 — 시각엔 안 보이지만 computed borderRadius 는 읽힌다. */}
			<div className="sr-only">
				<div data-radius-ref="rounded" className="rounded" />
				<div data-radius-ref="rounded-full" className="rounded-full" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const radiusOf = (testcase: string) => {
			const el = canvasElement.querySelector<HTMLElement>(`[data-testcase="${testcase}"] > div`);
			return getComputedStyle(el as HTMLElement).borderRadius;
		};

		const refRadius = (name: string) => {
			const el = canvasElement.querySelector<HTMLElement>(`[data-radius-ref="${name}"]`);
			return getComputedStyle(el as HTMLElement).borderRadius;
		};

		const roundedRef = refRadius("rounded");
		const fullRef = refRadius("rounded-full");

		// 두 참조 자체가 서로 달라야 대조가 의미를 갖는다(둘 다 같으면 어떤 형태든 통과).
		await expect(roundedRef, `rounded 와 rounded-full 참조가 같은 둥글기입니다: ${roundedRef}`).not.toBe(fullRef);

		// 각 형태를 올바른 둥글기 토큰에 고정한다.
		await expect(radiusOf("circle"), "circle 이 rounded-full 참조와 다른 둥글기입니다.").toBe(fullRef);
		await expect(radiusOf("rect"), "rect 가 rounded 참조와 다른 둥글기입니다.").toBe(roundedRef);
		await expect(radiusOf("text"), "text 가 rounded 참조와 다른 둥글기입니다.").toBe(roundedRef);

		// circle 은 정사각이어야 한다(aspect-square)
		const circleEl = canvasElement.querySelector<HTMLElement>('[data-testcase="circle"] > div');
		const box = (circleEl as HTMLElement).getBoundingClientRect();
		await expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
	},
};

/** 회귀 가드 — 애니메이션이 우리 토큰을 경유한다(Tailwind animate-pulse 가 아님). */
export const AnimationToken: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Skeleton />
		</div>
	),

	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector<HTMLElement>('[aria-hidden="true"]');

		await expect(
			getComputedStyle(el as HTMLElement).animationName,
			"Tailwind 기본 animate-pulse 를 쓰고 있습니다 — 우리 reduced-motion 블록 밖입니다.",
		).toBe("ui-pulse");
	},
};

/**
 * 회귀 가드 — 호출자 style 이 width/height 와 함께 살아남는다.
 *
 * style 은 타입이 받아들이지만(HTMLAttributes), 인라인 style={...} 이 {...rest} 뒤에
 * 오므로 병합하지 않으면 last-prop-wins 로 호출자 style 이 통째로 사라진다. margin 등
 * 임의 style 이 보존되고 전용 prop(width/height)도 동시에 적용됨을 잠근다.
 */
export const StylePassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Skeleton shape="rect" width={64} height={40} style={{ marginTop: "13px" }} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector<HTMLElement>('[aria-hidden="true"]');
		const computed = getComputedStyle(el as HTMLElement);

		// 호출자 style 이 살아남는다
		await expect(computed.marginTop, "호출자 style(marginTop)이 사라졌습니다 — style 병합이 빠졌습니다.").toBe("13px");

		// 전용 prop 도 동시에 적용된다
		await expect(computed.width).toBe("64px");
		await expect(computed.height).toBe("40px");
	},
};
