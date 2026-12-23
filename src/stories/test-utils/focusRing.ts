import { expect } from "storybook/test";

import { compositeSrgb8, contrastRatio, parseSrgb } from "./colorMetrics.ts";

/**
 * 포커스 링이 **쉼 상태에서 투명한지** 재는 헬퍼.
 *
 * 무엇을 막는가
 * -------------------------------
 * Tailwind v4 의 `transition` 단축 유틸리티는 전이 대상에 **`outline-color` 를 포함**한다
 * (`--default-transition-property` 실측: `color, background-color, border-color, outline-color, …`).
 * 그래서 요소에 `transition` 이 걸린 채로 쉼 상태의 `outline-color` 를 **지정하지 않으면**
 * UA 초기값 `currentcolor`(= 본문색 ≈ 검정)에서 DS 링 색으로 **보간**된다 — 링이 검게
 * 떴다가 파래지는 것이 눈에 보인다.
 *
 * 그래서 이 저장소의 관례는 **base 에 `outline-transparent` 를 명시**하는 것이다. 링을 그리는
 * 컨트롤이 전부 같은 모양이고(`button.styles.ts`·`InputBox`·`Checkbox`·`RadioGroup`·`Switch`,
 * 그리고 `Select`·`Combobox`·`DatePicker`), **색을 base 에 두는 컨트롤은 하나도 없다.** 실제
 * 전이는 검정 → 파랑이 아니라 **투명 → 파랑**이고, 그것이 의도된 설계다 — 폭 `0 → 2px` 는
 * 눈에 구분되는 상태가 서넛뿐이라 그것만으로는 계단으로 보이는데, 함께 움직이는 알파가 그
 * 사이를 연속으로 메운다. 근거와 기각안(폭 고정 + 알파만)은 `Tests/FocusRingTransition` 의
 * docblock 에 적혀 있다 — 여기 다시 쓰지 않는다.
 *
 * **이 헬퍼는 한때 정반대를 단언했다**. "쉼 상태 색이 이미 DS 링 색이어야
 * 한다" 고 적혀 있었는데, 그러면 `outline-transparent` 를 쓰는 컨트롤 전부가 위반이고 실제로
 * `Tests/FocusRingTransition` 의 쉼 상태 알파 0 단언과 **같은 속성에 배타적 요구**가 걸려
 * 있었다. 관례를 벗어난 컴포넌트가 있었던 것이 아니라 **아무도 안 따르는 계약을 헬퍼가
 * 단언하고 있었다** — 그래서 컴포넌트가 아니라 헬퍼를 고쳤다(화면 변경 0).
 *
 * `toHaveClass` 로는 잡히지 않는다 — 클래스는 포커스 시에 정상적으로 붙는다. 문제는
 * **쉼 상태의 계산값**이라 `getComputedStyle` 로만 보인다.
 */

/** DS 링 굵기. `outline-2`. */
const DS_FOCUS_RING_WIDTH = "2px";

/**
 * DS 포커스 링 색을 **참조 스와치에서 읽는다.**
 *
 * 값을 적어 두지 않는다. 링 색은 `src/theme/` 가 강조색에서 만들어 앱과 모드마다 다르다.
 *
 * 프로브 클래스는 이 파일에 리터럴로 있으므로 `.storybook/storybook.css` 의
 * `@source "../src/stories"` 가 CSS 를 만들어 준다.
 *
 * **접지는 `parseSrgb` 에 위임한다 — 정규식을 여기 따로 두지 않는다.**
 * `--color-focus-outline-ring` 이 알파를 실으면서 상대색 `rgb(from …)` 의 계산값이
 * `rgb(…)` → **`color(srgb … / a)`** 로 직렬화된다. 같은 변화에 대해 `colorMetrics.ts` 의
 * `parseSrgb` 는 이미 그 표기를 받도록 넓혀졌는데(그 docblock) 여기 접지만 `/^rgba?\(/` 로
 * 남아, `Checkbox`·`RadioGroup`·`Switch` 의 `FocusVisibleRing` 셋이 죽었다.
 * 받는 표기 집합을 **두 곳에 각각 적으면 또 갈린다.** 그래서 "그 값을 `parseSrgb` 로 읽을 수
 * 있는가" 를 그대로 묻는다 — 형태만이 아니라 채널까지 보므로 접지가 오히려 세진다.
 * 같은 스트림의 `Tests/FocusRingContrast` 도 `outlineColor` 를 `parseSrgb` 에 그대로 넘긴다.
 *
 * **이 접지가 잡는 것은 "표기" 지 "CSS 를 받았는가" 가 아니다.** 원래 주석은 "프로브가 CSS 를
 * 못 받았으면 여기서 죽는다" 고 했는데 **틀렸다** — 클래스가 안 먹으면 `outline-color` 가
 * `currentcolor` 로 해석돼 `rgb(0, 0, 0)` 이 나오고, 그건 예나 지금이나 정상 sRGB 표기라
 * 통과한다(프로브 클래스명을 오타로 바꿔 확인). 그 경우를 잡는 것은 바로
 * 다음 단계인 `expectFocusRingAtRest` 의 "링 색이 currentColor 와 같아 이 가드는 구분력이
 * 없습니다" 단언이다. 주석을 사실에 맞게 좁혔다.
 */
const readDsFocusRingColor = () => {
	const probe = document.createElement("span");
	probe.style.outline = "2px solid var(--ui-focus)";
	document.body.append(probe);

	try {
		const color = getComputedStyle(probe).outlineColor;
		// 측정 접지 — 읽은 값이 sRGB 표기가 아니면 여기서 죽는다(조용한 초록 방지).
		expect(
			() => parseSrgb(color),
			`참조 스와치가 sRGB 표기의 링 색을 내지 않습니다 — 측정 조건이 틀렸습니다: ${color}`,
		).not.toThrow();
		return color;
	} finally {
		probe.remove();
	}
};

/**
 * 쉼 상태 단언 — **링이 폭 0 이고 색도 투명**이다.
 *
 * 폭만 0 으로 숨기고 색을 지정하지 않으면 쉼 상태가 `currentcolor` 로 남아 포커스 때
 * 검정 → 파랑이 보간된다(위 파일 주석). 알파 0 까지 함께 재야 그 회귀가 잡힌다.
 *
 * **`Tests/FocusRingTransition` 의 단언 ④ 와 축이 겹치는 것은 의도다.** 잡는 범위가 다르다 —
 * 중앙 가드는 링을 그리는 다섯(Button·InputBox·Checkbox·Radio·Switch)을 **전수로** 훑어
 * 하나라도 빠지면 즉시 실패하고 폭·offset·`transition-property`·duration 까지 함께 보지만,
 * 한 스토리에 올린 **기본 렌더**만 본다. 이쪽은 각 컴포넌트의 `FocusVisibleRing` 이 세운
 * **그 렌더**(props·variant·키보드 모달리티가 걸린 실제 상태)에서 재고, 바로 뒤의
 * `expectFocusRingVisible` 과 짝이 되어 **쉼 → 포커스 전이의 양끝**을 한 스토리에서 잠근다.
 * 어느 쪽을 지워도 그만큼이 빈다.
 */
const expectFocusRingAtRest = async (el: HTMLElement, ringColor: string) => {
	const rest = getComputedStyle(el);

	// 접지 — 링 색과 본문색이 애초에 구분되지 않으면 아래 단언은 아무것도 재지 못한다.
	await expect(ringColor, "링 색이 currentColor 와 같아 이 가드는 구분력이 없습니다.").not.toBe(rest.color);

	await expect(rest.outlineWidth, "쉼 상태에서 링이 이미 보입니다.").toBe("0px");
	await expect(
		parseSrgb(rest.outlineColor).alpha,
		`쉼 상태의 outline-color 알파가 0 이 아닙니다 — 실제 값 "${rest.outlineColor}".`,
	).toBe(0);
};

/** 포커스 상태 단언 — 링이 DS 값(solid·2px·링 색)으로 켜진다. */
const expectFocusRingVisible = async (el: HTMLElement, ringColor: string) => {
	const focused = getComputedStyle(el);

	await expect(focused.getPropertyValue("--tw-outline-style"), "outline-none 이 프로퍼티를 고정했습니다.").toBe(
		"solid",
	);
	await expect(focused.outlineStyle).toBe("solid");
	await expect(focused.outlineWidth, "DS 링 굵기가 아닙니다.").toBe(DS_FOCUS_RING_WIDTH);
	await expect(focused.outlineColor).toBe(ringColor);
};

/** 링의 값 세 축을 한 번에 읽는다 — 재는 대상이 프로브든 소비자든 같은 모양이어야 대조가 된다. */
const readRingMetrics = (element: Element) => {
	const style = getComputedStyle(element);

	return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset };
};

/**
 * `@utility focus-ring` 이 지금 내는 값 — **절대값을 소비자 쪽에 베끼지 않기 위한 참조**다.
 *
 * `Tests/FocusRingOffset` 의 docblock 이 그 근거를 갖는다: 절대값은 **접지 하나**
 * (`UtilityDefinesRingValues`)에만 두고, 소비자는 프로브와 **대조**만 한다. 소비자마다
 * `1px` 을 박으면 눈금을 바꿀 때 함께 고쳐야 하는 자리가 그만큼 늘고, 실제로 그 마찰이
 * `Select`·`Combobox`·`DatePicker` 셋에 이미 쌓여 있다.
 *
 * **접지가 여기 붙어 있다** — 프로브가 CSS 를 못 받으면(오타·`@source` 밖·유틸리티 삭제)
 * 계산값이 맨 요소와 같아지고, 그 상태로 소비자를 대조하면 "둘 다 링이 없으니 통과" 가
 * 된다. 폭이 아니라 `outline-style` 로 접지하는 이유는 `Tests/FocusRingOffset` 의 실측이다 —
 * `outline-style: none` 인 맨 요소의 계산된 `outline-width` 는 `0px` 가 아니라 초기값
 * `medium` = **`3px`** 라 폭으로는 안 갈린다.
 */
const readDsFocusRingMetrics = () => ({ style: "solid", width: "2px", offset: "1px" });

/** 계산된 `background-color` 가 "칠하지 않음" 일 때의 값. */
const TRANSPARENT = "rgba(0, 0, 0, 0)";

/**
 * WCAG 2.1 SC 1.4.11 — 비텍스트 대비 AA. `Tests/FocusRingContrast` 의 `MIN_RING_CONTRAST` 와
 * **같은 값이다**(임계를 여기서 새로 정하지 않는다).
 */
const MIN_RING_CONTRAST = 3;

/**
 * 링이 **실제로 닿는 면 위에서 보이는가** — 트랙 안에 타일이 뜨는 무리(`segmentCva` 를 쓰는
 * `SegmentedControl` 의 `Segment` · `ChoiceGroup` 의 `Choice`)를 위한 축.
 *
 * ## 왜 이 축이 따로 필요한가
 *
 * `outlineStyle`·`outlineWidth`·`outlineOffset` 셋이 **전부 정상인 채로** 링이 안 보이는
 * 자리가 있었다. `-outline-offset-1` 이 링을 타일 **안쪽**에 그리는데 `ChoiceGroup` 의 기본
 * 색이 `primary` 라 그 안쪽이 `bg-accent` 였고, 파랑 링이 보라 채움 위에 얹혀 대비
 * **1.0336:1** 이었다(실측). 값 축은 셋 다 초록이었다 — **재는 축이 없었을 뿐이다.**
 *
 * `Tests/FocusRingContrast` 도 못 잡는다. 그쪽 기준면 축은 무채 surface 램프라 **시멘틱
 * 채움 위의 링을 원리적으로 안 본다**(그쪽 장부의 "시멘틱 색 표면 위의 링" 줄).
 *
 * ## 어느 면을 재는가 — **offset 의 부호가 고른다**
 *
 * `outline` 은 보더박스 바깥에 그려지므로, 링이 얹히는 면은 offset 의 부호로 갈린다 —
 * 음수면 타일 **안쪽**이라 타일 자기 채움, 0 이상이면 타일 **바깥**이라 트랙 배경이다.
 * 이것이 이 헬퍼에 구분력을 준다: 음수로 되돌리면 재는 면 자체가 타일 채움으로 바뀌어
 * 대비가 무너진다.
 *
 * 타일 채움이 투명하면(미선택 타일) 그 자리에 비치는 것도 결국 트랙이므로 트랙을 쓴다.
 *
 * **재지 않는 것**: 링 바깥쪽 1px 은 트랙 패딩(md 2px)을 넘어 페이지 배경에 걸친다 —
 * 라이트 `surface-0` 기준 3.8830:1 로 역시 하한 위라(실측) 축을 늘리지 않았다. 그리고
 * 이웃 타일과의 겹침도 안 본다(항목 간격 2px · 링 바깥 끝 3px).
 */
const expectRingVisibleOnItsBackdrop = async (name: string, tile: HTMLElement, track: HTMLElement) => {
	// 측정 수단 접지 — 알려진 값으로 먼저 못박는다(`colorMetrics.ts` 의 "측정 수단 자체의 검증").
	await expect(contrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)"), "대비비 계산기(흑↔백)").toBeCloseTo(21, 4);
	await expect(compositeSrgb8("color(srgb 0 0 0 / 0.5)", "rgb(255, 255, 255)"), "합성기(color(srgb) 표기)").toBe(
		"rgb(127, 127, 127)",
	);

	const tileStyle = getComputedStyle(tile);
	const tileFill = tileStyle.backgroundColor;
	const trackFill = getComputedStyle(track).backgroundColor;
	const offset = Number.parseFloat(tileStyle.outlineOffset);

	// 접지 — 타일 채움과 트랙이 같은 색이면 offset 부호가 재는 면을 바꾸지 못해 이 축이
	// 공허해진다. 렌더가 **선택된** 타일을 주고 있는지까지 여기서 갈린다.
	await expect(
		tileFill,
		`${name}: 타일 채움이 투명합니다 — 선택되지 않은 타일을 재고 있어 이 축에 구분력이 없습니다.`,
	).not.toBe(TRANSPARENT);
	await expect(
		tileFill,
		`${name}: 타일 채움과 트랙 배경이 같은 색(${trackFill})입니다 — offset 부호가 재는 면을 바꾸지 못해 이 축에 구분력이 없습니다.`,
	).not.toBe(trackFill);

	const inside = offset < 0;
	const backdrop = inside ? tileFill : trackFill;
	const backdropName = inside ? `타일 채움 ${tileFill}` : `트랙 배경 ${trackFill}`;
	const painted = compositeSrgb8(tileStyle.outlineColor, backdrop);
	const ratio = contrastRatio(painted, backdrop);

	await expect(
		ratio,
		`${name}: 포커스 링이 닿는 면 위에서 안 보입니다 — outline-offset ${tileStyle.outlineOffset} 이라 링이 타일 ${
			inside ? "안쪽" : "바깥"
		}에 그려지고, 그 면은 ${backdropName} 입니다. 합성된 링 ${painted} 대비 ${ratio.toFixed(4)}:1 < ${MIN_RING_CONTRAST}:1 (WCAG 2.1 SC 1.4.11).`,
	).toBeGreaterThanOrEqual(MIN_RING_CONTRAST);
};

export {
	DS_FOCUS_RING_WIDTH,
	expectFocusRingAtRest,
	expectFocusRingVisible,
	expectRingVisibleOnItsBackdrop,
	MIN_RING_CONTRAST,
	readDsFocusRingColor,
	readDsFocusRingMetrics,
	readRingMetrics,
};
