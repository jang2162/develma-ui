import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

/**
 * Disclosure(Accordion) 모션 토큰 회귀 가드.
 *
 * 기존 --animate-* 14종은 keyframe animation 이라 reduced-motion 에서 none 으로
 * 덮으면 됐지만, Disclosure 패널은 transition 이라 그 방법이 통하지 않는다
 * (transition-duration 에는 none 키워드가 없다). 그래서 별도 duration 토큰을 둔다.
 *
 * 이 스토리가 잠그는 것은 두 가지다.
 * 1) 토큰이 컴파일된 CSS 에 살아 있는가 — @theme 이 아니라 @layer base 의 :root 에
 *    두는 이유가 tree-shaking 회피다(theme-names.css 의 타이포 램프와 같은 근거).
 * 2) Tailwind 임의값 문법 duration-[var(--…)] 이 실제로 유틸리티를 만드는가.
 *
 * reduced-motion 에서의 값(0s)은 여기서 검증하지 않는다 — 스타일시트를 훑는
 * ReducedMotion 가드가 토큰 값을 담당한다.
 * (3-B 가 emulateReducedMotion 커맨드를 만들어 실제 에뮬레이션도 가능해졌지만, 이 토큰
 * 가드는 선언 자체를 스타일시트에서 검사하는 쪽이 단순하고 컴포넌트 독립적이라 그대로 둔다.)
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

export const TokenResolvesToDuration: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div data-testid="probe" className="overflow-hidden transition-[height] duration-[var(--ui-motion-disclosure)]" />
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const probe = canvas.getByTestId("probe");
		const style = getComputedStyle(probe);

		// 1) 토큰 자체가 살아 있다.
		const token = getComputedStyle(document.documentElement).getPropertyValue("--ui-motion-disclosure").trim();
		await expect(token).toBe("200ms");

		// 2) 임의값 유틸리티가 그 토큰을 실제 transition-duration 으로 해석한다.
		//    "0s" 가 나오면 클래스가 컴파일되지 않았다는 뜻이다.
		await expect(style.transitionDuration).toBe("0.2s");
		await expect(style.transitionProperty).toBe("height");
	},
};
