import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { ControlGroup } from "../../../primitives/control-group/ControlGroup.tsx";
import { NumberInput } from "../../../primitives/input/NumberInput.tsx";
import { TextInput } from "../../../primitives/input/TextInput.tsx";
import { Select, SelectItem } from "../../../primitives/select/Select.tsx";

const meta: Meta<typeof ControlGroup> = {
	component: ControlGroup,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["orientation", "size"] },
	},

	argTypes: {
		orientation: { control: "select", options: ["horizontal", "vertical"] },
		size: { control: "select", options: ["sm", "md"] },
	},
};

export default meta;

type Story = StoryObj<typeof ControlGroup>;

export const Playground: Story = {
	args: { size: "md" },

	render: (args) => (
		<ControlGroup {...args}>
			<TextInput aria-label="검색어" defaultValue="키워드" />
			<Button label="찾기" />
		</ControlGroup>
	),
};

/**
 * 입력과 버튼을 잇는 가장 흔한 형태. 폭 배분은 **호출자 몫**이다 —
 * 그룹에 `w-full`, 늘릴 자식에 `grow` 를 준다.
 */
export const SearchBar: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup className="w-[420px]">
			<TextInput className="grow" aria-label="검색어" placeholder="검색어를 입력하세요" />
			<Button label="찾기" />
		</ControlGroup>
	),
};

/**
 * 여러 종류를 한 덩어리로. `Addon` 이 텍스트 세그먼트다.
 *
 * 접근성상으로는 **독립된 컨트롤 셋**이다 — 각 입력이 자기 접근명을 갖고, `Addon` 은
 * 장식이라 값의 일부로 읽히지 않는다.
 */
export const WithAddon: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup>
			<Select aria-label="오전/오후" defaultSelectedKey="am">
				<SelectItem id="am">오전</SelectItem>
				<SelectItem id="pm">오후</SelectItem>
			</Select>
			<NumberInput aria-label="시" defaultValue={9} minValue={1} maxValue={12} />
			<ControlGroup.Addon>시</ControlGroup.Addon>
		</ControlGroup>
	),
};

/**
 * 버튼만 묶는 형태. 선택 상태도 role 도 없다 — 자식이 각자 상호작용과 role 을 소유한다.
 * 그룹 전체에 이름이 필요하면 호출자가 `role="toolbar" aria-label="…"` 을 rest 로 준다.
 *
 * 하나만 고르는 세트라면 이것이 아니라 `SegmentedControl` 이다(선택 상태가 있다).
 */
export const Buttons: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup role="toolbar" aria-label="정렬">
			<Button label="왼쪽" buttonStyle="outline" color="neutral" />
			<Button label="가운데" buttonStyle="outline" color="neutral" />
			<Button label="오른쪽" buttonStyle="outline" color="neutral" />
		</ControlGroup>
	),
};

/**
 * **회귀 가드 — 섞어도 높이가 어긋나지 않는다.**
 *
 * 이 컴포넌트의 존재 이유가 그것이다. `Button` 의 `h-*` 와 `InputBox` 의 `min-h-*` 가
 * size 마다 같은 수(sm 8 · md 9 · lg 10 · xl 14)라서 성립하는데, 그 대응은 **두 파일에
 * 따로 적힌 숫자**라 한쪽만 바뀌면 조용히 깨진다. `Addon` 의 높이 변형도 같은 수를 따로
 * 적고 있어 세 번째 사본이다.
 *
 * 절대값이 아니라 **형제 간 일치**를 재는 이유: 세 사본이 *함께* 바뀌는 것은 정상적인
 * 크기 개편이고, 이 가드가 막아야 하는 것은 *한쪽만* 바뀌는 것이다.
 */
export const MixedHeights: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["sm", "md"] as const).map((size) => (
				<ControlGroup key={size} size={size} data-cg={size}>
					<Select aria-label={`${size} 구분`} defaultSelectedKey="a">
						<SelectItem id="a">가</SelectItem>
					</Select>
					<NumberInput aria-label={`${size} 값`} defaultValue={1} />
					<ControlGroup.Addon>시</ControlGroup.Addon>
					<Button label="확인" />
				</ControlGroup>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const heightsOf = (size: string) => {
			const group = canvasElement.querySelector(`[data-cg="${size}"]`) as HTMLElement;
			return [...group.children].filter((c) => c.tagName !== "TEMPLATE").map((c) => c.getBoundingClientRect().height);
		};

		/*
		 * 접지 ① — 컨트롤 4개가 실제로 렌더됐다.
		 *
		 * `<template>` 을 제외하고 센다. react-aria 의 컬렉션 구현이 항목을 모으려고 빈
		 * `<template>` 을 형제로 렌더하기 때문이다(`Select` 가 그렇다) — 박스가 없어 눈에
		 * 안 보이지만 DOM 자식으로는 잡힌다. 그 존재가 그룹의 모서리 규칙을 어긋나게 하는
		 * 것은 `control-group.styles.ts` 가 따로 막는다.
		 */
		for (const size of ["sm", "md"]) {
			await expect(heightsOf(size).length, `${size}: 컨트롤이 4개가 아닙니다.`).toBe(4);
		}

		// ── 접지 ② — 높이가 0 이 아니다(전부 0 이면 아래 일치 검사가 무의미하다) ──
		await expect(Math.min(...heightsOf("md")), "md 그룹에 높이 0 인 자식이 있습니다.").toBeGreaterThan(0);

		/*
		 * ── 본 검사 — 한 그룹 안에서 높이가 **정확히** 같다 ──
		 *
		 * 허용치를 두지 않는다. 1px 차이는 이음매가 어긋나 눈에 보이고, 허용하면 진짜
		 * 회귀를 놓친다.
		 *
		 * 한때 sm 만 1px 어긋났다(입력 33 · 버튼 32). 원인은 `NumberInput` 의 스텝퍼
		 * 스택(`2xs` 둘 = 32px)이 sm 입력의 내부 공간(테두리 뺀 30px)을 넘겨 박스를
		 * 밀어낸 것이었고, flex stretch 가 형제까지 33 으로 끌어올렸다. 스택에 `-my-px`
		 * 를 줘 고쳤다(`NumberInput.tsx` 주석).
		 */
		for (const size of ["sm", "md"]) {
			const hs = heightsOf(size);
			await expect(new Set(hs).size, `${size}: 자식 높이가 어긋납니다 — ${hs.join(" / ")}`).toBe(1);
		}

		// ── size 가 커지면 실제로 커진다(전 size 가 같은 값으로 뭉개지지 않았다) ──
		const ladder = ["sm", "md"].map((s) => heightsOf(s)[0]);

		await expect(
			ladder.every((h, i) => i === 0 || h > (ladder[i - 1] as number)),
			`size 사다리가 단조증가가 아닙니다 — ${ladder.join(" < ")}`,
		).toBe(true);
	},
};

/**
 * **회귀 가드 — `size` 는 context 로 내려가고, 자식 prop 이 이긴다.**
 *
 * 우선순위가 `IconSizeContext`(context 우선)와 **반대**라 헷갈리기 쉬운 자리다.
 * 그룹은 기본값을 제공할 뿐이고 자식이 명시하면 그것을 쓴다(`contexts.ts` 참조).
 */
export const SizeContext: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<ControlGroup size="md" data-case="inherit">
				<TextInput aria-label="상속" defaultValue="md" />
				<Button label="확인" />
			</ControlGroup>

			<ControlGroup size="md" data-case="override">
				<TextInput aria-label="덮어쓰기" size="sm" defaultValue="sm" />
				<Button label="확인" size="sm" />
			</ControlGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		const h = (kase: string) => {
			const group = canvasElement.querySelector(`[data-case="${kase}"]`) as HTMLElement;
			return [...group.children].filter((c) => c.tagName !== "TEMPLATE").map((c) => c.getBoundingClientRect().height);
		};

		const inherit = h("inherit");
		const override = h("override");

		// ── 접지 — 두 경우 모두 자식 2개가 렌더됐다 ──
		await expect(inherit.length, "상속 케이스 자식이 2개가 아닙니다.").toBe(2);
		await expect(override.length, "덮어쓰기 케이스 자식이 2개가 아닙니다.").toBe(2);

		// ── context 가 내려간다 — 두 자식이 같은 높이 ──
		await expect(new Set(inherit).size, `상속이 안 됐습니다 — ${inherit.join(" / ")}`).toBe(1);
		await expect(new Set(override).size, `덮어쓰기가 균일하지 않습니다 — ${override.join(" / ")}`).toBe(1);

		// ── prop 이 이긴다 — sm 명시가 그룹의 md 보다 작다 ──
		await expect(
			(override[0] as number) < (inherit[0] as number),
			`자식 size prop 이 그룹 context 를 이기지 못했습니다 — override ${override[0]} vs inherit ${inherit[0]}`,
		).toBe(true);
	},
};

/**
 * **회귀 가드 — 컬렉션 컴포넌트가 앞에 와도 바깥 모서리가 살아 있다.**
 *
 * react-aria 의 컬렉션 구현(`react-aria/dist/private/collections/Hidden.mjs`)은 항목을
 * 모으려고 **빈 `<template>` 을 형제로 렌더한다.** `Select`·`Combobox`·`Menu` 가 그렇다.
 * 그것이 그룹의 맨 앞 자식이 되면 진짜 첫 컨트롤이 `:first-child` 가 아니게 되어
 * **왼쪽 바깥 모서리가 잘못 각진다.** `<template>` 은 박스가 없어 눈으로는 안 보인다.
 *
 * `control-group.styles.ts` 가 `:not(template:first-child+*)` 로 막는데, 그 선택자가
 * 브라우저나 Tailwind 에서 조용히 버려지면 아무도 모른다. 그래서 **계산된 반경**을 잰다.
 *
 * 비교 대상은 그룹 밖의 같은 컴포넌트다 — 절대 px 을 박으면 `shape` 기본값이 바뀔 때
 * 무관한 이유로 깨진다.
 */
export const CollectionKeepsOuterCorner: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<ControlGroup data-corner="group">
				<Select aria-label="구분" defaultSelectedKey="a">
					<SelectItem id="a">가</SelectItem>
				</Select>
				<TextInput aria-label="값" defaultValue="x" />
			</ControlGroup>

			<div data-corner="solo">
				<Select aria-label="홀로" defaultSelectedKey="a">
					<SelectItem id="a">가</SelectItem>
				</Select>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		// Select 의 실제 시각 요소는 루트 div 가 아니라 그 안의 트리거 버튼이다.
		const triggerIn = (scope: string) => canvasElement.querySelector(`[data-corner="${scope}"] button`) as HTMLElement;

		const group = canvasElement.querySelector('[data-corner="group"]') as HTMLElement;

		// ── 접지 ① — 그룹의 첫 자식이 정말 <template> 이다(이 가드의 전제) ──
		await expect(
			group.firstElementChild?.tagName,
			"그룹의 첫 자식이 <template> 이 아닙니다 — react-aria 가 컬렉션 렌더 방식을 바꿨을 수 있습니다. 그렇다면 styles 의 :not(template…) 예외도 다시 봐야 합니다.",
		).toBe("TEMPLATE");

		// ── 접지 ② — 두 트리거를 실제로 찾았다 ──
		await expect(triggerIn("group"), "그룹 안 트리거를 찾지 못했습니다.").not.toBeNull();
		await expect(triggerIn("solo"), "그룹 밖 트리거를 찾지 못했습니다.").not.toBeNull();

		const solo = getComputedStyle(triggerIn("solo"));
		const inGroup = getComputedStyle(triggerIn("group"));

		// ── 접지 ③ — 그룹 밖 트리거는 실제로 둥글다(0 이면 아래 비교가 무의미하다) ──
		await expect(
			Number.parseFloat(solo.borderTopLeftRadius),
			"그룹 밖 트리거가 각져 있습니다 — 비교 기준이 성립하지 않습니다.",
		).toBeGreaterThan(0);

		// ── 본 검사 — 왼쪽 바깥 모서리가 그룹 밖과 같다 ──
		await expect(
			inGroup.borderTopLeftRadius,
			"그룹의 첫 컨트롤이 왼쪽 위 모서리를 잃었습니다 — <template> 이 :first-child 를 가로챘습니다.",
		).toBe(solo.borderTopLeftRadius);

		await expect(
			inGroup.borderBottomLeftRadius,
			"그룹의 첫 컨트롤이 왼쪽 아래 모서리를 잃었습니다 — <template> 이 :first-child 를 가로챘습니다.",
		).toBe(solo.borderBottomLeftRadius);

		// ── 안쪽 모서리는 반대로 제거돼야 한다(규칙 자체가 죽지 않았는지) ──
		await expect(
			Number.parseFloat(inGroup.borderTopRightRadius),
			"그룹의 첫 컨트롤이 안쪽 모서리를 그대로 갖고 있습니다 — 잇는 규칙이 통째로 죽었습니다.",
		).toBe(0);
	},
};

/**
 * **회귀 가드 — 가로 모서리 규칙.** 첫 자식만 시작 모서리가 둥글고, 마지막 자식만 끝 모서리가
 * 둥글다. 가운데는 양쪽 다 각진다.
 *
 * 위 `CollectionKeepsOuterCorner` 가 `<template>` 이라는 특수 상황을 재는 반면, 이쪽은
 * 규칙 자체의 기본형을 재는 자리다 — 셋 중 어느 위치가 어떻게 되는지가 전부 들어 있다.
 */
export const Corners: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup role="toolbar" aria-label="가로 그룹">
			<Button label="A" buttonStyle="outline" color="neutral" />
			<Button label="B" buttonStyle="outline" color="neutral" />
			<Button label="C" buttonStyle="outline" color="neutral" />
		</ControlGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cs = (name: string) => getComputedStyle(canvas.getByRole("button", { name }));
		const ZERO = "0px";

		// 첫 자식: 시작(좌) 모서리 둥글고 끝(우) 모서리 각짐
		await expect(cs("A").borderTopLeftRadius, "첫 자식 시작 모서리가 둥글지 않습니다.").not.toBe(ZERO);
		await expect(cs("A").borderTopRightRadius, "첫 자식 끝 모서리가 각지지 않았습니다.").toBe(ZERO);

		// 가운데: 양쪽 각짐
		await expect(cs("B").borderTopLeftRadius).toBe(ZERO);
		await expect(cs("B").borderTopRightRadius).toBe(ZERO);

		// 마지막: 끝(우) 둥글고 시작(좌) 각짐
		await expect(cs("C").borderTopRightRadius, "마지막 자식 끝 모서리가 둥글지 않습니다.").not.toBe(ZERO);
		await expect(cs("C").borderTopLeftRadius).toBe(ZERO);
	},
};

/**
 * **회귀 가드 — 세로 모서리 규칙.** 축이 바뀌면 잘라내는 변이 위/아래로 바뀐다.
 * 가로 규칙만 있고 세로가 죽어도 가로 가드는 통과하므로 따로 잠근다.
 */
export const Vertical: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup orientation="vertical">
			<Button label="위" buttonStyle="outline" color="neutral" />
			<Button label="아래" buttonStyle="outline" color="neutral" />
		</ControlGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cs = (name: string) => getComputedStyle(canvas.getByRole("button", { name }));

		// 세로: 첫 자식 위 모서리 둥글고 아래 각짐 / 마지막은 반대
		await expect(cs("위").borderTopLeftRadius).not.toBe("0px");
		await expect(cs("위").borderBottomLeftRadius).toBe("0px");
		await expect(cs("아래").borderTopLeftRadius).toBe("0px");
		await expect(cs("아래").borderBottomLeftRadius).not.toBe("0px");
	},
};

/**
 * **회귀 가드 — 겹침 z-lift 정합.** 그룹은 인접 테두리를 음수 마진으로 겹치므로, 포커스된
 * 컨트롤의 링이 이웃에 가리지 않도록 `controlGroupCva` 가 포커스 시 `relative`+`z-10` 으로
 * 들어올린다.
 *
 * 런타임 확인 결과: `HeadlessButton` 은 실제 `<button>` 을 렌더하므로 키보드 Tab
 * 포커스 시 브라우저 native `:focus-visible` 가 RAC 의 `data-focus-visible` 와 함께 선다.
 * 따라서 CVA 의 `[&>*:focus-visible]` 선택자가 그대로 z-lift 를 건다 — 셀렉터를
 * `[data-focus-visible]` 로 바꿀 필요가 없음을 확인했다. 이 가드는 그 정합이 깨지지 않는지 고정한다.
 */
export const FocusZLift: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup role="toolbar" aria-label="z-lift">
			<Button label="하나" buttonStyle="outline" color="neutral" />
			<Button label="둘" buttonStyle="outline" color="neutral" />
		</ControlGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const first = canvas.getByRole("button", { name: "하나" });

		// 진짜 Tab 키다운으로 키보드 모달리티 재현 → 첫 버튼 포커스
		await userEvent.tab();
		await expect(first).toHaveFocus();

		// 키보드 포커스 시 RAC data-focus-visible 이 서고(HeadlessButton)…
		await expect(first).toHaveAttribute("data-focus-visible", "true");

		// …native :focus-visible 도 함께 서므로 controlGroupCva 의 [&>*:focus-visible] z-lift 가 걸린다.
		const style = getComputedStyle(first);
		await expect(style.position, "포커스된 컨트롤이 relative 로 들어올려지지 않음").toBe("relative");
		await expect(style.zIndex, "포커스된 컨트롤 z-index 가 10 으로 들어올려지지 않음").toBe("10");
	},
};

/**
 * **회귀 가드 — `<div {...rest}>`.** 임의 `data-*`/`role`/`aria-*` 이 컨테이너에 도달하는지 단언.
 * 그룹은 role 을 만들지 않으므로, 이름이 필요한 호출자는 이 경로로 `role="toolbar"` 를 준다 —
 * 배선이 끊기면 그룹 전체가 조용히 이름을 잃는다.
 */
export const RestToContainer: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ControlGroup data-testid="cg-root" data-foo="bar" role="toolbar" aria-label="툴바">
			<Button label="A" buttonStyle="outline" color="neutral" />
			<Button label="B" buttonStyle="outline" color="neutral" />
		</ControlGroup>
	),

	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('[data-testid="cg-root"]') as HTMLElement;

		await expect(root).not.toBeNull();

		// 컨테이너는 <div> 이고, 전달한 rest 속성이 그대로 도달한다
		await expect(root.tagName).toBe("DIV");
		await expect(root).toHaveAttribute("data-foo", "bar");
		await expect(root).toHaveAttribute("role", "toolbar");
		await expect(root).toHaveAttribute("aria-label", "툴바");
	},
};

/**
 * **회귀 가드. 묶음 안의 묶음.** 안쪽 묶음의 자식은 바깥에서 받은 자리도 지킨다. 바깥에서 끝이 아니면 안쪽의 마지막도 각진다.
 *
 * 자리를 변수로 물려주므로(`ui.css` 의 `ui.join`) 안쪽 묶음이 자기 자식의 변수를 새로 적을 때 바깥 것이 지워지기 쉽다.
 */
export const NestedGroups: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["horizontal", "vertical"] as const).map((orientation) => (
				<ControlGroup key={orientation} orientation={orientation} data-nested={orientation}>
					<ControlGroup orientation={orientation}>
						<Button label="가" />
						<Button label="나" />
					</ControlGroup>
					<ControlGroup orientation={orientation}>
						<Button label="다" />
						<Button label="라" />
					</ControlGroup>
				</ControlGroup>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const cornersOf = (orientation: string) =>
			[...canvasElement.querySelectorAll(`[data-nested="${orientation}"] button`)].map((button) => {
				const style = getComputedStyle(button);
				return [
					style.borderTopLeftRadius,
					style.borderTopRightRadius,
					style.borderBottomRightRadius,
					style.borderBottomLeftRadius,
				]
					.map((radius) => (Number.parseFloat(radius) > 0 ? "둥" : "각"))
					.join("");
			});
		await expect(cornersOf("horizontal")).toEqual(["둥각각둥", "각각각각", "각각각각", "각둥둥각"]);
		await expect(cornersOf("vertical")).toEqual(["둥둥각각", "각각각각", "각각각각", "각각둥둥"]);
	},
};
