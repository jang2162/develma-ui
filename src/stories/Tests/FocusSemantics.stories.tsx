import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen } from "storybook/test";

import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { DatePicker } from "../../primitives/date-picker/DatePicker.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 회귀 가드 — **넷이 "포커스"를 같은 규약으로 표현하는가.**
 *
 * ## 왜 이 가드가 필요한가
 *
 * 값(굵기·offset)은 `@utility focus-ring` 이, 쉼 상태는 `Tests/InputShellContract` 가 이미
 * 잠근다. 잠기지 않은 것은 **"언제 켜지는가"** 와 **"어떻게 보이는가"** 다 — 둘 다 상호작용
 * 뒤의 계산값이라 정적 검사로는 원리적으로 안 보인다. 실제로 이 축이 비어 있는 동안 결함
 * 셋이 살아 있었다:
 *
 * - `Select` 의 `data-[open]:border-accent` 가 **죽은 셀렉터**였다(RAC 는 `data-open` 을
 *   루트에 붙이는데 `triggerCva` 는 `Button` 에 있다) — 테두리가 어떤 상태에서도 안 바뀌었다
 * - 마우스만으로 열고 닫으면 `Select`·`Combobox` 가 **신호를 전부 잃었다**(링 0 + 테두리 기본)
 * - `DatePicker` 는 캘린더 버튼에 Tab 하면 **이중 링**이 그려졌다
 *
 * ## 두 축 — "언제" 와 "어떤 색"
 *
 * 앞의 넷(`MouseClick`·`KeyboardTab`·`PointerOnlyRoundTrip`·`NoDoubleRingOnCalendarButton`)은
 * **언제 켜지는가**를 잰다. 마지막 `SemanticRingColor` 는 **어떤 색으로 켜지는가**를 잰다 —
 * 링 색이 `color` 마다 갈리고(그 규칙과 근거는 그 스토리의 docblock), 갈리는 값이 화면에서
 * "옅은 파랑 대 진한 파랑" 이라 눈으로는 잘 안 잡히기 때문이다.
 *
 * **`InputBox` 는 그 스토리에서 재지 않는다 — 두 벌이 되기 때문이다.** 그쪽 링 색은
 * `Primitives/Forms/TextInput` 의 `DefaultStyleRingColor` 가 이미 같은 방식(참조 스와치
 * 대조)으로 잠근다. `InputBox` 의 링은 `color` 변형이 아니라 `inputFieldStyle` 과의
 * `compoundVariants` 교차에서 나오므로 그 축(`default`+`default` 만 글로우 ·
 * `plain`/`fill`/`underline` 계열은 전역 파랑)과 함께 있는 자리가 맞다.
 * **여기와 저기를 합치거나 서로를 베끼지 말 것.**
 *
 * ## 측정 규약 (어기면 조용히 거짓이 된다)
 *
 * **반드시 `trustedUserEvent()`.** RAC 의 `handleFocusEvent` 는 `!e.isTrusted` 면 즉시
 * return 하므로 합성 이벤트로는 모달리티가 안 바뀐다. 게다가 RAC 의 전역 `currentModality`
 * 초기값이 `null` 이고 `isFocusVisible()` 이 `currentModality !== "pointer"` 라, 아무 사용자
 * 이벤트 없이 `el.focus()` 만 하면 **"키보드 포커스"로 잡히는 거짓 양성**이 난다.
 *
 * **링이 없음을 폭으로 판정하지 않는다.** `outline-style: none` 인 요소의 계산된
 * `outline-width` 는 `0px` 가 아니라 초기값 `medium`(3px)이다. `outlineStyle` 을 함께 잰다.
 *
 * **팝오버 항목은 `screen` 으로 찾는다.** RAC `Popover` 는 포털이라 항목이 `canvasElement`
 * 밖(`document.body` 아래)에 그려진다 — `within(canvasElement)` 로는 안 잡힌다.
 *
 * **`SemanticRingColor` 만 신뢰 이벤트를 안 쓴다 — 재는 축이 다르기 때문이다.** 위 문단이
 * 경고하는 거짓 양성은 "사용자 이벤트 없이 `el.focus()` 만 해도 링이 켜진다"는 것인데,
 * **언제** 켜지는가를 재는 앞의 넷에게는 그것이 치명적이고 **어떤 색인가**를 재는 그 스토리
 * 에게는 그것이 곧 측정 조건이다(링이 켜져야 색이 보인다). 대신 색을 읽기 전에 링이 실제로
 * 켜졌는지(`solid` + `2px`)를 먼저 접지한다 — 안 켜졌으면 `outline-transparent` 를 읽고
 * "매핑이 틀렸다"는 엉뚱한 실패 메시지가 나오기 때문이다.
 *
 * ## 이 가드가 못 잡는 것 (장부)
 *
 * - **다크 모드** — 라이트만 잰다. 링·테두리 토큰은 모드 간 재선언되지 않지만
 *   `border-border` 는 값이 다르다
 * - **터치·펜·가상(스크린리더) 모달리티** — RAC 는 터치·펜을 `pointer` 로 묶지만 실측 아님.
 *   `virtual` 은 재현 방법이 없다
 * - **`NumberInput`** — `InputBox` 를 공유하는 전이적 소비자라 같은 변경을 받지만 여기서 직접
 *   렌더하지 않는다. (`TimeInput` 은 **`SemanticRingColor` 가 렌더한다** — `fieldCva` 를
 *   `DatePicker` 와 공유하는 것이 갈리는 사고를 그 스토리가 잡는다. 앞의 넷은 여전히 안 잰다)
 * - **`InputBox` 의 링 색** — 위 "두 축" 절대로 `DefaultStyleRingColor` 의 몫이다
 * - **링 색의 대비 그 자체** — `SemanticRingColor` 는 "매핑대로인가"만 잰다. 다만 시멘틱 6색이
 *   가리키는 전역 링 토큰의 대비(3:1 \~ 6:1)는 `Tests/FocusRingContrast` 가 잠그므로, 그 토큰을
 *   **가리키는지**만 확인하면 대비가 전이적으로 따라온다. `default` 글로우의 대비는 아무도 안
 *   잰다 — 주 신호가 `border-accent` 라서다. 실측으로 확인했다
 * - **소비처가 `className` 으로 덮은 경우**
 * - **`el.focus({ focusVisible: false })` 경로** — 여기서는 신뢰 이벤트로만 포커스를 옮기므로
 *   안 지난다. `InputBox` 는 그 요청을 **무시하고** 링·테두리를 켜는데(`:focus` 를 쓰기
 *   때문이다), 그것이 현행이자 이월이다 — 근거는 `INPUT_SHELL_BORDER` 의 docblock
 * - **값만 베껴 리터럴로 되돌리는 것** — 값 대조 가드의 본성이라 막을 수 없다
 */
const meta = {} satisfies Meta;

export default meta;

/** 껍데기 요소를 찾는 규칙 — 넷 다 `data-shell` 마커 안에서 찾아 오검출을 없앤다. */
const shells = (root: HTMLElement) => ({
	InputBox: root.querySelector<HTMLElement>(".input-field-wrapper")!,
	Select: root.querySelector<HTMLElement>('[data-shell="select"] button')!,
	// `> *` 로 잡으면 RAC 가 먼저 심는 `<template>` 이 걸린다(실측: `border=rgb(0, 0, 0)` ·
	// `outline=none/3px`). 그 요소는 테두리도 링도 없으므로 **`off` 를 기대하는 링 단언은 조용히
	// 통과하고**, 테두리 단언은 참조 스와치와 안 맞아 요란하게 실패한다 — 위험한 것은 조용한
	// 쪽이다. 껍데기는 `AriaComboBox` 루트, 즉 입력의 부모다(기존 `Primitives/Forms/Combobox`
	// 의 `FocusVisibleRing` 과 같은 기준).
	Combobox: root.querySelector<HTMLElement>('[data-shell="combobox"] input')!.parentElement!,
	DatePicker: root.querySelector<HTMLElement>('[data-shell="datepicker"] [role="group"]')!,
});

/**
 * 링이 켜졌는지 — 폭이 아니라 style+width 를 함께 본다(장부 참고).
 *
 * **재기 전에 전이를 끝낸다.** 링은 `transition-focus` 로 0 → 2px 를 **자라며** 지나가므로
 * 그냥 재면 보간 중간값이 잡힌다(실측: 클릭 직후 `1px`). `settleTransitions` 의 docblock 이
 * 같은 함정을 기록하고 있다.
 */
const ringOf = async (el: HTMLElement) => {
	await settleTransitions(el);
	const s = getComputedStyle(el);
	return s.outlineStyle === "solid" && s.outlineWidth !== "0px" ? s.outlineWidth : "off";
};

/** 테두리 신호는 계산된 `borderTopColor` 로 읽는다. `border-color` 도 전이 대상이라 함께 접지한다. */
const borderOf = async (el: HTMLElement) => {
	await settleTransitions(el);
	return getComputedStyle(el).borderTopColor;
};

/**
 * 색 기대값은 **참조 스와치에서 읽는다.** 리터럴(`rgb(195,196,199)`)을 박으면 팔레트가
 * 바뀔 때 이 가드가 먼저 깨지는 것이 아니라 **틀린 값을 지키게** 된다.
 *
 * **표기를 `rgb()` 로 접지하지 않는다**. 원래 `/^rgba?\(/` 를 걸고 있었는데
 * `--color-outline-variant` 가 `color-mix(in oklab, …)` 로 바뀌자 브라우저가 `oklab(…)` 으로
 * 직렬화해 **가드가 실패가 아니라 모듈 로드 예외로 죽었다.** 아래 `readRingSwatch` 가 글로우
 * 때문에 이미 같은 자리를 지나갔고 결론도 같다 — 표기는 관측값과 기대값이 **같은 경로**로
 * 나오므로 문자열 대조가 그대로 성립하고, 접지가 실제로 걸러야 하는 것("색이 안 나온다")은
 * 아래 `assertSwatchesAreDistinct` 가 잡는다.
 */
const readSwatch = (className: string): string => {
	const probe = document.createElement("span");
	probe.className = className;
	document.body.append(probe);
	try {
		const color = getComputedStyle(probe).borderTopColor;
		expect(color, `참조 스와치(${className})가 색을 내지 않습니다 — 측정 조건이 틀렸습니다.`).not.toBe(
			"rgba(0, 0, 0, 0)",
		);
		return color;
	} finally {
		probe.remove();
	}
};

const BORDER_REST = readSwatch("border-control border");

const BORDER_FOCUS = readSwatch("border-focus border");

/**
 * 모든 play 의 첫 줄에서 부른다 — 두 참조 스와치가 갈리지 않으면 **테마 CSS 가 안 붙은 것**이고,
 * 그러면 둘 다 초기값(`rgb(0, 0, 0)`)이라 기대값과 관측값이 나란히 틀린 채로 통과한다.
 * `readSwatch` 의 `/^rgba?\(/` 만으로는 그 상태를 못 가른다.
 */
const assertSwatchesAreDistinct = () => {
	expect(BORDER_REST, "참조 스와치 둘이 같은 색입니다 — 테마 CSS 가 로드되지 않았습니다.").not.toBe(BORDER_FOCUS);
};

const Fixture = () => (
	<div className="flex flex-col gap-4 p-4">
		<TextInput aria-label="입력" />
		<div data-shell="select">
			<Select aria-label="선택" placeholder="고르기">
				<SelectItem id="a">가</SelectItem>
				<SelectItem id="b">나</SelectItem>
			</Select>
		</div>
		<div data-shell="combobox">
			<Combobox aria-label="콤보">
				<ComboboxItem id="a">가</ComboboxItem>
				<ComboboxItem id="b">나</ComboboxItem>
			</Combobox>
		</div>
		<div data-shell="datepicker">
			<DatePicker aria-label="날짜" />
		</div>
	</div>
);

/**
 * 마우스로 클릭했을 때 — 텍스트 입력 셋은 **링도 테두리도** 켜진다.
 *
 * `Select` 는 클릭하면 반드시 열려서 포커스가 목록으로 가므로 "클릭했지만 닫힌" 상태를
 * 이 스토리로는 만들 수 없다. 그 상태는 `PointerOnlyRoundTrip` 이 잰다.
 */
export const MouseClick: StoryObj = {
	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		assertSwatchesAreDistinct();

		const el = shells(canvasElement);

		await trustedUser.click(canvasElement.querySelector<HTMLElement>(".input-field-wrapper input")!);
		expect(await ringOf(el.InputBox), "InputBox: 마우스 클릭 시 링").toBe("2px");
		// 테두리 규약은 **모달리티 무관**이라 클릭에서도 켜져야 한다. 넷 중 `InputBox` 만
		// 이 축이 비어 있었다 — 나머지 셋은 아래 두 스토리가 잰다.
		expect(await borderOf(el.InputBox), "InputBox: 마우스 클릭 시 테두리").toBe(BORDER_FOCUS);

		await trustedUser.click(canvasElement.querySelector<HTMLElement>('[data-shell="combobox"] input')!);
		expect(await ringOf(el.Combobox), "Combobox: 마우스 클릭 시 링(텍스트 입력이므로 켜진다)").toBe("2px");

		await trustedUser.click(canvasElement.querySelector<HTMLElement>('[role="spinbutton"]')!);
		expect(await ringOf(el.DatePicker), "DatePicker: 마우스 클릭 시 링(세그먼트는 텍스트 입력 계열)").toBe("2px");
	},
};

/**
 * Tab 으로 진입했을 때 — 링이 켜져야 한다. 링 축은 안 바뀌었고(키보드는 원래
 * 넷 다 켜졌다), 테두리 축은 `Select`·`Combobox` 가 이때 새로 켜진다.
 */
export const KeyboardTab: StoryObj = {
	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		assertSwatchesAreDistinct();

		const el = shells(canvasElement);

		await trustedUser.keyboard("{Tab}");
		expect(await ringOf(el.InputBox), "InputBox: Tab 진입 시 링").toBe("2px");
		expect(await borderOf(el.InputBox), "InputBox: Tab 진입 시 테두리").toBe(BORDER_FOCUS);

		await trustedUser.keyboard("{Tab}");
		expect(await ringOf(el.Select), "Select: Tab 진입 시 링").toBe("2px");
		expect(await borderOf(el.Select), "Select: Tab 진입 시 테두리").toBe(BORDER_FOCUS);

		await trustedUser.keyboard("{Tab}");
		expect(await ringOf(el.Combobox), "Combobox: Tab 진입 시 링").toBe("2px");
		expect(await borderOf(el.Combobox), "Combobox: Tab 진입 시 테두리").toBe(BORDER_FOCUS);
	},
};

/**
 * 키를 한 번도 안 누르고 마우스로만 열고 닫았을 때 — **(c′) 구멍**.
 *
 * Esc 로 닫는 경로로는 이 구멍이 안 보인다. RAC 의 `FOCUS_VISIBLE_INPUT_KEYS` 가
 * `{Tab, Escape}` 라 **Esc 자체가 모달리티를 keyboard 로 뒤집어** 링을 켜기 때문이다.
 * 그래서 항목을 마우스로 골라 닫는다.
 *
 * 셋을 한 스토리에서 왕복시키는 이유는 **대조**다 — `DatePicker` 만 구멍이 없고
 * (`data-focus-within` 이 모달리티와 무관하다) 그 대비가 나머지 둘의 판정 근거가 된다.
 */
export const PointerOnlyRoundTrip: StoryObj = {
	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		assertSwatchesAreDistinct();

		const el = shells(canvasElement);

		// (1) Select — 트리거를 클릭해 열고, 항목을 마우스로 골라 닫는다.
		await trustedUser.click(el.Select);
		await trustedUser.click(await screen.findByRole("option", { name: "가" }));

		// 링은 모달리티 규약대로 꺼져 있는 것이 맞다(버튼은 키보드에만). 신호를 지는 것은 테두리다.
		expect(await ringOf(el.Select), "Select: 마우스 왕복 뒤 링").toBe("off");
		expect(await borderOf(el.Select), "Select: 마우스 왕복 뒤 테두리(포커스 신호)").toBe(BORDER_FOCUS);

		// (2) Combobox — 토글 버튼으로 열고, 항목을 마우스로 골라 닫는다.
		await trustedUser.click(canvasElement.querySelector<HTMLElement>('[data-shell="combobox"] button')!);
		await trustedUser.click(await screen.findByRole("option", { name: "가" }));

		// `Select` 와 갈리는 자리다 — 여기 포커스가 돌아가는 것은 **텍스트 입력**이라 CSS
		// `:focus-visible` 이 마우스 경로에도 매치된다. `Select` 의 트리거는 `<button>` 이라
		// 안 매치되고, 그래서 저쪽은 테두리 하나로 신호를 진다.
		expect(await ringOf(el.Combobox), "Combobox: 마우스 왕복 뒤 링").toBe("2px");
		expect(await borderOf(el.Combobox), "Combobox: 마우스 왕복 뒤 테두리(포커스 신호)").toBe(BORDER_FOCUS);

		// (3) DatePicker — 캘린더를 열고 날짜를 마우스로 골라 닫는다. 구멍이 없는 대조군이다.
		await trustedUser.click(canvasElement.querySelector<HTMLElement>('[data-shell="datepicker"] button')!);
		const dialog = await screen.findByRole("dialog");
		// 첫 셀은 앞달 잔여(`data-outside-month` + `data-disabled`)라 클릭이 안 먹는다(실측:
		// Playwright 가 `element is not enabled` 로 15초를 태운다). 고를 수 있는 칸으로 좁힌다.
		const day = dialog.querySelector<HTMLElement>('[role="button"]:not([data-disabled]):not([data-outside-month])')!;
		await trustedUser.click(day);

		expect(await borderOf(el.DatePicker), "DatePicker: 마우스 왕복 뒤 테두리(구멍 없음)").toBe(BORDER_FOCUS);
	},
};

/**
 * 캘린더 버튼에 Tab 했을 때 링이 **하나만** 그려지는가.
 *
 * 그룹이 `useFocusRing({within: true})` 라 안쪽 어디에 포커스가 있든 켜지고, 버튼도 자기
 * 링을 켠다 — 둘의 offset 이 1px / 0px 로 갈려 화면에서 겹친 두 겹으로 보였다.
 *
 * `focus()` → `Shift+Tab` → `Tab` 으로 가는 이유는 모달리티다. 맨 `focus()` 는 RAC 의
 * `currentModality` 를 안 건드리므로, 신뢰 키 이벤트로 **버튼에 도달**해야 측정이 성립한다.
 */
export const NoDoubleRingOnCalendarButton: StoryObj = {
	render: () => <Fixture />,

	play: async ({ canvasElement }) => {
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		assertSwatchesAreDistinct();

		const el = shells(canvasElement);
		const calendarButton = canvasElement.querySelector<HTMLElement>('[data-shell="datepicker"] button')!;

		calendarButton.focus();
		await trustedUser.keyboard("{Shift>}{Tab}{/Shift}");
		await trustedUser.keyboard("{Tab}"); // 키보드 모달리티로 버튼에 도달

		expect(document.activeElement, "캘린더 버튼에 포커스가 있어야 측정이 성립한다").toBe(calendarButton);
		expect(await ringOf(calendarButton), "캘린더 버튼: 자기 링은 켜진다").toBe("2px");
		expect(await ringOf(el.DatePicker), "DatePicker 그룹: 버튼 포커스 시 링이 겹치지 않는다").toBe("off");
	},
};
