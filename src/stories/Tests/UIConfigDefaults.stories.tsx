import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { ControlGroup } from "../../primitives/control-group/ControlGroup.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { UIConfigProvider } from "../../UIConfigProvider.tsx";
import { plainValue } from "../test-utils/engine.ts";

/**
 * 회귀 가드 — **기본값 해결 순서**가 계약이다.
 *
 * `props > 지역 컨텍스트 > UIConfigProvider > 컴포넌트 리터럴`.
 * 지역이 전역을 이긴다 — `ControlGroup` 안의 버튼은 그 그룹 크기를 따라야 한다.
 *
 * `size` 는 높이(`getComputedStyle(...).height`)로, `shape` 는 모서리
 * (`borderTopLeftRadius`)로 잰다. **높이로는 shape 를, 모서리로는 size 를 못 잰다** —
 * 축마다 실제로 값이 바뀌는 CSS 프로퍼티를 골라야 한다. 클래스 문자열 비교로는 cva 가
 * 실제로 어떤 값을 냈는지 알 수 없다.
 *
 * ## 실측값을 `===` 로 고정한다 (수정 1회차 리뷰 Minor-5)
 *
 * 처음엔 `not.toBe` 상대비교였다 — "다르기만 하면" 통과하므로 두 값이 **둘 다 엉뚱해도**
 * 안 잡힌다(`H:default` 를 `!== "auto"` 대신 실측값 `===` 로 고정한 것과 같은 이유).
 * 아래 상수가 그 실측값이다 — `pnpm test` 로 직접 재서 박았다(Button/IconButton 은 같은
 * `buttonCva` 를 쓰므로 크기별 높이가 같다: sm 32px · md 36px, 실측 —
 * `ControlGroup` 문서의 "Button 의 h-\* 와 InputBox 의 min-h-\* 가 size 마다 같은 수" 와도
 * 일치).
 *
 * ## `plain` 기준선이 필요한 이유 (mutation 으로 실측 — 수정 전 vacuous 했던 이력)
 *
 * `config`/`prop` 만 비교하던 첫 버전은 vacuous 했다. `Button.tsx` 에서 `cfg.size` 를
 * 빼도(provider 기본값이 전혀 안 먹어도) `config` 는 리터럴 기본값 md(36px)로 떨어지는데,
 * 이는 `prop`(sm, 32px)과도 여전히 다르다 — `config !== prop` 이 cfg 가 먹었는지와 무관하게
 * 항상 참이 되어 mutation 을 못 잡았다(실측 확인). `plain`(provider·컨텍스트·prop 어느
 * 것도 안 받은 순수 리터럴 기준선)을 따로 재서 `config` 와 직접 비교해야 provider
 * 기본값이 리터럴 기본값과 실제로 다른 값을 냈는지 검증된다. **첫 리뷰가 지적한 정정**:
 * 원래 `not.toBe` 두 쌍(`config != prop`, `prop != config`)은 같은 술어를 대칭으로 두 번 쓴
 * 것이라 독립 단언은 2개였지 3개가 아니었다.
 *
 * ## 이 가드가 못 잡는 것
 *
 * - `size`·`shape` 외의 prop. 지금 provider 가 그 둘만 연다.
 * - 소비처(저장소 밖)에서의 동작. `pnpm smoke` 의 판정 H·G:consumed 가 본다.
 */
const meta = {} satisfies Meta;
export default meta;

/** `size` 축 실측 높이(px) — `buttonCva` 의 `sm`/`md` 가 낸다. `TextInput` 은
 * `InputBox` 의 `min-h-*` 라 같은 스케일을 wrapper(`.input-field-wrapper`)에서 잰다. */
const HEIGHT = { sm: "32px", md: "36px" } as const;

/** `shape` 축 실측 `borderTopLeftRadius` — `rounded`/`rounded-full`/`sharp-corner` 가 낸다.
 * `pill`(`rounded-full`)의 큰 수는 엔진마다 달라 `plainValue` 가 「끝없음」 으로 바꾼다. */
const RADIUS = { rounded: "6px", pill: "끝없음", sharp: "0px" } as const;

export const ResolutionOrder: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Button data-testid="plain">plain</Button>
			<IconButton data-testid="icon-plain" label="아이콘" icon={<span aria-hidden="true">●</span>} />
			<TextInput data-testid="input-plain" aria-label="plain-input" />

			<UIConfigProvider
				defaults={{
					Button: { size: "sm", shape: "pill" },
					IconButton: { size: "sm", shape: "pill" },
					TextInput: { size: "sm", shape: "pill" },
				}}
			>
				<Button data-testid="from-config">config</Button>
				<Button data-testid="from-prop" size="md" shape="sharp-corner">
					prop
				</Button>
				<ControlGroup size="md">
					<Button data-testid="from-group">group</Button>
				</ControlGroup>

				<IconButton data-testid="icon-config" label="아이콘" icon={<span aria-hidden="true">●</span>} />
				<TextInput data-testid="input-config" aria-label="config-input" />
			</UIConfigProvider>
		</>
	),
	play: async ({ canvasElement }) => {
		const c = within(canvasElement);
		const h = (id: string) => getComputedStyle(c.getByTestId(id)).height;
		const radius = (id: string) => plainValue(getComputedStyle(c.getByTestId(id)).borderTopLeftRadius);
		// `TextInput` 의 `data-testid` 는 실제 `<input>` 에 붙는다(네이티브 속성이 그대로
		// 흘러가므로) — size/shape 가 실제로 반영되는 곳은 `InputBox` 의 wrapper 다
		// (`.input-field-wrapper`, `inputFieldWrapperCva` 의 base 클래스). `<input>` 자신은
		// 높이·모서리 스타일이 없다.
		const wrapper = (id: string) => c.getByTestId(id).closest(".input-field-wrapper") as HTMLElement;
		const inputHeight = (id: string) => getComputedStyle(wrapper(id)).height;
		const inputRadius = (id: string) => plainValue(getComputedStyle(wrapper(id)).borderTopLeftRadius);

		// ── size 축 — Button ──────────────────────────────────────────
		expect(h("plain"), "Button 리터럴 기본값이 md 가 아니다").toBe(HEIGHT.md);
		expect(h("from-config"), "provider size 기본값(sm)이 Button 에 안 먹었다").toBe(HEIGHT.sm);
		expect(h("from-prop"), "props 가 Button 에서 provider 를 못 이겼다").toBe(HEIGHT.md);
		// 지역 컨텍스트(ControlGroup)가 provider 를 이긴다 — md 이므로 prop 과 같아야 한다.
		expect(h("from-group"), "ControlGroup 이 Button 에서 provider 를 못 이겼다").toBe(HEIGHT.md);

		// ── shape 축 — Button (높이로는 못 잰다, borderTopLeftRadius 로 잰다) ──────
		expect(radius("plain"), "Button 리터럴 기본값이 rounded 가 아니다").toBe(RADIUS.rounded);
		expect(radius("from-config"), "provider shape 기본값(pill)이 Button 에 안 먹었다").toBe(RADIUS.pill);
		expect(radius("from-prop"), "props(shape=sharp-corner)가 Button 에서 provider 를 못 이겼다").toBe(RADIUS.sharp);

		// ── size 축 — IconButton (Button 과 같은 buttonCva, 같은 높이 스케일) ──────
		expect(h("icon-plain"), "IconButton 리터럴 기본값이 md 가 아니다").toBe(HEIGHT.md);
		expect(h("icon-config"), "provider size 기본값(sm)이 IconButton 에 안 먹었다").toBe(HEIGHT.sm);

		// ── shape 축 — IconButton ──────────────────────────────────────
		expect(radius("icon-plain"), "IconButton 리터럴 기본값이 rounded 가 아니다").toBe(RADIUS.rounded);
		expect(radius("icon-config"), "provider shape 기본값(pill)이 IconButton 에 안 먹었다").toBe(RADIUS.pill);

		// ── size 축 — TextInput (InputBox 의 min-h-*, 같은 px 스케일) ──────────
		expect(inputHeight("input-plain"), "TextInput 리터럴 기본값이 md 가 아니다").toBe(HEIGHT.md);
		expect(inputHeight("input-config"), "provider size 기본값(sm)이 TextInput 에 안 먹었다").toBe(HEIGHT.sm);

		// ── shape 축 — TextInput ────────────────────────────────────────
		expect(inputRadius("input-plain"), "TextInput 리터럴 기본값이 rounded 가 아니다").toBe(RADIUS.rounded);
		expect(inputRadius("input-config"), "provider shape 기본값(pill)이 TextInput 에 안 먹었다").toBe(RADIUS.pill);
	},
};
