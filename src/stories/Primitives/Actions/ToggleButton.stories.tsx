import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { ToggleButton } from "../../../primitives/toggle-button/ToggleButton.tsx";
import { Tooltip } from "../../../primitives/tooltip/Tooltip.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { hoverTrigger } from "../../test-utils/pointerModality.ts";
import { expectHoverOverlay, expectSelectedLook } from "../../test-utils/selectedLook.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

// 비-DOM prop 누출 가드의 console 팔(아래 `DomPropSurface`). 캡처를 **모듈 로드 시점**에 건다 —
// React 는 같은 prop 이름의 경고를 파일당 한 번만 내는데, 이 가드는 어떤 이름이 샐지 미리
// 알 수 없어 "그 이름의 첫 등장에 배치한다" 전략을 쓸 수 없기 때문이다. 앞선 스토리가 먼저
// 예산을 소진하면 per-story sink 는 비어 조용히 통과한다(test-utils/consoleErrors.ts 실측).
const consoleErrors: string[] = [];
captureConsoleErrors(consoleErrors);

const meta = {
	component: ToggleButton,
	tags: ["autodocs"],
	parameters: { controls: { include: ["size", "isSelected", "isDisabled", "disabledMode"] } },
	argTypes: {
		size: { control: "select", options: ["sm", "md", "lg", "xl"] },
		isSelected: { control: "boolean" },
		isDisabled: { control: "boolean" },
		disabledMode: { control: "select", options: ["native", "aria"] },
	},
} satisfies Meta<typeof ToggleButton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { children: "굵게" } };

const onChange = fn();

/**
 * 회귀 가드 — aria-pressed 가 나오는지, 선택=container 채움/미선택=outline 이
 * 실제 buttonCva 값과 절대 대조로 일치하는지, 클릭이 onChange 를 부르는지,
 * 포커스 링이 outline-0(none 아님)인지를 확인한다.
 *
 * 배경 대조는 "선택↔미선택이 다르다"(distinctness)로 보지 않는다 — 그건 엉뚱한
 * 색이어도 서로 다르기만 하면 통과한다. 대신 참조 스와치(Button buttonStyle=
 * "container"/"outline" color="neutral")의 실제 computed backgroundColor 와
 * 절대 대조해, 선택 토글이 정확히 container 채움이고 미선택 토글이 정확히
 * outline 배경인지를 증명한다.
 */
export const Behavior: Story = {
	// ToggleButtonProps 가 판별 유니온(children 필수 | label 필수)이라 StoryObj 가 args 를
	// 요구한다 — render 가 실제 children 은 고정 JSX 로 그리므로 이 값 자체는 쓰이지
	// 않는다(Breadcrumb.stories.tsx 패턴).
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex items-center gap-2">
			<ToggleButton isSelected onChange={onChange}>
				켜짐
			</ToggleButton>
			<ToggleButton isSelected={false} onChange={onChange}>
				꺼짐
			</ToggleButton>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const on = canvas.getByRole("button", { name: "켜짐" });
		const off = canvas.getByRole("button", { name: "꺼짐" });

		// aria-pressed 를 낸다(이 컴포넌트가 직접 방출한다)
		await expect(on).toHaveAttribute("aria-pressed", "true");
		await expect(off).toHaveAttribute("aria-pressed", "false");

		await expectSelectedLook(on, "켜진 토글");
		await expectHoverOverlay(off, "꺼진 토글", uiColor("card"));

		// 클릭 → onChange
		onChange.mockClear();
		await userEvent.click(off);
		await expect(onChange).toHaveBeenCalledWith(true);

		// 포커스 링 outline-0(none 아님)
		await expect(getComputedStyle(on).outlineStyle).not.toBe("none");
	},
};

const selectionSpy = fn();

/**
 * 회귀 가드 — **선택 상태를 이제 이 컴포넌트가 직접 들고 있다**(RAC `useToggleState` 대신).
 * 그래서 controlled/uncontrolled 분기가 우리 코드이고, 그 두 갈래를 실제 클릭으로 가른다.
 *
 * - **uncontrolled**(`defaultSelected`): 클릭하면 `aria-pressed` 가 **뒤집힌다**.
 * - **controlled**(`isSelected`): 클릭해도 `aria-pressed` 가 **그대로**이고 `onChange` 만 온다
 *   (부모가 값을 바꿔야 바뀐다). 이 두 줄이 갈리지 않으면 controlled 소비자가 값을 잃는다.
 *
 * `Behavior` 스토리가 이미 controlled 쪽 `onChange` 를 재므로, 여기서는 **상태가 실제로
 * 어디에 있는지**를 잰다 — `defaultSelected` 를 무시하고 controlled 로만 동작하는 구현,
 * 반대로 controlled 를 무시하고 내부 상태를 쓰는 구현이 각각 여기서만 깨진다.
 */
export const SelectionStateOwnership: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<ToggleButton defaultSelected onChange={selectionSpy}>
				비제어
			</ToggleButton>
			<ToggleButton isSelected onChange={selectionSpy}>
				제어
			</ToggleButton>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const uncontrolled = canvas.getByRole("button", { name: "비제어" });
		const controlled = canvas.getByRole("button", { name: "제어" });

		// defaultSelected 가 초기값으로 실제 반영된다
		await expect(uncontrolled).toHaveAttribute("aria-pressed", "true");
		await expect(uncontrolled).toHaveAttribute("data-selected", "true");

		selectionSpy.mockClear();
		await userEvent.click(uncontrolled);
		await expect(selectionSpy).toHaveBeenCalledWith(false);
		await expect(uncontrolled, "비제어 토글이 스스로 뒤집히지 않습니다.").toHaveAttribute("aria-pressed", "false");
		await expect(uncontrolled).not.toHaveAttribute("data-selected");

		selectionSpy.mockClear();
		await userEvent.click(controlled);
		await expect(selectionSpy).toHaveBeenCalledWith(false);
		await expect(controlled, "제어 토글이 부모 없이 스스로 뒤집혔습니다.").toHaveAttribute("aria-pressed", "true");
		await expect(controlled).toHaveAttribute("data-selected", "true");
	},
};

/**
 * `disabledMode="aria"` 의 DOM 계약. `Button/AriaDisabledDom` 과 같은 형태로,
 * 같은 스토리에 **네이티브 참조**와 **활성 aria 참조**를 두고 정반대 값을 단언한다.
 *
 * 여기서 `data-selected`·`aria-pressed` 까지 함께 재는 이유는 이 두 신호를 이제
 * **우리가 방출**하기 때문이다(RAC ToggleButton 이 내던 것을 그대로 유지했다).
 */
export const AriaDisabledDom: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<ToggleButton isSelected isDisabled>
				네이티브
			</ToggleButton>
			<ToggleButton isSelected isDisabled disabledMode="aria">
				에이리어
			</ToggleButton>
			<ToggleButton isSelected={false} disabledMode="aria">
				활성
			</ToggleButton>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const native = canvas.getByRole("button", { name: "네이티브" });
		const aria = canvas.getByRole("button", { name: "에이리어" });
		const live = canvas.getByRole("button", { name: "활성" });

		// 참조(네이티브) — 오늘의 계약을 먼저 못박는다
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-disabled");
		await expect(native).not.toHaveAttribute("tabindex");
		await expect(native).toHaveAttribute("data-disabled", "true");

		// aria 모드 — 한 요소가 "비활성"과 "포커스 가능"을 동시에 갖는다
		await expect(aria).not.toBeDisabled();
		await expect(aria).toHaveAttribute("aria-disabled", "true");
		await expect(aria).toHaveAttribute("tabindex", "0");
		await expect(aria).toHaveAttribute("data-disabled", "true");
		await expect(aria.matches(":disabled")).toBe(false);

		// 토글 신호는 두 모드 모두 그대로 나온다(우리가 방출한다)
		for (const el of [native, aria]) {
			await expect(el).toHaveAttribute("aria-pressed", "true");
			await expect(el).toHaveAttribute("data-selected", "true");
		}
		await expect(live).toHaveAttribute("aria-pressed", "false");
		await expect(live).not.toHaveAttribute("data-selected");

		// 비활성이 아니면 aria 모드라도 aria-disabled 를 붙이지 않는다
		await expect(live).not.toHaveAttribute("aria-disabled");
		await expect(live).not.toHaveAttribute("data-disabled");

		// 시각은 두 모드가 같다(buttonCva 는 data-disabled 만 본다)
		const nativeStyle = getComputedStyle(native);
		const ariaStyle = getComputedStyle(aria);
		await expect(ariaStyle.color).toBe(uiColor("disabled-fg"));
		await expect(ariaStyle.cursor).toBe("default");
		await expect(ariaStyle.color).toBe(nativeStyle.color);
		await expect(ariaStyle.cursor).toBe(nativeStyle.cursor);
		await expect(ariaStyle.backgroundColor).toBe(nativeStyle.backgroundColor);
	},
};

const blockedToggleSpy = fn();

/**
 * **이 트랙의 핵심 가드** — `aria-disabled` 토글은 **눌러도 상태가 바뀌지 않아야 한다.**
 *
 * 속성만 보는 단언으로는 아무것도 증명되지 않는다(`aria-disabled` 는 붙어 있는데 토글은
 * 되는 상태가 정확히 이 트랙이 막으려던 결함이다 — RAC 에 `isDisabled={false}` 로
 * 거짓말하는 구현이 그렇게 된다: 실측 클릭 1 / Enter 1 / Space 1 로 전부 토글됐다).
 * 그래서 **실제 사용자 이벤트 세 경로**를 다 눌러 보고 `onChange` 호출 수와
 * `aria-pressed`·`data-selected` 를 함께 잰다.
 *
 * 같은 스파이를 공유하는 **활성 참조**를 옆에 둔다 — 활성 쪽이 3회 불려야 측정 수단이
 * 살아 있다는 뜻이다(참조가 없으면 "아무 이벤트도 안 갔다"와 구분되지 않는다).
 *
 * **차단 대상은 반드시 비제어(`defaultSelected`)여야 한다.** 처음엔 `isSelected={false}` 로
 * 뒀는데, 그러면 `selected = isSelected ?? uncontrolledSelected` 가 무슨 일이 있어도 `false`
 * 라 `aria-pressed`·`data-selected` 단언이 **구조적으로 실패할 수 없는 장식**이 된다 — 차단을
 * 실제로 깨는 변이(토글을 `onPress` 밖인 `onClickCapture` 로 옮기는 M2)를 걸어도 그 두 줄이
 * 통과했다(실측). 비제어로 바꾸면 같은 변이에서 `aria-pressed` 단언이 FAIL 한다.
 *
 * 같은 부류의 무력화가 `SegmentedControl` 의 controlled(`value`) 경로에도 있다 — 그쪽은 이
 * 브랜치 이전부터 스토리가 전부 `defaultValue` 라 controlled 배선을 재는 가드가 아예 없다
 * (pre-existing, 별건으로 이월). 여기 세그먼트 짝인 `AriaDisabledBlocksSelection` 은 그룹이
 * `defaultValue` 라 비제어이므로 처음부터 하중이 걸려 있었다.
 */
export const AriaDisabledBlocksToggle: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<ToggleButton defaultSelected={false} isDisabled disabledMode="aria" onChange={blockedToggleSpy}>
				비활성
			</ToggleButton>
			<ToggleButton defaultSelected={false} onChange={blockedToggleSpy}>
				활성
			</ToggleButton>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const blocked = canvas.getByRole("button", { name: "비활성" });
		const live = canvas.getByRole("button", { name: "활성" });
		blockedToggleSpy.mockClear();

		await userEvent.click(blocked);
		blocked.focus();
		await expect(blocked, "aria 모드 토글에 포커스가 가지 않습니다.").toHaveFocus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");

		await expect(blockedToggleSpy, "비활성 토글에서 onChange 가 불렸습니다.").not.toHaveBeenCalled();
		await expect(blocked, "비활성 토글의 aria-pressed 가 뒤집혔습니다.").toHaveAttribute("aria-pressed", "false");
		await expect(blocked).not.toHaveAttribute("data-selected");

		// 참조 — 같은 세 조작이 활성 토글에서는 실제로 상태를 바꾼다(측정 수단이 살아 있다)
		await userEvent.click(live);
		live.focus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");
		await expect(blockedToggleSpy).toHaveBeenCalledTimes(3);
		await expect(live).toHaveAttribute("aria-pressed", "true");
	},
};

/**
 * **이 모드를 만든 이유** — 비활성 토글에 "왜 비활성인지"를 `Tooltip` 으로 붙일 수 있다.
 *
 * 네이티브 참조를 옆에 둔다: `useFocusable.mjs:56` 이 `isDisabled` 일 때 `TooltipTrigger`
 * 가 내려보낸 컨텍스트를 통째로 버리므로 그쪽은 **아무것도 못 받는다.**
 * 포인터·키보드 두 경로를 모두 확인하고, `aria-describedby` 가 **버튼 자신**에 붙는지를 본다
 * (래퍼 방식에서는 래퍼에 붙어 비활성 의미를 가진 요소와 갈렸다).
 */
export const AriaDisabledTooltip: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col items-start gap-4 p-20">
			<button type="button" data-testid="before">
				앞
			</button>
			<Tooltip content="구독하면 켤 수 있습니다" delay={0} closeDelay={0}>
				<ToggleButton isSelected={false} isDisabled disabledMode="aria">
					굵게
				</ToggleButton>
			</Tooltip>
			<Tooltip content="이건 안 붙는다" delay={0} closeDelay={0}>
				<ToggleButton isSelected={false} isDisabled>
					기울임
				</ToggleButton>
			</Tooltip>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = screen.getByRole("button", { name: "굵게" });

		// 래퍼가 없다 — 부모는 스토리 컨테이너 <div> 다
		await expect(trigger.parentElement?.tagName).toBe("DIV");

		await hoverTrigger(trigger);
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("구독하면 켤 수 있습니다");
		await expect(trigger, "aria-describedby 가 토글 자신에 붙지 않았습니다.").toHaveAttribute(
			"aria-describedby",
			tooltip.id,
		);
		await userEvent.unhover(trigger);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		// 키보드로도 도달해서 열린다
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement, "aria 비활성 토글에 탭이 서지 않습니다.").toBe(trigger);
		await screen.findByRole("tooltip");

		// 참조 — 네이티브 비활성 토글은 여전히 아무것도 못 받는다
		const native = screen.getByRole("button", { name: "기울임" });
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-describedby");
	},
};

export const IconOnly: Story = {
	// 위와 동일한 이유로 args 가 필요하다(값 자체는 쓰이지 않음).
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <ToggleButton label="굵게" icon={<StoryIcon name="bold" />} onChange={fn()} />,
	play: async ({ canvasElement }) => {
		// 아이콘 전용 → aria-label 이 접근명
		await expect(within(canvasElement).getByRole("button", { name: "굵게" })).toBeInTheDocument();
	},
};

const surfaceChange = fn();

/**
 * 회귀 가드 — **비-DOM prop 이 하나도 DOM 으로 새지 않는다.**
 *
 * 이 컴포넌트는 이 트랙에서 원시를 RAC `ToggleButton` → `HeadlessButton` 으로 갈아탔다.
 * 즉 prop 이 DOM 에 닿는 경로(`HeadlessButton` 의 `omitReactAriaOwnedProps` → `{...rest}`)가
 * 통째로 바뀌었는데, 그 경로를 재는 가드가 토글류에 하나도 없었다. 현재 실제 누출은 0건이지만
 * **잠겨 있지는 않았다.**
 *
 * 두 팔로 잰다. 값 형태에 따라 증상이 갈리기 때문이다(`test-utils/consoleErrors.ts` 실측 표):
 * - **(b) 속성 allowlist** — `size`·`color` 같은 **소문자 문자열** prop 이 새면 속성만 생기고
 *   경고는 안 난다. 그래서 "새면 안 되는 이름"을 나열하는 denylist 가 아니라 루트의
 *   `getAttributeNames()` 를 **기대 집합과 통째로 대조**한다. 기존
 *   `AriaDisabledDom` 의 `not.toHaveAttribute(…)` 들은 전부 denylist 라 이 구멍을 못 막는다.
 * - **(c) console 경고 0** — `isSelected`·`onChange` 처럼 **camelCase·불리언·핸들러** 갈래는
 *   반대로 속성이 아예 안 생기고 경고만 난다.
 *
 * **(a) 측정 수단 검증이 먼저다.** 세 요소가 실제로 렌더되고 `className`·`label` 이 DOM 에
 * 닿았는지를 확인하지 않으면, 아무것도 렌더되지 않아도 (b)(c) 는 통과한다.
 *
 * 다섯 변이형이 **공개 prop 표면 전체**를 밟는다 — `size`·`color`·`icon`·`label`·`children`·
 * `isSelected`·`defaultSelected`·`onChange`·`isDisabled`·`disabledMode`·`className`. 계약에
 * 편입하는 것만으로는 그물에 들어오지 않고, 그 계약을 **밟는 스토리**가 있어야 한다.
 *
 * 이 스토리를 파일 **맨 끝**에 둔다. 모듈 스코프 sink 는 파일 전체를 모으지만, 단언이 도는
 * 시점 이후에 실행되는 스토리의 누출은 못 본다.
 */
export const DomPropSurface: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex items-center gap-2">
			<ToggleButton className="probe-plain" defaultSelected={false} onChange={surfaceChange}>
				보통
			</ToggleButton>
			<ToggleButton className="probe-selected" size="sm" defaultSelected icon={<StoryIcon name="star" />}>
				선택
			</ToggleButton>
			<ToggleButton className="probe-icon" label="아이콘" icon={<StoryIcon name="italic" />} />
			<ToggleButton className="probe-native" isSelected isDisabled>
				네이티브
			</ToggleButton>
			<ToggleButton className="probe-aria" isSelected={false} isDisabled disabledMode="aria">
				에이리어
			</ToggleButton>
		</div>
	),
	play: async ({ canvasElement }) => {
		// 이 스토리가 조작하지 않아도 포인터 위치·포커스에 따라 붙을 수 있는 상태 속성.
		// `HeadlessButton` 이 항상 방출하는 축이라 변이형마다 다시 적지 않는다.
		const STATE_ATTRS = ["data-hovered", "data-focused", "data-focus-visible", "data-pressed"];
		// 모든 변이형의 공통 산출. `type` 은 `useButton`(elementType="button")이,
		// `data-react-aria-pressable` 은 `usePress` 가 낸다. `tabindex` 는 활성 버튼에도
		// 붙고(실측) 네이티브 비활성에서만 빠진다 — 모드별 유무는 `AriaDisabledDom` 이 잠근다.
		const BASE_ATTRS = [
			"class",
			"data-rac",
			"type",
			"tabindex",
			"aria-pressed",
			"data-react-aria-pressable",
			...STATE_ATTRS,
		];

		const probe = (name: string) => canvasElement.querySelector(`.probe-${name}`) as HTMLElement;

		for (const [name, extraAttrs] of [
			["plain", []],
			["selected", ["data-selected"]],
			["icon", ["aria-label"]],
			["native", ["disabled", "data-disabled", "data-selected"]],
			["aria", ["aria-disabled", "data-disabled"]],
		] as const) {
			const el = probe(name);

			// (a) 도달했는가 — className 이 DOM 에 닿았고 우리 계약이 살아 있다.
			await expect(el, `probe-${name} 이 렌더되지 않았습니다.`).not.toBeNull();
			await expect(el.tagName).toBe("BUTTON");
			await expect(el, `probe-${name} 에 aria-pressed 가 없습니다.`).toHaveAttribute("aria-pressed");

			// (b) 속성 allowlist — 목록 밖 이름이 하나라도 붙으면 FAIL.
			const allowed = [...BASE_ATTRS, ...extraAttrs];
			const unexpected = el.getAttributeNames().filter((attr) => !allowed.includes(attr));
			await expect(unexpected, `probe-${name} 에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);
		}

		// (a) 계속 — 아이콘 전용은 label 이 aria-label 로 닿는다(그 경로도 rest 를 안 탄다).
		await expect(probe("icon")).toHaveAttribute("aria-label", "아이콘");

		// (c) 경고 0.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `ToggleButton 이 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};
