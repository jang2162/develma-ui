import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Combobox, ComboboxItem } from "../../../primitives/combobox/Combobox.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";

const SIZE = ["sm", "md"];
const SHAPE = ["rounded", "pill", "sharp-corner"];

const meta: Meta<typeof Combobox> = {
	component: Combobox,

	tags: ["autodocs"],

	// 스타일·상태·범위 prop 만 컨트롤로 노출(children·selectedKey·핸들러 등 비시각 prop 제외).
	parameters: {
		controls: {
			include: [
				"size",
				"shape",
				"placeholder",
				"allowsCustomValue",
				"menuTrigger",
				"isDisabled",
				"isRequired",
				"isInvalid",
			],
		},
	},

	argTypes: {
		size: { control: "select", options: SIZE },
		shape: { control: "select", options: SHAPE },
		placeholder: { control: "text" },
		allowsCustomValue: { control: "boolean" },
		menuTrigger: { control: "select", options: ["focus", "input", "manual"] },
		isDisabled: { control: "boolean" },
		isRequired: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Combobox>;

// 선택 스파이는 모듈 스코프에 둔다(render 안이면 play 가 참조 못 함). 각 play 시작 시 mockClear.
const selectionSpy = fn();

const Fruits = () => (
	<>
		<ComboboxItem id="apple">사과</ComboboxItem>
		<ComboboxItem id="banana">바나나</ComboboxItem>
		<ComboboxItem id="cherry">체리</ComboboxItem>
	</>
);

export const Playground: Story = {
	args: { "aria-label": "과일", placeholder: "과일 검색" },

	render: (args) => (
		<Combobox {...args} onSelectionChange={selectionSpy}>
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		selectionSpy.mockClear();
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		// 타이핑 → 메뉴가 열리고 "바"를 포함하는 항목만 남는다(RAC 기본 contains 필터).
		await userEvent.click(input);
		await userEvent.type(input, "바");

		await waitFor(async () => {
			const options = screen.getAllByRole("option");
			await expect(options).toHaveLength(1);
		});
		await expect(screen.getByRole("option")).toHaveTextContent("바나나");

		// 선택 → 입력값 반영 + onSelectionChange 가 key 로 1회 호출.
		await userEvent.click(screen.getByRole("option", { name: "바나나" }));
		await waitFor(() => expect(input).toHaveValue("바나나"));
		await expect(selectionSpy).toHaveBeenCalledWith("banana");
	},
};

/**
 * RAC 가 내는 combobox/listbox/option aria 를 런타임에서 직접 단언한다(추정 금지).
 */
export const RolesAndAria: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일">
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		// 닫힘 상태의 RAC 출력
		await expect(input).toHaveAttribute("aria-autocomplete", "list");
		await expect(input).toHaveAttribute("aria-expanded", "false");

		// 토글 버튼: 접근명은 RAC 소유(비어 있지 않고, 화살표 글리프가 섞이지 않는다)
		const toggle = canvas.getByRole("button");
		await expect(toggle).toHaveAccessibleName(/.+/);
		await expect(toggle).not.toHaveAccessibleName(/arrow_drop_down/);

		// 토글로 전체 목록 열기
		await userEvent.click(toggle);
		const listbox = await screen.findByRole("listbox");
		await expect(input).toHaveAttribute("aria-expanded", "true");
		await expect(input).toHaveAttribute("aria-controls", listbox.id);

		const options = screen.getAllByRole("option");
		await expect(options).toHaveLength(3);
		await expect(options[0]).toHaveTextContent("사과");
	},
};

/**
 * 필터가 실제로 항목을 좁히는지 — 매칭만 남고 비매칭은 DOM 에서 사라진다(절대 단언).
 */
export const FilterNarrows: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일" placeholder="검색">
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		await userEvent.click(input);
		await userEvent.type(input, "체");

		await waitFor(async () => {
			await expect(screen.getByRole("option", { name: "체리" })).toBeInTheDocument();
		});
		// 비매칭 항목은 렌더되지 않는다.
		await expect(screen.queryByRole("option", { name: "사과" })).toBeNull();
		await expect(screen.queryByRole("option", { name: "바나나" })).toBeNull();
	},
};

/**
 * `allowsCustomValue` — 목록에 없는 입력이 blur 후에도 유지되는지(켬) vs 되돌아가는지(기본).
 */
export const CustomValueAllowed: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Combobox aria-label="자유입력" allowsCustomValue placeholder="입력">
				<Fruits />
			</Combobox>
			<button type="button">밖</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "자유입력" });

		await userEvent.click(input);
		await userEvent.type(input, "망고");
		// 밖을 눌러 blur/commit 시킨다.
		await userEvent.click(canvas.getByRole("button", { name: "밖" }));

		// allowsCustomValue 이므로 비매칭 입력이 그대로 남는다.
		await waitFor(() => expect(input).toHaveValue("망고"));
	},
};

export const CustomValueRejected: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Combobox aria-label="선택전용" placeholder="입력">
				<Fruits />
			</Combobox>
			<button type="button">밖</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "선택전용" });

		await userEvent.click(input);
		await userEvent.type(input, "망고");
		await userEvent.click(canvas.getByRole("button", { name: "밖" }));

		// 기본(allowsCustomValue 미지정)은 비매칭 입력을 선택값(여기선 없음=빈 문자열)으로 되돌린다.
		await waitFor(() => expect(input).toHaveValue(""));
	},
};

/**
 * 비활성 항목 — RAC 가 내는 aria-disabled 를 단언하고, 선택되지 않음을 확인한다.
 */
export const DisabledItem: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일" onSelectionChange={selectionSpy}>
			<ComboboxItem id="apple">사과</ComboboxItem>
			<ComboboxItem id="banana" isDisabled>
				바나나
			</ComboboxItem>
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		selectionSpy.mockClear();
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		await userEvent.click(canvas.getByRole("button"));
		const disabled = await screen.findByRole("option", { name: "바나나" });
		await expect(disabled).toHaveAttribute("aria-disabled", "true");

		await userEvent.click(disabled);
		// 비활성 항목은 선택되지 않는다(값 미반영, 콜백 미호출).
		await expect(input).not.toHaveValue("바나나");
		await expect(selectionSpy).not.toHaveBeenCalledWith("banana");
	},
};

/**
 * 전체 비활성 — input 이 disabled 이고 목록이 열리지 않는다.
 */
export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일" isDisabled placeholder="검색">
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		await expect(input).toBeDisabled();

		// 클릭해도 목록이 열리지 않는다.
		await userEvent.click(input);
		await expect(screen.queryByRole("listbox")).toBeNull();
	},
};

/**
 * defaultSelectedKey → 입력에 초기 라벨이 채워진다.
 */
export const Preselected: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일" defaultSelectedKey="cherry">
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("combobox", { name: "과일" })).toHaveValue("체리");
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible).
 *
 * 입력 그룹(AriaComboBox 루트)의 base 에 `outline-none` 이 있으면 Tailwind v4 가
 * `--tw-outline-style: none` 을 **고정**해버려, 뒤에 오는 `has-[…]:outline-2` 가 굵기만 주고
 * `outline-style` 은 여전히 none 으로 resolve 된다 — 클래스는 다 붙는데 화면엔 링이 없다.
 * `outline-0` 은 그 프로퍼티를 건드리지 않아 초기값(`solid`)이 살아남는다(Select·Button 패턴).
 *
 * **링을 켜는 것은 CSS `has-[input:focus-visible]` 이지 RAC 의 `data-focus-visible` 이
 * 아니다**. 둘은 갈린다 — RAC 는 키보드에서만 서지만 CSS `:focus-visible` 은 텍스트
 * 입력에 마우스 클릭에도 매치된다. 아래에서 그 속성을 단언하는 것은 **키보드 경로에서
 * 모달리티가 실제로 섰는지** 보는 접지일 뿐이고, 링의 판정 근거가 아니다. 클릭 경로를 포함해
 * "언제 켜지는가" 는 `Tests/FocusSemantics` 가 넷을 한 자리에서 대조한다.
 * `toHaveClass` 로는 이 결함을 못 잡으므로 **computed style** 을 본다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Combobox aria-label="과일" placeholder="검색">
			<Fruits />
		</Combobox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const input = canvas.getByRole("combobox", { name: "과일" });

		// 쉼 상태 — 링은 0/0 에서 자란다. 그 계약은 `Tests/FocusRingTransition` 이 갖는다.
		const rest = getComputedStyle(input.parentElement as HTMLElement);

		await expect(rest.outlineWidth, "쉼 상태 링 폭이 0 이 아닙니다").toBe("0px");
		await expect(rest.outlineOffset, "쉼 상태 링 offset 이 0 이 아닙니다").toBe("0px");

		await userEvent.tab();
		await waitFor(() => expect(input).toHaveFocus());
		await expect(input).toHaveAttribute("data-focus-visible", "true");

		// 링은 입력 그룹(input 의 부모 = AriaComboBox 루트)에 그려진다.
		const group = input.parentElement as HTMLElement;
		// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에 걸려
		// 통과할 수 있으므로(헬퍼 docblock의 실측) 전이를 끝낸 뒤 한 번만 잰다.
		await settleTransitions(group);

		const style = getComputedStyle(group);

		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).toBe("2px");

		// 단독 컨트롤은 링을 1px 띄운다 — 값의 단일 출처는 `ui.css` 의 `@utility focus-ring` 이다.
		// 여기 박힌 `1px` 은 그 유틸리티에 대한 **절대값 접지**다. `Tests/FocusRingOffset` 의
		// `StandaloneControlsShareOffset` 은 소비자를 `focus-ring` 프로브와 **대조**만 하므로 유틸리티가
		// 통째로 움직이면 통과한다(실측) — 눈금을 바꾸면 여기도 함께 고쳐야 한다.
		await expect(style.outlineOffset, "포커스 링 offset 이 단독 컨트롤 눈금(1px)이 아닙니다").toBe("1px");
	},
};
