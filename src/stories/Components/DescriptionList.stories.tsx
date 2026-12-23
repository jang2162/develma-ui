import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { DescriptionItem } from "../../components/description-list/DescriptionItem.tsx";
import { DescriptionList } from "../../components/description-list/DescriptionList.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Card, CardBody, CardHeader } from "../../primitives/card/Card.tsx";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";

/** 가드 헬퍼는 모듈 스코프에 둔다(oxlint `consistent-function-scoping`). */
const box = (el: Element) => el.getBoundingClientRect();

const meta: Meta<typeof DescriptionList> = {
	component: DescriptionList,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "layout", "divider"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		layout: { control: "select", options: ["horizontal", "vertical"] },
		divider: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof DescriptionList>;

/**
 * 기본형 — 용어(`<dt>`)와 설명(`<dd>`)의 나열.
 */
export const Playground: Story = {
	args: { size: "md", layout: "horizontal", divider: false },

	render: (args) => (
		<DescriptionList {...args} data-testid="root" className="w-96">
			<DescriptionItem term="이름">홍길동</DescriptionItem>
			<DescriptionItem term="이메일">hong@example.com</DescriptionItem>
			<DescriptionItem term="상태">
				<Badge color="success">활성</Badge>
			</DescriptionItem>
		</DescriptionList>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		await expect(root.tagName).toBe("DL");
		await expect(root.querySelectorAll("dt")).toHaveLength(3);
		await expect(root.querySelectorAll("dd")).toHaveLength(3);

		// 용어와 값이 같은 행에 묶인다 — 나열 순서가 아니라 구조로 짝지어져야 한다.
		const emailTerm = canvas.getByText("이메일");
		await expect(emailTerm.parentElement?.querySelector("dd")?.textContent).toBe("hong@example.com");
	},
};

/**
 * 회귀 가드 — `<dl>` 의 **콘텐츠 모델**.
 *
 * 명세가 허용하는 것은 `<dt>`/`<dd>` 의 `<dl>` 직속 배치, 또는 **`<div>` 한 겹** 래핑뿐이다.
 * 두 겹을 감싸거나 다른 태그로 감싸면 그 순간 무효 HTML 이고 접근성 트리에서 쌍이 풀린다.
 *
 * 값이 falsy 여도 `<dd>` 는 남아야 한다 — 열 정렬이 그 자리에 걸려 있고, `<dt>` 만 남으면
 * 스크린리더가 용어를 읽고 값이 무엇인지 알릴 수 없다. 값이 없다는 표시("—")는 도메인 문구라
 * 컴포넌트가 정하면 틀린 기본값이 된다.
 */
export const ContentModel: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DescriptionList data-testid="root">
			<DescriptionItem data-testid="row" term="이름">
				홍길동
			</DescriptionItem>
			<DescriptionItem data-testid="empty-row" term="비고">
				{null}
			</DescriptionItem>
		</DescriptionList>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		await expect(root.tagName, "<dl> 이 아닙니다.").toBe("DL");

		const row = canvas.getByTestId("row");
		await expect(row.tagName, "행 래퍼가 <div> 가 아닙니다.").toBe("DIV");
		await expect(row.parentElement?.tagName, "행 <div> 가 <dl> 직속이 아닙니다(두 겹 래핑).").toBe("DL");

		const dt = row.querySelector("dt") as HTMLElement;
		const dd = row.querySelector("dd") as HTMLElement;

		await expect(dt.parentElement, "<dt> 가 행 <div> 직속이 아닙니다.").toBe(row);
		await expect(dd.parentElement, "<dd> 가 행 <div> 직속이 아닙니다.").toBe(row);

		// 용어가 값보다 앞선다.
		await expect(
			dt.compareDocumentPosition(dd) & Node.DOCUMENT_POSITION_FOLLOWING,
			"<dd> 가 <dt> 보다 앞에 있습니다.",
		).toBeTruthy();

		await expect(
			canvas.getByTestId("empty-row").querySelector("dd"),
			"값이 비면 <dd> 가 사라집니다(열 정렬·쌍 시맨틱이 깨집니다).",
		).not.toBeNull();
	},
};

/**
 * 회귀 가드 — 가로 배치의 **열 정렬**(subgrid).
 *
 * 라벨 길이가 제각각이어도 값 열이 한 줄로 서는 것이 가로 배치의 존재 이유다. 각 행이 독립
 * flex 면 라벨 폭이 행마다 달라져 값이 들쭉날쭉해진다. `<dl>` 이 열을 정의하고 각 행이
 * `grid-cols-subgrid` 로 그 열을 물려받아야 성립한다.
 *
 * **가장 긴 라벨 행을 기준값으로 잡고 나머지를 절대 대조한다** — "서로 다르다" 가 아니라
 * "정확히 같다" 를 잰다.
 */
export const HorizontalAlignment: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DescriptionList data-testid="root" className="w-96">
			<DescriptionItem data-testid="r0" term="이름">
				홍길동
			</DescriptionItem>
			<DescriptionItem data-testid="r1" term="아주 긴 라벨 이름입니다">
				값2
			</DescriptionItem>
			<DescriptionItem data-testid="r2" term="직급">
				값3
			</DescriptionItem>
		</DescriptionList>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const ddLeft = (id: string) => box(canvas.getByTestId(id).querySelector("dd") as HTMLElement).left;

		// r1 이 가장 긴 라벨이라 열 폭을 결정한다 — 나머지가 그 자리에 정확히 맞아야 한다.
		const base = ddLeft("r1");

		await expect(ddLeft("r0"), "열 정렬이 깨졌습니다(subgrid 유실).").toBeCloseTo(base, 1);
		await expect(ddLeft("r2"), "열 정렬이 깨졌습니다(subgrid 유실).").toBeCloseTo(base, 1);

		// 가로 배치의 정의 — 값이 라벨의 오른쪽이고 같은 줄이다.
		const dt0 = box(canvas.getByTestId("r0").querySelector("dt") as HTMLElement);
		const dd0 = box(canvas.getByTestId("r0").querySelector("dd") as HTMLElement);

		await expect(dd0.left, "값이 라벨 오른쪽에 있지 않습니다.").toBeGreaterThan(dt0.right - 0.5);
		await expect(
			Math.min(dt0.bottom, dd0.bottom) - Math.max(dt0.top, dd0.top),
			"용어와 값이 같은 줄에 있지 않습니다.",
		).toBeGreaterThan(0);
	},
};

/**
 * 회귀 가드 — 세로 배치는 라벨이 **위**다.
 *
 * `layout` 은 목록의 방향이 아니라 **쌍의 축**을 바꾼다(목록 자체는 어느 값이든 세로로 쌓인다).
 * 그래서 `orientation` 이 아니라 `layout` 이라는 이름을 쓴다.
 */
export const VerticalLayout: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DescriptionList data-testid="root" layout="vertical" className="w-96">
			<DescriptionItem data-testid="r0" term="이름">
				홍길동
			</DescriptionItem>
			<DescriptionItem data-testid="r1" term="아주 긴 라벨 이름입니다">
				값2
			</DescriptionItem>
		</DescriptionList>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const dt = box(canvas.getByTestId("r0").querySelector("dt") as HTMLElement);
		const dd = box(canvas.getByTestId("r0").querySelector("dd") as HTMLElement);

		// 값이 라벨 아래다 — 겹치지 않는다.
		await expect(dd.top, "값이 라벨 위/옆에 있습니다(세로 배치가 아닙니다).").toBeGreaterThanOrEqual(dt.bottom - 0.5);

		// 같은 왼쪽 정렬선을 쓴다.
		await expect(dd.left, "값이 라벨과 다른 정렬선에 있습니다.").toBeCloseTo(dt.left, 1);

		// 라벨 길이가 달라도 정렬선이 유지된다(세로에서는 열 폭 개념이 없다).
		await expect(box(canvas.getByTestId("r1").querySelector("dd") as HTMLElement).left).toBeCloseTo(dd.left, 1);
	},
};

/** 크기 3단계의 글자와 줄 여백. 구분선이 두 줄 가운데에 놓이도록 위아래 여백이 같다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{(["md", "sm"] as const).map((size) => (
				<DescriptionList key={size} size={size} className="w-48">
					<DescriptionItem data-testid={size} term="이름">
						홍길동
					</DescriptionItem>
				</DescriptionList>
			))}
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (size: string) =>
			readDensities(canvasElement, (row) => {
				const item = row.getByTestId(size);
				const style = getComputedStyle(item);
				const font = (tag: string) => getComputedStyle(item.querySelector(tag)!).fontSize;
				return [font("dt"), font("dd"), style.paddingTop, style.paddingBottom, style.columnGap].join(" ");
			});
		await expect(read("md")).toEqual(["13px 13px 4px 4px 8px", "14px 14px 6px 6px 12px", "16px 16px 8px 8px 16px"]);
		await expect(read("sm")).toEqual(["12px 12px 4px 4px 8px", "12px 12px 4px 4px 12px", "14px 14px 4px 4px 16px"]);
	},
};

/**
 * 회귀 가드 — 구분선은 항목 **사이**에만 그어진다(`divide-y` 는 첫 자식을 건너뛴다).
 *
 * 색은 참조 스와치와 절대 대조한다.
 */
export const Divider: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<DescriptionList data-testid="root" divider className="w-96">
				<DescriptionItem data-testid="r0" term="이름">
					홍길동
				</DescriptionItem>
				<DescriptionItem data-testid="r1" term="이메일">
					hong@example.com
				</DescriptionItem>
				<DescriptionItem data-testid="r2" term="직급">
					팀장
				</DescriptionItem>
			</DescriptionList>

			<div className="sr-only">
				<div data-ref="outline-variant" className="border-border border-b" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const ref = getComputedStyle(
			canvasElement.querySelector<HTMLElement>('[data-ref="outline-variant"]') as HTMLElement,
		);

		await expect(ref.borderBottomWidth).toBe("1px");

		// Tailwind v4 의 `divide-y` 는 `& > :not(:last-child)` 에 **아래쪽** 테두리를 준다
		// (v3 의 border-top 이 아니다 — `List.stories` 가 실측해 둔 것과 같다).
		for (const id of ["r0", "r1"]) {
			const style = getComputedStyle(canvas.getByTestId(id));

			await expect(style.borderBottomWidth, `${id} 구분선 두께`).toBe(ref.borderBottomWidth);
			await expect(style.borderBottomStyle).toBe("solid");
			await expect(style.borderBottomColor, `${id} 구분선 색이 outline-variant 가 아닙니다.`).toBe(
				ref.borderBottomColor,
			);
		}

		// 바깥 가장자리에는 선이 없다 — 항목 **사이**에만 긋는 것이 계약이다.
		await expect(getComputedStyle(canvas.getByTestId("r0")).borderTopWidth, "목록 위쪽 바깥 선 없음").toBe("0px");
		await expect(getComputedStyle(canvas.getByTestId("r2")).borderBottomWidth, "목록 아래쪽 바깥 선 없음").toBe("0px");
	},
};

/**
 * 회귀 가드 — 용어와 값의 위계는 **굵기가 아니라 색**이다.
 *
 * 역할 토큰이 이미 굵기를 싣고 있어(`text-body-*` 는 400) 손으로 굵기를 얹으면 토큰 밖 결정이
 * 하나 늘어난다. `LIST_SIZE_TOKENS` 가 같은 규율을 쓴다.
 */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<DescriptionList data-testid="root" className="w-96">
				<DescriptionItem data-testid="row" term="이름">
					홍길동
				</DescriptionItem>
			</DescriptionList>

			<div className="sr-only">
				<div data-ref="caption" className="text-muted" />
				<div data-ref="body" className="text-fg" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const refColor = (name: string) =>
			getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-ref="${name}"]`) as HTMLElement).color;

		const caption = refColor("caption");
		const body = refColor("body");

		// sanity — 두 참조가 같으면 위계 자체가 성립하지 않는다(참조 검증이라 상대 비교가 맞다).
		await expect(caption, `caption 과 body 참조 색이 같습니다: ${caption}`).not.toBe(body);

		const row = canvas.getByTestId("row");
		const dt = getComputedStyle(row.querySelector("dt") as HTMLElement);
		const dd = getComputedStyle(row.querySelector("dd") as HTMLElement);

		await expect(dt.color, "용어 색이 on-surface-caption 이 아닙니다.").toBe(caption);
		await expect(dd.color, "값 색이 on-surface-body 가 아닙니다.").toBe(body);

		// 위계를 굵기로 만들지 않는다 — 둘 다 본문 굵기 그대로다.
		await expect(dt.fontWeight, "용어에 굵기를 얹었습니다(토큰 밖 결정).").toBe("400");
		await expect(dd.fontWeight).toBe("400");
	},
};

/**
 * 회귀 가드 — 표면을 스스로 갖지 않는다(1순위 소비가 `Card` 안이다).
 */
export const NoSurface: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="bg-sunken p-6">
			<DescriptionList data-testid="root" className="w-96">
				<DescriptionItem term="이름">홍길동</DescriptionItem>
			</DescriptionList>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = getComputedStyle(canvas.getByTestId("root"));

		await expect(style.backgroundColor, "목록에 배경이 생겼습니다(Card 안 이중 표면).").toBe("rgba(0, 0, 0, 0)");
		await expect(style.borderTopWidth, "목록에 테두리가 생겼습니다(이중 테두리).").toBe("0px");

		// preflight 밖 소비처의 전역 dl 스타일이 되살아나지 않는다.
		await expect(style.marginTop).toBe("0px");
		await expect(style.marginBottom).toBe("0px");
	},
};

/**
 * 회귀 가드 — `className` 이 마지막에 이긴다(twMerge 유실 가드). 컨테이너·행 양쪽을 본다.
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DescriptionList data-testid="root" className="p-4">
			<DescriptionItem data-testid="row" className="gap-x-10" term="이름">
				홍길동
			</DescriptionItem>
		</DescriptionList>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const root = getComputedStyle(canvas.getByTestId("root"));
		await expect(root.paddingTop, "className 이 base p-0 에 먹혔습니다.").toBe("16px");
		await expect(root.display, "twMerge 가 컨테이너 레이아웃을 날렸습니다.").toBe("grid");

		const row = getComputedStyle(canvas.getByTestId("row"));
		await expect(row.columnGap, "행 className 이 size gap 에 먹혔습니다.").toBe("40px");
		await expect(row.display, "twMerge 가 행 레이아웃을 날렸습니다.").toBe("grid");
	},
};

/**
 * 실사용 통합 — `Card` 안 상세 정보 패널. 1순위 소비다.
 */
export const InCard: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Card className="max-w-md">
			<CardHeader>회원 상세</CardHeader>
			<CardBody>
				<DescriptionList data-testid="root" divider size="sm">
					<DescriptionItem term="이름">홍길동</DescriptionItem>
					<DescriptionItem term="이메일">hong@example.com</DescriptionItem>
					<DescriptionItem term="상태">
						<Badge color="success">활성</Badge>
					</DescriptionItem>
					<DescriptionItem term="가입일">2026-03-14</DescriptionItem>
				</DescriptionList>
			</CardBody>
		</Card>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		await expect(root.querySelectorAll("dt")).toHaveLength(4);
		await expect(getComputedStyle(root).borderTopWidth, "목록에 표면이 생겼습니다.").toBe("0px");
		await expect(canvas.getByText("활성")).toBeVisible();
	},
};
