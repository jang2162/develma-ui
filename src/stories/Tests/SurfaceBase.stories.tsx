import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, within } from "storybook/test";

import { EmptyState } from "../../components/empty-state/EmptyState.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Card } from "../../primitives/card/Card.tsx";
import { FileUpload } from "../../primitives/file-upload/FileUpload.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";

/**
 * 회귀 가드 — 중립 인라인 표면 `SURFACE_BASE` 공유 추출.
 *
 * 참조 스와치는 **상수를 참조하지 않고** 기대 클래스를 독립적으로 나열한다. 공유 base 가
 * 드리프트하면 참조는 그대로이고 소비자만 값이 바뀌어 **소비자 가드가 함께 FAIL** 한다.
 * ("서로 다르다≠옳다" 금지 — 참조 스와치 + 절대값으로 단언.)
 *
 * `OVERLAY_SURFACE_BASE` 는 `SURFACE_BASE` 위에 **합성**되므로, 합성이 오버레이의 정체성
 * (`text-fg` · `outline-none`)을 잃지 않았는지도 함께 잰다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/** 독립 참조 스와치 클래스 — SURFACE_BASE 를 참조하지 않는다. */
const REF_CLASS = "bg-card border-border border";

/** 참조 스와치 자체를 절대값으로 접지(grounding)한다. */
const groundRef = async (ref: HTMLElement) => {
	const s = getComputedStyle(ref);
	await expect(s.borderTopWidth, "참조 스와치 테두리 두께가 1px 이 아닙니다.").toBe("1px");
	await expect(s.borderTopStyle, "참조 스와치 테두리 스타일이 solid 가 아닙니다.").toBe("solid");

	/*
	 * 이 한 줄만 negative 인 이유 — 저장소 규율이 금지하는 것은 상대비교로 **정합성**을 주장하는
	 * 것("서로 다르다≠옳다")이고, 여기서 재는 것은 정합성이 아니라 **참조 스와치 자신이 살아
	 * 있는가**(bg-card 이 실제 규칙을 만들었는가)뿐이다. 정합성은 아래 `assertMatchesRef` 가
	 * 소비자↔참조 절대 대조로 잰다.
	 *
	 * 라이트/다크에서 bg-card 의 실제 rgb 가 달라 절대값을 한쪽으로 못 박으면 테마 토글
	 * 스토리에서 거짓 실패가 난다 — 그래서 "투명이 아님"이 이 자리의 정확한 접지다.
	 */
	await expect(s.backgroundColor, "참조 스와치 배경이 투명입니다(bg-card 미적용).").not.toBe("rgba(0, 0, 0, 0)");
};

/** 소비자가 참조 스와치와 표면 코어 값을 일치시키는지 대조. */
const assertMatchesRef = async (el: HTMLElement, ref: HTMLElement, label: string) => {
	const r = getComputedStyle(ref);
	const s = getComputedStyle(el);

	await expect(s.backgroundColor, `${label} 배경이 공유 표면과 다릅니다.`).toBe(r.backgroundColor);
	await expect(s.borderTopColor, `${label} 테두리 색이 공유 표면과 다릅니다.`).toBe(r.borderTopColor);
	await expect(s.borderTopWidth, `${label} 테두리 두께가 공유 표면과 다릅니다.`).toBe(r.borderTopWidth);
	await expect(s.borderTopStyle, `${label} 테두리 스타일이 공유 표면과 다릅니다.`).toBe(r.borderTopStyle);
};

export const InlineConsumers: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4 p-4">
			{/* 독립 참조 스와치 — SURFACE_BASE 를 참조하지 않는다. */}
			<div data-testid="ref" className={REF_CLASS}>
				참조
			</div>
			<Card variant="outlined" data-testid="card">
				카드
			</Card>
			<EmptyState variant="outlined" title="빈 상태" data-testid="empty" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = canvas.getByTestId("ref");

		await groundRef(ref);
		await assertMatchesRef(canvas.getByTestId("card"), ref, "Card outlined");
		await assertMatchesRef(canvas.getByTestId("empty"), ref, "EmptyState outlined");
	},
};

/**
 * `FileUpload` 선택 파일 타일 — 같은 3-유틸리티 묶음을 인라인으로 갖고 있던 네 번째 자리다.
 *
 * 소비자마다 **스토리를 나눈다**(`tests/StatusIcon` 과 같은 형태). 한 `play` 에 몰아넣으면
 * 앞 단언에서 멈춰 어느 소비자가 공유 base 에 실제로 물려 있는지 구분되지 않는다.
 */
export const FileUploadTile: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4 p-4">
			{/* 독립 참조 스와치 — SURFACE_BASE 를 참조하지 않는다. */}
			<div data-testid="ref" className={REF_CLASS}>
				참조
			</div>
			{/* `File` 은 브라우저 런타임 생성자라 모듈 최상위가 아니라 렌더 시점에 만든다. */}
			<FileUpload defaultValue={[new File(["x"], "보고서.pdf", { type: "application/pdf" })]} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = canvas.getByTestId("ref");

		await groundRef(ref);

		// 타일은 `<li>` 라 testid 를 달 자리가 없다 — 파일명에서 거슬러 올라간다.
		const tile = canvas.getByText("보고서.pdf").closest("li");
		await expect(tile, "FileUpload 선택 파일 타일을 찾지 못했습니다.").not.toBeNull();
		await assertMatchesRef(tile as HTMLElement, ref, "FileUpload 파일 타일");
	},
};

/**
 * 오버레이 합성 경로 — `OVERLAY_SURFACE_BASE` 가 `SURFACE_BASE` 위에 얹혀도 표면 코어가 같고,
 * 오버레이 고유분(본문 색·`outline-none`)이 살아 있어야 한다.
 */
export const OverlayComposition: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="p-4">
			<div data-testid="ref" className={REF_CLASS}>
				참조
			</div>
			<div data-testid="ref-text" className="text-fg">
				본문색 참조
			</div>
			<Popover>
				<PopoverTrigger>
					<Button label="열기" />
				</PopoverTrigger>
				<PopoverContent aria-label="패널">
					<span data-testid="panel-content">내용</span>
				</PopoverContent>
			</Popover>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = canvas.getByTestId("ref");
		const refText = canvas.getByTestId("ref-text");

		await groundRef(ref);

		// 오버레이는 포털로 나가므로 screen 으로 조회한다.
		await userEvent.click(canvas.getByRole("button", { name: "열기" }));
		const content = await screen.findByTestId("panel-content");
		// PopoverContent 는 AriaPopover(패널) > Dialog > children 구조다.
		const panel = content.parentElement?.parentElement as HTMLElement;

		await expect(panel, "오버레이 패널을 찾지 못했습니다.").not.toBeNull();
		await assertMatchesRef(panel, ref, "Popover 패널");

		// 합성이 오버레이 고유분을 잃지 않았는지.
		await expect(getComputedStyle(panel).color, "오버레이 본문 색이 사라졌습니다.").toBe(
			getComputedStyle(refText).color,
		);

		/*
		 * `outline-none` 은 `outlineStyle` 로 재면 **안 잡힌다** — `none` 은 CSS 초기값이라 유틸리티가
		 * 없어도 그대로 `"none"` 이다(실제로 변이 시험이 이 단언을 무증상 통과했다). Tailwind v4 에서
		 * `outline-none` 이 유일하게 하는 일은 `--tw-outline-style` 을 `none` 으로 **고정**하는 것이고,
		 * 그 프로퍼티는 `@property ... initial-value: solid` 로 등록돼 있어 유틸리티가 없으면 `solid` 로
		 * 읽힌다. 그러므로 커스텀 프로퍼티 자체를 절대값으로 재는 것만이 진짜 가드다.
		 */
		await expect(
			getComputedStyle(panel).getPropertyValue("--tw-outline-style").trim(),
			"오버레이 outline-none 이 사라졌습니다(--tw-outline-style 미고정).",
		).toBe("none");
	},
};
