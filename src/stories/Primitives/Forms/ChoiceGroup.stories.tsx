import type { Meta, StoryObj } from "@storybook/react-vite";
import type { FormEvent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, userEvent, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { ControlGroup } from "../../../primitives/control-group/ControlGroup.tsx";
import { Choice, ChoiceGroup } from "../../../primitives/selection/ChoiceGroup.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectHoverOverlay, expectSelectedLook } from "../../test-utils/selectedLook.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof ChoiceGroup> = {
	component: ChoiceGroup,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: [
				"selectionMode",
				"orientation",
				"size",
				"shape",
				"equalWidth",
				"isDisabled",
				"isInvalid",
				"isRequired",
				"isReadOnly",
			],
		},
	},

	argTypes: {
		selectionMode: { control: "select", options: ["single", "multiple"] },
		orientation: { control: "select", options: ["horizontal", "vertical"] },
		size: { control: "select", options: ["sm", "md"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
		equalWidth: { control: "boolean" },
		isDisabled: { control: "boolean" },
		isInvalid: { control: "boolean" },
		isRequired: { control: "boolean" },
		isReadOnly: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof ChoiceGroup>;

export const Playground: Story = {
	/*
	 * `selectionMode` 를 컨트롤로 열었으므로 초기값도 그 모드의 형태여야 한다 — 다중선택은
	 * `string[]` 을 받는다. 스프레드 하나로 두 갈래를 다 덮으면 union 이 좁혀지지 않아
	 * 타입이 깨지고, 억지로 통과시켜도 모드를 뒤집는 순간 RAC 에 엉뚱한 형태가 들어간다.
	 */
	render: (args) =>
		args.selectionMode === "multiple" ? (
			<ChoiceGroup {...args} aria-label="배송 방법" defaultValue={["fast"]}>
				<Choice value="fast">빠른배송</Choice>
				<Choice value="normal">일반배송</Choice>
				<Choice value="slow">알뜰배송</Choice>
			</ChoiceGroup>
		) : (
			<ChoiceGroup {...args} aria-label="배송 방법" defaultValue="fast">
				<Choice value="fast">빠른배송</Choice>
				<Choice value="normal">일반배송</Choice>
				<Choice value="slow">알뜰배송</Choice>
			</ChoiceGroup>
		),
};

/**
 * **회귀 가드 — 단일선택의 접근성 role 매핑.**
 *
 * `selectionMode` 가 role 을 정한다. 이것이 `SegmentedControl` 과 이 컴포넌트를 가르는
 * 지점이므로(그쪽은 `toolbar` 기반 액션이다) 값으로 잠근다.
 */
export const RoleMappingSingle: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ChoiceGroup aria-label="배송 방법" defaultValue="fast">
			<Choice value="fast">빠른배송</Choice>
			<Choice value="normal">일반배송</Choice>
		</ChoiceGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── 접지 — 그룹과 항목이 실제로 렌더됐다 ──
		const group = canvas.getByRole("radiogroup", { name: "배송 방법" });
		await expect(group, "role=radiogroup 인 그룹이 없습니다.").toBeInTheDocument();

		const radios = canvas.getAllByRole("radio");
		await expect(radios.length, "radio 항목이 2개가 아닙니다.").toBe(2);

		// ── 본 검사 ① — 초기 선택이 defaultValue 를 따른다 ──
		await expect(radios[0]).toBeChecked();
		await expect(radios[1]).not.toBeChecked();

		// ── 본 검사 ② — 클릭하면 선택이 옮겨간다(단일이므로 앞의 것은 풀린다) ──
		await userEvent.click(radios[1]!);
		await expect(radios[1]).toBeChecked();
		await expect(radios[0], "단일선택인데 앞의 항목이 선택된 채로 남았습니다.").not.toBeChecked();
	},
};

/**
 * **회귀 가드 — 방향키가 선택을 옮기고, 띠의 축이 선언된다.**
 *
 * 단일선택은 roving tabindex 라 방향키가 선택을 옮긴다. 다만 **어느 방향키가 먹는지는 축과
 * 무관하다** — `useRadioGroup` 의 `onKeyDown` 은 네 방향키를 `orientation` 과 상관없이 전부
 * 처리한다(ArrowRight·ArrowDown → 다음, ArrowLeft·ArrowUp → 이전.
 * `react-aria` 3.50.0 `dist/private/radio/useRadioGroup.mjs`).
 *
 * 그래서 **키 동작으로는 `orientation` 배선을 잴 수 없다.** 그것이 이 가드가 본 검사로
 * `aria-orientation` 을 재는 이유다 — `orientation` 이 실제로 닿는 곳은 그 속성(기본값
 * `"vertical"`)과, RTL 에서 Left/Right 를 뒤집는 분기(`direction === "rtl" && orientation
 * !== "vertical"`) 둘뿐이다. 이 저장소는 한국어 LTR 단일 로케일이라 뒤쪽은 해당이 없다.
 *
 * 방향키를 안 재는 것이 아니라 **접지로** 재는 것이다: 키가 선택을 옮긴다는 사실 자체는
 * 잠글 값이 있지만, 그것은 `orientation` 을 지워도 통과하므로 본 검사가 될 수 없다(실측).
 */
export const ArrowKeysAndAxis: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ChoiceGroup aria-label="정렬" defaultValue="left">
			<Choice value="left">왼쪽</Choice>
			<Choice value="center">가운데</Choice>
		</ChoiceGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const radios = canvas.getAllByRole("radio");

		// ── 접지 ① — 초기 선택이 첫 항목이다 ──
		await expect(radios[0]).toBeChecked();

		// ── 접지 ② — 방향키가 선택을 옮긴다(Tab 은 선택된 항목으로 진입한다) ──
		await userEvent.tab();
		await userEvent.keyboard("{ArrowRight}");
		await expect(radios[1], "방향키로 선택이 옮겨가지 않습니다.").toBeChecked();

		// ── 본 검사 — 띠의 축이 선언된다. orientation 을 안 넘기면 "vertical" 이 된다 ──
		const group = canvas.getByRole("radiogroup", { name: "정렬" });
		await expect(group, "가로 띠인데 aria-orientation 이 horizontal 이 아닙니다.").toHaveAttribute(
			"aria-orientation",
			"horizontal",
		);
	},
};

/**
 * **회귀 가드 — 다중선택의 접근성 role 매핑.**
 *
 * 단일과 갈리는 지점이다. `react-aria` 의 `useToggleButtonGroup` 은 다중일 때 그룹을
 * `toolbar` 로 내지만(그래서 `SegmentedControl` 로는 이 자리를 못 채운다), RAC
 * `CheckboxGroup` 은 `group` + `checkbox` 를 낸다 — 폼 필드로 맞는 쪽이다.
 */
export const RoleMappingMultiple: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ChoiceGroup selectionMode="multiple" aria-label="관심사" defaultValue={["dev"]}>
			<Choice value="dev">개발</Choice>
			<Choice value="ops">운영</Choice>
			<Choice value="design">디자인</Choice>
		</ChoiceGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── 접지 ──
		const group = canvas.getByRole("group", { name: "관심사" });
		await expect(group, "role=group 인 그룹이 없습니다.").toBeInTheDocument();

		const boxes = canvas.getAllByRole("checkbox");
		await expect(boxes.length, "checkbox 항목이 3개가 아닙니다.").toBe(3);

		// ── 본 검사 ① — 초기 선택 ──
		await expect(boxes[0]).toBeChecked();

		// ── 본 검사 ② — 여러 개가 동시에 선택된 채로 남는다(단일과 갈리는 지점) ──
		await userEvent.click(boxes[1]!);
		await expect(boxes[0], "다중선택인데 앞의 항목이 풀렸습니다.").toBeChecked();
		await expect(boxes[1]).toBeChecked();

		// ── 본 검사 ③ — 다시 누르면 풀린다 ──
		await userEvent.click(boxes[1]!);
		await expect(boxes[1]).not.toBeChecked();
	},
};

/** 바깥 테두리가 `shape` 를 따르고, 안의 칸은 그 안에서 잘린다. */
export const Shapes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-4">
			{(["rounded", "pill", "sharp-corner"] as const).map((shape) => (
				<ChoiceGroup key={shape} shape={shape} aria-label={shape} defaultValue="a">
					<Choice value="a">하나</Choice>
					<Choice value="b">둘</Choice>
				</ChoiceGroup>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const style = (name: string) => getComputedStyle(within(canvasElement).getByRole("radiogroup", { name }));
		await expect(style("rounded").borderTopLeftRadius).toBe("6px");
		await expect(Number.parseFloat(style("pill").borderTopLeftRadius)).toBeGreaterThan(100);
		await expect(style("sharp-corner").borderTopLeftRadius).toBe("0px");
		await expect(style("pill").overflowX).toBe("hidden");
	},
};

/** 크기 3단계에서 바깥 높이가 단추와 같다. 세로로 쌓으면 칸마다 그 높이다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{(["md", "sm"] as const).map((size) => (
				<ChoiceGroup key={size} size={size} aria-label={size} defaultValue="a">
					<Choice value="a" icon={<StoryIcon name="home" />}>
						하나
					</Choice>
					<Choice value="b">둘</Choice>
				</ChoiceGroup>
			))}
			<ChoiceGroup orientation="vertical" aria-label="세로" defaultValue="a">
				<Choice value="a">하나</Choice>
				<Choice value="b">둘</Choice>
			</ChoiceGroup>
			<Button label="단추" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const rows = readDensities(canvasElement, (row) => {
			const height = (name: string) => row.getByRole("radiogroup", { name }).getBoundingClientRect().height;
			const item = row.getByRole("radiogroup", { name: "세로" }).querySelector("label")!;
			return [
				height("md") - row.getByRole("button", { name: "단추" }).getBoundingClientRect().height,
				height("sm"),
				item.getBoundingClientRect().height,
				canvasElement.querySelector("[data-icon]")!.getBoundingClientRect().height > 0,
			];
		});
		await expect(rows).toEqual([
			[0, 24, 28, true],
			[0, 32, 36, true],
			[0, 40, 44, true],
		]);
	},
};

/** 키보드로 들어가면 칸 안쪽에 링이 선다. 바깥 테두리가 칸을 자르므로 안쪽이어야 보인다. */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<ChoiceGroup aria-label="링" defaultValue="a">
			<Choice value="a">하나</Choice>
			<Choice value="b">둘</Choice>
		</ChoiceGroup>
	),
	play: async ({ canvasElement }) => {
		const label = within(canvasElement).getAllByRole("radio")[0]!.closest("label")!;
		await expect(getComputedStyle(label).outlineWidth).toBe("0px");
		await userEvent.tab();
		await settleTransitions(label);
		const style = getComputedStyle(label);
		await expect([style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor]).toEqual([
			"solid",
			"2px",
			"-2px",
			uiColor("focus"),
		]);
	},
};

/**
 * **회귀 가드 — 축이 선언되고, 그 축으로 실제로 그려진다.**
 *
 * `ArrowKeysAndAxis` 는 단일 갈래의 축 선언만 잰다. 여기서는 **선언과 배치가 서로
 * 거짓말하지 않는지**를 두 모드 모두에서 잠근다.
 *
 * ## 선언 — 의도한 비대칭
 *
 * 잠그는 것은 대칭이 아니라 **의도한 비대칭**이다. `aria-orientation` 은 `scrollbar`·
 * `select`·`separator`·`slider`·`tablist`·`toolbar` 에서 쓰이고 `listbox`·`menu`·`menubar`·
 * `radiogroup`·`tree`·`treegrid` 로 상속되는데 **`group` 은 어느 쪽에도 없다.** 그래서 단일은
 * 내고 다중은 안 내는 것이 맞다 — 다중에 억지로 넣는 것이 결함이지 그 반대가 아니다.
 *
 * 세로 케이스를 함께 재는 이유: 가로만 재면 `aria-orientation="horizontal"` 을 **상수로
 * 박아도** 통과한다. 값이 실제로 `orientation` 에서 흘러오는지는 다른 값을 줘야 드러난다.
 *
 * ## 배치 — 선언만으로는 반쪽이다
 *
 * `controlGroupCva({ orientation })` 의 인자를 `"horizontal"` 로 **고정해도 선언 검사는 전부
 * 통과한다**(실측). 그러면 세로로 지정한 그룹이 가로 띠로 그려지면서 `aria-orientation`
 * 만 `vertical` 로 붙는다 — **화면과 접근성 트리가 서로 거짓말하는 상태**다. 그래서 계산된
 * `flex-direction` 을 함께 잰다.
 *
 * 다중 세로를 넣은 이유: 다중은 `aria-orientation` 을 안 내므로 **배치가 유일한 신호**다.
 * 여기가 빠지면 다중의 `orientation` 은 아무 가드도 없는 축이 된다.
 */
export const AxisIsDeclaredAndDrawn: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<ChoiceGroup aria-label="단일 가로" defaultValue="a">
				<Choice value="a">가</Choice>
				<Choice value="b">나</Choice>
			</ChoiceGroup>

			<ChoiceGroup aria-label="단일 세로" orientation="vertical" defaultValue="a">
				<Choice value="a">가</Choice>
				<Choice value="b">나</Choice>
			</ChoiceGroup>

			<ChoiceGroup selectionMode="multiple" aria-label="다중 가로" defaultValue={["a"]}>
				<Choice value="a">가</Choice>
				<Choice value="b">나</Choice>
			</ChoiceGroup>

			<ChoiceGroup selectionMode="multiple" orientation="vertical" aria-label="다중 세로" defaultValue={["a"]}>
				<Choice value="a">가</Choice>
				<Choice value="b">나</Choice>
			</ChoiceGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── 접지 — 네 그룹이 각자의 role 로 실제로 렌더됐다 ──
		const horizontal = canvas.getByRole("radiogroup", { name: "단일 가로" });
		const vertical = canvas.getByRole("radiogroup", { name: "단일 세로" });
		const multiple = canvas.getByRole("group", { name: "다중 가로" });
		const multipleVertical = canvas.getByRole("group", { name: "다중 세로" });

		// ── 선언 ① — radiogroup 은 축을 낸다. 값이 상수가 아니라 orientation 에서 흘러온다 ──
		await expect(horizontal).toHaveAttribute("aria-orientation", "horizontal");
		await expect(vertical, "세로를 줬는데 축 선언이 따라오지 않습니다.").toHaveAttribute(
			"aria-orientation",
			"vertical",
		);

		// ── 선언 ② — group 은 축을 내지 않는다(명세상 받지 않는 속성이다) ──
		await expect(multiple, "role=group 이 aria-orientation 을 달고 있습니다 — 명세 밖입니다.").not.toHaveAttribute(
			"aria-orientation",
		);

		// ── 배치 — 선언한 축으로 실제로 그려진다. 두 모드 모두 ──
		const dir = (el: HTMLElement) => getComputedStyle(el).flexDirection;
		await expect(dir(horizontal), "가로 그룹이 row 로 그려지지 않습니다.").toBe("row");
		await expect(dir(vertical), "세로로 지정했는데 가로 띠로 그려집니다 — 선언과 배치가 어긋납니다.").toBe("column");
		await expect(dir(multiple), "다중 가로 그룹이 row 로 그려지지 않습니다.").toBe("row");
		await expect(
			dir(multipleVertical),
			"다중 세로가 가로로 그려집니다 — 다중은 aria 를 안 내므로 배치가 유일한 신호입니다.",
		).toBe("column");

		// ── 배치 ② — flex-direction 이 실제 좌표로도 나타난다(display 가 덮이는 경우까지) ──
		const [first, second] = [...vertical.querySelectorAll("label")] as HTMLElement[];
		await expect(second!.getBoundingClientRect().top, "세로 그룹인데 두 항목이 같은 줄에 있습니다.").toBeGreaterThan(
			first!.getBoundingClientRect().top,
		);
	},
};

/**
 * **회귀 가드 — `size` 해석 순서는 `props > ControlSizeContext > "md"`.**
 *
 * `ControlGroup` 안에 통째로 넣어 입력창·버튼과 한 줄로 잇는 것이 이 상속의 목적이다.
 * `IconSizeContext` 와 우선순위가 **반대**라는 점이 헷갈리는 자리다 — 그룹은 기본값을
 * 제공할 뿐이고 자식이 자기 `size` 를 명시하면 그것이 이긴다(`contexts.ts` 참조).
 */
export const InheritsControlSize: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<ControlGroup size="md" data-case="inherit">
				<ChoiceGroup aria-label="상속" defaultValue="a">
					<Choice value="a">가</Choice>
				</ChoiceGroup>
				<Button label="확인" />
			</ControlGroup>

			<ControlGroup size="md" data-case="override">
				<ChoiceGroup size="sm" aria-label="덮어쓰기" defaultValue="a">
					<Choice value="a">가</Choice>
				</ChoiceGroup>
			</ControlGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		// 인셋 트랙에서 size 가 닿는 바깥 상자는 **그룹(트랙)** 이다 — 타일은 그보다 4px 낮다.
		const heightOf = (caseName: string) => {
			const scope = canvasElement.querySelector(`[data-case="${caseName}"]`) as HTMLElement;
			return (scope.querySelector('[role="radiogroup"]') as HTMLElement).getBoundingClientRect().height;
		};

		const inherited = heightOf("inherit");
		const overridden = heightOf("override");

		// ── 접지 — 둘 다 0 이 아니다 ──
		await expect(inherited, "상속 케이스의 높이가 0 입니다.").toBeGreaterThan(0);
		await expect(overridden, "덮어쓰기 케이스의 높이가 0 입니다.").toBeGreaterThan(0);

		// ── 본 검사 ① — size 를 안 주면 그룹의 lg 를 따른다(형제 버튼과 같은 높이) ──
		const sibling = (canvasElement.querySelector('[data-case="inherit"] button') as HTMLElement).getBoundingClientRect()
			.height;
		await expect(inherited, "ControlGroup 의 size 를 상속하지 않았습니다.").toBe(sibling);

		// ── 본 검사 ② — 자기 size 를 주면 그것이 이긴다(그룹의 lg 보다 작다) ──
		await expect(overridden, "prop 이 context 를 이기지 못했습니다.").toBeLessThan(inherited);
	},
};

/**
 * **회귀 가드 — 네이티브 폼 제출에 값이 실린다.**
 *
 * 항목이 `AriaRadio`/`AriaCheckbox` 라 안에 실제 `<input>` 이 있다는 것이 이 계약의
 * 근거다. `SegmentedControl`(`HeadlessButton` 기반)로는 성립하지 않는 자리다.
 */
export const FormSubmission: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const onSubmit = (e: FormEvent<HTMLFormElement>) => {
			e.preventDefault();
			const data = new FormData(e.currentTarget);
			(e.currentTarget.querySelector("[data-result]") as HTMLElement).textContent = [
				`ship=${data.getAll("ship").join(",")}`,
				`tags=${data.getAll("tags").join(",")}`,
			].join(" ");
		};

		return (
			<form onSubmit={onSubmit} className="flex flex-col gap-3">
				<ChoiceGroup name="ship" aria-label="배송 방법" defaultValue="fast">
					<Choice value="fast">빠른배송</Choice>
					<Choice value="slow">일반배송</Choice>
				</ChoiceGroup>

				<ChoiceGroup selectionMode="multiple" name="tags" aria-label="관심사" defaultValue={["dev", "ops"]}>
					<Choice value="dev">개발</Choice>
					<Choice value="ops">운영</Choice>
				</ChoiceGroup>

				<button type="submit">제출</button>
				<output data-result />
			</form>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await userEvent.click(canvas.getByRole("button", { name: "제출" }));

		const result = canvasElement.querySelector("[data-result]") as HTMLElement;

		// ── 본 검사 — 단일은 값 하나, 다중은 복수 엔트리로 실린다 ──
		await expect(result.textContent, "단일선택 값이 FormData 에 실리지 않았습니다.").toContain("ship=fast");
		await expect(result.textContent, "다중선택 값이 FormData 에 실리지 않았습니다.").toContain("tags=dev,ops");
	},
};

/**
 * **회귀 가드 — `equalWidth` 는 라벨 길이와 무관하게 폭을 고르게 만든다.**
 *
 * 타일에는 최소너비가 없으므로(`segmentCva` 에 `min-w-*` 가 아예 없다) 이 옵션이 없으면
 * 글자 길이가 제각각일 때 띠가 들쭉날쭉해진다. 폭은 `segmentedTrackCva` 의 `equalWidth`
 * variant 가 `[&>*]:flex-1` 로 만든다.
 *
 * **폭을 재는 가드는 이제 여기 하나다.** `CompactWidth`(항목이 `buttonCva` 의 `min-w-16`~
 * `min-w-28` 바닥을 물려받지 않는지)는 **폐기했다** — 그것이 잠그던 `sizing: "compact"` 도,
 * 풀어 줄 최소너비 바닥도 `buttonCva` 와 함께 사라졌다. 잠글 대상이 없어진 가드라
 * 대체물이 아니라 삭제가 맞다.
 */
export const EqualWidth: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<div data-case="natural">
				<ChoiceGroup aria-label="자연폭" defaultValue="a">
					<Choice value="a">가</Choice>
					<Choice value="b">아주 긴 라벨입니다</Choice>
				</ChoiceGroup>
			</div>

			<div data-case="equal" className="w-[420px]">
				<ChoiceGroup equalWidth className="w-full" aria-label="균등폭" defaultValue="a">
					<Choice value="a">가</Choice>
					<Choice value="b">아주 긴 라벨입니다</Choice>
				</ChoiceGroup>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const widthsOf = (caseName: string) => {
			const scope = canvasElement.querySelector(`[data-case="${caseName}"]`) as HTMLElement;
			return [...scope.querySelectorAll("label")].map((el) => el.getBoundingClientRect().width);
		};

		const natural = widthsOf("natural");
		const equal = widthsOf("equal");

		// ── 접지 — 각 케이스에 항목이 2개씩 있고 폭이 0 이 아니다 ──
		await expect(natural.length, "자연폭 케이스의 항목이 2개가 아닙니다.").toBe(2);
		await expect(equal.length, "균등폭 케이스의 항목이 2개가 아닙니다.").toBe(2);
		await expect(Math.min(...equal), "균등폭 케이스에 폭 0 인 항목이 있습니다.").toBeGreaterThan(0);

		// ── 접지 ② — equalWidth 없이는 실제로 다르다(같으면 아래 검사가 공허하다) ──
		await expect(natural[0], "자연폭인데 두 항목의 폭이 같습니다 — 라벨을 더 갈라야 합니다.").not.toBe(natural[1]);

		// ── 본 검사 — equalWidth 면 칸 사이 선 1px 안에서 같다 ──
		await expect(Math.abs(equal[0]! - equal[1]!), "equalWidth 인데 폭이 다릅니다.").toBeLessThanOrEqual(1);
	},
};

/**
 * **회귀 가드 — `isReadOnly` 는 값을 보이게 두고 변경만 막는다.**
 *
 * `disabled` 와 다르다: 포커스는 간다. react-aria 의 `useToggle` 이 `disabled: isDisabled`
 * 만 내고 `isReadOnly` 는 `aria-readonly` + `usePress` 게이트로 처리하기 때문이다
 * (`react-aria` `dist/private/toggle/useToggle.mjs:104,126,133`).
 */
export const ReadOnly: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ChoiceGroup isReadOnly aria-label="배송 방법" defaultValue="fast">
			<Choice value="fast">빠른배송</Choice>
			<Choice value="slow">일반배송</Choice>
		</ChoiceGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const radios = canvas.getAllByRole("radio");

		// ── 접지 — 초기 선택이 보인다 ──
		await expect(radios[0]).toBeChecked();

		// ── 본 검사 ① — 눌러도 바뀌지 않는다 ──
		await userEvent.click(radios[1]!);
		await expect(radios[1], "읽기 전용인데 선택이 바뀌었습니다.").not.toBeChecked();
		await expect(radios[0], "읽기 전용인데 기존 선택이 풀렸습니다.").toBeChecked();

		// ── 본 검사 ② — 그래도 포커스는 간다(disabled 와 갈리는 지점) ──
		await expect(radios[0], "읽기 전용 입력에 disabled 가 걸렸습니다.").not.toBeDisabled();
	},
};

/** 고른 칸은 고른 항목과 같은 모양이고 나머지는 카드 바탕이 비친다. 오류면 바깥 테두리가 빨갛다. */
export const SelectionVisual: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-4">
			<ChoiceGroup aria-label="하나 고르기" defaultValue="a">
				<Choice value="a">가</Choice>
				<Choice value="b">나</Choice>
			</ChoiceGroup>
			<ChoiceGroup selectionMode="multiple" aria-label="여럿 고르기" defaultValue={["a", "c"]} isInvalid>
				<Choice value="a">다</Choice>
				<Choice value="b">라</Choice>
				<Choice value="c">마</Choice>
			</ChoiceGroup>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const tile = (name: string) => canvas.getByText(name).closest("label")!;
		for (const name of ["가", "다", "마"]) await expectSelectedLook(tile(name), name);
		for (const name of ["나", "라"]) await expectHoverOverlay(tile(name), name);
		const group = canvas.getByRole("group", { name: "여럿 고르기" });
		await expect(getComputedStyle(group).borderTopColor).toBe(uiColor("danger-text"));
	},
};

/**
 * **회귀 가드 — 그룹 `isDisabled` 와 항목 `isDisabled` 가 둘 다 닿는다.**
 *
 * `argTypes` 로 열어 둔 조작 가능한 축인데 이 스토리가 없으면 **둘 다 무시해도 아무것도
 * 실패하지 않는다**(실측). 그룹 단위는 `rest` 를 타고 RAC 로, 항목 단위는 `Choice` 가
 * 직접 넘긴다 — 경로가 달라 한쪽만 끊어질 수 있으므로 둘을 따로 잰다.
 *
 * RAC 는 `isDisabled` 를 **네이티브 `disabled`** 로 낸다(`useRadio` 의 `disabled: isDisabled`).
 * 그래서 `toBeDisabled` 로 잡힌다 — `isReadOnly` 와 갈리는 지점이다(`ReadOnly` 참조).
 */
export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<div data-case="group">
				<ChoiceGroup isDisabled aria-label="그룹 비활성" defaultValue="a">
					<Choice value="a">가</Choice>
					<Choice value="b">나</Choice>
				</ChoiceGroup>
			</div>

			<div data-case="item">
				<ChoiceGroup aria-label="항목 비활성" defaultValue="a">
					<Choice value="a">가</Choice>
					<Choice value="b" isDisabled>
						나
					</Choice>
				</ChoiceGroup>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const inputsOf = (caseName: string) =>
			[
				...(canvasElement.querySelector(`[data-case="${caseName}"]`) as HTMLElement).querySelectorAll("input"),
			] as HTMLInputElement[];

		const group = inputsOf("group");
		const item = inputsOf("item");

		// ── 접지 — 각 케이스에 항목이 2개씩 있다 ──
		await expect(group.length, "그룹 케이스의 항목이 2개가 아닙니다.").toBe(2);
		await expect(item.length, "항목 케이스의 항목이 2개가 아닙니다.").toBe(2);

		// ── 본 검사 ① — 그룹 isDisabled 는 전부에 닿는다 ──
		await expect(group[0], "그룹 isDisabled 가 첫 항목에 닿지 않았습니다.").toBeDisabled();
		await expect(group[1], "그룹 isDisabled 가 둘째 항목에 닿지 않았습니다.").toBeDisabled();

		// ── 본 검사 ② — 항목 isDisabled 는 그 항목에만 닿는다 ──
		await expect(item[0], "비활성으로 지정하지 않은 항목까지 비활성입니다.").not.toBeDisabled();
		await expect(item[1], "항목 isDisabled 가 닿지 않았습니다.").toBeDisabled();

		// ── 본 검사 ③ — 비활성 항목은 선택되지 않는다 ──
		await userEvent.click(item[1]!);
		await expect(item[1], "비활성 항목이 선택됐습니다.").not.toBeChecked();
	},
};

/**
 * **회귀 가드 — 그룹 밖 `Choice` 는 조용한 no-op 이 아니라 `throw` 다.**
 *
 * 없으면 아무것도 선택하지 못하는 무해해 보이는 껍데기가 된다. `Segment` 와 같은 규칙이고
 * 잠그는 방식도 같다 — 스토리 트리에서 던지면 렌더 자체가 실패하므로
 * `renderToStaticMarkup` 으로 **분리 렌더**해 동기 `throw` 를 잡는다
 * (`SegmentedControl.stories.tsx` 의 같은 가드 참조).
 *
 * 던지는 값이 아니라 **메시지가 컴포넌트 이름을 가리키는지**까지 본다 — 아무 에러나
 * 던지면 호출자가 원인을 못 찾는다.
 */
export const OutsideGroupThrows: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ChoiceGroup aria-label="그룹 계약" defaultValue="in">
			<Choice value="in">안</Choice>
			<Choice value="other">다른</Choice>
		</ChoiceGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── 접지 — 그룹 안에서는 정상이다(측정 수단이 살아 있다) ──
		await expect(canvas.getByRole("radio", { name: "안" })).toBeChecked();

		// ── 본 검사 — 그룹 밖에서는 조용히 렌더되지 않는다 ──
		await expect(
			() => renderToStaticMarkup(<Choice value="lonely">외톨이</Choice>),
			"<Choice> 가 그룹 밖에서 조용히 렌더됐습니다(계약은 throw 입니다).",
		).toThrow(/ChoiceGroup/);
	},
};
