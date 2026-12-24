import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Segment, SegmentedControl } from "../../../primitives/segmented-control/SegmentedControl.tsx";
import { Tooltip } from "../../../primitives/tooltip/Tooltip.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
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
	component: SegmentedControl,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["equalWidth", "orientation", "size", "isDisabled", "disabledMode"] },
	},
	argTypes: {
		equalWidth: { control: "boolean" },
		orientation: { control: "select", options: ["horizontal", "vertical"] },
		size: { control: "select", options: ["sm", "md"] },
		isDisabled: { control: "boolean" },
		disabledMode: { control: "select", options: ["native", "aria"] },
	},
} satisfies Meta<typeof SegmentedControl>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: { defaultValue: "list", "aria-label": "보기", children: null },
	render: (args) => (
		<SegmentedControl {...args}>
			<Segment value="list">목록</Segment>
			<Segment value="grid">격자</Segment>
			<Segment value="board">보드</Segment>
		</SegmentedControl>
	),
};

const onChange = fn();

/**
 * 회귀 가드 — RAC 실측: selectionMode="single" 인 ToggleButtonGroup 은
 * 그룹 role="radiogroup", 각 세그먼트 role="radio" + aria-checked 를 낸다
 * (aria-pressed 는 react-aria useToggleButtonGroupItem 이 삭제한다).
 * disallowEmptySelection 이라 선택된 세그먼트를 다시 눌러도 해제되지 않는다.
 */
export const SingleSelect: Story = {
	// SegmentedControlProps.children 이 필수라 StoryObj 가 args 를 요구한다 —
	// render 가 실제 children 은 고정 JSX 로 그리므로 이 값 자체는 쓰이지 않는다
	// (Breadcrumb.stories.tsx 패턴).
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="list" aria-label="보기" onChange={onChange}>
			<Segment value="list">목록</Segment>
			<Segment value="grid">격자</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const list = canvas.getByRole("radio", { name: "목록" });
		const grid = canvas.getByRole("radio", { name: "격자" });

		// 초기 선택: list
		await expect(list).toHaveAttribute("aria-checked", "true");
		await expect(grid).toHaveAttribute("aria-checked", "false");

		// 다른 세그먼트 선택 → onChange(value)
		onChange.mockClear();
		await userEvent.click(grid);
		await expect(onChange).toHaveBeenCalledWith("grid");
		await expect(grid).toHaveAttribute("aria-checked", "true");

		// disallowEmptySelection: 선택된 것 다시 눌러도 해제 안 됨(선택 유지)
		onChange.mockClear();
		await userEvent.click(canvas.getByRole("radio", { name: "격자" }));
		await expect(canvas.getByRole("radio", { name: "격자" })).toHaveAttribute("aria-checked", "true");
	},
};

/**
 * 항목 단위 `disabledMode` 의 DOM 계약 — **같은 그룹 안에** 네이티브 비활성 · aria 비활성 ·
 * 활성 세 세그먼트를 두고 정반대 값을 단언한다.
 *
 * 그룹 계약(role)이 세 세그먼트에 **똑같이** 남는지 함께 본다: `role="radio"` 와
 * `aria-checked` 는 이제 `Segment` 가 직접 방출하므로(옛 RAC `useToggleButtonGroupItem`
 * 자리), 비활성 표현을 바꾼다고 그 둘이 사라지면 안 된다.
 */
export const AriaDisabledSegmentDom: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="live" aria-label="항목 비활성">
			<Segment value="live">활성</Segment>
			<Segment value="native" isDisabled>
				네이티브
			</Segment>
			<Segment value="aria" isDisabled disabledMode="aria">
				에이리어
			</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const live = canvas.getByRole("radio", { name: "활성" });
		const native = canvas.getByRole("radio", { name: "네이티브" });
		const aria = canvas.getByRole("radio", { name: "에이리어" });

		// 그룹 계약은 셋 다 동일하다 — 비활성 표현이 role/checked 를 건드리지 않는다
		for (const el of [live, native, aria]) {
			await expect(el).toHaveAttribute("role", "radio");
			await expect(el).not.toHaveAttribute("aria-pressed");
		}
		await expect(live).toHaveAttribute("aria-checked", "true");
		await expect(native).toHaveAttribute("aria-checked", "false");
		await expect(aria).toHaveAttribute("aria-checked", "false");
		await expect(live).toHaveAttribute("data-selected", "true");
		await expect(aria).not.toHaveAttribute("data-selected");

		// 참조(네이티브) — 오늘의 계약
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-disabled");
		await expect(native).not.toHaveAttribute("tabindex");
		await expect(native).toHaveAttribute("data-disabled", "true");

		// aria 모드 — 포커스를 받으면서 비활성 의미를 갖는다
		await expect(aria).not.toBeDisabled();
		await expect(aria).toHaveAttribute("aria-disabled", "true");
		await expect(aria).toHaveAttribute("tabindex", "0");
		await expect(aria).toHaveAttribute("data-disabled", "true");

		// 활성 세그먼트에는 어느 쪽도 붙지 않는다
		await expect(live).not.toBeDisabled();
		await expect(live).not.toHaveAttribute("aria-disabled");
		await expect(live).not.toHaveAttribute("data-disabled");

		// 시각은 두 모드가 같고, 활성과는 다르다
		const colors = [aria, native, live].map((el) => getComputedStyle(el).color);
		await expect(colors.slice(0, 2)).toEqual([uiColor("disabled-fg"), uiColor("disabled-fg")]);
		await expect(colors[2]).not.toBe(colors[0]);
	},
};

const segmentChange = fn();

/** 방향키 순회 가드에서 "지금 어느 세그먼트에 포커스가 있나"를 읽는다. */
const focusedSegmentText = () => document.activeElement?.textContent;

/**
 * **핵심 가드** — `aria-disabled` 세그먼트는 **눌러도 선택이 옮겨오지 않아야 한다.**
 *
 * 속성 단언으로는 증명되지 않는다: RAC 에 `isDisabled={false}` 로 거짓말하는 구현은
 * `aria-disabled="true"` 를 그대로 달고도 클릭 한 번에 `onChange` 가 불리고
 * `aria-checked` 가 뒤집힌다(실측). 그래서 **실제 이벤트 세 경로**(클릭·Enter·Space)를
 * 다 눌러 보고, 선택이 원래 세그먼트에 남아 있는지까지 본다.
 *
 * 같은 스파이를 쓰는 **활성 세그먼트**가 참조다 — 그쪽이 실제로 선택을 옮겨야
 * 측정 수단이 살아 있다는 뜻이다.
 */
export const AriaDisabledBlocksSelection: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="a" aria-label="선택 차단" onChange={segmentChange}>
			<Segment value="a">가</Segment>
			<Segment value="b" isDisabled disabledMode="aria">
				나
			</Segment>
			<Segment value="c">다</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const blocked = canvas.getByRole("radio", { name: "나" });
		segmentChange.mockClear();

		await userEvent.click(blocked);
		blocked.focus();
		await expect(blocked, "aria 비활성 세그먼트에 포커스가 가지 않습니다.").toHaveFocus();
		await userEvent.keyboard("{Enter}");
		await userEvent.keyboard(" ");

		await expect(segmentChange, "비활성 세그먼트에서 onChange 가 불렸습니다.").not.toHaveBeenCalled();
		await expect(blocked, "비활성 세그먼트가 선택됐습니다.").toHaveAttribute("aria-checked", "false");
		await expect(canvas.getByRole("radio", { name: "가" }), "선택이 원래 세그먼트에서 사라졌습니다.").toHaveAttribute(
			"aria-checked",
			"true",
		);

		// 참조 — 같은 클릭이 활성 세그먼트에서는 선택을 옮긴다(측정 수단이 살아 있다)
		await userEvent.click(canvas.getByRole("radio", { name: "다" }));
		await expect(segmentChange).toHaveBeenCalledWith("c");
		await expect(canvas.getByRole("radio", { name: "다" })).toHaveAttribute("aria-checked", "true");
	},
};

/**
 * **그룹 고유의 위험** — `aria-disabled` 세그먼트는 포커스를 받으므로 **방향키 순회에 낀다.**
 * 네이티브 비활성은 건너뛴다. 두 그룹을 나란히 두고 그 갈림을 실측한다.
 *
 * 왜 끼는 것이 맞는가: ARIA APG "Focusability of disabled controls" 는 합성 위젯(툴바 버튼·
 * 리스트박스 옵션·메뉴 항목·탭·트리 항목)에서 비활성 요소가 발견 가능해야 하면
 * `aria-disabled="true"` 로 **포커스를 유지**하라고 권한다 — "스크린리더 사용자는 포커스
 * 이동이 주된 발견 수단이라 포커스 못 받는 비활성 요소를 발견할 가능성이 훨씬 낮다"가 근거다.
 * 우리가 그 자리에 툴팁으로 이유를 붙이려는 것과 정확히 같은 목적이다.
 *
 * 메커니즘: RAC 의 포커스 워커가 `button:not([disabled])` 로 고른다
 * (`react-aria` 3.50.0 `dist/private/utils/isFocusable.mjs:20`) → 네이티브만 빠진다.
 *
 * **반대 결함을 함께 막는다** — 방향키가 선택을 **옮기지 않아야** 한다. RAC
 * `ToggleButtonGroup` 의 방향키는 `useToolbar` 가 포커스만 옮기는 것이고
 * (`useToolbar.mjs:36-59` — `focusManager.focusNext/Previous` 뿐), 선택은 press 에만 실린다.
 * 그래서 비활성 세그먼트에 포커스가 서도 선택이 바뀌지 않는다. 그 두 문장을 함께 단언하지
 * 않으면 "순회에는 끼는데 지나가다 선택돼 버리는" 결함이 통과한다.
 *
 * **측정 조건 주의** — 이 스토리는 그룹 안에서 클릭/포커스를 **먼저 하지 않는다.**
 * `useToolbar` 는 그룹을 떠날 때 마지막 포커스를 기억했다가 되돌아올 때 복원하므로
 * (`useToolbar.mjs:62-73`), 앞서 다른 세그먼트를 만졌으면 `focus()` 가 엉뚱한 곳으로 튄다
 * (첫 측정에서 실제로 이 함정에 걸려 순회 시작점이 달라졌다).
 */
export const AriaDisabledArrowTraversal: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-8">
			<SegmentedControl defaultValue="n-a" aria-label="네이티브 순회">
				<Segment value="n-a">N가</Segment>
				<Segment value="n-b" isDisabled>
					N나
				</Segment>
				<Segment value="n-c">N다</Segment>
			</SegmentedControl>
			<SegmentedControl defaultValue="a-a" aria-label="에이리어 순회">
				<Segment value="a-a">A가</Segment>
				<Segment value="a-b" isDisabled disabledMode="aria">
					A나
				</Segment>
				<Segment value="a-c">A다</Segment>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const seg = (name: string) => canvas.getByRole("radio", { name });

		// 참조 — 네이티브 비활성은 방향키 순회에서 빠진다
		seg("N가").focus();
		await expect(focusedSegmentText()).toBe("N가");
		await userEvent.keyboard("{ArrowRight}");
		await expect(focusedSegmentText(), "네이티브 비활성 세그먼트가 순회에 끼었습니다.").toBe("N다");

		// aria 비활성은 순회에 낀다(APG 권고)
		seg("A가").focus();
		await expect(focusedSegmentText()).toBe("A가");
		await userEvent.keyboard("{ArrowRight}");
		await expect(focusedSegmentText(), "aria 비활성 세그먼트가 순회에서 빠졌습니다.").toBe("A나");
		await userEvent.keyboard("{ArrowRight}");
		await expect(focusedSegmentText()).toBe("A다");

		// 반대 결함 방지 — 순회 세 칸을 지나는 동안 선택은 한 번도 옮겨가지 않았다
		await expect(seg("A가"), "방향키가 선택을 옮겼습니다.").toHaveAttribute("aria-checked", "true");
		await expect(seg("A나")).toHaveAttribute("aria-checked", "false");
		await expect(seg("A다")).toHaveAttribute("aria-checked", "false");
	},
};

/**
 * 그룹 단위 `disabledMode` — 그룹의 값이 각 세그먼트의 **기본값**이 되고,
 * 세그먼트가 자기 값을 주면 그쪽이 이긴다(우선순위가 우리 코드다).
 *
 * 그룹 `<div>` 자신의 `aria-disabled`/`data-disabled` 는 RAC 가 `isDisabled` 에서 그대로
 * 내며 이 prop 과 무관하다 — 그것도 함께 못박아 "그룹 aria 만 보고 다 됐다"고 오독하지
 * 않게 한다. 그리고 그룹 비활성일 때 **눌러도 선택이 안 옮겨간다**를 실제 클릭으로 잰다.
 */
export const GroupDisabledModePropagates: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-8">
			<SegmentedControl defaultValue="a" isDisabled disabledMode="aria" aria-label="그룹 aria" onChange={onChange}>
				<Segment value="a">상속가</Segment>
				<Segment value="b">상속나</Segment>
				<Segment value="c" disabledMode="native">
					덮어쓰기
				</Segment>
			</SegmentedControl>
			<SegmentedControl defaultValue="a" isDisabled aria-label="그룹 네이티브">
				<Segment value="a">기본가</Segment>
				<Segment value="b">기본나</Segment>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const groups = canvas.getAllByRole("radiogroup");
		const seg = (name: string) => canvas.getByRole("radio", { name });

		// 그룹 <div> 는 두 모드 모두 동일하다 — RAC 가 isDisabled 에서 그대로 낸다
		for (const g of groups) {
			await expect(g).toHaveAttribute("aria-disabled", "true");
			await expect(g).toHaveAttribute("data-disabled", "true");
		}

		// 그룹의 aria 모드가 세그먼트로 상속된다
		for (const name of ["상속가", "상속나"]) {
			await expect(seg(name)).toHaveAttribute("aria-disabled", "true");
			await expect(seg(name)).not.toBeDisabled();
			await expect(seg(name)).toHaveAttribute("tabindex", "0");
			await expect(seg(name)).toHaveAttribute("data-disabled", "true");
		}

		// 세그먼트가 자기 값을 주면 그쪽이 이긴다
		await expect(seg("덮어쓰기"), "세그먼트의 disabledMode 가 그룹을 이기지 못했습니다.").toBeDisabled();
		await expect(seg("덮어쓰기")).not.toHaveAttribute("aria-disabled");

		// 참조 — disabledMode 를 안 준 그룹은 네이티브 그대로다
		await expect(seg("기본가")).toBeDisabled();
		await expect(seg("기본가")).not.toHaveAttribute("aria-disabled");

		// 그룹이 비활성이면 aria 모드라도 선택은 옮겨가지 않는다
		onChange.mockClear();
		await userEvent.click(seg("상속나"));
		await expect(onChange, "그룹 비활성인데 선택이 옮겨갔습니다.").not.toHaveBeenCalled();
		await expect(seg("상속가")).toHaveAttribute("aria-checked", "true");
		await expect(seg("상속나")).toHaveAttribute("aria-checked", "false");
	},
};

/**
 * 이 모드를 만든 이유 — 비활성 세그먼트에 `Tooltip` 으로 이유를 붙일 수 있다.
 * 네이티브 참조를 옆에 둔다(`useFocusable.mjs:56` 이 컨텍스트를 버려 아무것도 못 받는다).
 */
export const AriaDisabledSegmentTooltip: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="p-20">
			<SegmentedControl defaultValue="a" aria-label="툴팁">
				<Segment value="a">가능</Segment>
				<Tooltip content="권한이 없습니다" delay={0} closeDelay={0}>
					<Segment value="b" isDisabled disabledMode="aria">
						불가
					</Segment>
				</Tooltip>
				<Tooltip content="이건 안 붙는다" delay={0} closeDelay={0}>
					<Segment value="c" isDisabled>
						네이티브
					</Segment>
				</Tooltip>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("radio", { name: "불가" });

		// 래퍼 없이 세그먼트 자신이 트리거다 — 부모는 그룹 <div>(role=radiogroup)
		await expect(trigger.parentElement?.getAttribute("role")).toBe("radiogroup");

		await hoverTrigger(trigger);
		const tooltip = await screen.findByRole("tooltip");
		await expect(tooltip).toHaveTextContent("권한이 없습니다");
		await expect(trigger, "aria-describedby 가 세그먼트 자신에 붙지 않았습니다.").toHaveAttribute(
			"aria-describedby",
			tooltip.id,
		);
		await userEvent.unhover(trigger);
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());

		// 참조 — 네이티브 비활성 세그먼트는 여전히 아무것도 못 받는다
		const native = canvas.getByRole("radio", { name: "네이티브" });
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-describedby");
	},
};

/**
 * 회귀 가드 — equalWidth 시 세그먼트 폭이 라벨 길이와 무관하게 동일한지 확인한다.
 */
export const EqualWidth: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="a" equalWidth aria-label="등폭" className="w-96">
			<Segment value="a">짧</Segment>
			<Segment value="b">아주 긴 라벨</Segment>
			<Segment value="c">중간</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const w = (name: string) => canvas.getByRole("radio", { name }).getBoundingClientRect().width;
		// equalWidth: 세 세그먼트 폭이 (거의) 같다
		await expect(Math.abs(w("짧") - w("아주 긴 라벨"))).toBeLessThan(1.5);
		await expect(Math.abs(w("짧") - w("중간"))).toBeLessThan(1.5);
	},
};

/** 고른 칸은 목록·탭과 같은 모양이고, 바깥은 테두리 하나에 칸을 선으로 나눈다. */
export const SelectedEmphasis: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex items-start gap-4">
			<SegmentedControl defaultValue="a" aria-label="가로">
				<Segment value="a">전체</Segment>
				<Segment value="b">사진</Segment>
			</SegmentedControl>
			<SegmentedControl defaultValue="a" orientation="vertical" aria-label="세로">
				<Segment value="a">위</Segment>
				<Segment value="b">아래</Segment>
			</SegmentedControl>
			<SegmentedControl defaultValue="a" isDisabled aria-label="막힘">
				<Segment value="a">켜짐</Segment>
				<Segment value="b">꺼짐</Segment>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cell = (name: string) => canvas.getByRole("radio", { name });

		await expectSelectedLook(cell("전체"));
		await expectHoverOverlay(cell("사진"));

		const track = getComputedStyle(canvas.getByRole("radiogroup", { name: "가로" }));
		await expect([track.borderTopColor, track.backgroundColor]).toEqual([uiColor("control"), uiColor("card")]);

		const lines = (name: string) => {
			const { borderLeftWidth, borderTopWidth } = getComputedStyle(cell(name));
			return [borderLeftWidth, borderTopWidth];
		};
		await expect([lines("전체"), lines("사진")]).toEqual([
			["0px", "0px"],
			["1px", "0px"],
		]);
		await expect([lines("위"), lines("아래")]).toEqual([
			["0px", "0px"],
			["0px", "1px"],
		]);

		const off = getComputedStyle(cell("켜짐"));
		await expect([off.backgroundColor, off.color, off.opacity]).toEqual([
			uiColor("disabled-bg"),
			uiColor("disabled-fg"),
			"1",
		]);
	},
};

/** 고르면 굵어지지만 폭은 그대로다. 아니면 고를 때마다 옆 칸이 밀린다. */
export const SelectingKeepsWidth: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex w-[600px] flex-col">
			<SegmentedControl defaultValue="a" aria-label="폭">
				<Segment value="a">Monthly</Segment>
				<Segment value="b">Weekly report</Segment>
				<Segment value="c">Yearly {2026}</Segment>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const widths = () => canvas.getAllByRole("radio").map((el) => el.getBoundingClientRect().width);
		await expect(
			canvas.getByRole("radiogroup").getBoundingClientRect().width,
			"세로로 쌓는 자리에서 늘어나지 않는다",
		).toBeLessThan(400);
		const before = widths();
		await userEvent.click(canvas.getByRole("radio", { name: "Weekly report" }));
		await expect(getComputedStyle(canvas.getByRole("radio", { name: "Weekly report" })).fontWeight).toBe("600");
		await expect(widths()).toEqual(before);
		// 글자와 값이 섞이면 children 이 배열로 온다.
		await userEvent.click(canvas.getByRole("radio", { name: "Yearly 2026" }));
		await expect(widths()).toEqual(before);
	},
};

/** 바깥이 넘치는 것을 자르므로 링은 칸 안쪽에 그린다. 그룹은 탭 한 번에 들어간다. */
export const FocusVisibleRing: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="a" aria-label="보기">
			<Segment value="a">가</Segment>
			<Segment value="b">나</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const selected = within(canvasElement).getByRole("radio", { name: "가" });
		await expect(getComputedStyle(selected).outlineWidth).toBe("0px");
		await userEvent.tab();
		await expect(selected).toHaveFocus();
		const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(selected);
		await expect([outlineStyle, outlineWidth, outlineOffset, outlineColor]).toEqual([
			"solid",
			"2px",
			"-2px",
			uiColor("focus"),
		]);
	},
};

/** 바깥 높이가 단추와 같다. */
export const Densities: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<SegmentedControl defaultValue="a" aria-label="보통">
				<Segment value="a">보통</Segment>
				<Segment value="b">나</Segment>
			</SegmentedControl>
			<SegmentedControl defaultValue="a" size="sm" aria-label="작게">
				<Segment value="a">작게</Segment>
				<Segment value="b">나</Segment>
			</SegmentedControl>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (name: string) =>
			readDensities(canvasElement, (row) => {
				const track = row.getByRole("radiogroup", { name });
				const cell = getComputedStyle(row.getByRole("radio", { name }));
				return [boxOf(track).split("/")[0], boxOf(track).split("/")[3], cell.fontSize, cell.paddingLeft];
			});
		await expect(read("보통")).toEqual([
			["28px", "5px", "13px", "8px"],
			["36px", "6px", "14px", "12px"],
			["44px", "8px", "16px", "16px"],
		]);
		await expect(read("작게")).toEqual([
			["24px", "5px", "12px", "8px"],
			["32px", "6px", "12px", "12px"],
			["40px", "8px", "14px", "16px"],
		]);
	},
};

export const IconLabel: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="list" aria-label="아이콘 보기">
			<Segment value="list" icon={<StoryIcon name="list" />} label="목록" />
			<Segment value="grid" icon={<StoryIcon name="grid" />} label="격자" />
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 아이콘 전용 세그먼트 → label 이 접근명(aria-label)
		await expect(canvas.getByRole("radio", { name: "목록" })).toBeInTheDocument();
		await expect(canvas.getByRole("radio", { name: "격자" })).toBeInTheDocument();
	},
};

/**
 * 데모 + 가드 — 아이콘과 보이는 라벨을 **함께** 가진 세그먼트(기존엔 텍스트-only·아이콘-only 만).
 * children(보이는 텍스트)이 있으면 iconOnly=false 라 aria-label 을 얹지 않고, 데코레이티브 아이콘은
 * Icon 이 스스로 aria-hidden 을 달므로(접근명 오염 방지), 접근명은 **보이는 텍스트로** 잡혀야 한다.
 * 접근명을 실측 단언한다.
 */
export const IconWithVisibleLabel: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="list" aria-label="아이콘+라벨 보기">
			<Segment value="list" icon={<StoryIcon name="list" />}>
				목록
			</Segment>
			<Segment value="grid" icon={<StoryIcon name="grid" />}>
				격자
			</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접근명이 보이는 텍스트로 잡힌다("view_list 목록" 같은 아이콘 글리프 오염이 아님).
		const list = canvas.getByRole("radio", { name: "목록" });
		const grid = canvas.getByRole("radio", { name: "격자" });

		// 아이콘 전용 경로가 아님 — aria-label 을 얹지 않는다(접근명은 visible content 에서 파생).
		await expect(list).not.toHaveAttribute("aria-label");
		await expect(grid).not.toHaveAttribute("aria-label");

		// 보이는 텍스트가 실제로 렌더된다(아이콘-only 가 아니라 아이콘+텍스트).
		await expect(canvas.getByText("목록")).toBeInTheDocument();
		// 데코레이티브 아이콘도 함께 렌더되며 접근명에 합류하지 않는다(aria-hidden).
		const glyph = list.querySelector('[aria-hidden="true"]');
		await expect(glyph, "세그먼트에 데코레이티브 아이콘이 렌더되지 않음").not.toBeNull();
		await expect(glyph).toHaveAttribute("data-icon", "list");
	},
};

/**
 * 회귀 가드 — **`Segment` 를 그룹 밖에서 렌더하면 `throw` 한다.**
 *
 * 이 브랜치가 새로 만든 런타임 계약이다(`SegmentedControl.tsx` 의 `if (!groupState) throw`).
 * `value` 는 그룹의 선택 집합에서만 의미를 가지므로, 그룹이 없으면 `role="radio"` 를 달고도
 * 아무것도 선택하지 못하는 **무해해 보이는 껍데기**가 된다 — 조용한 no-op 대신 시끄럽게
 * 실패시킨다는 것이 그 계약이다.
 *
 * 가드가 없으면 그 계약은 조용히 사라진다: `throw` 를 `return null` 로 바꾸는 변이가 전체
 * 스위트를 **무증상 통과**했다(실측). 다음 사람이 "왜 여기서 throw 하지?" 하고 지워도
 * 아무 신호가 없고, 그때 돌아오는 것이 정확히 이 계약이 막으려던 껍데기다.
 *
 * **렌더 시점 throw 라 스토리 트리에 직접 넣을 수 없다** — 넣으면 스토리 자체가 렌더에
 * 실패한다. `renderToStaticMarkup` 으로 **분리 렌더**해 동기 throw 를 잡는다. 던지는 값이
 * 우리 메시지인지까지 확인해야 한다(엉뚱한 예외로 통과하는 것을 막는다).
 *
 * **(a) 측정 수단 검증**을 같은 스토리에 둔다 — 같은 `Segment` 가 그룹 **안**에서는 정상
 * 렌더된다. 이게 없으면 `Segment` 가 무조건 throw 하는 구현도 (b) 만으로는 통과한다.
 */
export const SegmentRequiresGroup: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<SegmentedControl defaultValue="in" aria-label="그룹 계약">
			<Segment value="in">안</Segment>
			<Segment value="other">다른</Segment>
		</SegmentedControl>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// (a) 그룹 안에서는 정상이다 — 측정 수단이 살아 있다.
		await expect(canvas.getByRole("radio", { name: "안" })).toHaveAttribute("aria-checked", "true");
		await expect(canvas.getByRole("radio", { name: "다른" })).toHaveAttribute("aria-checked", "false");

		// (b) 그룹 밖에서는 조용한 no-op 이 아니라 throw 다.
		await expect(
			() => renderToStaticMarkup(<Segment value="lonely">외톨이</Segment>),
			"<Segment> 가 그룹 밖에서 조용히 렌더됐습니다(계약은 throw 입니다).",
		).toThrow(/SegmentedControl/);
	},
};

const surfaceChange = fn();

/**
 * 회귀 가드 — **비-DOM prop 이 하나도 DOM 으로 새지 않는다.**
 *
 * 이 트랙에서 `Segment` 의 원시가 RAC `ToggleButton` → `HeadlessButton` 으로 바뀌었다.
 * prop 이 DOM 에 닿는 경로(`HeadlessButton` 의 `omitReactAriaOwnedProps` → `{...rest}`)가
 * 통째로 갈렸는데 그 경로를 재는 가드가 토글류에 하나도 없었다. 현재 실제 누출은 0건이지만
 * **잠겨 있지는 않았다.**
 *
 * 두 팔로 잰다 — 값 형태에 따라 증상이 갈리기 때문이다(`test-utils/consoleErrors.ts` 실측 표).
 * - **(b) 속성 allowlist**: `size`·`color`·`value` 같은 **소문자 문자열** prop 이 새면 속성만
 *   생기고 경고는 안 난다. 그래서 `getAttributeNames()` 를 기대 집합과 **통째로 대조**한다.
 *   기존 `AriaDisabledSegmentDom` 의 `not.toHaveAttribute(…)` 는 전부 denylist 라 목록에 없는
 *   이름이 새면 그대로 통과한다.
 * - **(c) console 경고 0**: `isDisabled`·`onChange` 처럼 camelCase·불리언·핸들러 갈래는
 *   반대로 속성이 안 생기고 경고만 난다.
 *
 * 그룹 `<div>` 도 함께 잰다 — `size`·`color`·`equalWidth`·`disabledMode` 는 우리가 Context 와
 * cva 로만 쓰는 값이라 DOM 에 닿으면 안 된다. 그 목록에는 **RAC 가 붙이는 속성**이 섞여
 * 있으므로(`data-rac` 등), RAC 를 올렸을 때 여기가 FAIL 하면 그건 우리 누출이 아니라 RAC 의
 * DOM 산출이 바뀌었다는 신호다.
 *
 * 세그먼트·그룹의 **공개 prop 표면 전체**를 밟는다 — 계약에 편입하는 것만으로는 그물에
 * 들어오지 않고, 그 계약을 **밟는 스토리**가 있어야 한다.
 *
 * 참고: 아래 둘째 그룹은 `value`(controlled)를 쓰지만 **선택 동작은 단언하지 않는다** — prop 을
 * DOM 누출 관점에서 밟기만 한다. controlled(`value`) 경로의 *동작* 을 재는 가드는 이 저장소에
 * 아직 없고(스토리가 전부 `defaultValue`), 이건 이 브랜치 이전부터의 공백이라 별건이다.
 * `ToggleButton/AriaDisabledBlocksToggle` 의 주석에 적은 것과 같은 부류다.
 *
 * 이 스토리를 파일 **맨 끝**에 둔다. 모듈 스코프 sink 는 파일 전체를 모으지만, 단언이 도는
 * 시점 이후에 실행되는 스토리의 누출은 못 본다.
 */
export const DomPropSurface: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-4">
			<SegmentedControl
				className="probe-group"
				defaultValue="selected"
				size="sm"
				equalWidth
				orientation="horizontal"
				aria-label="속성 표면"
				onChange={surfaceChange}
			>
				<Segment className="probe-plain" value="plain">
					보통
				</Segment>
				<Segment className="probe-selected" value="selected" icon={<StoryIcon name="star" />}>
					선택
				</Segment>
				<Segment className="probe-icon" value="icon" icon={<StoryIcon name="italic" />} label="아이콘" />
				<Segment className="probe-native" value="native" isDisabled>
					네이티브
				</Segment>
				<Segment className="probe-aria" value="aria" isDisabled disabledMode="aria">
					에이리어
				</Segment>
			</SegmentedControl>
			<SegmentedControl
				className="probe-group-disabled"
				value="only"
				orientation="vertical"
				isDisabled
				disabledMode="aria"
				aria-label="그룹 비활성 표면"
			>
				<Segment className="probe-group-aria" value="only">
					상속
				</Segment>
			</SegmentedControl>
		</div>
	),
	play: async ({ canvasElement }) => {
		// 이 스토리는 조작하지 않지만 포인터 위치·포커스에 따라 붙을 수 있는 상태 속성.
		const STATE_ATTRS = ["data-hovered", "data-focused", "data-focus-visible", "data-pressed"];
		// 모든 세그먼트의 공통 산출. `type` 은 `useButton`(elementType="button")이,
		// `data-react-aria-pressable` 은 `usePress` 가 낸다. `tabindex` 는 활성 세그먼트에도
		// 붙고 네이티브 비활성에서만 빠진다 — 모드별 유무는 `AriaDisabledSegmentDom` 이 잠근다.
		const SEGMENT_ATTRS = [
			"class",
			"type",
			"tabindex",
			"role",
			"aria-checked",
			"data-rac",
			"data-react-aria-pressable",
			...STATE_ATTRS,
		];

		const probe = (name: string) => canvasElement.querySelector(`.probe-${name}`) as HTMLElement;

		for (const [name, extraAttrs] of [
			["plain", []],
			["selected", ["data-selected"]],
			["icon", ["aria-label"]],
			["native", ["disabled", "data-disabled"]],
			["aria", ["aria-disabled", "data-disabled"]],
			["group-aria", ["aria-disabled", "data-disabled", "data-selected"]],
		] as const) {
			const el = probe(name);

			// (a) 도달했는가 — className 이 DOM 에 닿았고 그룹 계약이 살아 있다.
			await expect(el, `probe-${name} 이 렌더되지 않았습니다.`).not.toBeNull();
			await expect(el.tagName).toBe("BUTTON");
			await expect(el, `probe-${name} 에 role=radio 가 없습니다.`).toHaveAttribute("role", "radio");

			// (b) 속성 allowlist — 목록 밖 이름이 하나라도 붙으면 FAIL.
			const allowed = [...SEGMENT_ATTRS, ...extraAttrs];
			const unexpected = el.getAttributeNames().filter((attr) => !allowed.includes(attr));
			await expect(unexpected, `probe-${name} 에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);
		}

		// (a) 계속 — 아이콘 전용은 label 이 aria-label 로 닿는다.
		await expect(probe("icon")).toHaveAttribute("aria-label", "아이콘");

		// (b) 그룹 <div> — 우리 스타일 prop 이 하나도 안 샌다.
		const GROUP_ATTRS = ["class", "role", "aria-label", "aria-orientation", "data-rac", "data-orientation"];
		for (const [name, extraAttrs] of [
			["group", []],
			["group-disabled", ["aria-disabled", "data-disabled"]],
		] as const) {
			const group = probe(name);
			await expect(group, `probe-${name} 이 렌더되지 않았습니다.`).not.toBeNull();
			await expect(group.tagName).toBe("DIV");
			const allowed = [...GROUP_ATTRS, ...extraAttrs];
			const unexpected = group.getAttributeNames().filter((attr) => !allowed.includes(attr));
			await expect(unexpected, `probe-${name} 에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);
		}

		// (c) 경고 0.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `SegmentedControl 이 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};

const picked = fn<(value: unknown) => void>();
const MixedValues = () => {
	const [value, setValue] = useState<string | null>("왼쪽");
	return (
		<>
			<SegmentedControl
				aria-label="맞춤"
				value={value}
				onChange={(next) => {
					picked(next);
					setValue(next as string);
				}}
			>
				<Segment value="왼쪽">왼쪽</Segment>
				<Segment value="오른쪽">오른쪽</Segment>
			</SegmentedControl>
			<button type="button" onClick={() => setValue(null)}>
				여럿 고르기
			</button>
		</>
	);
};

/** `value` 에 `null` 을 주면 고른 것이 없다. 고르다가 비울 수도 있고, 비운 뒤에 고를 수도 있다. */
export const NothingSelected: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => <MixedValues />,
	play: async ({ canvas }) => {
		picked.mockClear();
		const checked = () => canvas.getAllByRole("radio").filter((each) => each.getAttribute("aria-checked") === "true");
		await expect(checked()).toHaveLength(1);
		await userEvent.click(canvas.getByRole("button", { name: "여럿 고르기" }));
		await expect(checked()).toHaveLength(0);
		await expect(picked).not.toHaveBeenCalled();
		await userEvent.click(canvas.getByRole("radio", { name: "왼쪽" }));
		await expect(picked.mock.calls).toEqual([["왼쪽"]]);
		await expect(checked()).toHaveLength(1);
	},
};
