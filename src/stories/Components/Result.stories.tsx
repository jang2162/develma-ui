import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import { Result } from "../../components/result/Result.tsx";
import { Button } from "../../primitives/Button.tsx";

// `satisfies Meta<typeof Result>` 를 쓰지 않는다 — status·title 이 필수라 render 전용 스토리마다
// args 를 요구하게 된다(EmptyState.stories 와 같은 이유·같은 형태).
const meta: Meta<typeof Result> = {
	component: Result,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["status", "title", "size", "variant"] },
	},
	argTypes: {
		status: { control: "select", options: ["success", "danger", "warn", "info", "404", "403", "500"] },
		title: { control: "text" },
		size: { control: "select", options: ["sm", "md", "lg"] },
		variant: { control: "select", options: ["plain", "outlined"] },
	},
};

export default meta;

type Story = StoryObj<typeof Result>;

export const Playground: Story = {
	args: { status: "success", title: "신청이 완료되었습니다", children: "확인 메일을 보냈습니다." },
};

/** status → (글리프, 톤) 표. 참조로 쓰므로 컴포넌트의 맵을 import 하지 않는다. */
const REF_PRESET = [
	{ status: "success", glyph: "success", tone: "success" },
	{ status: "danger", glyph: "error", tone: "danger" },
	{ status: "warn", glyph: "warning", tone: "warn" },
	{ status: "info", glyph: "info", tone: "info" },
	{ status: "404", glyph: "searchOff", tone: "warn" },
	{ status: "403", glyph: "lock", tone: "danger" },
	{ status: "500", glyph: "cloudOff", tone: "danger" },
] as const;

/**
 * status 7종 전수 — 글리프 **값**과 아이콘 **색**을 참조 스와치로 절대 대조한다.
 * 슬롯 유무만 보면 매핑 스왑(404↔403)을 못 잡고, 색을 상대비교하면 톤 오매핑을 못 잡는다.
 */
export const Statuses: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="grid grid-cols-2 gap-4">
			{REF_PRESET.map(({ status }) => (
				<Result key={status} status={status} title={status} size="sm" data-result={status} />
			))}
			<div className="sr-only">
				<span data-ref="success" className="text-success-text" />
				<span data-ref="danger" className="text-danger-text" />
				<span data-ref="warn" className="text-warn-text" />
				<span data-ref="info" className="text-info-text" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const icon = (k: string) =>
			canvasElement.querySelector<HTMLElement>(
				`[data-result="${k}"] span[aria-hidden="true"] [data-icon], [data-result="${k}"] span[data-icon]`,
			) as HTMLElement;
		const refColor = (k: string) =>
			getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-ref="${k}"]`) as HTMLElement).color;

		for (const { status, glyph, tone } of REF_PRESET) {
			await expect(icon(status), `${status} 아이콘을 찾지 못했습니다.`).not.toBeNull();
			await expect(icon(status).dataset["icon"] ?? icon(status).textContent, `${status} 글리프가 다릅니다.`).toBe(
				glyph,
			);
			await expect(getComputedStyle(icon(status)).color, `${status} 아이콘 톤이 ${tone} 이 아닙니다.`).toBe(
				refColor(tone),
			);
		}
	},
};

/**
 * **중복 구현 금지 가드** — Result 는 EmptyState 를 감싸므로 같은 size/variant 에서 컨테이너
 * 기하가 **완전히 같아야** 한다. 레이아웃을 인라인으로 재구현하면 여기서 갈라진다.
 */
export const WrapsEmptyState: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Result status="success" title="결과" size="md" variant="outlined" data-testid="result" />
			<EmptyState title="빈 상태" size="md" variant="outlined" data-testid="empty" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const r = getComputedStyle(canvas.getByTestId("result"));
		const e = getComputedStyle(canvas.getByTestId("empty"));

		// 접지 — EmptyState md/outlined 의 절대값(px-6 py-10 · gap-3 · 중앙 정렬).
		await expect(e.paddingLeft, "EmptyState md 좌측 패딩 전제가 깨졌습니다.").toBe("24px");
		await expect(e.paddingTop, "EmptyState md 상단 패딩 전제가 깨졌습니다.").toBe("40px");
		await expect(e.rowGap, "EmptyState md gap 전제가 깨졌습니다.").toBe("12px");
		await expect(e.textAlign, "EmptyState 중앙 정렬 전제가 깨졌습니다.").toBe("center");
		await expect(e.flexDirection, "EmptyState 세로 배치 전제가 깨졌습니다.").toBe("column");

		// Result 가 같은 컨테이너를 쓴다.
		await expect(r.paddingLeft, "Result 좌측 패딩이 EmptyState 와 다릅니다.").toBe(e.paddingLeft);
		await expect(r.paddingRight, "Result 우측 패딩이 EmptyState 와 다릅니다.").toBe(e.paddingRight);
		await expect(r.paddingTop, "Result 상단 패딩이 EmptyState 와 다릅니다.").toBe(e.paddingTop);
		await expect(r.paddingBottom, "Result 하단 패딩이 EmptyState 와 다릅니다.").toBe(e.paddingBottom);
		await expect(r.rowGap, "Result gap 이 EmptyState 와 다릅니다.").toBe(e.rowGap);
		await expect(r.textAlign, "Result 정렬이 EmptyState 와 다릅니다.").toBe(e.textAlign);
		await expect(r.flexDirection, "Result 배치가 EmptyState 와 다릅니다.").toBe(e.flexDirection);
		await expect(r.backgroundColor, "Result outlined 표면이 EmptyState 와 다릅니다.").toBe(e.backgroundColor);
		await expect(r.borderTopColor, "Result outlined 테두리가 EmptyState 와 다릅니다.").toBe(e.borderTopColor);
		await expect(r.borderTopWidth, "Result outlined 테두리 두께가 EmptyState 와 다릅니다.").toBe(e.borderTopWidth);
	},
};

/** Result 의 기본 크기는 lg(페이지급) — EmptyState 기본 md 와 갈린다. 절대값으로 고정. */
export const DefaultSizeIsLg: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Result status="404" title="페이지를 찾을 수 없습니다" data-testid="result" />,

	play: async ({ canvasElement }) => {
		const s = getComputedStyle(within(canvasElement).getByTestId("result"));

		await expect(s.paddingLeft, "Result 기본 크기가 lg(px-8)가 아닙니다.").toBe("32px");
		await expect(s.paddingTop, "Result 기본 크기가 lg(py-16)가 아닙니다.").toBe("64px");
	},
};

/** icon 3상태 — 미지정=status 기본 / null=끔 / 노드=그대로(일러스트 교체 경로). */
export const IconOverride: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Result status="success" title="기본" size="sm" data-result="default" />
			<Result status="success" title="끔" size="sm" icon={null} data-result="off" />
			<Result status="success" title="커스텀" size="sm" icon={<span data-custom>★</span>} data-result="custom" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const slot = (k: string) =>
			canvasElement.querySelector<HTMLElement>(`[data-result="${k}"] span[aria-hidden="true"]`);

		await expect(slot("default"), "기본 상태 아이콘이 없습니다.").not.toBeNull();
		await expect(slot("off"), "icon={null} 인데 아이콘 슬롯이 남았습니다.").toBeNull();
		await expect(
			canvasElement.querySelector('[data-result="custom"] [data-custom]'),
			"커스텀 아이콘이 렌더되지 않았습니다.",
		).not.toBeNull();
	},
};

/**
 * 슬롯 계약 상속 — 설명·액션이 렌더되고, falsy 슬롯(`action={false}`)은 **유령 간격**을 만들지
 * 않는다(EmptyState 의 `hasContent` 계약을 Result 가 그대로 물려받는지 확인).
 */
export const Slots: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<Result status="danger" title="실패" size="sm" action={<Button label="다시 시도" size="sm" />} data-result="full">
				잠시 후 다시 시도해 주세요.
			</Result>
			<Result status="danger" title="실패" size="sm" data-result="omitted" />
			<Result status="danger" title="실패" size="sm" action={false} data-result="falsy" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const el = (k: string) => canvasElement.querySelector<HTMLElement>(`[data-result="${k}"]`) as HTMLElement;

		await expect(canvas.getByText("잠시 후 다시 시도해 주세요."), "설명이 렌더되지 않았습니다.").toBeTruthy();
		await expect(canvas.getByRole("button", { name: "다시 시도" }), "액션이 렌더되지 않았습니다.").toBeTruthy();

		// falsy 액션은 생략과 동일해야 한다(자식 수·높이 절대 일치).
		await expect(el("falsy").children.length, "falsy 액션이 빈 슬롯을 만들었습니다.").toBe(
			el("omitted").children.length,
		);
		await expect(el("falsy").getBoundingClientRect().height, "falsy 액션이 유령 간격을 만들었습니다.").toBeCloseTo(
			el("omitted").getBoundingClientRect().height,
		);
	},
};

/**
 * `className` 과 rest 가 실제로 컨테이너까지 흐르는지.
 *
 * `Result` 는 `{...rest}` 를 `EmptyState` 에 넘기는 얇은 래퍼라, 그 스프레드가 사라져도 status·
 * 아이콘·레이아웃 가드는 **전부 통과한다** — 접근성 배선(`role="status"`)과 스타일 확장이 조용히
 * 죽는 자리다. `role` 은 `Result` 가 prop 을 두지 않고 rest 로만 열어 둔 경로라 특히 중요하다.
 *
 * className 은 `twMerge` 로 합쳐지므로 **덮어쓰기**(padding 교체)와 **가산**(신규 속성) 양쪽을 잰다.
 */
export const ClassNameAndRest: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Result status="success" title="완료" size="sm" className="p-10 opacity-50" role="status" data-testid="result" />
	),

	play: async ({ canvasElement }) => {
		const el = within(canvasElement).getByTestId("result");
		const s = getComputedStyle(el);

		// rest passthrough — data-testid 로 찾았다는 것 자체가 증거이고, role 은 접근성 배선이다.
		await expect(el.getAttribute("role"), "rest 의 role 이 컨테이너에 닿지 않았습니다.").toBe("status");

		// className 덮어쓰기 — size="sm"(px-4 py-6 = 16/24px)를 p-10(40px)이 twMerge 로 이긴다.
		await expect(s.paddingLeft, "className 의 p-10 이 size 패딩을 덮지 못했습니다.").toBe("40px");
		await expect(s.paddingTop, "className 의 p-10 이 size 패딩을 덮지 못했습니다.").toBe("40px");

		// className 가산 — 컴포넌트가 쓰지 않는 속성도 그대로 붙는다.
		await expect(s.opacity, "className 의 opacity-50 이 반영되지 않았습니다.").toBe("0.5");
	},
};

/** 상태 아이콘 슬롯은 장식(aria-hidden) — EmptyState 슬롯 계약 상속. */
export const DecorativeIcon: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Result status="info" title="안내" size="sm" data-result="deco" />,

	play: async ({ canvasElement }) => {
		const slot = canvasElement.querySelector<HTMLElement>('[data-result="deco"] span[aria-hidden="true"]');

		await expect(slot, "상태 아이콘 슬롯이 없습니다.").not.toBeNull();
		await expect(slot?.getAttribute("aria-hidden"), "상태 아이콘 슬롯이 aria-hidden 이 아닙니다.").toBe("true");
	},
};
