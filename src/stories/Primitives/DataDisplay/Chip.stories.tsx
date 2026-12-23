import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { Chip } from "../../../primitives/badge/Chip.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectHoverOverlay, expectSelectedLook } from "../../test-utils/selectedLook.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

// 비-DOM prop 누출은 두 팔로만 잡힌다 — 값 형태에 따라 (a) 속성만 생기거나 (b) 경고만 나거나
// 둘로 갈리기 때문이다(test-utils/consoleErrors.ts 의 실측 표 참조).
//
// 캡처를 스토리의 beforeEach 가 아니라 **모듈 로드 시점**에 건다. React 는 같은 prop 이름의
// 경고를 파일당 한 번만 내는데, 이 가드는 **어떤 이름이 샐지 미리 알 수 없어** "그 이름의 첫
// 등장에 배치한다"는 전략을 쓸 수 없다 — 같은 컴포넌트를 렌더하는 앞선 스토리(이 파일에서는
// Playground 가 첫 export 이자 첫 실행이다)가 어떤 이름이든 먼저 예산을 소진시킨다. 이 트랙에서
// 실제로 누출을 심어 확인했다(경고는 stderr 에 났는데 per-story sink 는 비어 가드가 통과).
// 모듈 스코프에서 걸면 이 파일의 **어느 스토리가** 흘렸든 sink 에 쌓인다.
const consoleErrors: string[] = [];
captureConsoleErrors(consoleErrors);

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];

const meta: Meta<typeof Chip> = {
	component: Chip,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["color", "variant", "shape", "isDisabled"] },
	},

	argTypes: {
		color: { control: "select", options: COLOR },
		variant: { control: "select", options: ["soft", "outline"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Chip>;

// 스파이는 모듈 스코프에 둔다 — render 안에서 만들면 play 가 참조할 수 없다.
const removeSpy = fn();
const pressSpy = fn();

/**
 * 컨트롤 판. 갈래는 **제거형**으로 고정한다 — 칩은 선택형·제거형 둘 중 하나여야 하고
 * (동작 없는 칩은 `Badge` 다), 스타일 축은 두 갈래에서 같으므로 어느 쪽을 고르든 컨트롤의
 * 의미가 같다.
 */
export const Playground: Story = {
	args: { children: "라벨", onRemove: removeSpy },

	render: (args) => <Chip {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("라벨")).toBeInTheDocument();
		// 제거형의 버튼은 정확히 하나 — 칩 자체는 버튼이 아니다.
		await expect(canvas.getAllByRole("button")).toHaveLength(1);
	},
};

/**
 * 회귀 가드 — 제거형의 접근명·중첩 버튼 부재·제거 버튼 크기.
 *
 * 제거 버튼의 접근명은 children 에서 자동 생성된다("React 제거").
 * 그리고 칩 안의 버튼은 정확히 하나여야 한다 — 칩 전체가 버튼이면서
 * 안에 또 버튼이 있으면 접근성 위반이다.
 *
 */
export const Removable: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Chip onRemove={removeSpy}>React</Chip>,

	play: async ({ canvasElement }) => {
		removeSpy.mockClear();
		const canvas = within(canvasElement);

		// 칩 안의 버튼은 정확히 하나 — 중첩 없음
		await expect(canvas.getAllByRole("button")).toHaveLength(1);

		const removeButton = canvas.getByRole("button", { name: "React 제거" });

		await userEvent.click(removeButton);

		await expect(removeSpy).toHaveBeenCalledTimes(1);
	},
};

/** 회귀 가드 — 문자열이 아닌 children 은 removeLabel 로 접근명을 준다. */
export const RemovableWithCustomLabel: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Chip onRemove={removeSpy} removeLabel="태그 지우기">
			<strong>React</strong>
		</Chip>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "태그 지우기" })).toBeInTheDocument();
	},
};

/** 고른 칩은 고른 항목과 같은 모양이고 `aria-pressed` 로 알린다. 테두리가 색 말고도 구별해 준다. */
export const Selectable: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<Chip onPress={pressSpy}>미선택</Chip>
			<Chip onPress={pressSpy} isSelected>
				선택됨
			</Chip>
		</div>
	),
	play: async ({ canvasElement }) => {
		pressSpy.mockClear();
		const canvas = within(canvasElement);
		const unselected = canvas.getByRole("button", { name: "미선택" });
		const selected = canvas.getByRole("button", { name: "선택됨" });
		await expect(unselected).toHaveAttribute("aria-pressed", "false");
		await expect(selected).toHaveAttribute("aria-pressed", "true");
		await expectSelectedLook(selected);
		await expect(getComputedStyle(selected).borderTopColor).toBe(uiColor("accent-text"));
		await expectHoverOverlay(unselected, "고르지 않은 칩", uiColor("track"));
		await userEvent.click(unselected);
		await expect(pressSpy).toHaveBeenCalledTimes(1);
	},
};

/** `href` 를 주면 링크다. 지금 화면이면 `aria-current`, 막히면 이동하지 않는다. */
export const LinkChip: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<Chip href="#all" title="전부 보기">
				전체
			</Chip>
			<Chip href="#open" isSelected>
				열린 것
			</Chip>
			<Chip href="#blocked" isDisabled>
				막힌 것
			</Chip>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const all = canvas.getByText("전체").closest("a")!;
		await expect(all).toHaveAttribute("href", "#all");
		await expect(all).toHaveAttribute("title", "전부 보기");
		await expect(canvas.getByText("열린 것").closest("a")).toHaveAttribute("aria-current", "page");
		const blocked = canvas.getByText("막힌 것").closest("a")!;
		await expect(blocked).not.toHaveAttribute("href");
		await expect(blocked).toHaveAttribute("aria-disabled", "true");
	},
};

/** 크기 3단계. 제거 단추는 칩 높이를 다 쓰고 칩 밖으로 나가지 않는다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Chip data-testid="press" onPress={pressSpy}>
				필터
			</Chip>
			<Chip data-testid="remove" onRemove={removeSpy}>
				태그
			</Chip>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const expected = ["24px/12px/9px/3px", "28px/12px/9px/4px", "32px/14px/9px/6px"];
		await expect(readDensities(canvasElement, (row) => boxOf(row.getByTestId("press")))).toEqual(expected);
		await expect(readDensities(canvasElement, (row) => boxOf(row.getByTestId("remove")))).toEqual(expected);
		const hits = readDensities(canvasElement, (row) => {
			const chip = row.getByTestId("remove").getBoundingClientRect();
			const button = row.getByRole("button", { name: "태그 제거" }).getBoundingClientRect();
			return [button.width, button.height, button.right - chip.right, button.bottom - chip.bottom];
		});
		await expect(hits).toEqual([
			[24, 24, 0, 0],
			[28, 28, 0, 0],
			[32, 32, 0, 0],
		]);
	},
};

/** 막힌 칩은 흐려지지 않고 비활성 색이 된다. 고른 채로 막혀도 같다. */
export const Disabled: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<Chip onPress={pressSpy} isDisabled>
				막힘
			</Chip>
			<Chip onPress={pressSpy} isDisabled isSelected>
				고른 채 막힘
			</Chip>
			<Chip onRemove={removeSpy} isDisabled>
				제거 막힘
			</Chip>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		for (const chip of [
			canvas.getByRole("button", { name: "막힘" }),
			canvas.getByRole("button", { name: "고른 채 막힘" }),
			canvas.getByText("제거 막힘").parentElement!,
		]) {
			const style = getComputedStyle(chip);
			await expect(style.backgroundColor, chip.textContent!).toBe(uiColor("disabled-bg"));
			await expect(style.color, chip.textContent!).toBe(uiColor("disabled-fg"));
			await expect(style.opacity).toBe("1");
		}
	},
};

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible).
 *
 * 선택형 칩의 `HeadlessButton` base 에 `outline-none` 이 있으면 Tailwind v4 가
 * `--tw-outline-style: none` 을 고정해버려서, 뒤에 오는 `data-focus-visible:outline-2` 가
 * 굵기·색만 주고 `outline-style` 은 여전히 none 으로 resolve 된다 — 클래스는 다 붙는데
 * 화면엔 링이 없다. `Select` 가 실제로 이 결함으로 깨졌던 이력이 있다(Select.stories.tsx
 * FocusVisibleRing 참고). Chip 은 `outline-0` 을 쓰므로(Chip.tsx) 무사하지만, 그 사실을
 * 지켜주는 가드가 지금까지 없었다.
 *
 * `toHaveClass` 로는 절대 잡히지 않으므로 **computed style** 을 본다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Chip onPress={pressSpy}>포커스</Chip>,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const chip = canvas.getByRole("button", { name: "포커스" });

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세우므로
		// 진짜 Tab 키다운을 재현한다(click 으로는 링이 안 선다).
		await userEvent.tab();

		await waitFor(() => expect(chip).toHaveFocus());
		await expect(chip).toHaveAttribute("data-focus-visible", "true");
		await settleTransitions(chip);

		const style = getComputedStyle(chip);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};

/**
 * 회귀 가드 — 두 갈래 모두에서 나머지 props 가 루트로 흘러가고 비-DOM prop 이 새지 않는다.
 *
 * 갈래마다 루트 엘리먼트가 다르므로(선택형=`<button>`, 제거형=`<span>`) 둘을 한 스토리에서
 * 함께 잰다 — 하나만 재면 나머지가 조용히 빠져도 통과한다. `id`/`aria-describedby` 는
 * 실사용에서 가장 아쉬웠던 두 prop 이다.
 *
 * 세 조각으로 잰다 — (a) 도달했는가(측정 수단 검증), (b) 루트 속성 집합이 allowlist 안인가
 * (`color`·`variant`·`size`·`shape` 처럼 소문자 prop 은 새면 속성만 생기고 경고가 안 난다),
 * (c) React "알 수 없는 prop" 경고 0(`onPress`·`onRemove`·`isSelected` 갈래는 반대로 속성이
 * 안 생기고 경고만 난다). (a) 가 없으면 나머지 둘은 아무것도 렌더되지 않아도 통과한다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<span id="chip-desc">설명</span>
			<Chip id="chip-remove" data-role="remove" aria-describedby="chip-desc" onRemove={removeSpy}>
				제거형
			</Chip>
			<Chip id="chip-press" data-role="press" aria-describedby="chip-desc" onPress={pressSpy} isSelected>
				선택형
			</Chip>
		</div>
	),

	play: async ({ canvasElement }) => {
		// 갈래마다 루트에 붙어도 되는 속성을 통째로 나열한 allowlist. 새면 안 되는 이름을
		// 나열하는 denylist 여선 안 된다 — 목록에 없는 이름이 새면 그대로 통과하고, `color`·
		// `variant`·`size`·`shape` 처럼 소문자 prop 은 새도 (b) 의 경고가 아예 안 난다.
		// 선택형은 RAC `Button` 이 루트라 RAC 가 붙이는 속성까지 포함한다 — RAC 를 올릴 때
		// 이 목록이 FAIL 하면 그건 RAC 의 DOM 산출이 바뀌었다는 신호다(우리 누출이 아니다).
		const RAC_BUTTON_ATTRS = [
			"type",
			"tabindex",
			"aria-pressed",
			"data-selected",
			"data-rac",
			"data-react-aria-pressable",
			// 상호작용 상태 — 이 스토리는 조작하지 않지만 포인터 위치에 따라 붙을 수 있다.
			"data-hovered",
			"data-focused",
			"data-focus-visible",
			"data-pressed",
			"data-disabled",
		];

		for (const [id, role, extraAttrs] of [
			["chip-remove", "remove", []],
			["chip-press", "press", RAC_BUTTON_ATTRS],
		] as const) {
			const el = canvasElement.querySelector(`#${id}`) as HTMLElement;

			// (a) 도달했는가.
			await expect(el, `${id} 가 렌더되지 않았습니다.`).not.toBeNull();
			await expect(el.getAttribute("data-role"), `${id} 의 data-* 가 유실됐습니다.`).toBe(role);
			await expect(el.getAttribute("aria-describedby"), `${id} 의 aria-describedby 가 유실됐습니다.`).toBe("chip-desc");

			// (b) 속성 allowlist.
			const allowed = ["class", "id", "data-role", "aria-describedby", ...extraAttrs];
			const unexpected = el.getAttributeNames().filter((attr) => !allowed.includes(attr));
			await expect(unexpected, `${id} 에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);
		}

		// 선택형은 우리 계약(aria-pressed)이 그대로 살아 있다 — rest 가 이기지 않는다.
		const pressChip = canvasElement.querySelector("#chip-press") as HTMLElement;
		await expect(pressChip.tagName).toBe("BUTTON");
		await expect(pressChip.getAttribute("aria-pressed")).toBe("true");

		// (c) 경고 0.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `Chip 이 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};
