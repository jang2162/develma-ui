import type { Meta, StoryObj } from "@storybook/react-vite";
import { getSchema } from "cva/tools";
import { expect, userEvent, within } from "storybook/test";

import type { BUTTON_SIZING, BUTTON_STYLE, DEFAULT_SHAPE } from "../../constant.ts";
import { type BUTTON_COLOR, type BUTTON_CORE_SIZE, buttonCva } from "../../primitives/button.styles.ts";
import { Button } from "../../primitives/Button.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";

/**
 * `button.styles.ts`(버튼 코어) 자체를 겨냥한 회귀 가드.
 *
 * 소비자가 많다 — `Button`·`IconButton`·`ToggleButton`·`SplitButton`·`FAB`.
 * 그래서 각 컴포넌트 스토리가 아니라 여기(코어 단일 출처)에 둔다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

/**
 * 축 값은 **손으로 나열하지 않는다.**
 *
 * `cva` 는 설정을 `component.config` 에 보존하고 공개 API `getSchema()` 가 그것을 타입까지
 * 붙여 돌려준다. 그래서 `buttonCva` 에 variant 값이 하나 늘면 아래 조합이 **자동으로** 는다 —
 * 손으로 적은 배열은 새 값이 추가돼도 조용히 옛 조합만 훑었다(이 가드의 원래 사각지대).
 */
const AXES = getSchema(buttonCva);

/** 두 유니온이 정확히 같은가. 한쪽에만 있는 값이 생기면 `false` 가 된다. */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/*
 * cva 리터럴과 공개 타입이 갈라지면 여기서 typecheck 가 깨진다(양방향).
 * 위 `AXES` 는 "가드가 cva 를 따라간다"를 보장하고, 이 단언은 "cva 와 공개 타입이 같다"를
 * 보장한다 — 둘 중 하나만 있으면 `buttonCva` 에만 있고 `BUTTON_COLOR` 에는 없는 값(또는 반대)이
 * 무증상으로 생긴다.
 */
const axesMatchPublicTypes: [
	Same<DEFAULT_SHAPE, (typeof AXES.shape.values)[number]>,
	Same<BUTTON_COLOR, (typeof AXES.color.values)[number]>,
	Same<BUTTON_STYLE, (typeof AXES.buttonStyle.values)[number]>,
	Same<BUTTON_CORE_SIZE, (typeof AXES.size.values)[number]>,
	Same<BUTTON_SIZING, (typeof AXES.sizing.values)[number]>,
] = [true, true, true, true, true];
void axesMatchPublicTypes;

/** cva 가 어떤 variant 조합에서든 방출할 수 있는 클래스 토큰 전체. */
const allEmittedTokens = () => {
	const tokens = new Set<string>();
	for (const shape of AXES.shape.values)
		for (const color of AXES.color.values)
			for (const buttonStyle of AXES.buttonStyle.values)
				for (const size of AXES.size.values)
					for (const sizing of AXES.sizing.values)
						for (const busy of AXES.busy.values)
							for (const token of buttonCva({ shape, color, buttonStyle, size, sizing, busy }).split(/\s+/))
								if (token) tokens.add(token);
	return [...tokens];
};

/** 정규식 메타문자를 리터럴로 만든다 — `CSS.escape` 산출에는 `\`·`.` 이 섞여 나온다. */
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * 그 클래스 이름을 셀렉터에 담은 CSS 규칙이 문서 안에 하나라도 있는가.
 *
 * Tailwind 는 유틸리티 규칙의 셀렉터에 **클래스 이름 자체**를 넣는다(변형이 붙어도
 * `.data-focus-visible\:outline-2[data-focus-visible]` 처럼 이름이 남는다). 그래서
 * "이름이 든 규칙이 0건" = "이 클래스는 CSS 를 한 줄도 만들지 않는다" 다.
 *
 * **부분 문자열이 아니라 경계까지 본다.** `includes` 로 재면 `text-ellipsi` 처럼 앞부분이
 * 실재 클래스(`.text-ellipsis`)의 접두사인 절단형 오타가 그대로 통과한다 — 이 가드가
 * 잡으려는 결함 부류(죽은 클래스)의 정확히 한가운데다. 두 방향을 다 막아야 한다.
 * - 뒤: 식별자 문자나 이스케이프(`\`)가 이어지면 다른 클래스다(`.p-0` vs `.p-0\.5`).
 * - 앞: 바로 앞이 `\` 면 그 `.` 은 이스케이프된 문자라 클래스 시작이 아니다(`.foo\.bar`).
 */
const hasCssRule = (token: string) => {
	const pattern = new RegExp(String.raw`(?<!\\)\.${escapeRegExp(CSS.escape(token))}(?![\w\\-])`);
	const walk = (list: CSSRuleList): boolean => {
		for (const rule of Array.from(list)) {
			if ("selectorText" in rule && typeof rule.selectorText === "string" && pattern.test(rule.selectorText))
				return true;
			if ("cssRules" in rule && walk((rule as CSSGroupingRule).cssRules)) return true;
		}
		return false;
	};
	for (const sheet of Array.from(document.styleSheets)) {
		let rules: CSSRuleList;
		try {
			rules = sheet.cssRules;
		} catch {
			continue; // cross-origin 시트는 읽을 수 없다 — 건너뛴다
		}
		if (walk(rules)) return true;
	}
	return false;
};

/**
 * **`buttonCva` 가 방출하는 모든 클래스는 실제 CSS 규칙을 만든다.**
 *
 * 오타 난 Tailwind 클래스는 **아무 규칙도 만들지 않으면서 DOM `class` 속성에는 그대로 붙는다.**
 * 그래서 `toHaveClass` 계열은 물론이고 계산값 가드로도 원리적으로 안 잡힌다 — 옆줄에 같은 일을
 * 하는 살아 있는 클래스가 있으면 **화면이 정상이기 때문**이다. 실제로 `:98` 의
 * `not-data-focus-visible-outline-0`(콜론 누락)이 이 상태로 숨어 있었고, 앞선 가드
 * 594개가 한 건도 잡지 못했다.
 *
 * 유일한 증상이 "매칭 규칙 0건" 이므로 `document.styleSheets` 를 직접 순회해 그걸 잰다.
 * 렌더된 인스턴스 하나가 아니라 **cva 의 전 variant 조합**을 훑으므로 compoundVariants 안쪽까지
 * 커버된다.
 */
export const EveryEmittedClassProducesCss: Story = {
	render: () => <Button label="코어" />,

	play: async () => {
		// 참조 스와치 — 측정 수단 자체를 먼저 단언한다(이게 없으면 스캐너가 항상 true 를
		// 돌려주는 고장 상태에서도 아래 단언이 정의상 통과한다).
		await expect(hasCssRule("outline-0"), "스캐너가 살아 있는 클래스를 못 읽습니다.").toBe(true);
		await expect(hasCssRule("not-data-focus-visible-outline-0"), "스캐너가 죽은 클래스를 살아 있다고 보고합니다.").toBe(
			false,
		);
		// 절단형 오타 참조 — `text-ellipsi` 는 실재 클래스(`text-ellipsis`)의 **접두사**다.
		// 부분 문자열로 재면 여기 걸려 통과하므로, 이 가드가 잡으려는 결함 부류의 경계가
		// 그대로 구멍이 된다. 스캐너가 경계를 본다는 것을 먼저 못박는다.
		await expect(hasCssRule("text-ellipsi"), "스캐너가 절단형 오타를 살아 있다고 보고합니다.").toBe(false);

		const tokens = allEmittedTokens();
		// sanity — 조합을 실제로 훑었는지(0개면 아래 루프가 정의상 통과한다)
		await expect(tokens.length).toBeGreaterThan(40);

		const dead = tokens.filter((token) => !hasCssRule(token));
		await expect(dead, `CSS 를 한 줄도 만들지 않는 클래스가 있습니다: ${dead.join(", ")}`).toEqual([]);
	},
};

/**
 * **호출자의 `className` 이 링 굵기를 이긴다 — 단, 포커스 링은 우리 것이 이긴다.**
 *
 * 이 두 값이 코어의 `outline` 배선이 지켜야 할 계약이다. `outline-0` 을 변형 뒤로 옮기거나
 * `not-data-focus-visible:outline-0` 처럼 **변형이 붙은** 폭 규칙을 base 에 더하면, 특이도가
 * (0,2,0) 이 되어 호출자의 `outline-4`(0,1,0)를 이기고 **`twMerge` 는 이 둘을 병합하지 못한다**
 * (변형 접두사가 다르면 다른 그룹이다). 그러면 호출자 override 가 조용히 죽는다 — 실제로
 * `:98` 의 콜론 누락을 "고치는" 방향이 이 회귀를 만든다(실측: 비포커스 4px → 0px).
 */
export const CallerOverridesOutlineWidth: Story = {
	render: () => (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<Button label="굵게" className="outline-4" data-testid="ov4" />
			<span className="outline-4" data-testid="ref-4">
				ref
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ov4 = canvas.getByTestId("ov4");

		// 참조 스와치 — `outline-4` 가 실제로 4px 를 만드는 클래스임을 먼저 못박는다.
		await expect(getComputedStyle(canvas.getByTestId("ref-4")).outlineWidth).toBe("4px");

		// 비포커스: 호출자가 이긴다(절대값)
		await expect(getComputedStyle(ov4).outlineWidth, "호출자의 outline-4 가 코어에 졌습니다.").toBe("4px");

		// 포커스: 앱의 클래스는 `utilities` 레이어라 상태와 상관없이 이긴다. 링은 그 굵기로 켜진다.
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement).toBe(ov4);

		await settleTransitions(ov4);

		const focused = getComputedStyle(ov4);

		await expect(focused.getPropertyValue("--tw-outline-style").trim(), "outline-none 회귀").toBe("solid");
		await expect(focused.outlineWidth, "앱의 굵기가 포커스에서 졌습니다.").toBe("4px");
	},
};
