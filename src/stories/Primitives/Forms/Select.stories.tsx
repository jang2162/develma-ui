import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Select, SelectItem } from "../../../primitives/select/Select.tsx";
import { boxOf } from "../../test-utils/densityRows.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { TRANSPARENT, uiColor } from "../../test-utils/uiColor.ts";

/** 색 축 — `SELECTED_ITEM_TEXT` 의 키와 같다. 컨트롤 옵션과 아래 가드가 같은 목록을 쓴다. */

const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];

const meta: Meta<typeof Select> = {
	component: Select,

	tags: ["autodocs"],

	// 스타일·상태 prop 만 컨트롤로 노출한다(children·selectedKey·핸들러 등 비시각 prop 은 제외).
	parameters: {
		controls: {
			include: ["size", "shape", "isDisabled", "isRequired", "isInvalid", "placeholder"],
		},
	},

	argTypes: {
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		isDisabled: { control: "boolean" },
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
		placeholder: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Select>;

export const Playground: Story = {
	args: { "aria-label": "과일", placeholder: "선택하세요" },

	render: (args) => (
		<Select {...args}>
			<SelectItem id="apple">사과</SelectItem>
			<SelectItem id="banana">바나나</SelectItem>
			<SelectItem id="cherry">체리</SelectItem>
		</Select>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: /과일/ });

		// 트리거의 드롭다운 화살표는 장식이다 — 글리프가 접근명에 섞이면 안 된다
		await expect(trigger).not.toHaveAccessibleName(/arrow_drop_down/);

		await userEvent.click(trigger);
		const option = await screen.findByRole("option", { name: "바나나" });
		await userEvent.click(option);

		await expect(trigger).toHaveTextContent("바나나");
	},
};

export const Preselected: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Select aria-label="색상" defaultSelectedKey="red">
			<SelectItem id="red">빨강</SelectItem>
			<SelectItem id="blue">파랑</SelectItem>
		</Select>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: /색상/ })).toHaveTextContent("빨강");
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible).
 *
 * 트리거 base 에 `outline-none` 이 있으면 Tailwind v4 가 `--tw-outline-style: none` 을
 * **고정**해버려서, 뒤에 오는 `data-[focus-visible]:outline-2` 가 굵기·색만 주고
 * `outline-style` 은 여전히 none 으로 resolve 된다 — 클래스는 다 붙는데 화면엔 링이 없다.
 *
 * `outline-0` 은 커스텀 프로퍼티를 건드리지 않아 초기값(`solid`)이 살아남는다. 그래서
 * 같은 링을 쓰는 `Button`(`button.styles.ts`)은 무사했고 `Select` 만 깨져 있었다.
 * 링을 끄는 용도로 `outline-none` 을 쓰지 말 것 — `outline-0` 이 이 코드베이스의 패턴이다.
 *
 * `toHaveClass` 로는 절대 잡히지 않으므로 **computed style** 을 본다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Select aria-label="과일" placeholder="선택하세요">
			<SelectItem id="apple">사과</SelectItem>
		</Select>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: /과일/ });

		// 쉼 상태 — 링은 0/0 에서 자란다. 그 계약은 `Tests/FocusRingTransition` 이 갖는다.
		const rest = getComputedStyle(trigger);

		await expect(rest.outlineWidth, "쉼 상태 링 폭이 0 이 아닙니다").toBe("0px");
		await expect(rest.outlineOffset, "쉼 상태 링 offset 이 0 이 아닙니다").toBe("0px");

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세우므로
		// 진짜 Tab 키다운을 재현한다(click 으로는 링이 안 선다).
		await userEvent.tab();

		await waitFor(() => expect(trigger).toHaveFocus());
		await expect(trigger).toHaveAttribute("data-focus-visible", "true");

		// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에 걸려
		// 통과할 수 있으므로(헬퍼 docblock의 실측) 전이를 끝낸 뒤 한 번만 잰다.
		await settleTransitions(trigger);

		const style = getComputedStyle(trigger);

		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");

		// 단독 컨트롤은 링을 1px 띄운다 — 값의 단일 출처는 `ui.css` 의 `@utility focus-ring` 이다.
		// 여기 박힌 `1px` 은 그 유틸리티에 대한 **절대값 접지**다. `Tests/FocusRingOffset` 의
		// `StandaloneControlsShareOffset` 은 소비자를 `focus-ring` 프로브와 **대조**만 하므로 유틸리티가
		// 통째로 움직이면 통과한다(실측) — 눈금을 바꾸면 여기도 함께 고쳐야 한다.
		await expect(style.outlineOffset, "포커스 링 offset 이 단독 컨트롤 눈금(1px)이 아닙니다").toBe("1px");
	},
};

/** 고른 항목은 옅은 강조색 바탕에 강조 글자, 600 이다. 키보드로 온 항목은 안쪽 링이 자리를 알린다. */
export const SelectedItem: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Select aria-label="기간" defaultSelectedKey="7">
			<SelectItem id="7">최근 7일</SelectItem>
			<SelectItem id="30">최근 30일</SelectItem>
		</Select>
	),
	play: async ({ canvas }) => {
		await userEvent.tab();
		await userEvent.keyboard("{ArrowDown}");
		const selected = await screen.findByRole("option", { name: "최근 7일" });
		const other = screen.getByRole("option", { name: "최근 30일" });
		await expect(selected).toHaveAttribute("data-focus-visible", "true");
		await expect(getComputedStyle(selected).outlineWidth).toBe("2px");
		const look = (item: Element) => {
			const style = getComputedStyle(item);
			return [style.backgroundColor, style.backgroundImage, style.color, style.fontWeight];
		};
		await expect(look(selected)).toEqual([uiColor("accent-soft"), "none", uiColor("accent-text"), "600"]);
		await expect(look(other)).toEqual([TRANSPARENT, "none", uiColor("fg"), "400"]);
		await userEvent.keyboard("{ArrowDown}");
		await expect(look(other)[1]).toContain("linear-gradient");
		await expect(boxOf(other).split("/").slice(0, 2)).toEqual(["32px", "14px"]);
		// 떠 있는 창만 그림자를 갖는다.
		const panel = getComputedStyle(screen.getByRole("listbox").parentElement!);
		await expect([panel.backgroundColor, panel.borderTopLeftRadius]).toEqual([uiColor("popover"), "8px"]);
		await expect(panel.boxShadow).toContain("28px");
		await userEvent.keyboard("{Escape}");
		await expect(canvas.getByRole("button", { name: /기간/ })).toHaveTextContent("최근 7일");
	},
};
