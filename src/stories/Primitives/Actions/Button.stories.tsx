import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, within } from "storybook/test";

import { BUTTON_SIZING_MAP, BUTTON_STYLE_MAP } from "../../../constant.ts";
import { Button, type ButtonLookProps } from "../../../primitives/Button.tsx";
import { Menu, MenuItem } from "../../../primitives/menu/Menu.tsx";
import { UIProvider } from "../../../UIProvider.tsx";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { TRANSPARENT, uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Button> = {
	component: Button,

	tags: ["autodocs"],

	argTypes: {
		overrideState: { control: "select" },

		color: { control: "select", options: ["primary", "neutral", "danger"] },

		buttonStyle: {
			control: "select",
			options: Object.values(BUTTON_STYLE_MAP),
		},

		sizing: {
			control: "select",
			options: Object.values(BUTTON_SIZING_MAP),
		},

		size: { control: "select", options: ["sm", "md"] },

		// 유니온은 런타임에 옵션을 추론하지 못하므로 명시한다(패키지 관례).
		disabledMode: { control: "select", options: ["native", "aria"] },
	},
};

export default meta;

type Story = StoryObj<typeof Button>;

/*
 * `disabledMode` 가드용 스파이 — `args` 가 아니라 모듈 스코프에 둔다.
 * `StoryObj<typeof Button>` 의 `args` 는 `ButtonProps` 로 좁혀져 있어 `onSubmit`/조상
 * 핸들러처럼 **컴포넌트 prop 이 아닌** 스파이를 담을 자리가 없다.
 *
 * 아래 스토리들의 JSDoc **위**에 둔다 — 사이에 끼우면 그 JSDoc 이 이 선언의
 * `leadingComments` 로 붙어 autodocs 설명이 사라진다(`tests/StoryDocComments` 가 잡는다).
 */
const submitSpy = fn();
const ancestorClickSpy = fn();

/** `FormData` 를 단언하기 쉬운 `"key=value"` 배열로 편다. */
const formEntries = (data: FormData) => [...data.entries()].map(([key, value]) => `${key}=${String(value)}`);

export const Default: Story = {
	args: {
		label: "저장",
	},

	render: (props) => {
		return <Button {...props} />;
	},
};

export const SquareIcon: Story = {
	args: {
		shape: "pill",
		sizing: "square",
		"aria-label": "홈",
	},

	render: (props) => {
		return (
			<Button {...props}>
				<StoryIcon name="home" />
			</Button>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 아이콘 전용 버튼의 접근명은 부모 버튼이 책임진다 — 글리프 이름("home")이 새면 안 된다
		await expect(canvas.getByRole("button")).toHaveAccessibleName("홈");
	},
};

export const SquareIconWithLabel: Story = {
	args: {
		label: "홈",
	},

	render: (props) => {
		return (
			<Button {...props}>
				<StoryIcon name="home" />
				{props.label}
			</Button>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 라벨 텍스트만 접근명이 된다 — "home 홈" 이 되면 안 된다
		await expect(canvas.getByRole("button")).toHaveAccessibleName("홈");
	},
};

export const Loading: Story = {
	args: {
		label: "loading",
		loading: true,
	},

	render: (props) => {
		return <Button {...props} />;
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const btn = canvas.getByRole("button");

		// loading 계약 — Spinner 로 교체해도 이 다섯은 바뀌지 않아야 한다
		await expect(btn).toBeDisabled();
		await expect(btn).toHaveAttribute("aria-busy", "true");
		await expect(btn).toHaveAttribute("data-loading", "true");

		// 라벨은 사라지는 게 아니라 자리를 지킨다(버튼 폭이 흔들리지 않는 이유).
		// **`invisible`(visibility:hidden)이 아니라 `opacity-0` 이어야 한다** — visibility:hidden 은
		// 접근명 계산에서 콘텐츠를 제거해 로딩 중 접근명이 빈 문자열이 된다(스크린리더에는
		// 버튼이 통째로 사라진 것처럼 들린다). opacity 는 접근성 트리를 건드리지 않는다.
		const labelSpan = btn.querySelector("span");
		await expect(labelSpan).toHaveClass("ui:opacity-0");
		await expect(getComputedStyle(labelSpan as HTMLElement).visibility).toBe("visible");

		// 로딩 중에도 접근명이 남는다. **정확한 이름**을 단언하므로 스피너 누출도 함께 잠긴다 —
		// Spinner 가 decorative 가 아니면 role="status" + aria-label="불러오는 중" 이 새어 들어와
		// 접근명이 "loading 불러오는 중" 이 된다(원래 빈 문자열 단언이 지키던 것과 같은 계약).
		await expect(btn).toHaveAccessibleName("loading");
	},
};

/**
 * 회귀 가드 — **로딩 중에도 버튼 폭이 흔들리지 않는다.**
 *
 * 라벨을 가리는 방식(`opacity-0`)이 자리를 지키는지 절대 대조로 잰다. `hidden`·`sr-only`
 * 같은 "지우는" 방식으로 바뀌면 스피너만 남아 버튼이 홀쭉해지는데, 접근명 가드는
 * 그중 일부(`sr-only`)를 통과시킨다 — 두 가드가 함께 있어야 계약이 닫힌다.
 */
export const LoadingKeepsWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-start gap-4">
			<Button label="저장하기" data-testid="idle" />
			<Button label="저장하기" loading data-testid="busy" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const idle = canvas.getByTestId("idle").getBoundingClientRect();
		const busy = canvas.getByTestId("busy").getBoundingClientRect();

		await expect(busy.width, "로딩 중 버튼 폭이 흔들렸습니다.").toBeCloseTo(idle.width);
		await expect(busy.height, "로딩 중 버튼 높이가 흔들렸습니다.").toBeCloseTo(idle.height);
	},
};

/**
 * 회귀 가드 — 로딩 스피너의 애니메이션 출처.
 *
 * 이 버튼들은 원래 Tailwind 기본 `animate-spin` 을 인라인으로 썼고, 그것은
 * ui.css 의 reduced-motion 블록 밖이라 미디어쿼리를 무시했다.
 * 클래스 이름만 보면 animate-spin 과 animate-spinner 가 구분되지 않으므로
 * computed animation-name 으로 확인한다.
 */
export const LoadingSpinnerSource: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Button label="loading" loading />,

	play: async ({ canvasElement }) => {
		const glyph = canvasElement.querySelector<HTMLElement>('button [data-icon="loader"]');
		await expect(glyph).not.toBeNull();

		await expect(
			getComputedStyle(glyph as HTMLElement).animationName,
			"버튼 스피너가 Tailwind 기본 animate-spin 을 쓰고 있습니다 — reduced-motion 을 무시합니다.",
		).toBe("ui-rotate");
	},
};

/**
 * 회귀 가드 — 스피너 크기가 IconSizeContext 를 계속 따라간다.
 *
 * Button 은 IconSizeContext 로 내부 아이콘 크기를 내린다(BUTTON_ICON_SIZE).
 * Spinner 로 교체하면서 이 배선이 끊기면 스피너만 크기가 달라진다.
 * 절대 픽셀이 아니라 "같은 사이즈 버튼의 startIcon 과 같은 높이"라는 관계를 단언한다 —
 * 그래야 교체 전후 어느 쪽에서도 의미가 유지된다.
 *
 * 알려진 사각지대: `size="lg"` 는 IconSizeContext 가 끊겨도 이 가드를 통과한다.
 * `BUTTON_ICON_SIZE.lg` 와 `Spinner` 자체 기본값(`size = "md"`)이 우연히 둘 다
 * `"md"` 라서, context 가 전달되지 않아도 스피너가 마침 같은 크기로 렌더되기
 * 때문이다. 같은 뮤테이션(context 배선 제거)은 `size="xl"` 에서는 크기가
 * 벌어져 확실히 잡힌다 — 즉 이 가드의 탐지력은 `lg` 를 쓰는 한 우연에 기대고
 * 있다. 다음에 이 스토리를 만지는 사람이 알고 있어야 하는 사실이라 여기 남긴다.
 */
export const LoadingGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<span data-testcase="loading">
				<Button label="loading" loading />
			</span>
			<span data-testcase="idle">
				<Button label="idle" startIcon={<StoryIcon name="home" />} />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const spinner = canvasElement.querySelector<HTMLElement>('[data-testcase="loading"] button [data-icon="loader"]');
		const icon = canvasElement.querySelector<HTMLElement>('[data-testcase="idle"] button [data-icon]');

		await expect(spinner).not.toBeNull();
		await expect(icon).not.toBeNull();

		// `getBoundingClientRect` 로 재지 않는다. 도는 것의 바깥 네모라 기운 만큼 커진다(16px 이 45도에서 22.6px).
		const [spinnerHeight, iconHeight] = [spinner!, icon!].map((each) =>
			Number.parseFloat(getComputedStyle(each).height),
		);

		await expect(
			Math.abs(spinnerHeight! - iconHeight!),
			`스피너(${spinnerHeight})와 일반 아이콘(${iconHeight}) 크기가 다릅니다 — IconSizeContext 배선이 끊겼습니다.`,
		).toBeLessThanOrEqual(1);
	},
};

export const StartEndIcon: Story = {
	args: {
		label: "with icons",
	},

	render: (props) => {
		return <Button {...props} startIcon={<StoryIcon name="home" />} endIcon={<StoryIcon name="chevronRight" />} />;
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// startIcon/endIcon 글리프가 접근명에 섞이면 "home with icons chevron_right" 가 된다
		await expect(canvas.getByRole("button")).toHaveAccessibleName("with icons");
	},
};

export const Disabled: Story = {
	args: {
		label: "disabled",
		disabled: true,
	},

	render: (props) => {
		return <Button {...props} />;
	},
};

/**
 * `disabledMode="aria"` 의 DOM 계약.
 *
 * 같은 스토리에 `disabledMode` 를 주지 않은 **참조 버튼**을 나란히 두고 **정반대 값**을
 * 단언한다 — 참조가 없으면 "네이티브 경로에서도 우연히 통과하는" 가드가 된다.
 */
export const AriaDisabledDom: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Button data-testid="native" label="네이티브" disabled />
			<Button data-testid="aria" label="에이리어" disabled disabledMode="aria" />
			<Button data-testid="aria-enabled" label="활성" disabledMode="aria" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const native = canvas.getByTestId("native");
		const aria = canvas.getByTestId("aria");
		const ariaEnabled = canvas.getByTestId("aria-enabled");

		// 참조(네이티브) — 오늘의 계약이 그대로인지 먼저 못박는다
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-disabled");
		await expect(native).not.toHaveAttribute("tabindex");
		await expect(native).toHaveAttribute("data-disabled", "true");

		// aria 모드 — 포커스 가능한 하나의 요소가 비활성 의미까지 갖는다
		await expect(aria).not.toBeDisabled();
		await expect(aria).toHaveAttribute("aria-disabled", "true");
		await expect(aria).toHaveAttribute("tabindex", "0");
		await expect(aria).toHaveAttribute("data-disabled", "true");
		await expect(aria.matches(":disabled")).toBe(false);

		// 비활성이 아니면 aria 모드라도 aria-disabled 를 붙이지 않는다
		await expect(ariaEnabled).not.toHaveAttribute("aria-disabled");
		await expect(ariaEnabled).not.toHaveAttribute("data-disabled");

		// 시각은 두 모드가 같아야 한다(button.styles.ts 는 data-disabled 만 본다)
		const nativeStyle = getComputedStyle(native);
		const ariaStyle = getComputedStyle(aria);
		await expect(ariaStyle.color).toBe(uiColor("disabled-fg"));
		await expect(ariaStyle.cursor).toBe("default");
		await expect(ariaStyle.color).toBe(nativeStyle.color);
		await expect(ariaStyle.cursor).toBe(nativeStyle.cursor);
		await expect(ariaStyle.backgroundColor).toBe(nativeStyle.backgroundColor);
	},
};

/**
 * `aria-disabled` 는 브라우저가 활성화를 막아주지 않는다 — 그래서 **실제 사용자 이벤트**로
 * 세 경로(클릭·Enter·Space)를 모두 눌러 본다.
 *
 * 활성 버튼을 참조로 두어 **측정 수단이 살아 있음**을 먼저 단언한다(활성은 3회 불려야 한다).
 */
export const AriaDisabledBlocksActivation: Story = {
	parameters: { controls: { disable: true } },

	args: { onPress: fn(), onClick: fn() },

	render: (args) => (
		<div>
			{/* 두 버튼이 같은 스파이를 공유한다 — 비활성 쪽이 새면 호출 수로 바로 드러난다 */}
			<Button
				data-testid="blocked"
				label="비활성"
				disabled
				disabledMode="aria"
				onPress={args.onPress}
				onClick={args.onClick}
			/>
			<Button data-testid="live" label="활성" onPress={args.onPress} onClick={args.onClick} />
		</div>
	),

	play: async ({ canvasElement, args }) => {
		const canvas = within(canvasElement);
		const blocked = canvas.getByTestId("blocked");
		const live = canvas.getByTestId("live");

		await userEvent.click(blocked);
		blocked.focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		await expect(args.onPress).not.toHaveBeenCalled();
		await expect(args.onClick).not.toHaveBeenCalled();

		// 참조 — 같은 세 조작이 활성 버튼에서는 실제로 핸들러를 부른다(측정 수단이 살아 있다)
		await userEvent.click(live);
		live.focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		await expect(args.onPress).toHaveBeenCalledTimes(3);
	},
};

/**
 * `<form>` 안에서의 계약 — `aria-disabled` 버튼은 **네이티브 `disabled` 와 똑같이** 아무
 * 제출도 일으키지 않아야 한다.
 *
 * 네 경로를 다 눌러 본다: 버튼 클릭 · input 에서 Enter(암묵 제출) · 버튼 포커스 후 Enter ·
 * `element.click()`. 같은 폼의 **활성 submit 버튼**이 실제로 제출을 일으키는 것을 먼저
 * 단언해 측정 수단을 검증한다.
 */
export const AriaDisabledDoesNotSubmitForm: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				submitSpy((e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-testid") ?? "none");
			}}
		>
			<input data-testid="field" aria-label="질의" />
			<Button data-testid="blocked" label="비활성" type="submit" disabled disabledMode="aria" />
			<Button data-testid="live" label="제출" type="submit" />
		</form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const blocked = canvas.getByTestId("blocked");
		const field = canvas.getByTestId("field");
		submitSpy.mockClear();

		await userEvent.click(blocked);
		field.focus();
		await userEvent.keyboard("{Enter}");
		blocked.focus();
		await userEvent.keyboard("{Enter}");
		(blocked as HTMLButtonElement).click();
		await expect(submitSpy).not.toHaveBeenCalled();

		// 참조 — 같은 폼의 활성 submit 은 제출된다(측정 수단이 살아 있다)
		await userEvent.click(canvas.getByTestId("live"));
		await expect(submitSpy).toHaveBeenCalledWith("live");
	},
};

/**
 * **폼 제출 *값* 계약** — 사용자 경로가 전부 막힌 뒤에도 남는 단 하나의 차이를 못박는다.
 *
 * `form.requestSubmit(btn)` 은 **두 모드 모두 제출한다**(HTML 의 submit 알고리즘이 submitter
 * 의 `disabled` 를 검사하지 않는다). 동률이라 회귀는 아니지만, 그때 만들어지는 **폼 데이터가
 * 갈린다** — 네이티브는 버튼의 `name`/`value` 가 빠지고 aria 모드는 들어간다. 서버로 나가는
 * 값이 옵트인 하나로 달라지는 자리라, `HeadlessButton` 의 `disabledMode` JSDoc 이 이것을
 * 계약으로 적어 두었고 이 가드가 그 문장을 잠근다.
 *
 * **활성 submit 버튼을 참조로 둔다** — "이름/값이 들어가면 어떤 모양인지"를 같은 폼에서
 * 보여 주지 않으면 "셋 다 안 들어가서 통과하는" 가드가 된다.
 *
 * 마지막 두 단언은 **고치지 않기로 한 근거**다: 네이티브 비활성 버튼도 `name`/`value` 를
 * 그대로 갖고 `form.elements` 에 이름으로 잡힌다(빠지는 건 entry list 뿐이다). aria 모드에서
 * `name` 을 안 내보내는 "수정"은 차이 하나를 지우고 새 차이를 만든다.
 */
export const AriaDisabledSubmitterPayload: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				submitSpy((e.nativeEvent as SubmitEvent).submitter?.getAttribute("data-testid") ?? "none");
			}}
		>
			<input data-testid="payload-q" aria-label="질의" name="q" defaultValue="v" />
			<Button
				data-testid="payload-aria"
				label="에이리어"
				type="submit"
				name="a"
				value="A"
				disabled
				disabledMode="aria"
			/>
			<Button data-testid="payload-native" label="네이티브" type="submit" name="n" value="N" disabled />
			<Button data-testid="payload-live" label="활성" type="submit" name="e" value="E" />
		</form>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const btn = (id: string) => canvas.getByTestId(`payload-${id}`) as HTMLButtonElement;
		const form = btn("aria").form as HTMLFormElement;

		// 열거된 네 경로 밖의 다섯 번째 — 두 모드 모두 제출된다(동률이라 회귀가 아니다)
		submitSpy.mockClear();
		form.requestSubmit(btn("aria"));
		await expect(submitSpy).toHaveBeenCalledWith("payload-aria");
		submitSpy.mockClear();
		form.requestSubmit(btn("native"));
		await expect(submitSpy).toHaveBeenCalledWith("payload-native");

		// submitter 를 안 넘기면 두 모드 동일 — 흔한 onSubmit 패턴에서 차이가 안 보이는 이유
		await expect(formEntries(new FormData(form))).toEqual(["q=v"]);

		// ⚠️ 그 버튼이 submitter 가 되는 순간 갈린다
		await expect(formEntries(new FormData(form, btn("aria")))).toEqual(["q=v", "a=A"]);
		await expect(formEntries(new FormData(form, btn("native")))).toEqual(["q=v"]);
		// 참조 — 활성 submit 은 이름/값이 들어간다(측정 수단이 살아 있다)
		await expect(formEntries(new FormData(form, btn("live")))).toEqual(["q=v", "e=E"]);

		// 고치지 않기로 한 근거 — 네이티브도 name/value 와 form.elements 등재는 그대로다
		await expect(btn("native").name).toBe("n");
		await expect(form.elements.namedItem("n")).toBe(btn("native"));
	},
};

/**
 * 네이티브 `disabled` 버튼은 클릭 이벤트를 **아예 디스패치하지 않으므로** 조상의 위임
 * 핸들러도 불리지 않는다. `aria-disabled` 는 그렇지 않다 — 그 차이를 우리가 메운다.
 *
 * **이 저장소 코드가 실하중인 유일한 자리다.** 폼 제출·키보드 활성화·프로그래매틱 클릭은
 * RAC 의 `usePress`(`isDisabled` → `e.preventDefault()`)가 이미 막으므로 우리가
 * `preventDefault` 를 더하면 장식이 된다. 우리가 더하는 것은 `stopPropagation` 하나뿐이고,
 * 이 가드가 그것만을 잰다(실측: 그 한 줄을 빼면 여기서 1회로 샌다).
 *
 * **참조는 순수 `<button>` 이다 — 활성 `Button` 을 참조로 쓸 수 없다.** RAC 의 `usePress`
 * 는 **활성** 버튼의 클릭 전파도 스스로 끊기 때문에(press 이벤트의 `continuePropagation()`
 * 옵트인 모델) 활성 `Button` 도 조상에 닿지 않는다. 그걸 참조로 삼으면 "둘 다 0" 이라
 * 아무것도 구분하지 못한다.
 */
export const AriaDisabledStopsAncestorClick: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		// 조상의 위임 핸들러가 이 가드의 측정 대상이다
		<div onClick={() => ancestorClickSpy()}>
			<button type="button" data-testid="plain">
				플레인
			</button>
			<Button data-testid="blocked" label="비활성" disabled disabledMode="aria" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		ancestorClickSpy.mockClear();

		// 참조 — 순수 <button> 의 클릭은 조상까지 올라간다(측정 수단이 살아 있다)
		await userEvent.click(canvas.getByTestId("plain"));
		await expect(ancestorClickSpy).toHaveBeenCalledTimes(1);

		ancestorClickSpy.mockClear();
		await userEvent.click(canvas.getByTestId("blocked"));
		await expect(ancestorClickSpy).not.toHaveBeenCalled();
	},
};

/**
 * **`Menu` 트리거로 쓸 때도 열리지 않아야 한다** — `aria-disabled` 의 대가 중 가장 조용한 자리다.
 *
 * `Menu`(RAC `MenuTrigger`)는 `onPress` 를 **`PressResponder` 컨텍스트**로 내려보내고
 * `usePress` 가 `mergeProps(contextProps, props)` 로 합친다(`usePress.mjs:57`). 그래서
 * "우리가 `onPress` 를 `undefined` 로 지운다"는 방식은 **컨텍스트 값을 못 덮어** 비활성
 * 트리거가 메뉴를 여는 결함이 된다 — 이 저장소가 그 방식(안 A)을 폐기한 이유다.
 *
 * 채택한 방식은 `useButton` 에 `isDisabled` 를 진실대로 넘기므로 `usePress` 가 컨텍스트째
 * 무시한다. 그 결론을 짐작이 아니라 **실제 메뉴로** 확인한다.
 *
 * `Menu` 는 소스를 건드리지 않고 소비만 한다 — 여기서 잠그는 것은 `Button` 쪽 계약이다.
 */
export const AriaDisabledMenuTriggerDoesNotOpen: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4">
			<Menu trigger={<Button label="비활성 메뉴" disabled disabledMode="aria" />}>
				<MenuItem>항목</MenuItem>
			</Menu>
			<Menu trigger={<Button label="활성 메뉴" />}>
				<MenuItem>항목</MenuItem>
			</Menu>
		</div>
	),

	play: async () => {
		const blocked = screen.getByRole("button", { name: "비활성 메뉴" });
		await expect(blocked).toHaveAttribute("aria-disabled", "true");

		// 세 경로를 모두 눌러 본다 — 실측상 **클릭은 막히는데 Enter/ArrowDown 은 새던** 자리다.
		await userEvent.click(blocked);
		blocked.focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard("{ArrowDown}");
		await userEvent.keyboard("{ArrowUp}");
		await expect(screen.queryByRole("menu"), "비활성 트리거가 메뉴를 열었습니다.").toBeNull();
		await expect(blocked).toHaveAttribute("aria-expanded", "false");

		// 참조 — 같은 조작이 활성 트리거에서는 메뉴를 연다(측정 수단이 살아 있다)
		await userEvent.click(screen.getByRole("button", { name: "활성 메뉴" }));
		await expect(await screen.findByRole("menu")).toBeVisible();
	},
};

/** 색과 모양의 모든 짝. 채운 단추는 `primary` 하나뿐이다. */
const LOOKS = [
	{ color: "primary", buttonStyle: "solid", background: "accent", border: "accent", text: "on-accent" },
	{ color: "primary", buttonStyle: "outline", background: "card", border: "control", text: "accent-text" },
	{ color: "primary", buttonStyle: "plain", background: null, border: null, text: "accent-text" },
	{ color: "neutral", buttonStyle: "outline", background: "card", border: "control", text: "fg" },
	{ color: "neutral", buttonStyle: "plain", background: null, border: null, text: "fg" },
	{ color: "danger", buttonStyle: "outline", background: "card", border: "danger-text", text: "danger-text" },
	{ color: "danger", buttonStyle: "plain", background: null, border: null, text: "danger-text" },
] as const;

const lookOf = (element: Element) => {
	const style = getComputedStyle(element);
	return [style.backgroundColor, style.borderTopColor, style.color];
};
const colorOr = (name: string | null, scope: Element) => (name === null ? TRANSPARENT : uiColor(name, scope));

/** 단추 색 표. 라이트와 다크, 보통과 비활성. */
export const Looks: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-4">
			{(["light", "dark"] as const).map((mode) => (
				<div key={mode} data-ui-theme={mode} data-testid={mode} className="ui-root grid grid-cols-2 gap-2 p-4">
					{LOOKS.map(({ color, buttonStyle }) => {
						const look = { color, buttonStyle } as ButtonLookProps;
						return [
							<Button key={`${color}-${buttonStyle}`} {...look} label={`${color} ${buttonStyle}`} />,
							<Button
								key={`${color}-${buttonStyle}-off`}
								{...look}
								disabled
								label={`${color} ${buttonStyle} 비활성`}
							/>,
						];
					})}
				</div>
			))}
		</div>
	),
	play: async ({ canvas }) => {
		for (const mode of ["light", "dark"]) {
			const scope = canvas.getByTestId(mode);
			for (const { color, buttonStyle, background, border, text } of LOOKS) {
				const name = `${color} ${buttonStyle}`;
				const button = within(scope).getByRole("button", { name });
				await expect(lookOf(button), `${mode} ${name}`).toEqual([
					colorOr(background, scope),
					colorOr(border, scope),
					uiColor(text, scope),
				]);
				const off = within(scope).getByRole("button", { name: `${name} 비활성` });
				const offBackground = buttonStyle === "plain" ? null : "disabled-bg";
				await expect(lookOf(off), `${mode} ${name} 비활성`).toEqual([
					colorOr(offBackground, scope),
					colorOr(offBackground, scope),
					uiColor("disabled-fg", scope),
				]);
				// 흐리게 해서 비활성을 만들지 않는다. 뒤의 바탕이 비쳐 대비가 들쭉날쭉해진다.
				await expect(getComputedStyle(off).opacity).toBe("1");
			}
		}
	},
};

/** 색을 안 주면 주요 단추, 색만 주면 `primary` 만 채운다. */
export const DefaultLooks: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<Button label="기본" />
			<Button label="보조" color="neutral" />
			<Button label="삭제" color="danger" />
		</div>
	),
	play: async ({ canvas }) => {
		const background = (name: string) => getComputedStyle(canvas.getByRole("button", { name })).backgroundColor;
		await expect([background("기본"), background("보조"), background("삭제")]).toEqual([
			uiColor("accent"),
			uiColor("card"),
			uiColor("card"),
		]);
	},
};

// @ts-expect-error — 채운 빨강은 `ConfirmDialog` 안에서만 나온다.
void (<Button color="danger" buttonStyle="solid" />);
// @ts-expect-error — 채운 회색은 없다.
void (<Button color="neutral" buttonStyle="solid" />);

/** 높이, 글자, 좌우 여백, 모서리 — `docs/guides/design-system.md` 의 단추 줄. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Button label="보통" />
			<Button label="작은" size="sm" />
			<Button label="ㄱ" sizing="square" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (name: string) => readDensities(canvasElement, (row) => boxOf(row.getByRole("button", { name })));
		await expect(read("보통")).toEqual(["28px/13px/13px/5px", "36px/14px/17px/6px", "44px/16px/21px/8px"]);
		await expect(read("작은")).toEqual(["24px/12px/9px/5px", "32px/12px/13px/6px", "40px/14px/17px/8px"]);
		// 최소 폭이 없다. 정사각은 정사각이다.
		const widths = readDensities(canvasElement, (row) => row.getByRole("button", { name: "ㄱ" }).offsetWidth);
		await expect(widths).toEqual([28, 36, 44]);
	},
};

/** 올림과 누름. 진한 단추만 바탕색이 바뀌고 나머지는 위에 겹친다. 눌러도 크기가 안 변한다. */
export const HoverAndPress: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			{(["none", "hover", "active"] as const).map((state) => (
				<div key={state} className="flex gap-2">
					<Button label={`주요 ${state}`} overrideState={state} />
					<Button label={`보조 ${state}`} color="neutral" overrideState={state} />
				</div>
			))}
		</div>
	),
	play: async ({ canvas }) => {
		const read = (name: string) => {
			const button = canvas.getByRole("button", { name });
			const style = getComputedStyle(button);
			return { background: style.backgroundColor, overlay: style.backgroundImage !== "none", scale: style.scale };
		};
		const row = (kind: string) => ["none", "hover", "active"].map((state) => read(`${kind} ${state}`));
		await expect(row("주요")).toEqual(
			["accent", "accent-hover", "accent-press"].map((name) => ({
				background: uiColor(name),
				overlay: false,
				scale: "none",
			})),
		);
		await expect(row("보조")).toEqual(
			[false, true, true].map((overlay) => ({ background: uiColor("card"), overlay, scale: "none" })),
		);
	},
};

const navigate = fn();

/** `href` 를 받으면 링크다. 라우터는 `UIProvider` 의 `navigate` 로 잇는다. */
export const AsLink: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<UIProvider navigate={navigate}>
			<Button label="링크" href="/next" color="neutral" />
			<Button label="단추" color="neutral" />
			<Button label="막힌 링크" href="/next" disabled />
		</UIProvider>
	),
	play: async ({ canvas }) => {
		navigate.mockClear();
		const link = canvas.getByRole("link", { name: "링크" });
		await expect(link).toHaveAttribute("href", "/next");
		await expect(boxOf(link)).toBe(boxOf(canvas.getByRole("button", { name: "단추" })));
		await expect(lookOf(link)).toEqual(lookOf(canvas.getByRole("button", { name: "단추" })));
		await userEvent.click(link);
		await expect(navigate).toHaveBeenCalledTimes(1);
		await expect(navigate.mock.calls[0]![0]).toBe("/next");
		const off = canvas.getByRole("link", { name: "막힌 링크" });
		await expect(off).toHaveAttribute("aria-disabled", "true");
		// `<a href>` 로 남으면 가운데 단추나 새 탭 열기로 이동한다.
		await expect([off.localName, off.getAttribute("href")]).toEqual(["span", null]);
		await userEvent.click(off);
		await expect(navigate).toHaveBeenCalledTimes(1);
	},
};

/** 링크가 되어도 단추에 준 속성이 남는다. react-aria 의 링크는 모르는 속성을 말없이 버린다. */
export const LinkKeepsAttributes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<Button href="/a" title="설명" id="link-a" data-kind="a" aria-describedby="x" label="보통" />
			<Button href="/b" loading label="여는 중" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const link = canvas.getByRole("link", { name: "보통" });
		for (const [name, value] of Object.entries({
			href: "/a",
			title: "설명",
			id: "link-a",
			"data-kind": "a",
			"aria-describedby": "x",
		})) {
			await expect(link).toHaveAttribute(name, value);
		}
		await expect(canvas.getByRole("link", { name: "여는 중" })).toHaveAttribute("aria-busy", "true");
	},
};

/** 앱이 `opacity` 로 숨겼다 보이는 단추는 바로 바뀐다. 줄이 많은 목록에서 마우스가 지날 때마다 애니메이션이 돌지 않는다. */
export const OpacityIsNotAnimated: Story = {
	parameters: { controls: { disable: true } },
	args: { label: "답글" },
	play: async ({ canvas }) => {
		const { transitionProperty } = getComputedStyle(canvas.getByRole("button", { name: "답글" }));
		await expect(transitionProperty).toContain("background-color");
		await expect(transitionProperty).not.toMatch(/opacity|all/);
	},
};
