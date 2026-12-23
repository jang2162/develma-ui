import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { parseSrgb } from "../test-utils/colorMetrics.ts";
import { settleTransitions } from "../test-utils/settleTransitions.ts";

/**
 * 회귀 가드 — **포커스 링이 0 에서 자라나는가.** 폭과 offset 둘 다.
 *
 * ## 무엇을 잠그는가
 *
 * 링은 `outline-width` 0 → 2px 와 `outline-offset` 0 → 2px 로 뜬다. 두 값이 **쉼 상태에서
 * 0 이어야** 자라나는 것이 보이고, **둘 다 `transition-property` 에 들어 있어야** 실제로
 * 보간된다. 셋 중 하나만 빠져도 증상이 "그냥 툭 뜬다"로 같아서 눈으로는 못 가른다.
 *
 * ## 왜 `outline-0` 이 필요한가 — `outline-style` 은 이산이다
 *
 * `outline-style` 이 `none → solid` 로 바뀌면 보간이 **아예 일어나지 않는다.** 폭을 아무리
 * 전환 목록에 넣어도 링은 툭 뜬다. `outline-0` 은 폭만 0 으로 만들고 style 은 건드리지
 * 않아 초기값 `solid` 가 살아남는다 — `outline-none` 이 아니라 `outline-0` 을 쓰는 이 저장소
 * 관례의 이유이자(`button.styles.ts` docblock), 이 전환이 성립하는 전제다.
 *
 * `InputBox` 는 이 가드를 세우기 전까지 쉼 상태에 폭 유틸리티가 **아예 없어** `outline-style`
 * 이 `none` 이었다(실측: `style=none width=3px`). 그래서 `outline-0` 을 새로 얹었다.
 *
 * ## 왜 포커스를 안 하는가
 *
 * 이 가드는 **쉼 상태와 선언**만 잰다. 포커스된 값(2px/2px)은 `Tests/FocusRingOffset` 과
 * 각 컴포넌트의 `FocusVisibleRing` 이 이미 잠그고 있어 두 벌로 재지 않는다. 포커스를 빼면
 * RAC 모달리티 연출이 필요 없어 컴포넌트를 여럿 한 스토리에 올릴 수 있다.
 *
 * **전환 도중 값을 샘플링하지 않는다.** 그것은 타이밍에 기대는 가드라 반드시 흔들린다 —
 * `slider.styles.ts` 가 기록한 함정이 정확히 그것이다(`getComputedStyle` 이 보간 중간값을
 * 읽는다). 선언을 재면 같은 것을 결정적으로 잠근다.
 *
 * ## 이 가드가 못 잡는 것 (장부)
 *
 * - **`Select`·`Combobox`·`DatePicker`** 는 각자의 `FocusVisibleRing` 스토리가 같은 축을
 *   잰다. 셋 다 `InputBox` 를 안 쓰고 자기 base 에 링을 따로 배선한다(#9)
 * - **실제로 부드러워 보이는지**는 안 본다. `transition-duration` 이 0 이 아닌 것까지만
 *   재고, 그 값이 적절한지는 사람이 본다
 * - **reduced-motion 에서 0s 로 붕괴하는지**는 `Tests/ReducedMotion`(토큰 값)과
 *   `Tests/ReducedMotionConsumption`(소비 경로)의 몫이다
 */
const meta = {} satisfies Meta;
export default meta;

/**
 * 링이 뜨는 세 축. 전부 전환 목록에 있어야 한다.
 *
 * **색이 왜 필요한가** — 폭 `0 → 2px` 와 offset `0 → 1px` 는 눈에 구분되는 상태가 두세
 * 개뿐이라(0·1·2px) 아무리 시간을 늘려도 **계단으로 보인다.** 폭은 연속값처럼 그려지지
 * 않기 때문이다. 알파를 함께 움직여 그 사이를 메운다 — 색은 연속으로 보간된다.
 *
 * 폭을 고정하고 알파만 쓰는 방식은 **버렸다.** 그러면 링이 쉼 상태에도 항상 2px 로 존재해
 * `outlineWidth` 로 링을 재는 가드 11개가 공허해지고, `ButtonCoreClasses` 의 호출자 override
 * 계약이 깨지며(폭이 변형 접두사를 잃는다), forced-colors 에서 링이 상시 노출된다.
 * **폭 위에 알파를 얹으면** 그 셋이 전부 그대로 살고 부드러움만 더해진다.
 */
const ANIMATED = ["outline-width", "outline-offset", "outline-color"] as const;

/**
 * 선택 컨트롤(Checkbox·Radio·Switch)의 링은 **안쪽 박스**가 그린다 — 바깥 라벨이 아니다.
 * 그 박스에 붙일 testid 가 없으므로 **쉼 상태에 `outline-style: solid` 인 유일한 자손**으로
 * 찾는다. 셋 다 전에는 링 클래스가 `isFocusVisible` 일 때만 통째로 붙어 쉼 상태 style 이
 * `none` 이었고, 그러면 여기서 **0개**가 잡혀 곧바로 터진다 — 그것이 이 가드가 겨냥하는
 * 회귀다(이산 전환이라 폭을 아무리 목록에 넣어도 툭 뜬다).
 */
const ringBoxIn = (root: HTMLElement): HTMLElement => {
	const found = [...root.querySelectorAll<HTMLElement>("*")].filter(
		(element) => getComputedStyle(element).outlineStyle === "solid",
	);

	if (found.length !== 1) {
		throw new Error(
			`링을 그리는 박스가 정확히 하나가 아닙니다(${found.length}개) — 0 이면 쉼 상태에 outline-0 이 없다는 뜻입니다`,
		);
	}

	return found[0]!;
};

export const RingGrowsFromZero: StoryObj = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-3">
			<Button label="버튼" data-testid="button" />
			<TextInput defaultValue="입력" />
			<div data-testid="checkbox">
				<Checkbox>체크</Checkbox>
			</div>
			<div data-testid="radio">
				<RadioGroup aria-label="라디오">
					<Radio value="a">가</Radio>
				</RadioGroup>
			</div>
			<div data-testid="switch">
				<Switch>스위치</Switch>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const wrapper = canvas.getByDisplayValue("입력").closest(".input-field-wrapper");

		await expect(wrapper, "InputBox: .input-field-wrapper 를 못 찾았습니다").not.toBeNull();

		const targets: [string, HTMLElement][] = [
			["Button", canvas.getByTestId("button")],
			["InputBox", wrapper as HTMLElement],
			["Checkbox", ringBoxIn(canvas.getByTestId("checkbox"))],
			["Radio", ringBoxIn(canvas.getByTestId("radio"))],
			["Switch", ringBoxIn(canvas.getByTestId("switch"))],
		];

		for (const [name, element] of targets) {
			// 렌더 직후에는 아직 전이가 돌고 있을 수 있다 — 실측으로 `oklab(… / 0.2)` 같은
			// 보간 중간값을 읽었다. 쉼 상태를 재는 가드이므로 먼저 안정시킨다.
			await settleTransitions(element);

			const style = getComputedStyle(element);

			// ① 접지 — `outline-style` 이 solid 여야 폭 보간이 일어난다. `none` 이면 아래
			//    전환 선언이 전부 무의미해진다(이산 전환이라 툭 뜬다).
			await expect(
				style.outlineStyle,
				`${name}: 쉼 상태 outline-style 이 solid 가 아닙니다 — outline-0 이 빠졌거나 outline-none 회귀입니다`,
			).toBe("solid");

			// ② 쉼 상태가 0 에서 시작하는가.
			await expect(style.outlineWidth, `${name}: 쉼 상태 링 폭이 0 이 아닙니다`).toBe("0px");
			await expect(style.outlineOffset, `${name}: 쉼 상태 링 offset 이 0 이 아닙니다`).toBe("0px");

			// ③ 두 축이 실제로 전환 대상인가.
			const property = style.transitionProperty;

			for (const animated of ANIMATED) {
				await expect(
					property.split(",").map((part) => part.trim()),
					`${name}: transition-property 에 ${animated} 가 없습니다 — 실제 값 "${property}"`,
				).toContain(animated);
			}

			// ④ 색이 알파 0 에서 시작하는가 — 이것이 없으면 링이 폭만으로 뜨고 계단이 보인다.
			// ④ 색이 알파 0 에서 시작하는가 — 이것이 없으면 링이 폭만으로 떠서 계단이 보인다.
			await expect(
				parseSrgb(style.outlineColor).alpha,
				`${name}: 쉼 상태 링 색의 알파가 0 이 아닙니다 — 실제 값 "${style.outlineColor}"`,
			).toBe(0);

			// ⑤ 시간이 0 이면 선언이 있어도 안 움직인다.
			await expect(
				style.transitionDuration.split(",").some((part) => part.trim() !== "0s"),
				`${name}: transition-duration 이 전부 0s 입니다 — 실제 값 "${style.transitionDuration}"`,
			).toBe(true);
		}
	},
};
