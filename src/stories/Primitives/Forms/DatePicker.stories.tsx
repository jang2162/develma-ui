import { parseDate } from "@internationalized/date";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { I18nProvider } from "react-aria-components";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Field } from "../../../form/Field.tsx";
import { Form } from "../../../form/Form.tsx";
import { DatePicker } from "../../../primitives/date-picker/DatePicker.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];

const meta: Meta<typeof DatePicker> = {
	component: DatePicker,

	tags: ["autodocs"],

	// 스타일·상태·표기 prop 만 컨트롤로 노출한다(value·onChange·children 등 비시각 prop 제외).
	//
	// `shouldForceLeadingZeros` 를 넣은 것은 `.ruler/30-package.md` 의 argTypes 관례 5번과 같은
	// 이유다 — 이 prop 은 **이 컴포넌트가 라이브러리 기본값을 덮은 자리**이고, 컨트롤을 껐다
	// 켜 보는 것이 그 탈출구를 배우는 유일한 통로다. `TimeInput` 은 같은 이름의 prop 을 컨트롤로
	// 열지 않았는데, 그쪽은 기본값을 세우지 않은 순수 통과형이라 배울 것이 없다.
	parameters: {
		controls: {
			include: ["size", "shape", "shouldForceLeadingZeros", "isDisabled", "isReadOnly", "isRequired", "isInvalid"],
		},
	},

	argTypes: {
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		shouldForceLeadingZeros: { control: "boolean" },
		isDisabled: { control: "boolean" },
		isReadOnly: { control: "boolean" },
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof DatePicker>;

export const Playground: Story = {
	args: { "aria-label": "날짜", defaultValue: parseDate("2024-01-15") },

	render: (args) => <DatePicker {...args} />,
};

/**
 * 회귀 가드 — DateField 세그먼트가 실제로 렌더된다.
 *
 * RAC 실측: 데스크톱(Playwright chromium)에서 편집형 날짜 세그먼트는 role="spinbutton"
 * (useSpinButton). 리터럴 구분자는 spinbutton 이 아니다 → 년/월/일 정확히 3개.
 * year 세그먼트의 aria-valuenow 는 고정 defaultValue 의 2024.
 */
export const SegmentsRendered: Story = {
	parameters: { controls: { disable: true } },

	render: () => <DatePicker aria-label="세그먼트" defaultValue={parseDate("2024-01-15")} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const segments = canvas.getAllByRole("spinbutton");
		await expect(segments).toHaveLength(3);

		const valueNows = segments.map((s) => s.getAttribute("aria-valuenow"));
		await expect(valueNows).toContain("2024");
	},
};

/**
 * 회귀 가드 — **월·일 세그먼트가 두 자리다.** 기본값 `shouldForceLeadingZeros = true`.
 *
 * `2024-01-05` 를 쓰는 이유: **월과 일이 둘 다 한 자리**여야 구분력이 생긴다. 기존 스토리가
 * 쓰던 `2024-01-15` 는 일이 이미 두 자리라 일 세그먼트가 앞자리 0 강제와 무관하게 `15` 로
 * 뜨고, 월 하나만 갈린다.
 *
 * `I18nProvider locale="ko-KR"` 로 못박는 이유: react-aria 의 `useLocale()` 은
 * `navigator.language` 를 그대로 따라가고, 러너(Playwright chromium)는 **`en-US`** 다(실측).
 * 앞자리 0 을 붙일지 말지가 정확히 그 로케일이 정하는 값이라, 로케일을 고정하지 않으면
 * 아래 대조군이 실행 환경에 따라 흔들린다. `NumberInput` 의 `FormatOptions` 와 같은 이유·같은 방식.
 *
 * **대조군을 같은 스토리에 둔다** — `shouldForceLeadingZeros={false}` 를 준 필드가 `1`·`5` 로
 * 남는 것을 함께 단언해, 기본값이 **실제로 동작을 바꾼다**는 것과 호출자가 되돌릴 수 있다는 것을
 * 한 자리에서 잠근다. 강제 쪽만 단언하면 `ko` 가 언젠가 앞자리 0 을 기본으로 바꿔도 통과한다.
 *
 * **캘린더 셀은 바꾸지 않는다.** 이 prop 은 `DateField` 세그먼트만 건드리고 `Calendar` 는
 * 별개다. 사용자가 요청한 것은 입력 필드의 세그먼트이고, 셀까지 `01`·`05` 로 바뀌면 회귀다 —
 * 아래에서 그것도 함께 잰다.
 *
 * `aria-valuenow` 는 두 경우 다 숫자(`1`·`5`)로 남는다(실측) — 보조기술이 읽는 값은 표기와
 * 무관하다. 그래서 `SegmentsRendered`·`OpenAndSelect` 가 `aria-valuenow` 로 세운 단언은 영향받지 않는다.
 */
export const LeadingZeros: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<I18nProvider locale="ko-KR">
			<div className="inline-flex flex-col gap-3">
				<div data-zeros="forced">
					<DatePicker aria-label="앞자리 0 강제" defaultValue={parseDate("2024-01-05")} />
				</div>
				<div data-zeros="locale">
					<DatePicker aria-label="로케일 기본" defaultValue={parseDate("2024-01-05")} shouldForceLeadingZeros={false} />
				</div>
			</div>
		</I18nProvider>
	),

	play: async ({ canvasElement }) => {
		const segmentText = (mode: string, type: "month" | "day") => {
			const host = canvasElement.querySelector(`[data-zeros="${mode}"]`) as HTMLElement;
			return (host.querySelector(`[data-type="${type}"]`) as HTMLElement | null)?.textContent;
		};

		// ── 접지 — 두 필드와 그 안의 월·일 세그먼트를 실제로 찾았다 ──
		for (const mode of ["forced", "locale"]) {
			await expect(canvasElement.querySelector(`[data-zeros="${mode}"]`), `${mode} 필드가 없습니다.`).not.toBeNull();
			await expect(segmentText(mode, "month"), `${mode}: 월 세그먼트가 없습니다.`).toBeTruthy();
			await expect(segmentText(mode, "day"), `${mode}: 일 세그먼트가 없습니다.`).toBeTruthy();
		}

		// ── 본 검사 — 기본값은 두 자리다 ──
		await expect(segmentText("forced", "month"), "월 세그먼트가 두 자리가 아닙니다.").toBe("01");
		await expect(segmentText("forced", "day"), "일 세그먼트가 두 자리가 아닙니다.").toBe("05");

		// ── 대조군 — false 를 주면 로케일 기본(ko: 한 자리)으로 돌아간다 ──
		await expect(segmentText("locale", "month"), "false 인데 월이 로케일 기본이 아닙니다.").toBe("1");
		await expect(segmentText("locale", "day"), "false 인데 일이 로케일 기본이 아닙니다.").toBe("5");

		// ── 보조기술이 읽는 값은 표기와 무관하다 ──
		const forcedDay = canvasElement.querySelector('[data-zeros="forced"] [data-type="day"]') as HTMLElement;
		await expect(forcedDay.getAttribute("aria-valuenow"), "aria-valuenow 가 표기를 따라갔습니다.").toBe("5");

		// ── 회귀 — 캘린더 셀은 한 자리 그대로다 ──
		const forcedHost = canvasElement.querySelector('[data-zeros="forced"]') as HTMLElement;
		await userEvent.click(within(within(forcedHost).getByRole("group")).getByRole("button"));
		const grid = await screen.findByRole("grid");

		const selected = grid.querySelector("[data-selected]") as HTMLElement;
		await expect(selected, "선택 셀이 없습니다.").not.toBeNull();
		await expect(selected.textContent?.trim(), "캘린더 셀까지 두 자리로 번졌습니다.").toBe("5");

		// 닫아서 다음 스토리에 팝오버를 남기지 않는다
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
	},
};

const onChange = fn();

/**
 * 회귀 가드 — 팝오버 열기 + 캘린더에서 날짜 선택.
 *
 * RAC 실측: CalendarGrid=role="grid", 각 셀 내부 role="button". 날짜 선택 시
 * onChange 가 CalendarDate 로 호출되고(day===20), 기본 shouldCloseOnSelect 로 팝오버가 닫히며
 * 필드 세그먼트가 20 을 반영한다.
 */
export const OpenAndSelect: Story = {
	parameters: { controls: { disable: true } },

	render: () => <DatePicker aria-label="선택" defaultValue={parseDate("2024-01-15")} onChange={onChange} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		onChange.mockClear();

		// 초기: 캘린더 닫힘
		await expect(screen.queryByRole("grid")).toBeNull();

		// 토글 클릭 → 캘린더 열림(팝오버는 포탈이라 screen 으로 조회)
		// 토글 접근명은 RAC 가 소유(로컬라이즈)하므로 이름 대신 필드 Group 안의 유일한 button 으로 조회
		await userEvent.click(within(canvas.getByRole("group")).getByRole("button"));
		const grid = await screen.findByRole("grid");

		// 그리드 안 날짜 셀(role="button") 중 현재 달의 20 일
		const day20 = within(grid)
			.getAllByRole("button")
			.find((b) => b.textContent?.trim() === "20" && !b.hasAttribute("data-outside-month"));
		await expect(day20).toBeDefined();

		await userEvent.click(day20 as HTMLElement);

		// onChange 가 CalendarDate로 호출
		await expect(onChange).toHaveBeenCalled();
		const value = onChange.mock.calls.at(-1)?.[0];
		await expect(value.year).toBe(2024);
		await expect(value.month).toBe(1);
		await expect(value.day).toBe(20);

		// 기본값: 선택 시 팝오버 닫힘 + 필드가 20 반영
		await waitFor(() => expect(screen.queryByRole("grid")).toBeNull());
		const valueNows = canvas.getAllByRole("spinbutton").map((s) => s.getAttribute("aria-valuenow"));
		await expect(valueNows).toContain("20");
	},
};

/**
 * 회귀 가드 — 고른 날은 고른 항목과 같은 모양이다(옅은 강조색 바탕, 강조색 글자, 600).
 */
export const SelectedDateFill: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<DatePicker aria-label="선택 강조" defaultValue={parseDate("2024-01-15")} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 토글 접근명은 RAC 가 소유(로컬라이즈)하므로 이름 대신 필드 Group 안의 유일한 button 으로 조회
		await userEvent.click(within(canvas.getByRole("group")).getByRole("button"));
		const grid = await screen.findByRole("grid");

		const selected = grid.querySelector("[data-selected]") as HTMLElement;
		await expect(selected).not.toBeNull();
		await expect(selected.textContent?.trim()).toBe("15");

		await expect(getComputedStyle(selected).backgroundColor, "고른 날의 바탕").toBe(uiColor("accent-soft"));
		await expect(getComputedStyle(selected).color, "고른 날의 글자색").toBe(uiColor("accent-text"));
		await expect(getComputedStyle(selected).fontWeight).toBe("600");
	},
};

/**
 * 회귀 가드 — 오늘 셀은 primary 테두리 링(채움이 아님).
 * 값 없이 열면 캘린더가 현재 달을 보여 `[data-today]` 셀이 존재한다. today() 하드코딩이
 * 아니라 RAC 가 세우는 data-today 로 위치를 찾고, 링 색만 참조 스와치와 절대 대조한다.
 */
export const TodayIndicator: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<DatePicker aria-label="오늘 표시" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 토글 접근명은 RAC 가 소유(로컬라이즈)하므로 이름 대신 필드 Group 안의 유일한 button 으로 조회
		await userEvent.click(within(canvas.getByRole("group")).getByRole("button"));
		const grid = await screen.findByRole("grid");

		const today = grid.querySelector("[data-today]") as HTMLElement;
		await expect(today, "현재 달에 data-today 셀이 없습니다.").not.toBeNull();

		// 오늘은 테두리, 고른 날은 바탕이라 둘이 구별된다.
		await expect(getComputedStyle(today).borderTopColor).toBe(uiColor("control"));
		await expect(getComputedStyle(today).backgroundColor).toBe("rgba(0, 0, 0, 0)");
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible). 필드 Group 의 포커스 링.
 *
 * fieldCva base 에 `outline-none` 이 있으면 Tailwind v4 가 `--tw-outline-style: none` 을
 * 고정해 뒤에 오는 `…:outline-2` 가 굵기·색만 주고 링이 안 보인다. `outline-0` 이라야
 * 초기값 `solid` 가 살아남는다. `toHaveClass` 로는 못 잡으므로 computed style 을 본다.
 *
 * **링을 켜는 것은 `has-[[role=spinbutton]:focus-visible]` 이지 `data-focus-visible` 이
 * 아니다**. 아래에서 그 속성을 기다리는 것은 **키보드 모달리티가 실제로 섰는지**를
 * 보는 접지일 뿐이고, 링의 판정 근거가 아니다. 언제 켜지는가는 `Tests/FocusSemantics` 가
 * 넷을 한 자리에서 대조한다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <DatePicker aria-label="포커스" defaultValue={parseDate("2024-01-15")} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		// 쉼 상태 — 링은 0/0 에서 자란다. 그 계약은 `Tests/FocusRingTransition` 이 갖는다.
		const rest = getComputedStyle(group);

		await expect(rest.outlineWidth, "쉼 상태 링 폭이 0 이 아닙니다").toBe("0px");
		await expect(rest.outlineOffset, "쉼 상태 링 offset 이 0 이 아닙니다").toBe("0px");

		// 진짜 Tab 키다운으로 키보드 모달리티를 재현한다. 이 속성은 모달리티가 섰다는 접지이고,
		// 링 자체는 세그먼트의 CSS `:focus-visible` 이 켠다(위 docblock).
		await userEvent.tab();

		await waitFor(() => expect(group).toHaveAttribute("data-focus-visible", "true"));

		// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에 걸려
		// 통과할 수 있으므로(헬퍼 docblock의 실측) 전이를 끝낸 뒤 한 번만 잰다.
		await settleTransitions(group);

		const style = getComputedStyle(group);

		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");

		// 단독 컨트롤은 링을 1px 띄운다 — 값의 단일 출처는 `ui.css` 의 `@utility focus-ring` 이다.
		// 여기 박힌 `1px` 은 그 유틸리티에 대한 **절대값 접지**다. `Tests/FocusRingOffset` 의
		// `StandaloneControlsShareOffset` 은 소비자를 `focus-ring` 프로브와 **대조**만 하므로 유틸리티가
		// 통째로 움직이면 통과한다(실측) — 눈금을 바꾸면 여기도 함께 고쳐야 한다.
		await expect(style.outlineOffset, "포커스 링 offset 이 단독 컨트롤 눈금(1px)이 아닙니다").toBe("1px");
	},
};

/**
 * 회귀 가드 — `isInvalid` 시 필드 테두리가 `border-danger-text` 로 바뀐다(fieldCva 의
 * `data-[invalid]:border-danger-text`). States 쇼케이스엔 시각 단언이 없어 회귀를 못 잡았다.
 *
 * "다르다≠옳다" 회피: 무효 필드 Group 의 테두리 색을 같은 화면의 `border-danger-text` 참조 스와치와
 * 절대 대조한다. 기본(비무효) 필드는 `border-border` 라, 이 오버라이드가 사라지면
 * 참조와 어긋나 FAIL 한다.
 */
export const InvalidBorder: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex items-center gap-4">
			<DatePicker aria-label="무효" defaultValue={parseDate("2024-01-15")} isInvalid />
			<div data-ref="border-danger-text" className="border-danger-text rounded border px-3 py-1">
				ref
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");

		// isInvalid → RAC 가 필드 Group 에 data-invalid 를 세운다(실측).
		await expect(group).toHaveAttribute("data-invalid");

		const ref = canvasElement.querySelector('[data-ref="border-danger-text"]') as HTMLElement;
		// 참조 스와치 자체가 실제로 danger 로 resolve 됐는지 접지(transparent 가 아님).
		await expect(getComputedStyle(ref).borderTopColor).not.toBe("rgba(0, 0, 0, 0)");
		// 무효 필드 테두리 = border-danger-text (참조와 절대 일치).
		await expect(getComputedStyle(group).borderTopColor, "무효 필드 테두리가 border-danger-text 가 아닙니다.").toBe(
			getComputedStyle(ref).borderTopColor,
		);
	},
};

export const States: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="inline-flex flex-col gap-3">
			<DatePicker aria-label="기본" defaultValue={parseDate("2024-01-15")} />
			<DatePicker aria-label="비활성" defaultValue={parseDate("2024-01-15")} isDisabled />
			<DatePicker aria-label="읽기전용" defaultValue={parseDate("2024-01-15")} isReadOnly />
			<DatePicker aria-label="무효" defaultValue={parseDate("2024-01-15")} isInvalid />
		</div>
	),
};

const onSubmit = fn<(day: FormDataEntryValue | null) => void>();

const SubmitForm = ({ children }: { children: ReactNode }) => (
	<form
		onSubmit={(event) => {
			event.preventDefault();
			onSubmit(new FormData(event.currentTarget).get("day"));
		}}
	>
		{children}
		<button type="submit">보내기</button>
	</form>
);

const clearDay = async (canvasElement: HTMLElement) => {
	const day = canvasElement.querySelector<HTMLElement>('[data-type="day"]')!;
	await userEvent.click(day);
	await userEvent.keyboard("{Backspace}{Backspace}");
	await expect(day).toHaveAttribute("data-placeholder");
	return day;
};

const INCOMPLETE = "날짜를 끝까지 적어 주세요.";

/**
 * 있던 날짜의 「일」만 지우면 react-aria 는 값을 옛 날짜로 둔 채 알리지 않는다. 화면과 다른 날짜가 실리지 않게 전송을 막고, 떠나면
 * 까닭을 보인다. 마저 적으면 풀린다.
 */
export const IncompleteBlocksSubmit: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<SubmitForm>
			<DatePicker aria-label="기준일" name="day" defaultValue={parseDate("2024-01-15")} />
		</SubmitForm>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		const canvas = within(canvasElement);
		const day = await clearDay(canvasElement);
		await expect(canvas.queryByText(INCOMPLETE), "고치는 중에 나무란다").toBeNull();

		// 칸을 떠나지 않고 앱이 보내도 막힌다.
		canvasElement.querySelector("form")!.requestSubmit();
		await expect(onSubmit).not.toHaveBeenCalled();

		await userEvent.click(canvas.getByRole("button", { name: "보내기" }));
		await expect(onSubmit).not.toHaveBeenCalled();
		(document.activeElement as HTMLElement).blur();
		await expect(await canvas.findByText(INCOMPLETE)).toBeVisible();
		await expect(canvas.getByRole("group", { name: "기준일" })).toHaveAttribute("data-invalid");

		await userEvent.click(day);
		await userEvent.keyboard("20");
		await userEvent.click(canvas.getByRole("button", { name: "보내기" }));
		await expect(onSubmit).toHaveBeenCalledWith("2024-01-20");
		await expect(canvas.queryByText(INCOMPLETE)).toBeNull();
	},
};

/** `Field` 안에서도 막히고, 까닭은 한 번만 적힌다. */
export const IncompleteInField: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Form onSubmit={(values) => onSubmit(values["day"] ?? null)}>
			<Field label="기준일" name="day">
				<DatePicker name="day" defaultValue={parseDate("2024-01-15")} />
			</Field>
			<button type="submit">보내기</button>
		</Form>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		const canvas = within(canvasElement);
		await clearDay(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "보내기" }));
		await expect(onSubmit).not.toHaveBeenCalled();
		(document.activeElement as HTMLElement).blur();
		await waitFor(() => expect(canvasElement.querySelectorAll('[class*="text-danger-text"]')).toHaveLength(1));
	},
};

/** 범위 밖이면 `Field` 가 없어도 까닭이 보인다. 새로 적다가 덜 채운 것도 떠나면 알린다. */
export const ExplainsWithoutField: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<SubmitForm>
			<DatePicker
				aria-label="범위"
				name="day"
				minValue={parseDate("2024-02-01")}
				defaultValue={parseDate("2024-01-15")}
			/>
			<DatePicker aria-label="새 날짜" />
		</SubmitForm>
	),
	play: async ({ canvasElement }) => {
		onSubmit.mockClear();
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByRole("button", { name: "보내기" }));
		await expect(onSubmit).not.toHaveBeenCalled();
		const errors = () => [...canvasElement.querySelectorAll('[slot="errorMessage"]')].map((error) => error.textContent);
		await waitFor(() => expect(errors()).toHaveLength(1));
		await expect(errors()[0]).toMatch(/2024/);

		await userEvent.click(canvas.getByRole("group", { name: "새 날짜" }).querySelector<HTMLElement>("[data-type]")!);
		await userEvent.keyboard("3");
		await expect(canvas.queryByText(INCOMPLETE)).toBeNull();
		await userEvent.click(canvas.getByRole("button", { name: "보내기" }));
		(document.activeElement as HTMLElement).blur();
		await expect(await canvas.findByText(INCOMPLETE)).toBeVisible();
	},
};
