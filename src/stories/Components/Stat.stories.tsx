import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Stat } from "../../components/stat/Stat.tsx";
import { SEMANTIC_COLOR_MAP } from "../../constant.ts";
import { Button } from "../../primitives/Button.tsx";
import { Card, CardBody } from "../../primitives/card/Card.tsx";
import { normalizeBoxAlignment } from "../test-utils/boxAlignment.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";

const meta: Meta<typeof Stat> = {
	component: Stat,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["size", "trend", "trendColor"] },
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md", "lg"] },
		trend: { control: "select", options: ["up", "down", "flat"] },
		trendColor: { control: "select", options: ["default", ...Object.values(SEMANTIC_COLOR_MAP)] },
	},
};

export default meta;

type Story = StoryObj<typeof Stat>;

/**
 * 기본형 — 라벨과 값만으로 성립한다. 변화·설명·아이콘은 전부 선택이다.
 */
export const Playground: Story = {
	args: { size: "md", trend: "up", trendColor: "default", label: "총 매출", value: "₩12,400,000" },

	render: (args) => (
		<Stat {...args} icon={<StoryIcon name="creditCard" />} change="+12.5%">
			지난달 대비
		</Stat>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const label = canvas.getByText("총 매출");
		const value = canvas.getByText("₩12,400,000");

		await expect(label).toBeVisible();
		await expect(value).toBeVisible();

		// 라벨이 값보다 앞선다 — DOM 순서 고정(시각 순서가 아니라 읽기 순서의 계약이다).
		await expect(
			label.compareDocumentPosition(value) & Node.DOCUMENT_POSITION_FOLLOWING,
			"값이 라벨보다 앞에 있습니다.",
		).toBeTruthy();
	},
};

/**
 * 회귀 가드 — size 램프를 **절대값**으로 고정한다.
 *
 * "서로 다르다" 만 보면 sm↔lg 스왑이 통과한다(이 저장소 반복 결함). 라벨·값·보조 폰트,
 * 선행 아이콘·트렌드 아이콘 크기, root gap 을 전부 실제 px 로 못박는다.
 */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["sm", "md", "lg"] as const).map((size) => (
				<Stat
					key={size}
					size={size}
					data-testid={`root-${size}`}
					icon={<StoryIcon name="creditCard" />}
					label={`라벨-${size}`}
					value={`값-${size}`}
					change={`변화-${size}`}
					trend="up"
				>
					{`설명-${size}`}
				</Stat>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = {
			sm: { label: "12px", value: "16px", support: "12px", icon: "20px", trendIcon: "16px", gap: "8px" },
			md: { label: "12px", value: "20px", support: "12px", icon: "24px", trendIcon: "16px", gap: "12px" },
			lg: { label: "14px", value: "28px", support: "14px", icon: "32px", trendIcon: "20px", gap: "16px" },
		} as const;

		for (const size of ["sm", "md", "lg"] as const) {
			const root = canvas.getByTestId(`root-${size}`);

			await expect(getComputedStyle(canvas.getByText(`라벨-${size}`)).fontSize, `${size} 라벨 폰트`).toBe(
				expected[size].label,
			);
			await expect(getComputedStyle(canvas.getByText(`값-${size}`)).fontSize, `${size} 값 폰트`).toBe(
				expected[size].value,
			);
			await expect(getComputedStyle(canvas.getByText(`설명-${size}`)).fontSize, `${size} 설명 폰트`).toBe(
				expected[size].support,
			);

			const leadingIcon = root.querySelector("[data-stat-icon] [data-icon]") as HTMLElement;
			await expect(getComputedStyle(leadingIcon).height, `${size} 선행 아이콘 크기`).toBe(expected[size].icon);

			const trendIcon = root.querySelector("[data-stat-change] [data-icon]") as HTMLElement;
			await expect(getComputedStyle(trendIcon).height, `${size} 트렌드 아이콘 크기`).toBe(expected[size].trendIcon);

			await expect(getComputedStyle(root).columnGap, `${size} root gap`).toBe(expected[size].gap);
		}

		// 값은 제목 토큰이 굵기까지 실어 나른다 — 라벨과의 위계가 크기만으로 만들어지지 않는다.
		await expect(getComputedStyle(canvas.getByText("값-sm")).fontWeight).toBe("600");
	},
};

/**
 * 회귀 가드 — 방향은 **글리프 + 접근명**으로 전달된다.
 *
 * 화살표 `Icon` 은 라벨이 없으면 스스로 `aria-hidden` 이 되고 색도 접근성 트리에 없다.
 * 즉 `trend` 는 시각 채널 하나뿐이라 sr-only 텍스트가 **유일한** 접근 경로다(WCAG 1.4.1).
 */
export const TrendDirections: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["up", "down", "flat"] as const).map((trend) => (
				<Stat key={trend} data-testid={`s-${trend}`} trend={trend} change={`${trend}-12%`} label="지표" value="100" />
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = {
			up: { glyph: "trendingUp", label: "증가" },
			down: { glyph: "trendingDown", label: "감소" },
			flat: { glyph: "trendingFlat", label: "변동 없음" },
		} as const;

		for (const trend of ["up", "down", "flat"] as const) {
			const root = canvas.getByTestId(`s-${trend}`);

			await expect(
				(root.querySelector("[data-stat-change] [data-icon]") as HTMLElement).dataset["icon"],
				`${trend} 글리프`,
			).toBe(expected[trend].glyph);

			await expect(within(root).getByText(expected[trend].label), `${trend} 접근명 누락`).toBeInTheDocument();
		}
	},
};

/**
 * 회귀 가드 — 트렌드 색은 **opt-in** 이다.
 *
 * "위로 = 초록" 은 지표의 절반에서 틀린다(이탈률·오류율은 오르면 나쁘다). 기본값은 무채색이고
 * 의미색은 호출자가 매번 의식해서 준다. 색은 참조 스와치와 **절대 대조**한다.
 */
export const TrendColorIsOptIn: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Stat data-testid="dflt" label="방문자" value="1,204" change="+3.1%" trend="up" />
			<Stat data-testid="danger" label="이탈률" value="4.2%" change="+0.8%" trend="up" trendColor="danger" />

			{/* 기대값 참조 스와치 — 화면엔 안 보이지만 computed 값은 읽힌다. */}
			<div className="sr-only">
				<div data-ref="caption" className="text-muted" />
				<div data-ref="danger" className="text-danger-text" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const refColor = (name: string) =>
			getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-ref="${name}"]`) as HTMLElement).color;

		const caption = refColor("caption");
		const danger = refColor("danger");

		// sanity — 두 참조가 같으면 아래 대조가 정의상 통과한다(값 검증이 아니라 참조 검증이라 상대비교가 맞다).
		await expect(caption, `caption 과 danger 참조 색이 같습니다: ${caption}`).not.toBe(danger);

		const changeColor = (id: string) =>
			getComputedStyle(canvas.getByTestId(id).querySelector("[data-stat-change]") as HTMLElement).color;

		await expect(changeColor("dflt"), "trendColor 기본값이 무채색이 아닙니다.").toBe(caption);
		await expect(changeColor("danger"), "trendColor='danger' 가 반영되지 않았습니다.").toBe(danger);
	},
};

/**
 * 회귀 가드 — 조건부 슬롯이 **유령 간격**을 남기지 않는다.
 *
 * 호출자는 `icon={권한 && <Icon/>}` · `change={diff ?? null}` 처럼 쓴다. `!== undefined` 로만
 * 판정하면 빈 래퍼가 flex 자식으로 끼어 컨테이너 `gap` 만큼 아무것도 없는 자리에 간격이 생긴다.
 */
export const FalsySlotsCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{/* 기준 — 슬롯을 아예 주지 않은 것 */}
			<Stat data-testid="omitted" label="지표" value="100" />

			{/* 조건부 렌더가 만든 값 — 위와 같은 결과여야 한다 */}
			<Stat data-testid="falsy" label="지표" value="100" icon={false} change={null}>
				{false}
			</Stat>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const omitted = canvas.getByTestId("omitted");
		const falsy = canvas.getByTestId("falsy");

		// 텍스트 스택 하나만 남는다 — 빈 아이콘 슬롯이 형제로 끼면 안 된다.
		await expect(omitted.children).toHaveLength(1);
		await expect(falsy.children, "falsy 아이콘 슬롯이 빈 요소를 렌더했습니다.").toHaveLength(1);

		// 스택 안에도 라벨·값 둘만 남는다(보조 줄이 빈 채로 생기면 안 된다).
		await expect(falsy.querySelector("[data-stat-support]"), "보조 줄이 빈 채로 렌더됐습니다.").toBeNull();

		// 그래서 높이도 정확히 같다(유령 gap 이 없다).
		await expect(falsy.getBoundingClientRect().height).toBe(omitted.getBoundingClientRect().height);
	},
};

/**
 * 회귀 가드 — 보조 줄의 세 경우.
 *
 * 변화와 설명은 **같은 줄**을 공유한다(실제 KPI 타일이 "↑12.5% 지난달 대비" 한 줄이다).
 * 둘 중 하나만 있어도 줄이 서고, 둘 다 없으면 줄 자체가 없다.
 */
export const SupportRowCollapses: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Stat data-testid="change-only" label="지표" value="100" change="+1.0%" trend="up" />
			<Stat data-testid="desc-only" label="지표" value="100">
				지난달 대비
			</Stat>
			<Stat data-testid="both" label="지표" value="100" change="+2.0%" trend="up">
				지난주 대비
			</Stat>
			<Stat data-testid="neither" label="지표" value="100" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const support = (id: string) => canvas.getByTestId(id).querySelector("[data-stat-support]");

		await expect(support("change-only")?.querySelector("[data-stat-change]")).not.toBeNull();
		await expect(support("change-only")?.querySelector("[data-stat-description]")).toBeNull();

		await expect(support("desc-only")?.querySelector("[data-stat-change]")).toBeNull();
		await expect(support("desc-only")?.querySelector("[data-stat-description]")).not.toBeNull();

		await expect(support("neither"), "보조 내용이 없는데 줄이 생겼습니다.").toBeNull();

		// 변화가 설명보다 앞선다 — 같은 줄 안에서의 순서 계약.
		const both = support("both") as HTMLElement;
		const change = both.querySelector("[data-stat-change]") as HTMLElement;
		const description = both.querySelector("[data-stat-description]") as HTMLElement;
		await expect(
			change.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING,
			"설명이 변화보다 앞에 있습니다.",
		).toBeTruthy();

		// 같은 줄이다 — 세로로 쌓이면 안 된다. 두 상자의 높이가 달라(변화 칩은 아이콘을 품는다)
		// top 은 일치하지 않으므로 **세로 겹침**으로 잰다.
		const changeBox = change.getBoundingClientRect();
		const descriptionBox = description.getBoundingClientRect();

		await expect(
			Math.min(changeBox.bottom, descriptionBox.bottom) - Math.max(changeBox.top, descriptionBox.top),
			"변화와 설명이 같은 줄에 있지 않습니다.",
		).toBeGreaterThan(0);

		// 설명은 변화의 오른쪽이다.
		await expect(descriptionBox.left).toBeGreaterThan(changeBox.right - 0.5);
	},
};

/**
 * 회귀 가드 — 표면을 스스로 갖지 않는다.
 *
 * 1순위 소비가 `Card` 안이라 표면이 있으면 이중 테두리가 된다(`EmptyState` 가 기본을 `plain`
 * 으로 둔 것과 같은 판단). 값에 heading 을 강제하지 않는 계약도 함께 못박는다.
 */
export const NoSurface: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="bg-sunken p-6">
			<Stat data-testid="root" label="총 매출" value="₩12,400,000" change="+12.5%" trend="up">
				지난달 대비
			</Stat>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = getComputedStyle(canvas.getByTestId("root"));

		await expect(style.backgroundColor, "Stat 에 배경이 생겼습니다(Card 안 이중 표면).").toBe("rgba(0, 0, 0, 0)");
		await expect(style.borderTopWidth, "Stat 에 테두리가 생겼습니다(이중 테두리).").toBe("0px");

		// 값은 제목이 아니다 — 문서 계층은 호출자만 안다.
		await expect(
			canvasElement.querySelectorAll("h1,h2,h3,h4,h5,h6"),
			"Stat 이 heading 태그를 강제했습니다.",
		).toHaveLength(0);
	},
};

/**
 * 회귀 가드 — 슬롯 안 인터랙티브 요소의 포커스 링이 살아 있다.
 *
 * 컨테이너에 `outline-none` 이 박히면 `--tw-outline-style` 이 `none` 으로 **고정**되어 클래스는
 * 전부 붙은 채 링만 사라진다. `outlineStyle` 로는 못 잡는다 — 포커스되지 않은 요소는 두 경우가
 * 모두 `none` 이라 구분되지 않는다. 커스텀 프로퍼티를 **직접** 읽어야 세 상태가 갈린다
 * (`outline-none`→`none` · 유틸리티 없음→`solid` · `outline-0`→`solid`).
 */
export const SlotFocusRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Stat data-testid="root" label="총 매출" value="₩12,400,000" icon={<Button label="자세히" />}>
			지난달 대비
		</Stat>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const button = canvas.getByRole("button", { name: "자세히" });

		await expect(
			getComputedStyle(button).getPropertyValue("--tw-outline-style").trim(),
			"슬롯 버튼의 포커스 링이 outline-none 으로 죽었습니다.",
		).toBe("solid");
	},
};

/**
 * 회귀 가드 — `className` 이 마지막에 이긴다(twMerge 유실 가드).
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Stat
			data-testid="root"
			className="gap-8"
			icon={<StoryIcon name="creditCard" />}
			label="총 매출"
			value="₩12,400,000"
		/>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = getComputedStyle(canvas.getByTestId("root"));

		// 호출자 className 이 size gap(md=12px)을 이긴다.
		await expect(style.columnGap, "className 이 size gap 에 먹혔습니다.").toBe("32px");

		// 그러면서 base 레이아웃은 유실되지 않는다.
		await expect(style.display, "twMerge 가 base 레이아웃을 날렸습니다.").toBe("flex");
		await expect(normalizeBoxAlignment(style.alignItems)).toBe("flex-start");
	},
};

/**
 * 실사용 통합 — 1순위 소비는 `Card` 안이다.
 *
 * 나열(그리드)은 호출자의 레이아웃이다 — `Stat` 은 타일 하나만 책임진다.
 */
export const InCard: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="grid grid-cols-3 gap-4">
			<Card data-testid="card">
				<CardBody>
					<Stat
						data-testid="stat"
						icon={<StoryIcon name="creditCard" />}
						label="총 매출"
						value="₩12,400,000"
						change="+12.5%"
						trend="up"
						trendColor="success"
					>
						지난달 대비
					</Stat>
				</CardBody>
			</Card>

			<Card>
				<CardBody>
					<Stat label="신규 가입" value="312" change="-4.0%" trend="down" trendColor="danger">
						지난달 대비
					</Stat>
				</CardBody>
			</Card>

			<Card>
				<CardBody>
					<Stat label="활성 세션" value="87" change="변동 없음" trend="flat" />
				</CardBody>
			</Card>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText("₩12,400,000")).toBeVisible();

		// 카드가 표면을 소유하고 Stat 은 갖지 않는다 — 이중 테두리가 되지 않는다.
		await expect(Number.parseFloat(getComputedStyle(canvas.getByTestId("card")).borderTopWidth)).toBeGreaterThan(0);
		await expect(getComputedStyle(canvas.getByTestId("stat")).borderTopWidth).toBe("0px");
	},
};
