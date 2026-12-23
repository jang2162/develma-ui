import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Field } from "../../form/Field.tsx";
import { ColorPicker } from "../../primitives/color-picker/ColorPicker.tsx";
import { TimeInput } from "../../primitives/date-picker/TimeInput.tsx";
import { PinInput } from "../../primitives/input/PinInput.tsx";
import { Choice, ChoiceGroup } from "../../primitives/selection/ChoiceGroup.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { captureConsoleErrors, domPropWarnings } from "../test-utils/consoleErrors.ts";

const meta: Meta = {};

export default meta;

type Story = StoryObj;

/**
 * 그룹 컨테이너로 새어 나간 비-DOM prop 을 잡는다.
 *
 * `useFieldControl`/`useFieldGroupControl` 은 컨트롤이 쓸 원시값을 통째로 돌려주므로, 나머지를
 * 그대로 스프레드하면 `isReadOnly`·`isRequired`(RAC 형태)나 `readonly`(훅이 만든 `readOnly` 와
 * 중복된 원본)가 컨테이너로 새어 나간다. **React 는 이런 prop 을 DOM 에 쓰지 않고 버린다** —
 * 남는 증상은 `console.error` 뿐이라, 속성 이름을 훑는 가드로는 원리적으로 못 잡는다
 * (`test-utils/consoleErrors.ts` 의 실측 참조).
 */
const consoleErrors: string[] = [];

const expectNoLeakedProps = () => {
	const leaks = domPropWarnings(consoleErrors);
	expect(leaks, `Field 계약 훅 산출이 컨테이너 DOM 으로 새어 나왔습니다:\n${leaks.join("\n")}`).toEqual([]);
};

/**
 * 그룹 루트의 속성 이름을 **기대 집합과 통째로** 대조한다(allowlist).
 *
 * denylist 로는 원리적으로 닫히지 않는다 — 목록에 없는 이름이 새면 그대로 통과한다.
 *
 * 순서는 React 의 속성 출력 순서라 계약이 아니므로 `Set` 으로 대조한다(vitest `toEqual` 은
 * `Set` 을 구조 비교한다). 개수도 함께 못박아 "집합은 같은데 개수가 다른" 경우를 남기지 않는다.
 */
const expectAttributeSet = (el: Element, expected: string[], what: string) => {
	const names = el.getAttributeNames();
	const message = `${what} 루트의 속성 집합이 기대와 다릅니다 — 소문자-문자열 prop 이 샜을 수 있습니다.`;

	expect(new Set(names), message).toEqual(new Set(expected));
	expect(names, message).toHaveLength(expected.length);
};

/** 참조 스와치가 일부러 흘리는 이름. 다른 스토리 파일과 겹치지 않게 고유하게 둔다. */
const LEAK_PROBE_NAME = "zzpinleakprobe";

// Field label ↔ selection group 연결 회귀 가드.
// Field 가 group 에 내려준 id 로 label 의 htmlFor / aria-labelledby 가 서로를 가리켜야 한다.
export const RadioGroupLabel: Story = {
	render: () => (
		<Field label="테마">
			<RadioGroup defaultValue="light">
				<Radio value="light">라이트</Radio>
				<Radio value="dark">다크</Radio>
			</RadioGroup>
		</Field>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("radiogroup");
		const labelledby = group.getAttribute("aria-labelledby");
		expect(labelledby).toBeTruthy();
		const label = document.getElementById(labelledby as string);
		expect(label?.textContent).toContain("테마");
		// Fix #1 검증: Field label의 htmlFor가 group의 id를 가리키는지 확인
		const htmlFor = label?.getAttribute("for");
		expect(htmlFor).toBeTruthy();
		expect(document.getElementById(htmlFor as string)).toBe(group);
	},
};

/**
 * `ChoiceGroup` 도 `useFieldGroupControl` 로 같은 계약 위에 선다 — 라벨·설명·필수가 전부
 * `Field` 에서 내려온다.
 *
 * **이 자리가 `SegmentedControl` 과 갈리는 핵심이다.** 그쪽은 이 훅을 쓰지 않아 `Field` 안에
 * 넣어도 **아무 경고 없이** 라벨 없는 컨트롤이 된다.
 *
 * `aria-required` 는 **단일선택에서만** 나온다 — `useRadioGroup` 이 그것을 내고
 * `useCheckboxGroup` 은 내지 않는다(실측: 그 파일에 `aria-required` 문자열이 없다). 이
 * 스토리는 단일이라 유효하다. 다중까지 재려면 그룹 `data-required` 를 봐야 한다.
 */
export const ChoiceGroupLabel: Story = {
	render: () => (
		<Field label="배송 방법" description="주문 후 변경할 수 없습니다" isRequired>
			<ChoiceGroup defaultValue="fast">
				<Choice value="fast">빠른배송</Choice>
				<Choice value="slow">일반배송</Choice>
			</ChoiceGroup>
		</Field>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접근명이 Field 의 라벨에서 온다
		const group = canvas.getByRole("radiogroup", { name: /배송 방법/ });
		expect(group, "Field 의 라벨이 그룹 접근명으로 배선되지 않았습니다.").toBeInTheDocument();

		const labelledby = group.getAttribute("aria-labelledby");
		expect(labelledby).toBeTruthy();
		expect(document.getElementById(labelledby as string)?.textContent).toContain("배송 방법");

		// 설명이 aria-describedby 로 이어진다
		const describedby = group.getAttribute("aria-describedby");
		expect(describedby, "aria-describedby 가 없습니다.").toBeTruthy();
		expect(document.getElementById(describedby as string)?.textContent, "설명 텍스트가 연결되지 않았습니다.").toContain(
			"주문 후 변경할 수 없습니다",
		);

		// isRequired 가 그룹에 전달된다
		expect(group, "isRequired 가 전달되지 않았습니다.").toHaveAttribute("aria-required", "true");
	},
};

// PinInput 은 자체 구현 그룹이다 — Field 의 id/aria 를 루트 role="group" 이 받고,
// native 상태(required/disabled)는 각 칸 <input> 으로 내려가야 한다.
export const PinInputLabel: Story = {
	render: () => (
		<Field label="인증번호" description="6자리를 입력하세요">
			<PinInput length={6} />
		</Field>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		const labelledby = group.getAttribute("aria-labelledby");
		expect(labelledby).toBeTruthy();
		const label = document.getElementById(labelledby as string);
		expect(label?.textContent).toContain("인증번호");
		expect(document.getElementById(label?.getAttribute("for") as string)).toBe(group);

		// 설명도 그룹에 배선된다
		const describedby = group.getAttribute("aria-describedby");
		expect(document.getElementById(describedby as string)?.textContent).toContain("6자리");
	},
};

export const PinInputFieldState: Story = {
	render: () => (
		<Field label="인증번호" isRequired isDisabled>
			<PinInput length={3} />
		</Field>
	),
	play: async ({ canvasElement }) => {
		const cells = [...canvasElement.querySelectorAll("input:not([type=hidden])")] as HTMLInputElement[];
		expect(cells).toHaveLength(3);
		expect(cells.every((c) => c.required)).toBe(true);
		expect(cells.every((c) => c.disabled)).toBe(true);
	},
};

/**
 * 누출 가드 — `readonly`(원본 prop)가 훅이 만든 `readOnly` 와 함께 남아 그룹으로 새는 회귀.
 * prop 을 직접 줘야 재현된다(Field context 경로는 `readonly` 키를 만들지 않는다).
 *
 * `readonly` prop 이름의 경고는 React 가 파일당 한 번만 내므로 **이 스토리가 그 이름의 첫 등장**이어야
 * 한다 — 아래 `ColorPicker` 계열보다 앞에 두는 이유다.
 */
export const PinInputNoLeakedProps: Story = {
	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => <PinInput aria-label="속성" length={2} readonly required disabled />,

	play: async ({ canvasElement }) => {
		const cells = [...canvasElement.querySelectorAll("input:not([type=hidden])")] as HTMLInputElement[];
		expect(cells.every((c) => c.readOnly && c.required && c.disabled)).toBe(true);

		expectNoLeakedProps();
	},
};

/**
 * 누출 가드 — **소문자-문자열 갈래.** 위 두 `NoLeakedProps` 가 못 잡는 갈래를 닫는다.
 *
 * `console.error` 팔은 원리적으로 이 갈래에 닿지 않는다. React 19.2.8 은 **소문자 이름 +
 * 문자열/숫자 값**인 미지 prop 을 경고 없이 **속성으로 그대로 써 버린다**(`test-utils/
 * consoleErrors.ts` 의 표). 이 워크트리에서 실제로 흘려 재현했다 —
 * `<PinInput my-prop="샘" aria-foo="바" />` 의 그룹 루트 속성이
 * `["role","class","aria-label","my-prop","aria-foo"]` 이고 `domPropWarnings` 는 `[]` 였다.
 *
 * **타입이 어디까지 막는지도 probe 로 나눠 쟀다**(JSX 위치, `PinInputProps` 는 닫힌 타입):
 *
 * | 넘긴 prop | typecheck |
 * | --------- | --------- |
 * | `placement="top-end"` (하이픈 없는 소문자) | **TS2322 로 막힘** |
 * | `showZero="x"` (camelCase) | **TS2322 로 막힘** |
 * | `my-prop="x"` · `aria-foo="x"` (하이픈) | **통과** ← 남는 구멍 |
 *
 * TS 가 하이픈이 든 JSX 속성명을 미지-속성 검사에서 제외하기 때문이다(저장소 기록된 함정).
 * 즉 이 갈래는 타입으로 닫히지 않고 **속성 전수만이 유일한 수단**이다.
 *
 * 겨냥하는 회귀는 구체적이다 — `PinInput` 은 훅 산출의 나머지를 `{...aria}` 로 그룹 `<div>` 에
 * 스프레드하므로, 소비 prop 을 destructure 에서 빠뜨리면 그대로 속성이 된다. `name` 이 그런
 * prop 이라 이 스토리가 `name="pin"` 을 넘긴다(변이: destructure 에서 `name` 을 빼면 이 가드만
 * FAIL 하고 console 팔은 조용하다 — 실행으로 확인).
 *
 * **참조 스와치가 측정 수단 자체를 검증한다.** 맨 `<div>` 에 소문자-문자열 미지 prop 을 일부러
 * 흘려 ⓐ `getAttributeNames()` 가 그것을 드러내고 ⓑ `console.error` 는 나지 않음을 먼저
 * 단언한다. 이 대조가 없으면 "아무것도 못 읽는 상태"에서도 아래 전수가 통과한다.
 *
 * 속성 팔은 경고 예산과 무관하다(경고가 애초에 안 난다) — 파일 내 배치에 영향받지 않는다.
 */
export const GroupRootAttributeAllowlist: Story = {
	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			{/* 측정 수단 검증용 — 우리 컴포넌트가 아니다. 소문자-문자열 미지 prop 을 일부러 흘린다. */}
			<div data-testid="probe" {...{ [LEAK_PROBE_NAME]: "샘" }} />

			<Field label="인증번호" description="설명" isRequired isReadOnly isInvalid errorMessage="틀림">
				<PinInput name="pin" length={2} />
			</Field>
			<Field label="브랜드 색" isRequired isReadOnly>
				<ColorPicker defaultValue="#3B82F6" />
			</Field>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ① 측정 수단이 살아 있다 — 흘린 소문자-문자열 prop 이 속성으로 드러난다.
		expectAttributeSet(canvas.getByTestId("probe"), ["data-testid", LEAK_PROBE_NAME], "참조 스와치");

		// ② 그리고 그 갈래는 console 로는 안 잡힌다 — 속성 팔이 필요한 이유가 이것이다.
		expect(
			domPropWarnings(consoleErrors),
			"소문자-문자열 갈래가 경고를 냈습니다 — React 동작이 바뀌었다면 이 스토리의 전제를 다시 재야 합니다.",
		).toEqual([]);

		// ③ 그룹 루트 전수(allowlist). `name` 은 각 칸/hidden input 의 것이지 그룹의 것이 아니다.
		const [pinGroup, colorGroup] = canvas.getAllByRole("group");
		expectAttributeSet(
			pinGroup as Element,
			["role", "id", "class", "data-readonly", "aria-labelledby", "aria-describedby", "aria-invalid"],
			"PinInput",
		);
		expectAttributeSet(colorGroup as Element, ["role", "id", "aria-labelledby", "class"], "ColorPicker");
	},
};

// 읽기전용 Field 는 별도 스토리다 — context 경로로도 각 칸에 readOnly 가 내려가는지 본다.
export const PinInputReadOnlyField: Story = {
	render: () => (
		<Field label="인증번호" isReadOnly>
			<PinInput length={3} defaultValue="123" />
		</Field>
	),
	play: async ({ canvasElement }) => {
		const cells = [...canvasElement.querySelectorAll("input:not([type=hidden])")] as HTMLInputElement[];
		expect(cells.every((c) => c.readOnly)).toBe(true);
	},
};

// TimeInput 은 RAC 이 DateInput group 에 id 를 얹는다(실측) — 그 경로가 끊기면 여기서 FAIL.
export const TimeInputLabel: Story = {
	render: () => (
		<Field label="예약 시각">
			<TimeInput hourCycle={24} />
		</Field>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		const labelledby = group.getAttribute("aria-labelledby");
		expect(labelledby).toBeTruthy();
		const label = document.getElementById(labelledby as string);
		expect(label?.textContent).toContain("예약 시각");
		expect(document.getElementById(label?.getAttribute("for") as string)).toBe(group);

		// aria-label 자기참조 오염 접지 — Field 라벨이 있으면 입력 자체의 aria-label 은 떨어져야 한다.
		expect(group.hasAttribute("aria-label")).toBe(false);
	},
};

/**
 * 누출 가드 — `ColorPicker` 는 `isReadOnly`/`isRequired` 를 소비하지 않지만(RAC
 * `ColorSwatchPicker` 에 대응 prop 이 없다) `Field` 는 그것을 내려준다. 훅 산출을 통째로
 * 스프레드하면 RAC 형태 키가 그대로 컨테이너로 간다.
 */
export const ColorPickerNoLeakedProps: Story = {
	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<Field label="브랜드 색" isRequired isReadOnly>
			<ColorPicker defaultValue="#3B82F6" />
		</Field>
	),
	play: async () => {
		expectNoLeakedProps();
	},
};

// ColorPicker 는 RAC ColorPicker 가 DOM 을 렌더하지 않아(실측) 우리 role="group" 래퍼가 계약을 받는다.
export const ColorPickerLabel: Story = {
	render: () => (
		<Field label="브랜드 색">
			<ColorPicker defaultValue="#3B82F6" />
		</Field>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		const labelledby = group.getAttribute("aria-labelledby");
		expect(labelledby).toBeTruthy();
		const label = document.getElementById(labelledby as string);
		expect(label?.textContent).toContain("브랜드 색");
		expect(document.getElementById(label?.getAttribute("for") as string)).toBe(group);

		// 그룹 라벨만 있으면 팔레트와 입력을 구분할 수 없다 — 내부 컨트롤은 각자 접근명을 갖는다.
		expect(canvas.getByRole("listbox").getAttribute("aria-label")).toBe("색상 팔레트");
		expect(canvas.getByRole("textbox").getAttribute("aria-label")).toBe("HEX 색상 값");
	},
};
