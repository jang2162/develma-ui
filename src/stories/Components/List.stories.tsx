import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Card, CardBody } from "../../primitives/card/Card.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { HOVER_ITEM } from "../../primitives/selected.styles.ts";
import { UIProvider } from "../../UIProvider.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { expectSelectedLook } from "../test-utils/selectedLook.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { uiColor } from "../test-utils/uiColor.ts";

const meta: Meta<typeof List> = {
	component: List,

	tags: ["autodocs"],

	// autodocs 는 모든 prop 에 컨트롤을 자동 생성한다(ReactNode·className 까지).
	// 조작 가능한 축만 화이트리스트로 노출한다.
	parameters: {
		controls: { include: ["size", "divider", "wrap", "flush"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		divider: { control: "boolean" },
		wrap: { control: "boolean" },
		flush: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof List>;

/** `<li>` → 행 컨트롤(`<a>`/`<button>`/`<div>`) → 텍스트 블록. 슬롯 래퍼 개수를 셀 때 쓴다. */
const rowControlOf = (li: HTMLElement) => li.firstElementChild as HTMLElement;
const textBlockOf = (li: HTMLElement) => rowControlOf(li).firstElementChild as HTMLElement;

/** args 로 구동되는 유일한 스토리 — 컨트롤 패널에서 축을 직접 만져 볼 수 있다. */
export const Playground: Story = {
	args: {
		"aria-label": "알림",
		size: "md",
		divider: true,
	},

	render: (args) => (
		<List {...args}>
			<ListItem
				icon={<StoryIcon name="mail" />}
				title="배포가 완료되었습니다"
				action={<IconButton icon={<StoryIcon name="close" />} label="삭제" size="sm" color="neutral" />}
			>
				2분 전 · main
			</ListItem>
			<ListItem icon={<StoryIcon name="bug" />} title="테스트 3건이 실패했습니다">
				10분 전 · feat/list
			</ListItem>
			<ListItem icon={<StoryIcon name="user" />} title="새 팀원이 합류했습니다" />
		</List>
	),
};

/**
 * 회귀 가드 — 목록 시맨틱.
 *
 * `<ul role="list">` + 자식이 전부 `<li>` 인지, **정적 행은 탭 스톱이 아닌지**를 실측한다.
 * 후자가 이 컴포넌트를 RAC `GridList`(루트가 탭 스톱인 grid) 대신 고른 근거다 —
 * 읽기 전용 목록이 키보드 순서를 먹으면 안 된다.
 */
export const Semantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<List aria-label="정적 목록">
				<ListItem title="항목 A" />
				<ListItem title="항목 B" />
			</List>
			<button type="button" data-testid="after">
				뒤
			</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const list = canvas.getByRole("list", { name: "정적 목록" });
		await expect(list.tagName).toBe("UL");

		// 명시 `role="list"` 는 `list-style: none` 이 목록 시맨틱을 떨구는 WebKit 대응이다.
		// **이 브라우저(Chromium)에서는 role 조회로 그 유무를 구분할 수 없다** — 변이로 실증했다
		// (`role="list"` 를 지워도 전 스토리가 통과했다: role 조회는 암묵 role 로도 성립한다).
		// 그래서 결정 자체를 속성으로 못박는다.
		await expect(list).toHaveAttribute("role", "list");

		// 자식은 전부 <li> 여야 한다 — <ul> 의 콘텐츠 모델은 <li> 만 허용한다.
		const children = [...list.children];
		await expect(children).toHaveLength(2);
		for (const child of children) {
			await expect(child.tagName).toBe("LI");
		}
		await expect(canvas.getAllByRole("listitem")).toHaveLength(2);

		// 정적 행은 탭 스톱이 아니다 — 앞 버튼에서 Tab 한 번이면 뒤 버튼에 닿는다.
		canvas.getByTestId("before").focus();
		await userEvent.tab();
		await expect(document.activeElement).toBe(canvas.getByTestId("after"));
	},
};

/** 크기 3단계. 한 줄은 정해진 높이, 두 줄이면 늘어난다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<List aria-label="보통">
				<ListItem title="한 줄" />
				<ListItem title="두 줄">설명</ListItem>
			</List>
			<List aria-label="작게" size="sm">
				<ListItem title="작은 줄" />
			</List>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const rowBox = (row: ReturnType<typeof within>, name: string) =>
			boxOf(row.getByText(name).closest("[data-list-row]") as HTMLElement);
		await expect(readDensities(canvasElement, (row) => [rowBox(row, "한 줄"), rowBox(row, "작은 줄")])).toEqual([
			["28px/13px/8px/3px", "24px/13px/8px/3px"],
			["36px/14px/12px/4px", "32px/14px/12px/4px"],
			["44px/16px/16px/6px", "40px/16px/16px/6px"],
		]);
		const [compact] = readDensities(canvasElement, (row) => {
			const title = row.getByText("두 줄");
			const description = getComputedStyle(row.getByText("설명"));
			return [title.closest("[data-list-row]")!.getBoundingClientRect().height, description.fontSize];
		});
		await expect(compact).toEqual([45.5, "12px"]);
	},
};

/** 링크·액션 항목 데모 — 클릭 소유를 문자열 로그로 드러낸다. */
const LinkAndActionDemo = () => {
	const [log, setLog] = useState("");

	return (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<List aria-label="링크와 액션">
				<ListItem
					title="링크 항목"
					href="/docs/spec"
					action={<IconButton icon={<StoryIcon name="close" />} label="링크 액션" size="sm" color="neutral" />}
				/>
				<ListItem
					title="버튼 항목"
					onClick={() => setLog((prev) => `${prev}row:`)}
					action={
						<IconButton
							icon={<StoryIcon name="archive" />}
							label="버튼 액션"
							size="sm"
							color="neutral"
							onClick={() => setLog((prev) => `${prev}action:`)}
						/>
					}
				/>
				<ListItem title="비활성 링크" href="/docs/none" isDisabled />
				<ListItem title="비활성 버튼" onClick={() => setLog((prev) => `${prev}disabled:`)} isDisabled />
			</List>
			<button type="button" data-testid="after">
				뒤
			</button>
			<output data-testid="log">{log}</output>
		</div>
	);
};

/**
 * 회귀 가드 — 링크/액션 항목 + 후행 슬롯의 독립성.
 *
 * 세 가지를 한 번에 잠근다.
 * 1. `href` 는 **진짜 `<a href>`** 를 낸다 — RAC `GridList` 의 `href` 는 `data-href` 를
 *    단 `<div role="row">` 라(실측) 스크린리더에 link 로 안 들리고 새 탭·가운데클릭이
 *    없다. 그 차이가 이 컴포넌트를 RAC 로 안 지은 이유 중 하나다.
 * 2. 후행 액션은 행 컨트롤의 **형제**다 — 자식이면 인터랙티브 중첩(HTML 무효)이고
 *    클릭이 서로 먹는다. 포함관계와 클릭 소유를 둘 다 잰다.
 * 3. 비활성 갈래는 **탭 순서에서 빠진다**(`<a>` 는 href 제거, `<button>` 은 disabled).
 */
export const LinkAndAction: Story = {
	parameters: { controls: { disable: true } },

	render: () => <LinkAndActionDemo />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const rowOf = (name: string) => canvas.getByText(name).closest("[data-list-row]") as HTMLElement;

		// 1) href → 진짜 앵커
		const link = rowOf("링크 항목");
		await expect(link.tagName).toBe("A");
		await expect(link).toHaveAttribute("href", "/docs/spec");

		// 2) 후행 액션은 앵커의 자손이 아니다
		const linkAction = canvas.getByRole("button", { name: "링크 액션" });
		await expect(link.contains(linkAction)).toBe(false);

		// onClick → 진짜 버튼
		const button = rowOf("버튼 항목");
		await expect(button.tagName).toBe("BUTTON");
		await expect(button).toHaveAttribute("type", "button");

		// 클릭 소유 — 액션을 눌러도 행 핸들러는 안 불린다
		await userEvent.click(canvas.getByRole("button", { name: "버튼 액션" }));
		await expect(canvas.getByTestId("log")).toHaveTextContent("action:");
		await userEvent.click(button);
		await expect(canvas.getByTestId("log")).toHaveTextContent("action:row:");

		// 3) 비활성 갈래
		const disabledLink = rowOf("비활성 링크");
		await expect(disabledLink.tagName).toBe("A");
		await expect(disabledLink.hasAttribute("href")).toBe(false);
		await expect(disabledLink).toHaveAttribute("aria-disabled", "true");

		const disabledButton = rowOf("비활성 버튼");
		await expect(disabledButton).toBeDisabled();

		// 탭 순서 — 인터랙티브 행과 그 액션만, DOM 순서대로. 비활성 둘은 건너뛴다.
		canvas.getByTestId("before").focus();
		for (const expectedEl of [link, linkAction, button, canvas.getByRole("button", { name: "버튼 액션" })]) {
			await userEvent.tab();
			await expect(document.activeElement).toBe(expectedEl);
		}
		await userEvent.tab();
		await expect(document.activeElement).toBe(canvas.getByTestId("after"));
	},
};

/**
 * 회귀 가드 — 구분선.
 *
 * `rows` 는 **항목 사이**에만 선을 긋는다(첫 항목은 제외). 그 전제까지 절대값으로
 * 잠근다 — 색은 독립 참조 스와치와 대조한다.
 */
export const Dividers: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{/* 독립 참조 스와치 — 기대 토큰을 컴포넌트 코드를 보지 않고 따로 적는다 */}
			<div data-testid="ref-divider" className="border-b" style={{ borderColor: "var(--ui-border)" }} />
			<List aria-label="구분선 있음" divider>
				<ListItem title="첫 항목" />
				<ListItem title="둘째 항목" />
				<ListItem title="셋째 항목" />
			</List>
			<List aria-label="구분선 없음">
				<ListItem title="구분선 없는 첫 항목" />
				<ListItem title="구분선 없는 둘째 항목" />
			</List>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const refDivider = getComputedStyle(canvas.getByTestId("ref-divider"));

		// 참조 접지 — 선이 없으면 참조 자체가 무의미하다
		await expect(refDivider.borderBottomWidth).toBe("1px");

		// `rows` 는 마지막이 아닌 자식에 **아래쪽** 테두리를 준다
		// (v3 의 border-top 이 아니다 — 실측). 바깥 가장자리에 선이 없는 것이 계약이고,
		// 그 계약을 첫 항목 위/마지막 항목 아래로 못박는다.
		const withDivider = [...canvas.getByRole("list", { name: "구분선 있음" }).children] as HTMLElement[];
		await expect(withDivider).toHaveLength(3);
		await expect(getComputedStyle(withDivider[0]!).borderTopWidth, "목록 위쪽 바깥 선 없음").toBe("0px");
		await expect(getComputedStyle(withDivider[2]!).borderBottomWidth, "목록 아래쪽 바깥 선 없음").toBe("0px");

		for (const item of withDivider.slice(0, -1)) {
			const style = getComputedStyle(item);
			await expect(style.borderBottomWidth, "항목 사이 선 두께").toBe(refDivider.borderBottomWidth);
			await expect(style.borderBottomColor, "항목 사이 선 색").toBe(refDivider.borderBottomColor);
		}

		const withoutDivider = [...canvas.getByRole("list", { name: "구분선 없음" }).children] as HTMLElement[];
		for (const item of withoutDivider) {
			const style = getComputedStyle(item);
			await expect(style.borderBottomWidth, "divider 없으면 선도 없다").toBe("0px");
			await expect(style.borderTopWidth, "divider 없으면 선도 없다").toBe("0px");
		}
	},
};

/**
 * 회귀 가드 — 빈 상태 슬롯(`EmptyState` 재사용).
 *
 * 빈 상태를 위한 컴포넌트를 새로 만들지 않는다 — 호출자가 기존 `EmptyState` 를 넣는다.
 * `List` 는 **언제나 `<ul>`** 을 렌더하므로 빈 상태 노드는 `<li>` 하나에 담긴다(`<ul>` 의
 * 콘텐츠 모델은 `<li>` 만 허용한다 — `<div>` 를 직접 넣으면 HTML 무효다).
 *
 * `emptyState` 가 `false`/`null` 이면 아무것도 렌더하지 않는다 — 호출자는
 * `emptyState={canSeeHint && <EmptyState … />}` 로 쓴다(`EmptyState` 의 유령 간격 교훈).
 */
export const EmptyStateSlot: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<List aria-label="빈 목록" emptyState={<EmptyState title="알림이 없습니다" />}>
				{[]}
			</List>
			<List aria-label="항목 있는 목록" emptyState={<EmptyState title="여기 있으면 안 된다" />}>
				<ListItem title="실제 항목" />
			</List>
			<List aria-label="빈 상태 없는 빈 목록" emptyState={false}>
				{null}
			</List>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const emptyList = canvas.getByRole("list", { name: "빈 목록" });
		const emptyChildren = [...emptyList.children] as HTMLElement[];
		await expect(emptyChildren).toHaveLength(1);
		await expect(emptyChildren[0]!.tagName, "<ul> 의 자식은 <li> 만 가능하다").toBe("LI");
		await expect(within(emptyList).getByText("알림이 없습니다")).toBeInTheDocument();

		// 빈 상태 <li> 에는 행 크롬이 없다 — 행 패딩이 빈 상태 자체의 여백과 겹치면 안 된다
		await expect(emptyList.querySelectorAll("[data-list-row]")).toHaveLength(0);
		await expect(getComputedStyle(emptyChildren[0]!).paddingLeft).toBe("0px");

		// 항목이 있으면 빈 상태는 렌더되지 않는다
		const filled = canvas.getByRole("list", { name: "항목 있는 목록" });
		await expect(within(filled).queryByText("여기 있으면 안 된다")).toBeNull();
		await expect([...filled.children]).toHaveLength(1);

		// falsy 슬롯은 "주지 않은 것" 과 같다 — 빈 <li> 가 남으면 안 된다
		await expect([...canvas.getByRole("list", { name: "빈 상태 없는 빈 목록" }).children]).toHaveLength(0);
	},
};

/**
 * 회귀 가드 — `ListItem` 의 조건부 슬롯이 **유령 간격**을 남기지 않는다.
 *
 * 호출자는 `icon={권한 && <Icon/>}` · `action={canEdit ? <Button/> : null}` 처럼 쓴다. 그때
 * 넘어오는 `false`/`null` 은 "주지 않은 것" 과 같아야 하는데, `!== undefined` 로만 판정하면
 * **빈 래퍼가 렌더되고** 행 `gap`(선행 슬롯)·`mt`(설명)만큼 아무것도 없는 자리에 간격이 생긴다.
 *
 * `List` 의 `emptyState` 는 `EmptyStateSlot` 이 이미 잰다. 이 스토리는 **`ListItem` 쪽 3슬롯**
 * (icon·children·action)을 덮는다 — 같은 공용 판정(`src/utils.ts` 의 `hasContent`)을 쓰지만
 * 호출 지점이 달라, 이게 없으면 판정이 드리프트해도 `ListItem` 은 무증상으로 통과한다(실측:
 * 변이 N5 는 이 스토리를 추가하기 전까지 `ListItem` 에서 아무 증상도 내지 않았다).
 *
 * 높이가 아니라 **형제 개수와 총 높이**로 잰다(`EmptyState.EmptySlotsCollapse` 와 같은 형태).
 */
export const FalsySlotsCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<List aria-label="falsy 슬롯">
			{/* 기준 — 슬롯을 아예 주지 않은 것 */}
			<ListItem title="생략" />

			{/* 조건부 렌더가 만든 값 — 위와 같은 결과여야 한다 */}
			<ListItem title="falsy" icon={false} action={null}>
				{false}
			</ListItem>
		</List>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const liOf = (name: string) => canvas.getByText(name).closest("li") as HTMLElement;

		const omitted = liOf("생략");
		const falsy = liOf("falsy");

		// 1) 후행 액션 래퍼가 `<li>` 의 형제로 끼면 안 된다 — 행 컨트롤 하나만 남는다.
		await expect(omitted.children, "기준 행 구조").toHaveLength(1);
		await expect(falsy.children, "falsy action 이 빈 래퍼를 렌더했습니다.").toHaveLength(1);

		// 2) 선행 아이콘 래퍼가 행 컨트롤 안에 끼면 안 된다 — 텍스트 블록 하나만 남는다.
		await expect(rowControlOf(omitted).children, "기준 행 컨트롤 구조").toHaveLength(1);
		await expect(rowControlOf(falsy).children, "falsy icon 이 빈 래퍼를 렌더했습니다.").toHaveLength(1);

		// 3) 설명 래퍼도 마찬가지 — 제목 하나만 남는다.
		await expect(textBlockOf(omitted).children, "기준 텍스트 블록 구조").toHaveLength(1);
		await expect(textBlockOf(falsy).children, "falsy children 이 빈 래퍼를 렌더했습니다.").toHaveLength(1);

		// 그래서 행 높이도 정확히 같다(유령 gap 이 없다).
		await expect(falsy.getBoundingClientRect().height, "falsy 슬롯이 유령 간격을 만들었습니다.").toBe(
			omitted.getBoundingClientRect().height,
		);
	},
};

/**
 * 회귀 가드 — rest passthrough.
 *
 * 세 갈래 모두 나머지 prop 을 **행 컨트롤**로 흘린다(`className` 과 같은 부착 지점).
 * "타입은 받는데 런타임은 조용히 버린다" 는 이 저장소의 반복 결함이라 갈래별로 잰다 —
 * 갈래마다 스프레드가 따로 있어 하나만 빠져도 무증상이 되기 때문이다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<List aria-label="rest 통과">
			<ListItem title="링크 행" href="/docs/spec" id="row-link" aria-describedby="hint" />
			<ListItem title="버튼 행" onClick={() => {}} id="row-button" aria-describedby="hint" />
			<ListItem title="정적 행" id="row-static" aria-describedby="hint" />
			<span id="hint" className="sr-only">
				설명
			</span>
		</List>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const [text, id] of [
			["링크 행", "row-link"],
			["버튼 행", "row-button"],
			["정적 행", "row-static"],
		] as const) {
			const row = canvas.getByText(text).closest("[data-list-row]") as HTMLElement;
			await expect(row, `${text} id`).toHaveAttribute("id", id);
			await expect(row, `${text} aria-describedby`).toHaveAttribute("aria-describedby", "hint");
		}
	},
};

/**
 * 회귀 가드 — `className` 병합(twMerge 유실).
 *
 * `className` 은 `List` 에서는 `<ul>`, `ListItem` 에서는 **행 컨트롤**에 붙는다.
 *
 * **덮어쓰기 값은 램프보다 작아야 한다**(`px-1` < 램프 `px-3`). 클래스 충돌은 특이도가
 * 같아 **스타일시트 순서**가 이기는데 Tailwind 는 유틸리티를 값 오름차순으로 방출하므로,
 * 더 큰 값(`px-8`)으로 재면 `twMerge` 가 없어도 그냥 통과한다 — 실제로 변이(
 * `twMerge`→단순 결합)가 그 버전을 **무증상 통과**시켰다. 더 작은 값이어야 `twMerge` 가
 * 램프 클래스를 실제로 제거했는지가 드러난다.
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<List aria-label="병합" className="gap-4" size="md">
			<ListItem title="덮어쓴 행" className="px-1" />
		</List>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const list = canvas.getByRole("list", { name: "병합" });
		const row = canvas.getByText("덮어쓴 행").closest("[data-list-row]") as HTMLElement;

		await expect(getComputedStyle(list).rowGap, "List className 이 <ul> 에 닿는다").toBe("16px");
		// 기본은 12px 다. 부른 쪽의 `px-1`(4px)이 이긴다.
		await expect(getComputedStyle(row).paddingLeft, "ListItem className 이 램프를 이긴다").toBe("4px");
		await expect(getComputedStyle(row).paddingTop, "덮어쓰지 않은 축은 그대로").toBe("4px");
	},
};

/** 지금 보고 있는 항목은 고른 항목의 모양이고, 누를 수 있는 나머지 줄만 올림을 보인다. */
export const CurrentAndHover: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<List aria-label="현재 항목">
			<ListItem title="현재 행" href="/docs/current" isCurrent>
				설명
			</ListItem>
			<ListItem title="보통 행" href="/docs/other" />
			<ListItem title="정적 현재 행" isCurrent />
			<ListItem title="정적 행" />
			<ListItem title="막힌 현재 행" href="/docs/off" isCurrent isDisabled />
		</List>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const rowOf = (name: string) => canvas.getByText(name).closest("[data-list-row]") as HTMLElement;

		// aria-current 는 표준 시맨틱이다 — ARIA 선택(aria-selected)은 listbox/grid/tree
		// 안에서만 유효하므로 `<ul>/<li>` 목록에서는 쓸 수 없다.
		await expect(rowOf("현재 행")).toHaveAttribute("aria-current", "page");
		await expect(rowOf("정적 현재 행")).toHaveAttribute("aria-current", "page");
		await expect(rowOf("보통 행")).not.toHaveAttribute("aria-current");

		await expectSelectedLook(rowOf("현재 행"));
		await expectSelectedLook(rowOf("정적 현재 행"));
		// 네이티브 요소라 합성 이벤트로는 `:hover` 가 안 선다. 그 변형이 도는지는 `Tests/StateVariants` 가 잰다.
		await expect(rowOf("보통 행")).toHaveClass(...HOVER_ITEM.split(" "));
		await expect(getComputedStyle(canvas.getByText("설명")).fontWeight).toBe("400");

		await expect(getComputedStyle(rowOf("막힌 현재 행")).color).toBe(uiColor("disabled-fg"));

		// 누를 수 없는 것이 누를 수 있어 보이면 안 된다.
		await expect(rowOf("정적 행").className).not.toContain("hovered");
	},
};

/**
 * 회귀 가드 — 포커스 링(WCAG 2.4.7).
 *
 * Tailwind v4 에서 `outline-none` 은 `--tw-outline-style` 을 `none` 으로 **고정**하므로
 * `focus-visible:outline-2` 를 나중에 줘도 링이 영영 안 켜진다. 클래스는 전부 붙은 채로
 * 숨는 결함이라 `toHaveClass` 로는 원리적으로 못 잡는다 — `outlineStyle` 을 실측한다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<List aria-label="포커스 링">
			<ListItem title="링크 항목" href="/docs/spec" />
		</List>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const row = canvas.getByText("링크 항목").closest("[data-list-row]") as HTMLElement;

		await userEvent.tab();
		await expect(document.activeElement).toBe(row);

		// 계산값(링이 실제로 보이는지)과 **메커니즘**(`--tw-outline-style` 이 `none` 으로 고정되지
		// 않았는지)을 함께 잰다. 후자는 포커스 여부와 무관하게 성립해 `outline-none` 회귀를
		// 링이 안 켜진 상태에서도 잡는다(`@property` 초깃값이 `solid` 라 유틸리티가 없거나
		// `outline-0` 이면 `solid`, `outline-none` 이면 `none`).
		await expect(getComputedStyle(row).getPropertyValue("--tw-outline-style").trim()).toBe("solid");
		await expect(getComputedStyle(row).outlineStyle).toBe("solid");
		await expect(getComputedStyle(row).outlineWidth).toBe("2px");
	},
};

/**
 * 회귀 가드 — 제목/설명 말줄임.
 *
 * flex 자식의 기본 `min-width: auto` 때문에 `min-w-0` 이 없으면 텍스트가 줄지 않고
 * 행을 밀어낸다(말줄임이 아예 발동하지 않는다). 폭이 제한된 **블록** 컨테이너 안에서
 * 실제 overflow 를 잰다 — 컨테이너 display 도 가드의 일부다.
 */
export const Truncate: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<List aria-label="말줄임">
				<ListItem
					icon={<StoryIcon name="mail" />}
					title="아주 아주 아주 아주 아주 아주 긴 제목이 한 줄을 넘어간다"
					action={<IconButton icon={<StoryIcon name="close" />} label="삭제" size="sm" color="neutral" />}
				>
					아주 아주 아주 아주 아주 아주 긴 설명도 한 줄을 넘어간다
				</ListItem>
			</List>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const list = canvas.getByRole("list", { name: "말줄임" });

		for (const text of [
			"아주 아주 아주 아주 아주 아주 긴 제목이 한 줄을 넘어간다",
			"아주 아주 아주 아주 아주 아주 긴 설명도 한 줄을 넘어간다",
		]) {
			const el = within(list).getByText(text);
			const style = getComputedStyle(el);
			await expect(style.textOverflow, text).toBe("ellipsis");
			await expect(style.whiteSpace, text).toBe("nowrap");
			// 제목/설명은 `<span>` 이다(`<button>` 안에 `<div>` 를 넣을 수 없다) — 인라인으로
			// 남으면 폭이 잡히지 않아 말줄임이 발동하지 않으므로 `block` 방출을 직접 잰다.
			// 이 컨테이너는 블록이라 blockify 로 인한 위양성이 없다.
			await expect(style.display, `${text} display`).toBe("block");
			// 실제로 잘리는지 — min-w-0 이 빠지면 컨테이너가 늘어나 이 부등식이 무너진다
			await expect(el.scrollWidth > el.clientWidth, `${text} overflow`).toBe(true);
		}

		// 행은 컨테이너 폭(256px)을 넘지 않는다 — 후행 액션이 밀려나지 않았다는 증거
		await expect(list.getBoundingClientRect().width).toBe(256);
	},
};

const LONG_NAME = "사무실 회의실에 두고 함께 쓰는 아주 긴 이름의 태블릿";
const LONG_ID = "device-0123456789abcdef0123456789abcdef0123456789abcdef";

const WrapDemo = ({ width }: { width: number }) => {
	const row = useRef<HTMLDivElement>(null);
	return (
		<div style={{ width }} data-testid={`wrap-${width}`}>
			<List as="ol" aria-label={`기기 ${width}`} wrap divider>
				<ListItem
					title={LONG_NAME}
					action={
						<>
							<Button size="sm" color="neutral" label="옮기기" />
							<Button size="sm" color="danger" label="해제" />
						</>
					}
				>
					{LONG_ID}
				</ListItem>
				<ListItem
					title="짧은 이름"
					action={<Button size="sm" color="neutral" label="가기" onClick={() => row.current?.focus()} />}
					footer={<p data-testid={`footer-${width}`}>연결하지 못했습니다. 주소를 확인하세요.</p>}
				/>
			</List>
		</div>
	);
};

/** `wrap` 은 글을 줄이지 않고 줄바꿈하고, 좁으면 단추가 제목 아래로 내려간다. `footer` 는 줄 폭을 다 쓴다. */
export const Wrap: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<WrapDemo width={280} />
			<WrapDemo width={640} />
			<List aria-label="보통">
				<ListItem
					title="단추 둘"
					action={
						<>
							<Button size="sm" label="하나" />
							<Button size="sm" label="둘" />
						</>
					}
				/>
				<ListItem title="보통 줄" footer={<p>보통 줄의 아래</p>} />
			</List>
		</>
	),

	play: async ({ canvasElement }) => {
		for (const width of [280, 640]) {
			const canvas = within(within(canvasElement).getByTestId(`wrap-${width}`));
			const list = canvas.getByRole("list");
			await expect(list.tagName).toBe("OL");
			await expect(list.scrollWidth, `${width}: 넘쳤다`).toBeLessThanOrEqual(width);

			for (const text of [LONG_NAME, LONG_ID]) {
				const box = canvas.getByText(text);
				await expect(box.scrollWidth, `${width}: 글이 잘렸다`).toBeLessThanOrEqual(box.clientWidth);
				await expect(box.getBoundingClientRect().right).toBeLessThanOrEqual(list.getBoundingClientRect().right);
			}

			const title = canvas.getByText(LONG_NAME).getBoundingClientRect();
			const move = canvas.getByRole("button", { name: "옮기기" }).getBoundingClientRect();
			const revoke = canvas.getByRole("button", { name: "해제" }).getBoundingClientRect();
			await expect(revoke.top).toBe(move.top);
			if (width === 280) {
				await expect(move.top, "단추가 내려가지 않았다").toBeGreaterThan(title.bottom);
				await expect(move.left, "제목과 나란하지 않다").toBe(title.left);
			} else {
				await expect(list.getBoundingClientRect().right - revoke.right).toBe(12);
			}

			const footer = canvas.getByTestId(`footer-${width}`).getBoundingClientRect();
			await expect(footer.width).toBe(width - 24);
			await expect(footer.top).toBeGreaterThan(canvas.getByText("짧은 이름").getBoundingClientRect().bottom);

			// 내려간 단추가 다음 줄의 구분선에 붙지 않는다.
			const next = canvas.getByText("짧은 이름").closest("li")!.getBoundingClientRect();
			await expect(next.top - revoke.bottom).toBeGreaterThanOrEqual(4);
		}

		const box = (name: string) => within(canvasElement).getByRole("button", { name }).getBoundingClientRect();
		await expect(box("둘").left - box("하나").right, "단추가 붙었다").toBeCloseTo(8, 1);

		// `wrap` 이 아니어도 `footer` 는 줄 아래다.
		const plain = within(canvasElement).getByText("보통 줄").getBoundingClientRect();
		const below = within(canvasElement).getByText("보통 줄의 아래").getBoundingClientRect();
		await expect(below.top).toBeGreaterThan(plain.bottom);
		await expect(below.left).toBe(plain.left);
	},
};

/** `flush` 는 카드 안에서 줄의 글을 카드의 글과 나란히 맞추고, 크기 3단계 어디서도 카드 밖으로 나가지 않는다. */
export const FlushInCard: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<Card>
				<CardBody>
					<p>카드의 글</p>
					<List aria-label="기기" flush divider>
						<ListItem title="노트북" action={<Button size="sm" color="danger" label="해제" />} />
						<ListItem title="휴대폰" href="#phone" />
					</List>
				</CardBody>
			</Card>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		readDensities(canvasElement, (row, density) => {
			const text = row.getByText("카드의 글").getBoundingClientRect();
			expect(row.getByText("노트북").getBoundingClientRect().left, density).toBe(text.left);
			expect(row.getByRole("button", { name: "해제" }).getBoundingClientRect().right, density).toBeCloseTo(
				text.right,
				1,
			);
			const card = row.getByText("카드의 글").closest("[class*='rounded-lg']")!.getBoundingClientRect();
			const list = row.getByRole("list").getBoundingClientRect();
			expect(list.left, density).toBeGreaterThan(card.left);
			expect(list.right, density).toBeLessThan(card.right);
			// 구분선도 글과 나란하다. 넓힌 줄을 따라가면 카드 끝에 닿을 듯 말 듯 하게 끊긴다.
			const second = row.getByText("휴대폰").closest("li")!;
			const line = getComputedStyle(second, "::before");
			expect(line.borderTopWidth, density).toBe("1px");
			expect(getComputedStyle(second).borderTopWidth, density).toBe("0px");
			const box = second.getBoundingClientRect();
			expect(box.left + Number.parseFloat(line.left), density).toBeCloseTo(text.left, 1);
			expect(box.right - Number.parseFloat(line.right), density).toBeCloseTo(text.right, 1);
		});
	},
};

const RootRefDemo = () => {
	const item = useRef<HTMLLIElement>(null);
	const [found, setFound] = useState("");
	return (
		<>
			<button type="button" onClick={() => setFound(`${item.current?.tagName} ${item.current?.textContent}`)}>
				찾기
			</button>
			<output>{found}</output>
			<List aria-label="서버">
				<ListItem rootRef={item} id="row" title="서버" footer="편집 폼" />
			</List>
		</>
	);
};

/** `rootRef` 는 `footer` 까지 담은 `<li>` 다. `id` 는 그대로 줄에 붙는다. */
export const RootRef: Story = {
	parameters: { controls: { disable: true } },
	render: () => <RootRefDemo />,
	play: async ({ canvasElement }) => {
		await userEvent.click(within(canvasElement).getByRole("button", { name: "찾기" }));
		await expect(within(canvasElement).getByRole("status")).toHaveTextContent("LI 서버편집 폼");
		await expect(canvasElement.querySelector("#row")!.tagName).toBe("DIV");
	},
};

const onLinkClick = fn();
const navigate = fn<(path: string) => void>();

/** 링크 항목의 `onClick` 은 이동과 함께 불린다. 서랍 메뉴에서 지금 화면을 다시 눌러도 서랍을 닫을 수 있다. */
export const LinkOnClick: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<UIProvider navigate={navigate}>
			<List aria-label="메뉴">
				<ListItem href="/here" isCurrent title="지금 화면" onClick={onLinkClick} />
			</List>
		</UIProvider>
	),
	play: async ({ canvasElement }) => {
		onLinkClick.mockClear();
		const link = within(canvasElement).getByRole("link", { name: "지금 화면" });
		await expect(link).toHaveAttribute("href", "/here");
		await userEvent.click(link);
		await expect(onLinkClick).toHaveBeenCalledTimes(1);
		await expect(navigate).toHaveBeenCalledWith("/here");
	},
};

/** 앱이 준 `aria-current` 를 버리지 않는다. 그것만 줘도 고른 모양이고, `isCurrent` 와 함께 주면 읽는 말은 `aria-current` 다. */
export const AppAriaCurrent: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<List aria-label="목록">
			<ListItem title="속성만" aria-current="true" onClick={() => {}} />
			<ListItem title="둘 다" isCurrent aria-current="step" onClick={() => {}} />
			<ListItem title="아님" aria-current="false" onClick={() => {}} />
			<ListItem title="링크" href="#a" aria-current="location" />
			<ListItem title="기준" isCurrent onClick={() => {}} />
			<ListItem title="보통" onClick={() => {}} />
		</List>
	),
	play: async ({ canvas }) => {
		const row = (name: string) => canvas.getByText(name).closest<HTMLElement>("[data-list-row]")!;
		const look = (name: string) => {
			const { backgroundColor, color, fontWeight } = getComputedStyle(row(name));
			return [backgroundColor, color, fontWeight];
		};
		for (const [name, value, twin] of [
			["속성만", "true", "기준"],
			["둘 다", "step", "기준"],
			["링크", "location", "기준"],
			["아님", "false", "보통"],
		] as const) {
			await expect(row(name), name).toHaveAttribute("aria-current", value);
			await expect(look(name), name).toEqual(look(twin));
		}
		await expect(look("기준")).not.toEqual(look("보통"));
		await expect(row("기준")).toHaveAttribute("aria-current", "page");
	},
};
