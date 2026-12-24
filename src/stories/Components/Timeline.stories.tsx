import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Timeline } from "../../components/timeline/Timeline.tsx";
import { TimelineItem } from "../../components/timeline/TimelineItem.tsx";
import { Card, CardBody } from "../../primitives/card/Card.tsx";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";

/** 가드 헬퍼는 모듈 스코프에 둔다(oxlint `consistent-function-scoping`). */
const centerX = (el: HTMLElement) => {
	const box = el.getBoundingClientRect();

	return (box.left + box.right) / 2;
};

const meta: Meta<typeof Timeline> = {
	component: Timeline,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "ordered"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		ordered: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Timeline>;

/**
 * 기본형 — 시각·제목·설명. 마커 아이콘과 색은 선택이다.
 */
export const Playground: Story = {
	args: { size: "md", ordered: true },

	render: (args) => (
		<Timeline {...args} aria-label="배포 이력" data-testid="root">
			<TimelineItem time="09:12" icon={<StoryIcon name="rocket" />} color="primary" title="배포 시작">
				v1.24.0 을 production 에 배포합니다.
			</TimelineItem>
			<TimelineItem time="09:15" title="헬스체크 통과">
				모든 인스턴스가 정상 응답했습니다.
			</TimelineItem>
			<TimelineItem time="09:16" icon={<StoryIcon name="check" />} color="success" title="배포 완료" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const list = canvas.getByRole("list", { name: "배포 이력" });
		await expect(within(list).getAllByRole("listitem")).toHaveLength(3);
		await expect(canvas.getByText("배포 시작")).toBeVisible();
	},
};

/**
 * 회귀 가드 — 순서가 의미면 `<ol>` 이다.
 *
 * HTML 명세의 기준은 "순서를 바꾸면 의미가 바뀌는가" 이고 타임라인의 시간순은 의미다 → 기본 `<ol>`.
 * 순서가 의미가 아닌 활동 피드에는 `ordered={false}`.
 *
 * `role="list"` 를 **명시**하는 이유: `list-style:none` 이 붙으면 WebKit 이 목록 시맨틱을 떨어뜨려
 * 항목 수를 읽지 못한다(`List` 가 같은 이유로 명시).
 */
export const OrderedSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-6">
			<Timeline data-testid="ordered">
				<TimelineItem title="첫 이벤트" />
			</Timeline>

			<Timeline data-testid="unordered" ordered={false}>
				<TimelineItem title="둘째 이벤트" />
			</Timeline>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByTestId("ordered").tagName, "기본이 <ol> 이 아닙니다.").toBe("OL");
		await expect(canvas.getByTestId("unordered").tagName, "ordered={false} 가 <ul> 을 내지 않습니다.").toBe("UL");

		await expect(canvas.getByTestId("ordered")).toHaveAttribute("role", "list");
		await expect(canvas.getByTestId("unordered")).toHaveAttribute("role", "list");

		// 항목은 언제나 <li> 다 — <ol>/<ul> 의 콘텐츠 모델이 그것만 허용한다.
		await expect(canvas.getByTestId("ordered").firstElementChild?.tagName).toBe("LI");
	},
};

/**
 * 회귀 가드 — 연결선은 **마지막 항목에만** 없다.
 *
 * `Steps` 는 `Children.toArray` 로 `isLast` 를 계산하지만 여기서는 CSS(`li:last-child>…`)로 지운다 —
 * Fragment·`map` 결과가 섞여도 깨지지 않는다. 꼬리 여백(`pb`)도 함께 떨어져야 목록 아래가 뜨지 않는다.
 */
export const ConnectorLastHidden: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Timeline data-testid="root">
			<TimelineItem data-testid="i0" title="첫째" />
			<TimelineItem data-testid="i1" title="둘째" />
			<TimelineItem data-testid="i2" title="셋째(마지막)" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const conn = (id: string) => canvas.getByTestId(id).querySelector("[data-timeline-connector]") as HTMLElement;
		const content = (id: string) => canvas.getByTestId(id).querySelector("[data-timeline-content]") as HTMLElement;

		for (const id of ["i0", "i1"]) {
			await expect(getComputedStyle(conn(id)).display, `${id} 연결선이 사라졌습니다.`).toBe("block");
			await expect(conn(id).getBoundingClientRect().height, `${id} 연결선 높이가 0 입니다.`).toBeGreaterThan(0);
			await expect(getComputedStyle(content(id)).paddingBottom, `${id} 콘텐츠 꼬리 여백`).toBe("16px");
		}

		await expect(getComputedStyle(conn("i2")).display, "마지막 항목에 연결선이 남았습니다.").toBe("none");
		await expect(getComputedStyle(content("i2")).paddingBottom, "마지막 항목에 꼬리 여백이 남았습니다.").toBe("0px");
	},
};

/**
 * 회귀 가드 — 마커 색을 **참조 스와치와 절대 대조**한다.
 *
 * 뜻이 없는 표시는 연결선(`border`)보다 진한 `control` 이다. 같은 색이면 선에 묻힌다.
 */
export const MarkerColors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Timeline data-testid="root">
				<TimelineItem data-testid="d" title="무채색" />
				<TimelineItem data-testid="c" color="danger" title="위험" />
				<TimelineItem data-testid="last" title="마지막" />
			</Timeline>

			{/* 기대값 참조 스와치 — <ol> 밖에 둔다(콘텐츠 모델이 <li> 만 허용한다). */}
			<div className="sr-only">
				<div data-ref="outline" className="bg-control" />
				<div data-ref="outline-variant" className="bg-border" />
				<div data-ref="danger" className="bg-danger-text" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const ref = (name: string) =>
			getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-ref="${name}"]`) as HTMLElement).backgroundColor;

		const outline = ref("outline");
		const outlineVariant = ref("outline-variant");

		// sanity — 두 참조가 같으면 아래 대조가 정의상 통과한다(값이 아니라 참조를 검증하는 자리라
		// 상대 비교가 맞다). 이 스토리의 존재 이유가 바로 "마커가 선에 묻히지 않는다" 이다.
		await expect(outline, `bg-control 과 bg-border 참조가 같습니다: ${outline}`).not.toBe(outlineVariant);

		const marker = (id: string) =>
			getComputedStyle(canvas.getByTestId(id).querySelector("[data-timeline-marker]") as HTMLElement).backgroundColor;

		await expect(marker("d"), "무채색 마커가 bg-control 이 아닙니다(연결선에 묻힙니다).").toBe(outline);
		await expect(marker("c"), "danger 마커가 bg-danger-text 가 아닙니다.").toBe(ref("danger"));

		await expect(
			getComputedStyle(canvas.getByTestId("d").querySelector("[data-timeline-connector]") as HTMLElement)
				.backgroundColor,
			"연결선이 bg-border 가 아닙니다.",
		).toBe(outlineVariant);
	},
};

/**
 * 회귀 가드 — 마커 열은 **장식**이다.
 *
 * 점·선·아이콘이 나르는 의미는 시각/제목/설명이 전부 지고 있으므로 접근성 트리에 이름을 남기면
 * 중복 소음이다. `Icon` 은 라벨이 없으면 스스로 숨지만 호출자가 라벨을 준 노드를 넣을 수도 있으므로
 * **열 래퍼가** 숨긴다(`EmptyState` 아이콘 슬롯과 같은 판단).
 */
export const MarkerIsDecorative: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Timeline data-testid="root">
			<TimelineItem data-testid="i0" icon={<StoryIcon name="rocket" aria-label="로켓" />} title="배포 시작" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const column = canvas.getByTestId("i0").querySelector("[data-timeline-marker-column]") as HTMLElement;
		await expect(column, "마커 열이 없습니다.").not.toBeNull();
		await expect(column, "마커 열이 aria-hidden 이 아닙니다.").toHaveAttribute("aria-hidden", "true");

		// 열이 숨겼으므로 접근명이 있는 아이콘조차 트리에 노출되지 않는다.
		await expect(canvas.queryByRole("img", { name: "로켓" })).toBeNull();

		// 의미는 제목이 진다.
		await expect(canvas.getByText("배포 시작")).toBeVisible();
	},
};

/** 크기 3단계의 동그라미와 아이콘, 글자. 제목의 첫 줄은 동그라미와 가운데가 맞는다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{(["md", "sm"] as const).map((size) => (
				<Timeline key={size} size={size} data-testid={size}>
					<TimelineItem icon={<StoryIcon name="rocket" />} title="배포 시작">
						설명
					</TimelineItem>
					<TimelineItem title="끝" />
				</Timeline>
			))}
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (size: string) =>
			readDensities(canvasElement, (row) => {
				const root = row.getByTestId(size);
				const marker = root.querySelector("[data-timeline-marker]")!.getBoundingClientRect();
				const icon = root.querySelector("[data-icon]")!.getBoundingClientRect();
				const title = root.querySelector("[data-timeline-title]")!;
				const line = title.getBoundingClientRect();
				const offset = Math.abs(line.top + line.height / 2 - (marker.top + marker.height / 2));
				return [marker.width, marker.height, icon.height, getComputedStyle(title).fontSize, offset < 0.6];
			});
		await expect(read("md")).toEqual([
			[28, 28, 16, "13px", true],
			[28, 28, 16, "14px", true],
			[32, 32, 20, "16px", true],
		]);
		await expect(read("sm")).toEqual([
			[22, 22, 14, "13px", true],
			[22, 22, 14, "14px", true],
			[26, 26, 18, "16px", true],
		]);
	},
};

/**
 * 회귀 가드 — `dateTime` 을 주면 기계 판독 가능한 `<time>` 이 된다.
 *
 * 표시 문구("2분 전")와 기계값(ISO 8601)은 다르다. 주지 않으면 `<time>` 을 만들지 않는다 —
 * `datetime` 없는 `<time>` 은 내용이 유효한 날짜 문자열이어야 하는데 그것을 강제할 수 없다.
 */
export const DateTimeSemantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Timeline data-testid="root">
			<TimelineItem data-testid="machine" time="2분 전" dateTime="2026-07-29T09:12:00+09:00" title="배포 시작" />
			<TimelineItem data-testid="plain" time="방금" title="헬스체크 통과" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const machine = canvas.getByTestId("machine").querySelector("[data-timeline-time]") as HTMLElement;
		const plain = canvas.getByTestId("plain").querySelector("[data-timeline-time]") as HTMLElement;

		await expect(machine.tagName, "dateTime 을 줬는데 <time> 이 아닙니다.").toBe("TIME");
		await expect(machine).toHaveAttribute("datetime", "2026-07-29T09:12:00+09:00");

		await expect(plain.tagName, "dateTime 없이 <time> 을 만들었습니다.").toBe("SPAN");
		await expect(plain).not.toHaveAttribute("datetime");

		// 시각은 제목보다 앞선다 — 읽기 순서 계약.
		const title = canvas.getByText("배포 시작");
		await expect(
			machine.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
			"제목이 시각보다 앞에 있습니다.",
		).toBeTruthy();
	},
};

/**
 * 회귀 가드 — 조건부 슬롯이 **유령 간격**을 남기지 않는다.
 *
 * 호출자는 `time={showTime && "09:12"}` 처럼 쓴다. `!== undefined` 로만 판정하면 빈 요소가 남아
 * 콘텐츠 열이 그만큼 높아진다.
 */
export const FalsySlotsCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-6">
			<Timeline>
				{/* 기준 — 슬롯을 아예 주지 않은 것 */}
				<TimelineItem data-testid="omitted" title="이벤트" />
				<TimelineItem title="끝" />
			</Timeline>

			<Timeline>
				{/* 조건부 렌더가 만든 값 — 위와 같은 결과여야 한다 */}
				<TimelineItem data-testid="falsy" title="이벤트" time={false} icon={null}>
					{null}
				</TimelineItem>
				<TimelineItem title="끝" />
			</Timeline>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const content = (id: string) => canvas.getByTestId(id).querySelector("[data-timeline-content]") as HTMLElement;

		// 제목 하나만 남는다 — 빈 시각/설명 요소가 형제로 끼면 안 된다.
		await expect(content("omitted").children).toHaveLength(1);
		await expect(content("falsy").children, "falsy 슬롯이 빈 요소를 렌더했습니다.").toHaveLength(1);

		// icon={null} 은 아이콘 없는 점 마커와 같아야 한다.
		await expect(canvas.getByTestId("falsy").querySelector("[data-timeline-marker] i")).toBeNull();

		await expect(content("falsy").getBoundingClientRect().height).toBe(
			content("omitted").getBoundingClientRect().height,
		);
	},
};

/**
 * 회귀 가드 — 연결선이 마커 **중심**에서 내려간다.
 *
 * 선이 중심에서 벗어나면 타임라인이 통째로 어긋나 보인다. 클래스가 아니라 기하로 실측한다
 * (오프셋을 리터럴로 계산하는 방식은 size 를 바꾸는 순간 조용히 어긋난다).
 * 아이콘 유무로 마커 크기가 달라져도 열 폭은 고정이어야 행끼리 정렬된다.
 */
export const MarkerConnectorAlign: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Timeline data-testid="root">
			<TimelineItem data-testid="i0" icon={<StoryIcon name="rocket" />} title="아이콘 마커" />
			<TimelineItem data-testid="i1" title="점 마커" />
			<TimelineItem data-testid="i2" title="마지막" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		for (const id of ["i0", "i1"]) {
			const item = canvas.getByTestId(id);
			const marker = item.querySelector("[data-timeline-marker]") as HTMLElement;
			const connector = item.querySelector("[data-timeline-connector]") as HTMLElement;

			await expect(
				Math.abs(centerX(marker) - centerX(connector)),
				`${id} 연결선이 마커 중심에서 벗어났습니다.`,
			).toBeLessThanOrEqual(0.5);
		}

		// 아이콘 유무와 무관하게 마커 열 폭이 같아야 행이 정렬된다 — 콘텐츠 시작 x 로 잰다.
		const contentLeft = (id: string) =>
			(canvas.getByTestId(id).querySelector("[data-timeline-content]") as HTMLElement).getBoundingClientRect().left;

		await expect(contentLeft("i1"), "아이콘 없는 행의 콘텐츠가 어긋났습니다.").toBeCloseTo(contentLeft("i0"), 1);
	},
};

/**
 * 회귀 가드 — `className` 이 마지막에 이긴다(twMerge 유실 가드). 컨테이너·항목 양쪽을 본다.
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Timeline data-testid="root" className="p-4">
			<TimelineItem data-testid="item" className="gap-8" title="이벤트" />
		</Timeline>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const root = getComputedStyle(canvas.getByTestId("root"));
		// base 의 `p-0` 을 호출자 패딩이 이긴다.
		await expect(root.paddingTop, "className 이 base p-0 에 먹혔습니다.").toBe("16px");
		// 그러면서 base 레이아웃은 유실되지 않는다.
		await expect(root.display, "twMerge 가 컨테이너 레이아웃을 날렸습니다.").toBe("flex");
		await expect(root.listStyleType).toBe("none");

		const item = getComputedStyle(canvas.getByTestId("item"));
		await expect(item.columnGap, "항목 className 이 size gap 에 먹혔습니다.").toBe("32px");
		await expect(item.display, "twMerge 가 항목 레이아웃을 날렸습니다.").toBe("flex");
	},
};

/**
 * 실사용 통합 — `Card` 안. 타임라인은 표면을 스스로 갖지 않는다.
 */
export const InCard: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Card className="max-w-md">
			<CardBody>
				<Timeline data-testid="root" aria-label="주문 처리" size="sm">
					<TimelineItem icon={<StoryIcon name="cart" />} color="primary" time="10:02" title="주문 접수" />
					<TimelineItem icon={<StoryIcon name="package" />} time="11:40" title="상품 준비">
						창고에서 상품을 포장했습니다.
					</TimelineItem>
					<TimelineItem icon={<StoryIcon name="truck" />} color="info" time="14:20" title="배송 중" />
					<TimelineItem icon={<StoryIcon name="check" />} color="success" time="18:05" title="배송 완료" />
				</Timeline>
			</CardBody>
		</Card>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(within(canvas.getByTestId("root")).getAllByRole("listitem")).toHaveLength(4);
		await expect(getComputedStyle(canvas.getByTestId("root")).borderTopWidth, "타임라인에 표면이 생겼습니다.").toBe(
			"0px",
		);
	},
};
