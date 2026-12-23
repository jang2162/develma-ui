import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { readDsFocusRingMetrics, readRingMetrics } from "../test-utils/focusRing.ts";
import { settleTransitions } from "../test-utils/settleTransitions.ts";

/**
 * 회귀 가드 — **포커스 링의 값이 한 자리(`@utility focus-ring`)에서 오는가.**
 *
 * ## 왜 이 가드가 필요한가
 *
 * 이 저장소의 `outline-offset` 은 문맥별 결정이고, 실측 결과 **세 무리**로
 * 갈려 있었다 —
 *
 * | 무리 | offset | 왜 |
 * | --- | --- | --- |
 * | 바깥 | `+1` | 단독으로 서는 컨트롤 — Button · InputBox 계열 · Select · Combobox · DatePicker · Checkbox · RadioGroup · Switch · ColorPicker 스와치, 그리고 **`segmentCva`**(단독이 아닌데 여기 있는 이유는 바로 아래) (`Toast`·`Link` 는 아직 `+2` 다) |
 * | 안쪽 | 음수 | 조상의 `overflow-hidden` 에 잘리거나 이웃과 겹친다. `-1`(slider thumb·file-upload) 과 `-2`(`accordion.styles.ts`·`sidebar.styles.ts`)가 각각 그 이유를 docblock 에 적고 있다 |
 * | **없음** | `0` | **이유가 어디에도 안 적혀 있었다** — Button · InputBox · Select · Combobox · DatePicker |
 *
 * **`segmentCva` 는 안쪽에서 바깥으로 옮겨 왔다**. 그 무리의 기준은 "단독으로
 * 서는가" 가 아니라 **눈금이 `focus-ring` 인가** 다 — 세그먼트는 트랙 안에 있으므로 단독이
 * 아니고, 링이 닿는 면도 `surface-0` 이 아니라 트랙 `surface-2` 다. 옮긴 이유는 잘림이
 * 아니라 **보이는가**였다: `-outline-offset-1` 은 링을 타일 **안쪽**에 그리는데,
 * `ChoiceGroup` 의 기본 색이 `primary` 라 그 안쪽이 `bg-accent` 였다 — 파랑 링이 보라
 * 채움 위에 얹혀 **1.0336:1**(실측)로 사실상 안 보였다. 양수로 옮기면 링이
 * 트랙 위로 나와 **3.1530:1** 이 된다. `Tests/FocusRingContrast` 의 기준면 표와 같은 값이다.
 *
 * 셋째 무리가 어긋난 자리였다. 같은 폼에서 탭으로 훑으면 Checkbox 는 2px 떠 있고 그 옆
 * 버튼·입력은 딱 붙어 있다.
 *
 * 셋째 무리를 고친 뒤에도 **같은 두 값이 13파일에 복제된 채** 남아, 한 곳만 고치는 사고가
 * 반복됐다. 그래서 값을 `ui.css` 의 `@utility focus-ring` 하나로 모았다 — 굵기·offset 과,
 * bare 로 얹히는 자리 때문에 `outline-style` 까지다(근거는 그 docblock).
 *
 * ## 무엇을 잠그는가 — 두 조각
 *
 * 1. **`UtilityDefinesRingValues`** — 유틸리티 **자신**이 정의대로 값을 내는가. 프로브 요소에
 *    클래스 하나만 붙여 계산값을 읽으므로 소비자를 거치지 않는다. 여기만 **절대값**이다.
 * 2. **`StandaloneControlsShareOffset`** — 단독 컨트롤들이 그 값을 **그대로** 쓰는가.
 *    참조는 Checkbox 가 아니라 **프로브**다 — 소비자 하나가 이탈하면 그것만 실패하므로
 *    실패 메시지가 범인을 지목한다(참조를 소비자로 두면 참조가 이탈했을 때 나머지가 전부
 *    빨개져 범인이 가려진다).
 *
 * 눈금을 바꾸려면 유틸리티와 **절대값 접지 넷**을 함께 고쳐야 한다 — 1 의 단언, 그리고
 * `Select`·`Combobox`·`DatePicker` 의 `FocusVisibleRing` 이 각자 박아 둔 `1px` 이다(실측:
 * 유틸리티 offset 을 `3px` 로 바꾸면 그 넷만 빨개지고 2 는 통과한다). 의도한 마찰이다 —
 * 값 하나가 화면 전체를 움직이므로 그 변경이 조용히 지나가면 안 된다.
 *
 * ## 이 가드가 못 잡는 것 (장부)
 *
 * - **값만 베껴 리터럴로 되돌리는 것.** 어느 소비자가 `focus-ring` 을 떼고
 *   `outline-2 outline-offset-1` 을 도로 적어도 계산값이 같으므로 **초록이다.** 값 대조
 *   가드의 본성이라 막을 수 없다 — 같은 성질이 `Tests/InputShellContract` 장부에도 있다.
 *   막히는 것은 값이 **다른** 리터럴로 갈라지는 순간뿐이다.
 * - **`Select` · `Combobox` · `DatePicker`** 는 여기서 안 잰다. 셋 다 `InputBox` 를 쓰지
 *   않고 자기 base 에 링을 따로 배선하며(실측), RAC 포커스 진입 방식도 제각각이라
 *   각자의 `FocusVisibleRing` 스토리가 같은 축을 잰다
 * - **`ColorPicker` 스와치**도 안 잰다. 링을 그리는 것이 `role="option"` 이라 Tab 이 아니라
 *   listbox 진입 + 방향키가 필요해 위 탭 순회에 섞이지 않는다.
 *   `Primitives/Forms/ColorPicker` 의 `FocusVisibleRing` 이 맡는다
 * - **안쪽(음수) 무리**는 대상이 아니다. 그쪽은 잘림·겹침 때문에 의도적으로 음수이고
 *   `focus-ring` 을 쓰지 않는다
 * - **`segmentCva` 를 쓰는 둘**(`SegmentedControl` 의 `Segment` · `ChoiceGroup` 의 `Choice`)
 *   **도 여기서 안 잰다 — 위 표에서는 바깥 무리인데도 그렇다.** 이 스토리가 훑는 것은
 *   **단독으로 서는** 컨트롤이고, 세그먼트는 트랙 안의 항목이라 그 무리가 아니다. 링이 닿는
 *   면부터 다르다 — 여기 다섯은 페이지 배경(`surface-0`)이고 세그먼트는 트랙(`surface-2`)이다.
 *
 *   **탭 순회 형태도 둘이 서로 다르다**(실측) — `ChoiceGroup` 은 RAC
 *   `RadioGroup` 이라 **roving tabindex** 다(`tabindex` 가 선택 항목만 `0`, 나머지 `-1`).
 *   즉 그룹 전체가 탭 정지 하나이고 `Tab` 이 들어가는 곳은 "다음 컨트롤" 이 아니라 그 그룹의
 *   **선택된** 항목이다. 반면 `SegmentedControl` 은 RAC `ToggleButtonGroup`(→`useToolbar`)
 *   이라 **세그먼트마다 `tabindex="0"`** 이다 — 항목 수만큼 탭 정지가 생긴다. 어느 쪽이든
 *   여기 순회에 섞으면 재는 대상이 렌더 순서가 아니라 선택 상태·항목 수를 타게 되어, 이
 *   스토리가 잠그는 문장("탭 순서대로 다음 컨트롤을 잰다")이 깨진다.
 *
 *   그래서 `Primitives/Actions/SegmentedControl` 과 `Primitives/Forms/ChoiceGroup` 의
 *   `FocusVisibleRing` 이 **같은 프로브 대조**(`readDsFocusRingMetrics`)로 각자 잰다 —
 *   `Select`·`Combobox`·`DatePicker`·`ColorPicker` 에 이미 쓰던 방식 그대로다.
 *   **다만 그 둘은 프로브 대조라 절대값을 베끼지 않는다** — 위 "절대값 접지 넷" 이 다섯으로
 *   늘지 않는다. 그 둘은 여기에 **없는 축**도 하나 더 가진다: 링이 실제로 닿는 면 위에서
 *   **대비 3:1**(`expectRingVisibleOnItsBackdrop`). 이번 결함이 값 축 셋을 전부 통과한 채로
 *   났기 때문이다
 * - **`twMerge` 가 `focus-ring` 을 병합에서 놓치는 것**은 여기서 안 본다. bare 로 얹는
 *   `Checkbox`·`Radio`·`Switch` 는 여기서 계산값으로 드러나지만, 병합 출력 자체는
 *   `Tests/TwMergeContract` 의 `CustomUtilityMerge` 가 잰다
 * - 링이 실제로 **잘리지 않는지**(조상 `overflow-hidden`)는 안 본다. 계산 스타일로는
 *   보이지 않는 축이다
 */
const meta = {} satisfies Meta;
export default meta;

/**
 * 링이 배선된 요소를 찾는다 — `outline-style: solid` 인 것.
 *
 * **폭으로 거르지 않는다.** 링이 0 → 2px 로 자라므로(`Tests/FocusRingTransition`) 포커스
 * 직후 폭은 보간 중간값이고, `width !== "0px"` 로 거르면 타이밍에 따라 0개가 잡힌다.
 * 반면 `outline-style` 은 쉼·포커스 양쪽에서 `solid` 로 고정이라 결정적이다.
 */
const ringElementIn = (root: HTMLElement): HTMLElement => {
	const candidates = [root, ...root.querySelectorAll<HTMLElement>("*")].filter(
		(element) => getComputedStyle(element).outlineStyle === "solid",
	);

	if (candidates.length !== 1) {
		throw new Error(`링을 그리는 요소가 정확히 하나가 아닙니다(${candidates.length}개) — 측정 대상이 모호합니다`);
	}

	return candidates[0]!;
};

/**
 * 단독으로 서는 컨트롤 다섯이 **프로브와 같은 값**으로 링을 그리는가.
 *
 * RAC 는 키보드 모달리티에서만 링을 세우므로 진짜 `Tab` 으로 순회한다 — 순서는 렌더 순서다.
 */
export const StandaloneControlsShareOffset: StoryObj = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col items-start gap-3">
			<Checkbox>체크박스</Checkbox>
			<Button label="버튼" />
			<TextInput defaultValue="입력" />
			<Switch>스위치</Switch>
			<RadioGroup aria-label="라디오">
				<Radio value="a">라디오</Radio>
			</RadioGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const expected = readDsFocusRingMetrics();

		// 접지("프로브가 링을 그리는가")는 `readDsFocusRingMetrics` 안에 있다 — 대조 기준을
		// 쓰는 자리가 여럿이라(여기 · `ChoiceGroup` · `SegmentedControl` 의 `FocusVisibleRing`)
		// 접지를 호출자마다 베끼면 그중 하나만 빠져도 조용히 공허해진다.
		// 절대값 자체는 `UtilityDefinesRingValues` 가 맡는다(여기서 두 번 적지 않는다).

		/**
		 * `Tab` 으로 다음 컨트롤에 들어가 그 컨트롤이 그리는 링을 잰다.
		 *
		 * offset 은 0 에서 자라므로 **전이를 끝낸 뒤** 잰다 — `waitFor` 는 스쳐가는 중간값에
		 * 걸려 통과할 수 있다(`settleTransitions` docblock 의 실측).
		 */
		const tabAndMeasure = async (name: string, focusable: HTMLElement, ring: HTMLElement) => {
			await waitFor(() => expect(focusable).toHaveFocus());
			await settleTransitions(ring);

			const actual = readRingMetrics(ring);

			await expect(actual.offset, `${name} 의 링 offset 이 @utility focus-ring(${expected.offset})과 다릅니다.`).toBe(
				expected.offset,
			);
			await expect(actual.width, `${name} 의 링 굵기가 @utility focus-ring(${expected.width})과 다릅니다.`).toBe(
				expected.width,
			);
			await expect(actual.style, `${name} 의 링 style 이 @utility focus-ring(${expected.style})과 다릅니다.`).toBe(
				expected.style,
			);
		};

		// ① Checkbox — 링은 label 안의 상자 span 이 그린다.
		await userEvent.tab();

		const checkbox = canvas.getByRole("checkbox");

		await tabAndMeasure("Checkbox", checkbox, ringElementIn(checkbox.closest("label") as HTMLElement));

		// ② Button — 자기 자신이 그린다.
		await userEvent.tab();

		const button = canvas.getByRole("button", { name: "버튼" });

		await tabAndMeasure("Button", button, button);

		// ③ InputBox — 링은 input 이 아니라 래퍼가 그린다.
		await userEvent.tab();

		const input = canvas.getByDisplayValue("입력");
		const wrapper = input.closest(".input-field-wrapper");

		await expect(wrapper, "InputBox: .input-field-wrapper 를 못 찾았습니다").not.toBeNull();
		await tabAndMeasure("InputBox", input, wrapper as HTMLElement);

		// ④ Switch — 링은 트랙 span 이 그린다. `Checkbox` 와 달리 bare `focus-ring` 이
		//    `twMerge` 로 얹히는 자리라, 병합이 깨지면 여기서 폭 0px 로 드러난다.
		await userEvent.tab();

		const switchEl = canvas.getByRole("switch");

		await tabAndMeasure("Switch", switchEl, ringElementIn(switchEl.closest("label") as HTMLElement));

		// ⑤ Radio — 〃.
		await userEvent.tab();

		const radio = canvas.getByRole("radio", { name: "라디오" });

		await tabAndMeasure("Radio", radio, ringElementIn(radio.closest("label") as HTMLElement));
	},
};
