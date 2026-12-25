import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { MenuItem } from "../../../primitives/menu/Menu.tsx";
import { SplitButton } from "../../../primitives/split-button/SplitButton.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const meta = {
	component: SplitButton,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: ["size", "color", "shape", "buttonStyle", "disabled", "disabledMode", "loading", "placement", "offset"],
		},
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md", "lg", "xl"] },
		color: { control: "select", options: ["primary", "neutral", "danger"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
		buttonStyle: {
			control: "select",
			options: ["default", "container", "flat", "flat-container", "plain", "outline"],
		},
		disabled: { control: "boolean" },
		disabledMode: { control: "select", options: ["native", "aria"] },
		loading: { control: "boolean" },
		placement: { control: "select", options: ["top", "bottom", "start", "end"] },
		offset: { control: "number" },
	},
} satisfies Meta<typeof SplitButton>;

export default meta;

type Story = StoryObj<typeof meta>;

const cs = (el: Element) => getComputedStyle(el);

// 스파이는 모듈 스코프에 둔다 — render 안에서 만들면 play 가 참조할 수 없다(Menu.stories 관례).
const actionSpy = fn();
const itemSpy = fn();
const openSpy = fn();

const ITEMS = (
	<>
		<MenuItem>다른 이름으로 저장</MenuItem>
		<MenuItem>사본 저장</MenuItem>
	</>
);

export const Playground: Story = {
	args: { label: "저장", items: ITEMS },
};

/**
 * 이 컴포넌트의 정체성 — **버튼 두 개**다. 하나의 버튼에 두 동작을 얹지 않는다.
 * 메뉴 트리거는 아이콘뿐이라 자기 접근명이 없으면 무명 버튼이 된다.
 */
export const TwoIndependentButtons: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const buttons = canvas.getAllByRole("button");
		await expect(buttons, "SplitButton 은 독립된 버튼 두 개여야 합니다.").toHaveLength(2);

		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });
		await expect(primary).not.toBe(trigger);

		// 주 동작은 팝업을 소유하지 않는다 — 두 동작이 한 버튼에 얹히면 여기서 깨진다.
		await expect(primary).not.toHaveAttribute("aria-haspopup");
	},
};

/** 접근명 기본값(`${label} 더 보기`)은 호출자가 덮을 수 있다. */
export const MenuLabelOverride: Story = {
	args: { label: "저장", items: ITEMS, menuLabel: "저장 옵션" },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "저장 옵션" })).toBeInTheDocument();
		await expect(canvas.queryByRole("button", { name: "저장 더 보기" })).toBeNull();
	},
};

/**
 * 주 동작은 **메뉴를 열지 않는다**. 실제 사용자 이벤트(클릭·Enter)로 확인한다.
 */
export const PrimaryActionRuns: Story = {
	args: { label: "저장", items: ITEMS, onAction: actionSpy },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		actionSpy.mockClear();
		const canvas = within(canvasElement);

		const primary = canvas.getByRole("button", { name: "저장" });
		await userEvent.click(primary);
		await expect(actionSpy).toHaveBeenCalledTimes(1);
		await expect(screen.queryByRole("menu"), "주 동작이 메뉴를 열었습니다.").toBeNull();

		primary.focus();
		await userEvent.keyboard("{Enter}");
		await expect(actionSpy).toHaveBeenCalledTimes(2);
		await expect(screen.queryByRole("menu"), "주 동작이 메뉴를 열었습니다.").toBeNull();
	},
};

/**
 * RAC `MenuTrigger` 가 우리 `HeadlessButton` 에 **실제로** 배선하는 것.
 *
 * **`aria-haspopup` 은 `"menu"` 가 아니라 `"true"` 다** — `useOverlayTrigger.mjs` 가
 * `if (type === 'menu') ariaHasPopup = true` 로 두고 그 이유를 주석으로 남겼다(스크린리더가
 * 다른 값도 menu 로 읽는 경우가 많아 menu 에만 붙인다). ARIA 1.1 상 `true` ≡ `menu` 라
 * 정상이고, `"menu"` 를 하드코딩하면 **거짓 실패**가 난다.
 *
 * **저장소에 두 값이 병존한다 — 전역 질의를 짤 때 한쪽만 보지 말 것.**
 * `Menu`/`SplitButton` 은 RAC 출력이라 `"true"`, `ContextMenu` 는 standalone 이라 직접
 * 배선해 `"menu"` 다(`ContextMenu.tsx:137`). ARIA 1.1 상 등가라 **결함이 아니고 통일하지
 * 않는다** — 맞추려면 RAC 출력을 덮어써야 하는데 얻는 것 없이 업스트림과 싸우게 된다.
 *
 * 이 가드는 `Menu` 의 트리거 계약(저장소에 다른 가드가 없다)을 소비자 쪽에서 잠근다.
 */
export const MenuTriggerAria: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		await expect(trigger).toHaveAttribute("aria-haspopup", "true");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
		await expect(trigger).not.toHaveAttribute("aria-controls");

		await userEvent.click(trigger);
		const menu = await screen.findByRole("menu");
		await expect(trigger).toHaveAttribute("aria-expanded", "true");

		// aria-controls 가 **실제 패널**을 가리키는지 — 값이 붙어 있기만 한 것으로는 부족하다.
		await expect(trigger.getAttribute("aria-controls")).toBe(menu.closest("[id]")?.id);

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/**
 * 키보드로 **두 버튼 모두** 도달해야 한다. 메뉴 트리거는 `ArrowDown` 으로 열리고(첫 항목 포커스),
 * 닫히면 트리거로 포커스가 돌아온다 — 둘 다 RAC 가 해 주는 것이고, 이 가드는 그 **업스트림
 * 의존을 잠근다**(RAC 가 바뀌면 여기서 깨진다).
 */
export const KeyboardReachesBoth: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<SplitButton {...args} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement, "Tab 1회로 주 동작에 도달하지 못했습니다.").toBe(primary);
		await userEvent.tab();
		await expect(document.activeElement, "Tab 2회로 메뉴 트리거에 도달하지 못했습니다.").toBe(trigger);

		await userEvent.keyboard("{ArrowDown}");
		await screen.findByRole("menu");
		await waitFor(() =>
			expect(document.activeElement?.textContent, "첫 항목에 포커스가 가지 않았습니다.").toBe("다른 이름으로 저장"),
		);

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await waitFor(() => expect(document.activeElement, "닫은 뒤 트리거로 포커스가 돌아오지 않았습니다.").toBe(trigger));
	},
};

/** 메뉴 항목 실행 → 핸들러 1회 + 메뉴 닫힘. */
export const MenuItemRuns: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => (
		<SplitButton
			{...args}
			items={
				<>
					<MenuItem onAction={itemSpy}>다른 이름으로 저장</MenuItem>
					<MenuItem>사본 저장</MenuItem>
				</>
			}
		/>
	),

	play: async ({ canvasElement }) => {
		itemSpy.mockClear();
		const canvas = within(canvasElement);

		await userEvent.click(canvas.getByRole("button", { name: "저장 더 보기" }));
		await screen.findByRole("menu");
		await userEvent.click(screen.getByRole("menuitem", { name: "다른 이름으로 저장" }));

		await expect(itemSpy).toHaveBeenCalledTimes(1);
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** `disabled` 는 두 반쪽 모두를 잠근다 — 메뉴도 열리지 않는다. */
export const DisabledLocksBoth: Story = {
	args: { label: "저장", items: ITEMS, disabled: true },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		await expect(primary).toBeDisabled();
		await expect(trigger).toBeDisabled();

		await userEvent.click(trigger);
		await expect(screen.queryByRole("menu"), "비활성 트리거가 메뉴를 열었습니다.").toBeNull();
	},
};

/**
 * `loading` 은 **주 동작만** 잠근다 — 메뉴는 계속 열린다.
 *
 * 로딩 중에도 **주 동작의 접근명은 남는다** — `Button` 이 라벨을 `opacity-0` 으로 가리기
 * 때문이다(접근성 이월 A4 로 회수). 예전에는 `visibility:hidden` 이라 접근명이 빈 문자열이었다.
 * 주 동작을 순서로 찾는 것은 트리거("저장 더 보기")와 이름이 겹치지 않게 하기 위해서다.
 */
export const LoadingLocksPrimaryOnly: Story = {
	args: { label: "저장", items: ITEMS, loading: true },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getAllByRole("button")[0] as HTMLButtonElement;
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		await expect(primary).toHaveAttribute("aria-busy", "true");
		await expect(primary).toBeDisabled();
		// 로딩 중에도 주 동작의 접근명이 살아 있다(`Button` 이 라벨을 opacity 로 가린다).
		await expect(primary).toHaveAccessibleName("저장");
		await expect(trigger, "로딩은 주 동작만 잠가야 합니다.").toBeEnabled();

		await userEvent.click(trigger);
		await expect(await screen.findByRole("menu")).toBeInTheDocument();

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/**
 * 붙은 덩어리의 기하 — **절대값**으로 잠근다(md/rounded/default 기준).
 *
 * `MenuTrigger` 가 DOM 을 추가하지 않는다는 전제 위에 서 있다. 중간 래퍼가 생기면
 * `controlGroupCva` 의 직접 자식 선택자가 전부 죽고 이 가드가 즉시 FAIL 한다.
 */
export const JoinedGeometry: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		// 컨테이너의 직접 자식이 정확히 두 버튼이다(래퍼 삽입 회귀 가드).
		const group = primary.parentElement as HTMLElement;
		await expect([...group.children], "그룹의 직접 자식이 두 버튼이 아닙니다.").toEqual([primary, trigger]);

		// 바깥 모서리만 둥글다
		await expect(cs(primary).borderTopLeftRadius).toBe("6px");
		await expect(cs(primary).borderBottomLeftRadius).toBe("6px");
		await expect(cs(primary).borderTopRightRadius).toBe("0px");
		await expect(cs(trigger).borderTopLeftRadius).toBe("0px");
		await expect(cs(trigger).borderTopRightRadius).toBe("6px");
		await expect(cs(trigger).borderBottomRightRadius).toBe("6px");

		// 인접 테두리 겹침
		await expect(cs(trigger).marginInlineStart, "인접 테두리가 겹치지 않습니다.").toBe("-1px");

		// 두 반쪽 높이가 같다(어긋나면 한 덩어리로 보이지 않는다)
		await expect(cs(primary).height).toBe("36px");
		await expect(cs(trigger).height).toBe("36px");
		await expect(cs(trigger).width, "메뉴 트리거가 정사각이 아닙니다.").toBe("36px");
	},
};

/**
 * 포커스 링 — 시각적으로 붙은 두 버튼에서 링이 이웃에 **잘리지 않아야** 한다.
 *
 * 세 조각이 전부 필요하다.
 *
 * 1. **링이 켜져 있나** — `outline-none` 회귀는 `outlineStyle` 만으로 못 잡는다
 *    (`--tw-outline-style` 은 `@property … inherits:false` 라 상태에 따라 계산값이 같아진다)
 *    → 커스텀 프로퍼티를 직접 잰다.
 * 2. **이웃보다 위에 있나** — `-1px` 겹친 이웃에 덮이면 링이 그려져도 잘려 보인다(`position`/`z-index`).
 * 3. **클리핑 조상이 없나** — 위 두 조각은 조상이 링을 잘라도 **한 글자도 변하지 않는다.**
 *    `controlGroupCva` base 에 `overflow-hidden` 을 넣으면(붙은 모서리를 다듬으려고 누군가 실제로
 *    넣을 법한 변경) 다섯 계산값이 baseline 과 동일한 채 링 상·우·하가 화면에서 사라진다.
 *    그래서 버튼과 캔버스 사이 조상 사슬의 `overflow` 를 직접 훑는다 — 링은 border box **바깥**에
 *    그려지므로 자기 자신의 `overflow-hidden`(`buttonCva` base)은 무관하고 **조상**만 문제가 된다.
 */
export const FocusRingNotClipped: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<SplitButton {...args} />
			<div className="overflow-hidden" data-testid="ref-clip" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });

		// 참조 스와치 — 우리가 읽는 프로퍼티가 실제로 클리핑을 드러내는지 먼저 못박는다.
		// (이게 없으면 아래 조상 단언이 "아무것도 못 읽는 상태"에서도 통과할 수 있다.)
		await expect(cs(canvas.getByTestId("ref-clip")).overflowX, "참조 스와치가 클리핑을 만들지 못했습니다.").toBe(
			"hidden",
		);

		canvas.getByTestId("before").focus();

		for (const [el, name] of [
			[primary, "주 동작"],
			[trigger, "메뉴 트리거"],
		] as const) {
			await userEvent.tab();
			await expect(document.activeElement).toBe(el);

			// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에
			// 걸려 통과할 수 있으므로(그쪽 헬퍼 docblock의 실측) 전이를 끝낸 뒤 한 번만 잰다.
			await settleTransitions(el);

			const style = cs(el);

			await expect(style.getPropertyValue("--tw-outline-style").trim(), `${name}: outline-none 회귀`).toBe("solid");
			await expect(style.outlineStyle, `${name}: 링 스타일`).toBe("solid");
			await expect(style.outlineWidth, `${name}: 링 굵기`).toBe("2px");
			await expect(style.position, `${name}: relative 가 아니면 z-index 가 무효다`).toBe("relative");
			await expect(style.zIndex, `${name}: 링이 이웃에 덮인다`).toBe("10");

			// 버튼 → 캔버스 사이에 클리핑 조상이 하나도 없어야 한다(그룹 `<div>` 포함).
			for (let node = el.parentElement; node && node !== canvasElement; node = node.parentElement) {
				const tag = `<${node.tagName.toLowerCase()}${node.dataset.testid ? ` data-testid="${node.dataset.testid}"` : ""}>`;
				const ancestor = cs(node);
				await expect(ancestor.overflowX, `${name}: 조상 ${tag} 의 overflow-x 가 링을 자릅니다.`).toBe("visible");
				await expect(ancestor.overflowY, `${name}: 조상 ${tag} 의 overflow-y 가 링을 자릅니다.`).toBe("visible");
			}
		}
	},
};

/**
 * 스타일 축이 **두 반쪽 모두**에 도달하는지 — 같은 축을 직접 준 `Button`/`IconButton` 참조
 * 스와치와 계산값 절대 대조. 어느 한쪽에만 전달하면 색·높이가 갈라진다.
 */
export const StyleAxesReachBothHalves: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<SplitButton label="저장" items={ITEMS} color="danger" size="sm" buttonStyle="outline" />
			<Button label="참조" color="danger" size="sm" buttonStyle="outline" data-testid="ref-primary" />
			<IconButton
				label="참조 아이콘"
				icon={<StoryIcon name="chevronDown" />}
				color="danger"
				size="sm"
				buttonStyle="outline"
				data-testid="ref-trigger"
			/>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });
		const refPrimary = canvas.getByTestId("ref-primary");
		const refTrigger = canvas.getByTestId("ref-trigger");

		for (const prop of ["backgroundColor", "color", "borderTopColor", "height", "fontSize"] as const) {
			await expect(cs(primary)[prop], `주 동작 ${prop} 가 참조와 다릅니다.`).toBe(cs(refPrimary)[prop]);
			await expect(cs(trigger)[prop], `메뉴 트리거 ${prop} 가 참조와 다릅니다.`).toBe(cs(refTrigger)[prop]);
		}

		// sanity — 두 참조는 sizing 이 달라 폭이 다르다. 참조끼리 같은 값을 복사한 게 아님을
		// 확인하는 용도라 상대 비교가 정당하다(다른 단언은 전부 절대 대조다).
		await expect(cs(refPrimary).width).not.toBe(cs(refTrigger).width);
	},
};

/**
 * `shape` 축도 **두 반쪽 모두**에 도달해야 한다 — `pill` 로 잰다.
 *
 * `StyleAxesReachBothHalves` 는 색·크기·스타일만 대조하고 `shape` 를 뺐었다. 기본값 `rounded` 는
 * `JoinedGeometry` 의 `4px` 로 간접 확인되지만, 전파가 끊기면 `pill`·`sharp-corner` 를 준 호출자가
 * **조용히 기본값을 받는다**(변이로 실증: `shared` 에서 `shape` 를 빼도 14개 가드가 전부 통과했다).
 *
 * 그룹이 **안쪽 모서리를 지우므로** 바깥 모서리만 참조와 대조하고, 안쪽은 절대값으로 못박는다.
 */
export const ShapeReachesBothHalves: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<SplitButton label="저장" items={ITEMS} shape="pill" />
			<Button label="참조 알약" shape="pill" data-testid="ref-pill" />
			<IconButton
				label="참조 알약 아이콘"
				icon={<StoryIcon name="chevronDown" />}
				shape="pill"
				data-testid="ref-pill-trigger"
			/>
			<Button label="참조 기본" shape="rounded" data-testid="ref-rounded" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "저장" });
		const trigger = canvas.getByRole("button", { name: "저장 더 보기" });
		const refPrimary = canvas.getByTestId("ref-pill");
		const refTrigger = canvas.getByTestId("ref-pill-trigger");

		// 바깥 모서리 — 같은 shape 를 직접 준 참조와 절대 대조
		for (const prop of ["borderTopLeftRadius", "borderBottomLeftRadius"] as const) {
			await expect(cs(primary)[prop], `주 동작에 shape 가 도달하지 않았습니다(${prop}).`).toBe(cs(refPrimary)[prop]);
		}
		for (const prop of ["borderTopRightRadius", "borderBottomRightRadius"] as const) {
			await expect(cs(trigger)[prop], `메뉴 트리거에 shape 가 도달하지 않았습니다(${prop}).`).toBe(
				cs(refTrigger)[prop],
			);
		}

		// 안쪽 모서리는 그룹이 지운다 — 절대값(shape 를 줘도 붙은 면은 각져야 한다)
		await expect(cs(primary).borderTopRightRadius, "주 동작의 안쪽 모서리가 각지지 않았습니다.").toBe("0px");
		await expect(cs(trigger).borderTopLeftRadius, "메뉴 트리거의 안쪽 모서리가 각지지 않았습니다.").toBe("0px");

		// sanity — pill 참조가 기본 rounded 와 실제로 다른 값이다(같으면 위 대조가 정의상 통과한다).
		await expect(cs(refPrimary).borderTopLeftRadius).not.toBe(
			cs(canvas.getByTestId("ref-rounded")).borderTopLeftRadius,
		);
	},
};

/**
 * `className` 이 컨테이너에 도달하고, `controlGroupCva` base 와 충돌하면 **호출자가 이긴다**
 * (`ControlGroup` 의 twMerge 경로).
 *
 * 이 가드는 변이 시험이 드러낸 공백을 메운다 — `SplitButton` 안에서 `twMerge(className)` 로
 * 감싸는 것은 죽은 코드였고(`ControlGroup` 이 어차피 병합한다), 정작 **className 이 도달하는지
 * 자체를 재는 가드가 없었다**.
 */
export const ClassNameOverridesContainer: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => (
		<div>
			<SplitButton {...args} className="inline-grid" data-testid="sb-root" />
			<div className="inline-grid" data-testid="ref-grid" />
			<div className="inline-flex" data-testid="ref-flex" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("sb-root");

		// base 의 `inline-flex` 를 호출자의 `inline-grid` 가 이긴다 — 참조 스와치 절대 대조
		await expect(cs(root).display, "className 이 컨테이너에 도달하지 않았습니다.").toBe(
			cs(canvas.getByTestId("ref-grid")).display,
		);

		// sanity — 두 참조가 실제로 다른 값이다(같으면 위 단언이 정의상 통과한다).
		await expect(cs(canvas.getByTestId("ref-grid")).display).not.toBe(cs(canvas.getByTestId("ref-flex")).display);
	},
};

/**
 * 슬롯 falsy 계약 — 호출자는 `menuIcon={권한 && <Icon/>}` 처럼 쓴다. 그때 넘어오는 `false` 는
 * **"주지 않은 것"** 이어야 하고 기본 화살표가 그려져야 한다.
 *
 * `??` 는 `null`/`undefined` 만 잡고 `false` 를 그대로 통과시켜 **아이콘 없는 빈 트리거**를
 * 만든다(접근명은 살아 있어 스크린리더는 무사하지만 시각적 어포던스가 사라진다).
 * 판정은 공용 `hasContent` 로 한다 — 로컬 복제 금지(이 저장소에서 복제가 실제 결함을 세 번 냈다).
 */
export const FalsyMenuIconFallsBackToDefault: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => (
		<div>
			<SplitButton {...args} menuIcon={false} data-testid="falsy" />
			<SplitButton {...args} data-testid="default" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const iconOf = (testId: string) => {
			const root = canvas.getByTestId(testId);
			const trigger = within(root).getByRole("button", { name: "저장 더 보기" });
			return trigger.querySelector("[data-icon]")?.getAttribute("data-icon");
		};

		// 기본 아이콘의 리거처가 그대로 나온다 — 참조는 슬롯을 주지 않은 인스턴스다.
		await expect(iconOf("default"), "기본 메뉴 아이콘이 사라졌습니다.").toBe("chevronDown");
		await expect(iconOf("falsy"), "menuIcon={false} 가 빈 트리거를 만들었습니다.").toBe(iconOf("default"));
	},
};

/**
 * **제어 컴포넌트 계약** — `isOpen` + `onOpenChange` 가 `Menu` 까지 도달해야 한다.
 *
 * 이 배선이 끊기면 `isOpen` 은 무시되고 **제어 모드가 조용히 비제어로 동작한다**(호출자 상태와
 * 화면이 어긋나는데 아무도 모른다). 여섯 줄의 위임을 전부 지워도 14개 가드가 통과했다.
 *
 * 두 조각을 함께 잰다.
 * 1. `isOpen` 이 **도달했다** — 클릭 없이 마운트 시점에 메뉴가 열려 있다(비제어면 닫혀 있다).
 * 2. `onOpenChange` 가 **도달했다** — 닫기 시도가 콜백으로 올라온다. 그리고 부모가 상태를
 *    바꾸지 않았으므로 메뉴는 **계속 열린 채**다(그게 제어 모드의 정의다. 닫혀 버리면
 *    `isOpen` 이 무시되고 있다는 뜻이다).
 */
export const ControlledOpenState: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => <SplitButton {...args} isOpen onOpenChange={openSpy} />,

	play: async ({ canvasElement }) => {
		openSpy.mockClear();
		const canvas = within(canvasElement);

		// 1. isOpen 도달 — 아무것도 누르지 않았는데 열려 있다
		await expect(await screen.findByRole("menu"), "isOpen 이 Menu 에 도달하지 않았습니다.").toBeInTheDocument();

		// 2. onOpenChange 도달 — 닫기 시도가 콜백으로 올라온다
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(openSpy, "onOpenChange 가 Menu 에 도달하지 않았습니다.").toHaveBeenCalledWith(false));

		// 부모가 상태를 안 바꿨으므로 계속 열려 있어야 한다 — 닫히면 제어가 아니라 비제어다
		await expect(screen.queryByRole("menu"), "제어 모드가 비제어로 동작하고 있습니다.").not.toBeNull();

		// 메뉴가 떠 있는 동안 단추는 낭독기에서 가려져 있다.
		const trigger = canvas.getByRole("button", { name: "저장 더 보기", hidden: true });
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
	},
};

/**
 * **`defaultOpen`(비제어 초기 열림)이 `Menu` 까지 도달한다.**
 *
 * `isOpen` 과 달리 이건 초기값일 뿐이라 사용자가 닫을 수 있어야 한다 — 두 조각을 함께 재야
 * "그냥 `isOpen` 을 넘겼다"와 구별된다.
 */
export const DefaultOpenOpensInitially: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => <SplitButton {...args} defaultOpen />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "저장 더 보기", hidden: true });

		await expect(await screen.findByRole("menu"), "defaultOpen 이 Menu 에 도달하지 않았습니다.").toBeInTheDocument();

		// 비제어이므로 사용자가 닫을 수 있다(제어였다면 열린 채로 남는다)
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu"), "defaultOpen 이 제어처럼 동작합니다.").toBeNull());
		await expect(trigger).toHaveAttribute("aria-expanded", "false");
	},
};

/**
 * **`offset` 이 패널의 실제 위치를 바꾼다 — 절대값(px)으로 잰다.**
 *
 * `aria-expanded` 나 패널 존재만 보는 가드는 `offset`/`placement` 가 통째로 끊겨도 통과한다.
 * 트리거와 패널 사이 **간격을 실측**해야 이빨이 선다. 두 인스턴스를 한 번에 열 수 없으므로
 * (`MenuTrigger` 마다 포커스 스코프가 생긴다) 순서대로 열고 닫으며 잰다.
 */
export const OffsetReachesPanel: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-8">
			<SplitButton label="가까이" items={ITEMS} offset={4} />
			<SplitButton label="멀리" items={ITEMS} offset={40} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const gapFor = async (label: string) => {
			const trigger = canvas.getByRole("button", { name: `${label} 더 보기` });
			await userEvent.click(trigger);
			const menu = await screen.findByRole("menu");
			const panel = menu.closest("[data-placement]") ?? menu;

			// placement 가 뒤집히면(공간 부족) 아래 산술이 무의미해진다 — 먼저 못박는다.
			await expect(panel.getAttribute("data-placement"), `${label}: 패널이 아래로 열리지 않았습니다.`).toBe("bottom");

			const gap = Math.round(panel.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom);
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			return gap;
		};

		await expect(await gapFor("가까이"), "offset={4} 가 패널에 도달하지 않았습니다.").toBe(4);
		await expect(await gapFor("멀리"), "offset={40} 이 패널에 도달하지 않았습니다.").toBe(40);
	},
};

/**
 * **`placement` 가 패널의 실제 방향을 바꾼다.**
 *
 * RAC `Popover` 는 공간이 부족하면 방향을 **뒤집는다** — 그래서 위아래로 넉넉한 컨테이너 안에서
 * 재고, RAC 가 확정한 `data-placement` 와 기하를 **둘 다** 단언한다(속성만 보면 CSS 가 통째로
 * 깨져도 통과하고, 기하만 보면 뒤집힘을 오독한다).
 */
export const PlacementReachesPanel: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex h-[600px] items-center justify-center">
			<SplitButton label="위로" items={ITEMS} placement="top" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button", { name: "위로 더 보기" });

		await userEvent.click(trigger);
		const menu = await screen.findByRole("menu");
		const panel = (menu.closest("[data-placement]") ?? menu) as HTMLElement;

		await expect(panel.getAttribute("data-placement"), "placement 가 Menu 에 도달하지 않았습니다.").toBe("top");
		// 기하로도 확인 — 패널 아래끝이 트리거 위끝보다 위에 있다
		await expect(
			panel.getBoundingClientRect().bottom <= trigger.getBoundingClientRect().top,
			"패널이 트리거 위에 놓이지 않았습니다.",
		).toBe(true);

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/**
 * **`menuClassName` 이 메뉴 **패널**에 도달한다** — 컨테이너 `className` 과 목적지가 다르다.
 *
 * `ClassNameOverridesContainer` 는 컨테이너만 본다. 두 prop 이 같은 곳으로 가도 그 가드는
 * 통과하므로 여기서 패널 쪽을 절대값으로 못박는다.
 */
export const MenuClassNameReachesPanel: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: (args) => <SplitButton {...args} menuClassName="w-[321px]" />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.click(canvas.getByRole("button", { name: "저장 더 보기" }));
		const menu = await screen.findByRole("menu");
		const panel = (menu.closest("[data-placement]") ?? menu) as HTMLElement;

		await expect(cs(panel).width, "menuClassName 이 패널에 도달하지 않았습니다.").toBe("321px");

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/**
 * **`startIcon` 이 주 동작 버튼에 실제로 그려진다.**
 *
 * 아무도 안 보던 자리다 — 끊어도 15개 가드가 전부 통과했다. 리거처 문자열을 같은 아이콘을
 * 직접 준 참조 `Button` 과 **절대 대조**한다(`FAB > IconRendersInBothForms` 와 같은 방식).
 */
export const StartIconRenders: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<SplitButton label="저장" items={ITEMS} startIcon={<StoryIcon name="save" />} />
			<Button label="참조" startIcon={<StoryIcon name="save" />} data-testid="ref" />
			<Button label="아이콘 없음" data-testid="ref-none" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접근명은 "저장" 그대로다 — `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 을 단다.
		const main = canvas.getByRole("button", { name: "저장" });
		await expect(main.querySelector('[data-icon="save"]'), "startIcon 이 그려지지 않았습니다.").not.toBeNull();
		await expect(canvas.getByTestId("ref-none").querySelector("[data-icon]")).toBeNull();
	},
};

/**
 * **기본 variant 값(`color="primary"` · `buttonStyle="solid"`)이 그대로인지.**
 *
 * 기존 `StyleAxes*` 가드는 전부 **명시 값**을 넘겨 대조하므로 기본값이 바뀌어도 전부 통과한다
 * (실측: 둘을 `danger`/`plain` 으로 바꿔도 15개가 통과했다). `buttonStyle` 이 `plain` 이 되면
 * **배경도 테두리도 없는 투명한 컨트롤**이 되는데 아무 신호가 없다.
 *
 * 그래서 **기본값 렌더 vs 명시 값 참조**를 절대 대조한다(`DefaultSizeIsXl` 과 같은 결).
 * `plain` 이 지우는 것을 정확히 겨냥해 배경·테두리·그림자를 함께 본다.
 */
export const DefaultVariantsArePrimaryDefault: Story = {
	args: { label: "저장", items: ITEMS },
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{/* 기본값 렌더 — color/buttonStyle 을 주지 않는다 */}
			<SplitButton label="기본" items={ITEMS} />
			<Button label="참조" color="primary" buttonStyle="solid" data-testid="ref" />
			<IconButton
				label="참조 아이콘"
				icon={<StoryIcon name="chevronDown" />}
				color="primary"
				buttonStyle="solid"
				data-testid="ref-trigger"
			/>
			{/* 대비 참조 — 바뀔 법한 값. 이것과 값이 같아지면 위 대조가 의미를 잃는다 */}
			<Button label="대비" color="danger" buttonStyle="plain" data-testid="ref-other" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const primary = canvas.getByRole("button", { name: "기본" });
		const trigger = canvas.getByRole("button", { name: "기본 더 보기" });
		const ref = canvas.getByTestId("ref");
		const refTrigger = canvas.getByTestId("ref-trigger");
		const refOther = canvas.getByTestId("ref-other");

		const PROPS = ["backgroundColor", "color", "borderTopColor", "borderTopWidth", "boxShadow"] as const;

		// sanity — 대비 참조가 실제로 다른 값이다(전부 같으면 아래 대조가 정의상 통과한다).
		await expect(cs(ref).backgroundColor).not.toBe(cs(refOther).backgroundColor);
		await expect(cs(ref).borderTopColor).not.toBe(cs(refOther).borderTopColor);

		for (const prop of PROPS) {
			await expect(cs(primary)[prop], `기본 variant 가 바뀌었습니다(주 동작 ${prop}).`).toBe(cs(ref)[prop]);
			await expect(cs(trigger)[prop], `기본 variant 가 바뀌었습니다(메뉴 트리거 ${prop}).`).toBe(cs(refTrigger)[prop]);
		}
	},
};

/**
 * `disabledMode` 통로 가드 — `SplitButton` 은 `HeadlessButtonProps` 를 상속하지 않고
 * **자기 prop 목록**을 갖는다. 그래서 `shared` 에 명시적으로 얹어야 두 반쪽에 도달하는데,
 * 그 한 줄이 빠져도 타입·다른 가드는 전부 통과한다 — 여기서만 드러난다.
 *
 * `disabled` 는 두 반쪽 모두를 잠그므로 **둘 다** 확인한다. 계약의 본문(활성화·폼·전파
 * 차단)은 `Button/AriaDisabled*` 가 잰다.
 */
export const AriaDisabledModeReachesBothHalves: Story = {
	parameters: { controls: { disable: true } },

	args: { label: "저장", items: ITEMS, menuLabel: "저장 옵션" },

	render: () => (
		<div>
			<SplitButton label="네이티브" items={ITEMS} menuLabel="네이티브 옵션" disabled />
			<SplitButton label="에이리어" items={ITEMS} menuLabel="에이리어 옵션" disabled disabledMode="aria" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 참조 — 네이티브 갈래의 두 반쪽은 정반대다
		for (const name of ["네이티브", "네이티브 옵션"]) {
			const el = canvas.getByRole("button", { name });
			await expect(el).toBeDisabled();
			await expect(el).not.toHaveAttribute("aria-disabled");
		}

		for (const name of ["에이리어", "에이리어 옵션"]) {
			const el = canvas.getByRole("button", { name });
			await expect(el, `${name}: disabledMode 가 도달하지 않았습니다.`).not.toBeDisabled();
			await expect(el).toHaveAttribute("aria-disabled", "true");
			await expect(el).toHaveAttribute("tabindex", "0");
			await expect(el).toHaveAttribute("data-disabled", "true");
		}
	},
};
