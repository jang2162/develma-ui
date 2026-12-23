import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { TextInput } from "../../primitives/input/TextInput.tsx";

/**
 * 회귀 가드 — **affix 의 바깥 여백이 본문과 같다.**
 *
 * `InputBox` 는 본문 영역에 `px-2`(8px)를 주고 affix 래퍼에도 같은 8px 를 준다. 그래서
 * 단위 텍스트나 맨 아이콘이 본문 글자와 **같은 세로선**에서 시작한다.
 *
 * 예전에는 affix 만 `pl-1`/`pr-1`(4px)이었다. `IconButton` affix 는 자체 내부 패딩이
 * 차이를 메워 그럭저럭 보였지만, 내부 여백이 없는 맨 아이콘·텍스트는 테두리에서 **5px**
 * 자리에 붙어 본문 시작점(**9px**)보다 튀어나왔다 — `prefix`/`suffix` 에 단위 텍스트를
 * 넣을 수 있게 되면서 드러난 결함이다.
 *
 * 절대 px 을 박지 않고 **본문과의 일치**를 재는 이유: 8px 이라는 값 자체가 바뀌는 것은
 * 정상적인 디자인 변경이고, 이 가드가 막아야 하는 것은 두 값이 **갈라지는** 것이다.
 *
 * 잡지 **못하는** 것:
 *
 * - `IconButton` affix 의 글리프 위치. 버튼의 히트 영역이 글리프보다 넓은 것은 원래
 *   성질이라 본문과 정확히 맞출 수 없고, 맞춰서도 안 된다.
 * - 세로 정렬. 이 가드는 가로 여백만 본다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

export const Gutter: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-[320px] flex-col gap-2">
			{/* 기준선 — affix 가 없을 때 본문이 시작하는 자리 */}
			<div data-g="plain">
				<TextInput aria-label="기준" defaultValue="10" />
			</div>

			<div data-g="affixed">
				<TextInput
					aria-label="단위"
					defaultValue="10"
					prefix={<span data-glyph="pre">₩</span>}
					suffix={<span data-glyph="suf">kg</span>}
				/>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const boxOf = (k: string) => canvasElement.querySelector(`[data-g="${k}"] .input-field-wrapper`) as HTMLElement;

		const plain = boxOf("plain");
		const affixed = boxOf("affixed");

		// ── 접지 ① — 두 입력과 두 글리프를 실제로 찾았다 ──
		await expect(plain, "기준 입력을 찾지 못했습니다.").not.toBeNull();
		await expect(affixed, "affix 입력을 찾지 못했습니다.").not.toBeNull();

		const pre = affixed.querySelector('[data-glyph="pre"]') as HTMLElement;
		const suf = affixed.querySelector('[data-glyph="suf"]') as HTMLElement;

		await expect(pre, "prefix 글리프가 없습니다.").not.toBeNull();
		await expect(suf, "suffix 글리프가 없습니다.").not.toBeNull();

		const pb = plain.getBoundingClientRect();
		const ab = affixed.getBoundingClientRect();
		const plainInput = plain.querySelector("input") as HTMLElement;

		// 기준선 — affix 없는 입력에서 본문이 왼쪽 테두리로부터 떨어진 거리
		const textGutter =
			plainInput.getBoundingClientRect().left - pb.left + Number.parseFloat(getComputedStyle(plainInput).paddingLeft);

		// ── 접지 ② — 기준선이 0 이 아니다(0 이면 아래 비교가 무의미하다) ──
		await expect(textGutter, "기준 입력의 본문 여백이 0 입니다.").toBeGreaterThan(0);

		// ── 본 검사 — prefix 글리프가 본문과 같은 자리에서 시작한다 ──
		await expect(
			Math.round(pre.getBoundingClientRect().left - ab.left),
			`prefix 가 본문 시작선과 어긋났습니다 — affix ${Math.round(pre.getBoundingClientRect().left - ab.left)} vs 본문 ${Math.round(textGutter)}`,
		).toBe(Math.round(textGutter));

		// ── suffix 는 오른쪽에서 같은 거리 ──
		await expect(
			Math.round(ab.right - suf.getBoundingClientRect().right),
			`suffix 가 본문 여백과 어긋났습니다 — affix ${Math.round(ab.right - suf.getBoundingClientRect().right)} vs 본문 ${Math.round(textGutter)}`,
		).toBe(Math.round(textGutter));
	},
};
