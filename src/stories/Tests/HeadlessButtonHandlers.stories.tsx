import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { HeadlessButton } from "../../headless/HeadlessButton.tsx";

// React 는 알 수 없는 이벤트 핸들러 prop 을 마운트/커밋 시점에 경고하므로,
// play 함수 안에서 console.error 를 스파이해도 이미 지나간 마운트 시점의 호출은
// 잡지 못한다. meta-level beforeEach 는 스토리 렌더 "이전"에 실행되므로 마운트
// 시점 호출까지 기록할 수 있고, 반환한 cleanup 이 스토리 종료 후 원본을 복원한다.
//
// 모듈 스코프에서 한 번만 패치하던 이전 방식과 달리 (1) console.error 가 이 파일
// 밖으로 새지 않고 (2) 각 스토리가 자기 마운트 경고만 보므로 단언이 더 엄격하다.
const capturedConsoleErrors: unknown[][] = [];

const meta: Meta<typeof HeadlessButton> = {
	component: HeadlessButton,
	parameters: { controls: { disable: true } },

	beforeEach: () => {
		const originalConsoleError = console.error;

		capturedConsoleErrors.length = 0;
		console.error = (...args: unknown[]) => {
			capturedConsoleErrors.push(args);
			originalConsoleError(...args);
		};

		return () => {
			console.error = originalConsoleError;
			capturedConsoleErrors.length = 0;
		};
	},
};

export default meta;

type Story = StoryObj<typeof HeadlessButton>;

// HeadlessButton 핸들러 이중배선 회귀 가드.
//
// useButton 이 반환하는 buttonProps 에는 onClick 이 이미 포함되어 있다.
// HeadlessButton 이 필터링하지 않은 rest 를 DOM <button> 에 함께 스프레드하면
// mergeProps(rest, buttonProps, ...) 가 두 onClick 핸들러를 체이닝해
// 클릭 1회에 핸들러가 2회 호출된다. onPress 계열도 rest 에 남으면 DOM 으로
// 새서 "Unknown event handler property" React 경고가 발생한다.
export const OnClickCalledOnce: Story = {
	args: {
		onClick: fn(),
	},
	render: (args) => (
		<HeadlessButton data-testid="onclick-button" onClick={args.onClick}>
			click me
		</HeadlessButton>
	),
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("onclick-button");

		await userEvent.click(button);

		expect(args.onClick).toHaveBeenCalledTimes(1);
	},
};

export const OnPressCalledOnceWithoutDomLeak: Story = {
	args: {
		onPress: fn(),
	},
	render: (args) => (
		<HeadlessButton data-testid="onpress-button" onPress={args.onPress}>
			press me
		</HeadlessButton>
	),
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("onpress-button");

		await userEvent.click(button);

		expect(args.onPress).toHaveBeenCalledTimes(1);

		const hasHandlerLeakWarning = capturedConsoleErrors.some((call) =>
			String(call[0]).includes("Unknown event handler property"),
		);
		expect(hasHandlerLeakWarning).toBe(false);
	},
};

export const NativeDomAttributesPassThrough: Story = {
	render: () => (
		<HeadlessButton data-testid="aria-pressed-button" aria-pressed={true} type="submit" name="native-attrs">
			toggle
		</HeadlessButton>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("aria-pressed-button");

		expect(button.getAttribute("aria-pressed")).toBe("true");
		expect(button.getAttribute("type")).toBe("submit");
		expect(button.getAttribute("name")).toBe("native-attrs");
	},
};

// react-aria 옵션 prop DOM 누출 회귀 가드.
//
// excludeFromTabOrder 는 useButton 이 원본 props 를 그대로 useFocusable 에 넘겨
// 실제로 소비하는 옵션이다(tabIndex=-1 로 반영). HeadlessButton 이 이 값을
// react-aria 에는 계속 전달하되 DOM <button> 에는 흘리지 않아야 한다.
export const ExcludeFromTabOrderConsumedNotLeaked: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<HeadlessButton data-testid="exclude-from-tab-order-button" excludeFromTabOrder>
			skip me
		</HeadlessButton>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("exclude-from-tab-order-button");

		// react-aria 가 실제로 소비했다는 증거 — tabIndex 가 -1 로 반영된다.
		expect(button).toHaveAttribute("tabIndex", "-1");
		// 하지만 옵션 prop 자체는 DOM 속성으로 새면 안 된다.
		expect(button).not.toHaveAttribute("excludeFromTabOrder");
		expect(button).not.toHaveAttribute("excludefromtaborder");

		const hasLeakWarning = capturedConsoleErrors.some(
			(call) =>
				String(call[0]).includes("React does not recognize the `%s` prop") &&
				String(call[1]).includes("excludeFromTabOrder"),
		);
		expect(hasLeakWarning).toBe(false);
	},
};

// preventFocusOnPress·allowFocusWhenDisabled 도 react-aria 전용 옵션이다.
// DOM 속성으로 새지 않아야 한다(소문자 커스텀 속성 형태로도 확인).
export const PressFocusOptionsNotLeakedToDom: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<HeadlessButton data-testid="press-focus-options-button" preventFocusOnPress allowFocusWhenDisabled>
			focus options
		</HeadlessButton>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("press-focus-options-button");

		expect(button).not.toHaveAttribute("preventFocusOnPress");
		expect(button).not.toHaveAttribute("preventfocusonpress");
		expect(button).not.toHaveAttribute("allowFocusWhenDisabled");
		expect(button).not.toHaveAttribute("allowfocuswhendisabled");

		const hasLeakWarning = capturedConsoleErrors.some(
			(call) =>
				String(call[0]).includes("React does not recognize the `%s` prop") &&
				(String(call[1]).includes("preventFocusOnPress") || String(call[1]).includes("allowFocusWhenDisabled")),
		);
		expect(hasLeakWarning).toBe(false);
	},
};

// overrideState 는 **우리가 직접 선언한** prop 이다. react-aria 도 DOM 도 모르는
// 이름이라 rest 에 남으면 <button> 까지 스프레드되어 "React does not recognize the
// `overrideState` prop" 경고가 난다.
//
// **두 증상이 함께 난다 — 값의 타입이 갈랐다.** `test-utils/consoleErrors.ts` 는
// "camelCase 미지의 prop 은 React 가 DOM 에 쓰지 않고 버리므로 속성 가드가 정의상
// 통과한다"고 적어 두었는데, 그건 그 사례들이 **boolean** 값이었기 때문이다.
// `overrideState` 는 **문자열**(`"hover"`)이라 React 19 가 소문자 속성으로 실제로
// 써 넣는다(RED 실측: `hasAttribute("overrideState") === true`). 그래서 여기서는
// 속성 가드와 경고 가드가 **둘 다** 이빨을 갖는다 — 앞의 교훈을 복사하되
// 전제(값이 boolean 인가 문자열인가)는 매번 실증할 것.
//
// 첫 조각(data-hovered)은 "그럼 그냥 prop 을 지우면 되지 않나"를 막는다 —
// overrideState 는 renderProp 경로에서 실제로 소비되어야 한다.
export const OverrideStateNotLeakedToDom: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<HeadlessButton data-testid="override-state-button" overrideState="hover">
			override state
		</HeadlessButton>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("override-state-button");

		// 소비되었다는 증거 — 강제한 상태가 data-* 로 방출된다.
		expect(button).toHaveAttribute("data-hovered", "true");

		expect(button).not.toHaveAttribute("overrideState");
		expect(button).not.toHaveAttribute("overridestate");

		const hasLeakWarning = capturedConsoleErrors.some(
			(call) =>
				String(call[0]).includes("React does not recognize the `%s` prop") && String(call[1]).includes("overrideState"),
		);
		expect(hasLeakWarning, "overrideState 가 DOM 으로 새고 있습니다.").toBe(false);
	},
};

// HeadlessButton 3차 누락 회귀 가드.
//
// useFocus/useKeyboard 는 onFocus/onBlur/onKeyDown/onKeyUp 을 "소비 후
// buttonProps 로 재반환"한다(onClick 과 동일한 구조). rest 에 남으면
// mergeProps(rest, buttonProps, ...) 가 두 핸들러를 체이닝해 1회 이벤트에
// 2회 호출된다.
export const OnKeyDownCalledOnce: Story = {
	parameters: { controls: { disable: true } },
	args: {
		onKeyDown: fn(),
	},
	render: (args) => (
		<HeadlessButton data-testid="onkeydown-button" onKeyDown={args.onKeyDown}>
			key me
		</HeadlessButton>
	),
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("onkeydown-button");

		button.focus();
		await userEvent.keyboard("{Enter}");

		expect(args.onKeyDown).toHaveBeenCalledTimes(1);
	},
};

export const OnFocusCalledOnce: Story = {
	parameters: { controls: { disable: true } },
	args: {
		onFocus: fn(),
	},
	render: (args) => (
		<HeadlessButton data-testid="onfocus-button" onFocus={args.onFocus}>
			focus me
		</HeadlessButton>
	),
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("onfocus-button");

		button.focus();

		expect(args.onFocus).toHaveBeenCalledTimes(1);
	},
};

// onFocusChange 는 useFocus 가 소비하지만 DOM prop 으로 재반환하지 않는다.
// rest 에 남으면 DOM 으로 새서 "Unknown event handler property" 경고가 난다.
export const OnFocusChangeNotLeakedToDom: Story = {
	parameters: { controls: { disable: true } },
	args: {
		onFocusChange: fn(),
	},
	render: (args) => (
		<HeadlessButton data-testid="onfocuschange-button" onFocusChange={args.onFocusChange}>
			focus change
		</HeadlessButton>
	),
	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByTestId("onfocuschange-button");

		button.focus();

		expect(args.onFocusChange).toHaveBeenCalledWith(true);
		expect(button).not.toHaveAttribute("onFocusChange");
		expect(button).not.toHaveAttribute("onfocuschange");

		const hasLeakWarning = capturedConsoleErrors.some(
			(call) => String(call[0]).includes("Unknown event handler property") && String(call[1]).includes("onFocusChange"),
		);
		expect(hasLeakWarning).toBe(false);
	},
};
