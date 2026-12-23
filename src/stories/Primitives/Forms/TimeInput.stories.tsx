import { Time } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { I18nProvider } from "react-aria-components";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { TimeInput } from "../../../primitives/date-picker/TimeInput.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];

const meta: Meta<typeof TimeInput> = {
	component: TimeInput,

	tags: ["autodocs"],

	// 스타일·상태·표기 prop 만 컨트롤로 노출한다(value·onChange 등 비시각 prop 제외).
	parameters: {
		controls: {
			include: ["size", "shape", "hourCycle", "granularity", "isDisabled", "isReadOnly", "isRequired", "isInvalid"],
		},
	},

	argTypes: {
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		hourCycle: { control: "select", options: [12, 24] },
		granularity: { control: "select", options: ["hour", "minute", "second"] },
		isDisabled: { control: "boolean" },
		isReadOnly: { control: "boolean" },
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof TimeInput>;

export const Playground: Story = {
	args: { "aria-label": "시각", defaultValue: new Time(14, 30) },

	render: (args) => <TimeInput {...args} />,
};

/**
 * 회귀 가드 — 세그먼트가 실제로 렌더된다.
 *
 * RAC 실측(1.19.0, Playwright chromium): 편집형 세그먼트는 role="spinbutton"(useSpinButton),
 * 구분자 리터럴은 aria-hidden 이라 role 이 없다. `hourCycle` 을 명시해야 개수가 로케일에
 * 좌우되지 않는다 — 24 면 hour·minute 2개, 12 면 dayPeriod 가 붙어 3개.
 */
export const SegmentsRendered: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			<div data-probe="h24">
				<TimeInput aria-label="24시간" hourCycle={24} defaultValue={new Time(14, 30)} />
			</div>
			<div data-probe="h12">
				<TimeInput aria-label="12시간" hourCycle={12} defaultValue={new Time(14, 30)} />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const h24 = within(canvasElement.querySelector('[data-probe="h24"]') as HTMLElement);
		const h12 = within(canvasElement.querySelector('[data-probe="h12"]') as HTMLElement);

		const segments24 = h24.getAllByRole("spinbutton");
		await expect(segments24).toHaveLength(2);
		await expect(segments24.map((s) => s.getAttribute("data-type"))).toEqual(["hour", "minute"]);
		// 14:30 → 24시간 표기의 hour 세그먼트는 14
		await expect(segments24[0].getAttribute("aria-valuetext")).toMatch(/^14시?$/);
		await expect(segments24[1].getAttribute("aria-valuetext")).toBe("30");

		const segments12 = h12.getAllByRole("spinbutton");
		await expect(segments12).toHaveLength(3);
		// 자리는 언어마다 다르다. 한국어는 「오후」 가 앞이다. 러너의 WebKit 은 OS 언어를 따른다.
		const part = (type: string) => segments12.find((segment) => segment.getAttribute("data-type") === type)!;
		await expect(segments12.map((s) => s.getAttribute("data-type")).sort()).toEqual(["dayPeriod", "hour", "minute"]);
		// 실측: 12시간 표기의 hour 세그먼트 aria-valuetext 에는 오전/오후가 함께 실린다("2 PM").
		// 스크린리더가 시(hour) 하나만 읽어도 오전/오후를 알 수 있게 RAC 이 합쳐 준다.
		await expect(part("hour").getAttribute("aria-valuetext")).toMatch(/^(2 PM|오후 2시?)$/);
	},
};

const onChange = fn();

/**
 * 회귀 가드 — 키보드로 세그먼트 값을 바꾼다(속성만 보는 tautology 금지).
 * RAC 는 spinbutton 규약으로 ArrowUp/Down 증감 + 숫자 직접 입력을 지원한다.
 */
export const KeyboardEditing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <TimeInput aria-label="키보드" hourCycle={24} defaultValue={new Time(14, 30)} onChange={onChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onChange.mockClear();

		const [hour, minute] = canvas.getAllByRole("spinbutton");

		await userEvent.click(hour);
		await userEvent.keyboard("{ArrowUp}");
		await waitFor(() => expect(hour.getAttribute("aria-valuetext")).toMatch(/^15시?$/));
		await expect(onChange.mock.calls.at(-1)?.[0].hour).toBe(15);

		// 오른쪽 화살표로 다음 세그먼트, 숫자 직접 입력
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(document.activeElement).toBe(minute));
		await userEvent.keyboard("45");
		await waitFor(() => expect(minute.getAttribute("aria-valuetext")).toBe("45"));
		await expect(onChange.mock.calls.at(-1)?.[0].minute).toBe(45);
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible). 필드 상자(RAC `DateInput` = role="group")의 포커스 링.
 *
 * `outline-none` 이면 Tailwind v4 가 `--tw-outline-style: none` 을 고정해 뒤에 오는
 * `…:outline-2` 가 굵기·색만 주고 링이 화면에 안 보인다. 포커스되지 않은
 * 요소의 계산 `outlineStyle` 은 어차피 `none` 이라, 커스텀 프로퍼티를 직접 재야 회귀가 잡힌다.
 *
 * **링을 켜는 것은 `has-[[role=spinbutton]:focus-visible]` 이지 `data-focus-visible` 이
 * 아니다**. 아래에서 그 속성을 기다리는 것은 키보드 모달리티가 섰는지 보는
 * 접지일 뿐이다. `TimeInput` 은 `DatePicker` 와 `fieldCva` 를 공유하므로 같은 셀렉터를 받는다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <TimeInput aria-label="포커스" defaultValue={new Time(14, 30)} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		await expect(getComputedStyle(group).getPropertyValue("--tw-outline-style").trim()).toBe("solid");

		// 진짜 Tab 키다운으로 키보드 모달리티를 재현한다. 이 속성은 모달리티가 섰다는 접지이고,
		// 링 자체는 세그먼트의 CSS `:focus-visible` 이 켠다(위 docblock).
		await userEvent.tab();
		await waitFor(() => expect(group).toHaveAttribute("data-focus-visible", "true"));

		// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에
		// 걸려 통과할 수 있으므로 전이를 끝낸 뒤 한 번만 잰다.
		await settleTransitions(group);

		const style = getComputedStyle(group);

		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};

/**
 * 회귀 가드 — `isInvalid` 시 필드 테두리가 `border-danger-text` 로 바뀐다.
 * "다르다≠옳다" 회피: 같은 화면의 `border-danger-text` 참조 스와치와 절대 대조한다.
 */
export const InvalidBorder: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<TimeInput aria-label="무효" defaultValue={new Time(14, 30)} isInvalid />
			<div data-ref="border-danger-text" className="border-danger-text rounded border px-3 py-1">
				ref
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		// isInvalid → RAC 가 group 에 data-invalid 를 세운다(실측).
		await expect(group).toHaveAttribute("data-invalid");

		const ref = canvasElement.querySelector('[data-ref="border-danger-text"]') as HTMLElement;
		await expect(getComputedStyle(ref).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
		await expect(getComputedStyle(group).borderTopColor, "무효 필드 테두리가 border-danger-text 가 아닙니다.").toBe(
			getComputedStyle(ref).borderTopColor,
		);
	},
};

/**
 * 회귀 가드 — 포커스가 간 칸은 고른 항목과 같은 색이다.
 */
export const FocusedSegmentFill: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<TimeInput aria-label="세그먼트 강조" hourCycle={24} defaultValue={new Time(14, 30)} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const hour = canvas.getAllByRole("spinbutton")[0];

		await userEvent.click(hour);
		await waitFor(() => expect(hour).toHaveAttribute("data-focused", "true"));

		await expect(getComputedStyle(hour).backgroundColor, "포커스 칸의 바탕").toBe(uiColor("accent-soft"));
		await expect(getComputedStyle(hour).color, "포커스 칸의 글자색").toBe(uiColor("accent-text"));
	},
};

export const States: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			<TimeInput aria-label="기본" defaultValue={new Time(14, 30)} />
			<TimeInput aria-label="초 단위" granularity="second" defaultValue={new Time(14, 30, 15)} />
			<TimeInput aria-label="비활성" defaultValue={new Time(14, 30)} isDisabled />
			<TimeInput aria-label="읽기전용" defaultValue={new Time(14, 30)} isReadOnly />
			<TimeInput aria-label="무효" defaultValue={new Time(14, 30)} isInvalid />
		</div>
	),
};

/** 칸들이 왼쪽에 붙어 있다. 폭이 넓어져도 시와 분 사이가 벌어지지 않는다. */
export const SegmentsStayTogether: Story = {
	parameters: { controls: { disable: true } },
	render: () => <TimeInput aria-label="시각" className="flex w-96" defaultValue={new Time(14, 30)} />,
	play: async ({ canvasElement }) => {
		const [hour, minute] = within(canvasElement).getAllByRole("spinbutton");
		const gap = minute!.getBoundingClientRect().left - hour!.getBoundingClientRect().right;
		await expect(gap).toBeLessThan(16);
	},
};

/** 자리가 좁아도 「오전」이 두 줄로 접혀 높이가 늘지 않는다. */
export const NarrowStaysOneLine: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<I18nProvider locale="ko-KR">
			<div className="flex w-64 gap-2">
				<div className="w-40 shrink-0" />
				<TimeInput aria-label="시각" />
			</div>
		</I18nProvider>
	),
	play: async ({ canvas }) => {
		const field = canvas.getByRole("group", { name: "시각" });
		// 글자는 묻지 않는다. 같은 `ko-KR` 이라도 브라우저의 언어 자료에 따라 「오전」 이거나 「AM」 이다.
		await expect(field.querySelector('[data-type="dayPeriod"]')).toHaveTextContent(/오전|AM/);
		await expect(field.getBoundingClientRect().height).toBe(36);
	},
};

/** 있던 시각의 「분」만 지우면 막고, 떠나면 테두리와 까닭을 보인다. 고치는 중에는 나무라지 않는다. */
export const IncompleteIsInvalid: Story = {
	parameters: { controls: { disable: true } },
	render: () => <TimeInput aria-label="시작" defaultValue={new Time(9, 30)} />,
	play: async ({ canvasElement }) => {
		const group = within(canvasElement).getByRole("group");
		await expect(group).not.toHaveAttribute("data-invalid");
		await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-type="minute"]')!);
		await userEvent.keyboard("{Backspace}{Backspace}");
		await expect(group).not.toHaveAttribute("data-invalid");
		(document.activeElement as HTMLElement).blur();
		await expect(await within(canvasElement).findByText("시각을 끝까지 적어 주세요.")).toBeVisible();
		await expect(group).toHaveAttribute("data-invalid");
	},
};
