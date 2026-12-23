import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { Result } from "../../components/result/Result.tsx";
import { Alert } from "../../primitives/alert/Alert.tsx";
import { Banner } from "../../primitives/banner/Banner.tsx";
import { Button } from "../../primitives/Button.tsx";
import { createToaster } from "../../primitives/toast/toaster.ts";
import { ToastRegion } from "../../primitives/toast/ToastRegion.tsx";

/**
 * 회귀 가드 — 색별 기본 상태 아이콘 맵(`DEFAULT_STATUS_ICON`) 공유 추출.
 *
 * 참조표는 **공유 맵을 import 하지 않고** 독립적으로 하드코딩한다. 맵이 드리프트하면
 * 참조는 그대로이고 소비자 렌더만 바뀌어 **소비자 가드가 전부 FAIL** 한다.
 * ("서로 다르다≠옳다" 금지 — 절대값으로 단언.)
 *
 * 슬롯 유무만 재면 매핑 스왑(danger↔warn)을 못 잡는다 — 색이 아니라 아이콘이 의미를
 * 나르므로(WCAG 1.4.1) 글리프 **값**까지 대조한다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/** 독립 참조표 — DEFAULT_STATUS_ICON 을 참조하지 않는다. */
const REF_GLYPH = {
	success: "success",
	danger: "error",
	warn: "warning",
	info: "info",
} as const;

/** 기본 아이콘이 **없어야** 하는 색(의미색이 아니다). */
const REF_NO_GLYPH = ["default"] as const;

export const AlertGlyphs: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2 p-4">
			{(["success", "danger", "warn", "info", "default"] as const).map((color) => (
				<Alert key={color} color={color} data-status-alert={color}>
					{color}
				</Alert>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const slot = (color: string) =>
			canvasElement.querySelector<HTMLElement>(`[data-status-alert="${color}"] span[aria-hidden="true"]`);

		for (const [color, glyph] of Object.entries(REF_GLYPH)) {
			await expect(
				slot(color)?.querySelector("[data-icon]")?.getAttribute("data-icon"),
				`Alert ${color} 기본 글리프가 참조표와 다릅니다.`,
			).toBe(glyph);
		}

		for (const color of REF_NO_GLYPH) {
			await expect(slot(color), `Alert ${color} 에 불필요한 기본 아이콘이 붙었습니다.`).toBeNull();
		}
	},
};

// 스토리 전용 토스터 — 싱글톤을 쓰면 스토리 간에 큐가 새고, 기본 wrapUpdate 의
// View Transition 이 play 함수의 타이밍에 노출된다(ToastRegion.stories 관례).
const statusToaster = createToaster({ wrapUpdate: (update) => update() });

/** 색별로 하나씩 띄우고 지우며 순차 검사한다(동시에 띄우면 접근명이 겹쳐 조회가 흔들린다). */
export const ToastGlyphs: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2 p-4">
			{(["success", "danger", "warn", "info", "default"] as const).map((color) => (
				<Button key={color} label={`t-${color}`} onPress={() => statusToaster({ title: `t-${color}`, color })} />
			))}
			<ToastRegion queue={statusToaster.queue} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		statusToaster.clear();

		for (const [color, glyph] of Object.entries(REF_GLYPH)) {
			await userEvent.click(canvas.getByRole("button", { name: `t-${color}` }));
			const toastEl = await screen.findByRole("alertdialog", { name: `t-${color}` });
			const iconSlot = toastEl.querySelector<HTMLElement>(':scope > span[aria-hidden="true"]');

			await expect(
				iconSlot?.querySelector("[data-icon]")?.getAttribute("data-icon"),
				`Toast ${color} 기본 글리프가 참조표와 다릅니다.`,
			).toBe(glyph);

			statusToaster.clear();
			await waitFor(() => expect(screen.queryByRole("alertdialog", { name: `t-${color}` })).toBeNull());
		}

		// 의미색이 아닌 색에는 기본 아이콘이 없다.
		await userEvent.click(canvas.getByRole("button", { name: "t-default" }));
		const plainToast = await screen.findByRole("alertdialog", { name: "t-default" });

		await expect(
			plainToast.querySelector(':scope > span[aria-hidden="true"]'),
			"Toast default 에 불필요한 기본 아이콘이 붙었습니다.",
		).toBeNull();

		statusToaster.clear();
	},
};

export const BannerGlyphs: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2 p-4">
			{(["success", "danger", "warn", "info", "default"] as const).map((color) => (
				<Banner key={color} color={color} data-status-banner={color}>
					{color}
				</Banner>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const slot = (color: string) =>
			canvasElement.querySelector<HTMLElement>(`[data-status-banner="${color}"] span[aria-hidden="true"]`);

		for (const [color, glyph] of Object.entries(REF_GLYPH)) {
			await expect(
				slot(color)?.querySelector("[data-icon]")?.getAttribute("data-icon"),
				`Banner ${color} 기본 글리프가 참조표와 다릅니다.`,
			).toBe(glyph);
		}

		for (const color of REF_NO_GLYPH) {
			await expect(slot(color), `Banner ${color} 에 불필요한 기본 아이콘이 붙었습니다.`).toBeNull();
		}
	},
};

/**
 * Result 는 status 4종(success·danger·warn·info)의 글리프를 공유 맵에서 읽는다.
 * HTTP 코드 3종은 Result 소유라 이 참조표의 대상이 아니다(Result.stories 가 잰다).
 */
export const ResultGlyphs: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="grid grid-cols-2 gap-2 p-4">
			{(["success", "danger", "warn", "info"] as const).map((status) => (
				<Result key={status} status={status} title={status} size="sm" data-status-result={status} />
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const slot = (status: string) =>
			canvasElement.querySelector<HTMLElement>(`[data-status-result="${status}"] span[aria-hidden="true"]`);

		for (const [status, glyph] of Object.entries(REF_GLYPH)) {
			await expect(
				slot(status)?.querySelector("[data-icon]")?.getAttribute("data-icon"),
				`Result ${status} 글리프가 참조표와 다릅니다.`,
			).toBe(glyph);
		}
	},
};
