import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Alert } from "../../../primitives/alert/Alert.tsx";
import { Button } from "../../../primitives/Button.tsx";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

// 1x1 투명 GIF — 네트워크 없이 확실히 로드된다. 42바이트 전체가 있어야 하고, 특히 끝의
// 트레일러(0x3b)가 빠지면 브라우저가 디코드에 실패해 문서에 깨진 이미지 아이콘이 남는다.
const TRANSPARENT_GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const closeSpy = fn();

const meta = {
	component: Alert,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["color", "title"] },
	},
	argTypes: {
		color: { control: "select", options: ["default", "danger", "warn", "success", "info"] },
		title: { control: "text" },
		live: { control: "select", options: [undefined, "polite", "assertive"] },
	},
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: { color: "info", title: "제목", children: "본문 메시지입니다." },
};

/** 옅은 상태 바탕에 상태 글자. 모양은 이것 하나다. */
export const Colors: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2">
			{(["default", "danger", "warn", "success", "info"] as const).map((color) => (
				<Alert key={color} color={color} title={`${color} 제목`} data-alert={color}>
					본문
				</Alert>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const look = (color: string) => {
			const { backgroundColor, color: text } = getComputedStyle(
				canvasElement.querySelector(`[data-alert="${color}"]`)!,
			);
			return [backgroundColor, text];
		};
		await expect(look("default")).toEqual([uiColor("track"), uiColor("fg")]);
		for (const color of ["danger", "warn", "success", "info"]) {
			await expect(look(color), color).toEqual([uiColor(`${color}-soft`), uiColor(`${color}-text`)]);
		}
	},
};

/** 할 일은 오른쪽, 좁으면 아래다. 글 첫 줄과 아이콘과 단추의 가운데가 맞는다. */
export const ActionPlacement: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2">
			{[480, 240].map((width) => (
				<div key={width} data-width={width} style={{ width }}>
					<Alert
						color="danger"
						onClose={() => {}}
						action={<Button size="sm" label="다시 시도" color="neutral" onClick={() => {}} />}
					>
						목록을 불러오지 못했습니다.
					</Alert>
				</div>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const parts = (width: number) => {
			const row = within(canvasElement.querySelector<HTMLElement>(`[data-width="${width}"]`) as HTMLElement);
			return {
				text: row.getByText("목록을 불러오지 못했습니다.").getBoundingClientRect(),
				button: row.getByRole("button", { name: "다시 시도" }).getBoundingClientRect(),
				close: row.getByRole("button", { name: "닫기" }).getBoundingClientRect(),
			};
		};
		const middle = (rect: DOMRect) => rect.top + rect.height / 2;

		const icon = canvasElement.querySelector("[data-icon]") as Element;
		await expect(icon.getBoundingClientRect().height, "아이콘은 글자 크기를 따른다").toBe(16);

		const wide = parts(480);
		await expect(wide.button.left).toBeGreaterThan(wide.text.right - 1);
		await expect(Math.abs(middle(wide.button) - middle(wide.text))).toBeLessThan(1);
		await expect(Math.abs(middle(wide.button) - middle(wide.close))).toBeLessThan(1);

		const narrow = parts(240);
		await expect(narrow.button.top).toBeGreaterThanOrEqual(narrow.text.bottom);
	},
};

/** 크기 3단계. 한 줄짜리의 높이는 글 한 줄 + 위아래 여백이다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Alert data-alert="one">한 줄</Alert>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const boxes = readDensities(canvasElement, (row) => boxOf(row.getByText("한 줄").closest("[data-alert]")!));
		await expect(boxes).toEqual(["31.5px/13px/10px/5px", "37px/14px/12px/6px", "48px/16px/16px/8px"]);
	},
};

export const DefaultIcon: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2 p-4">
			<Alert color="success" data-alert="success">
				저장됨
			</Alert>
			<Alert data-alert="default">기본 아이콘 없음</Alert>
			<Alert color="danger" icon={null} data-alert="danger-suppressed">
				아이콘 끔
			</Alert>
			<Alert color="info" icon={<span data-custom-icon>★</span>} data-alert="info-custom">
				커스텀 아이콘
			</Alert>
			<Alert color="danger" data-alert="danger-default">
				위험 기본 아이콘
			</Alert>
			<Alert color="warn" data-alert="warn-default">
				경고 기본 아이콘
			</Alert>
			<Alert color="info" data-alert="info-default">
				정보 기본 아이콘
			</Alert>
		</div>
	),
	play: async ({ canvasElement }) => {
		const q = (sel: string) => canvasElement.querySelector<HTMLElement>(sel);
		const iconSlot = (k: string) => q(`[data-alert="${k}"] span[aria-hidden="true"]`);
		const glyphOf = (k: string) => iconSlot(k)?.querySelector("[data-icon]")?.getAttribute("data-icon");

		// success 는 기본 상태 아이콘을 갖는다(material-symbols 렌더).
		await expect(iconSlot("success"), "success 에 기본 아이콘 슬롯이 없습니다.").not.toBeNull();
		// 회색은 뜻이 없어 기본 아이콘이 없다.
		await expect(iconSlot("default"), "default 에 불필요한 기본 아이콘이 붙었습니다.").toBeNull();
		// icon={null} 은 기본 아이콘을 끈다.
		await expect(iconSlot("danger-suppressed"), "icon={null} 인데 아이콘이 남았습니다.").toBeNull();
		// 커스텀 아이콘은 슬롯 안에 그대로.
		await expect(
			q('[data-alert="info-custom"] [data-custom-icon]'),
			"커스텀 아이콘이 렌더되지 않았습니다.",
		).not.toBeNull();

		// 색별 기본 글리프 값 — 슬롯 유무만으로는 "아이콘이 있다"까지만 보증하고
		// "그 아이콘이 맞는 글리프"까지는 보증하지 못한다. DEFAULT_ALERT_ICON 매핑이
		// 어긋나면(예: danger↔warn 스왑) 슬롯 존재 가드는 통과해도 여긴 잡힌다
		// (WCAG 1.4.1 — 색이 아니라 아이콘이 의미를 나른다).
		await expect(glyphOf("success"), "success 기본 아이콘 글리프가 다릅니다.").toBe("success");
		await expect(glyphOf("danger-default"), "danger 기본 아이콘 글리프가 다릅니다.").toBe("error");
		await expect(glyphOf("warn-default"), "warn 기본 아이콘 글리프가 다릅니다.").toBe("warning");
		await expect(glyphOf("info-default"), "info 기본 아이콘 글리프가 다릅니다.").toBe("info");
	},
};

/**
 * 아이콘 슬롯은 무조건 장식(aria-hidden) — 접근명 오염 방지. Toast·Menu 의
 * DecorativeIconSlot 가드와 짝. icon 의 타입이 ReactNode 라 Icon 의 자체 보호를
 * 못 받는 노드(<img alt>·이모지 span)도 오므로 래퍼가 aria-hidden 을 강제한다.
 */
export const DecorativeIconSlot: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Alert color="warn" icon={<img src={TRANSPARENT_GIF} alt="침입 텍스트" />} title="제목" data-alert="warn">
			본문
		</Alert>
	),
	play: async ({ canvasElement }) => {
		const slot = canvasElement.querySelector<HTMLElement>('[data-alert="warn"] span[aria-hidden="true"]');
		await expect(slot, "아이콘 슬롯이 없습니다.").not.toBeNull();
		await expect(slot?.getAttribute("aria-hidden"), "아이콘 슬롯이 aria-hidden 이 아닙니다.").toBe("true");
		// 슬롯이 aria-hidden 이면 그 안의 img alt 텍스트가 접근성 트리에서 빠진다.
		const img = slot?.querySelector<HTMLImageElement>("img[alt='침입 텍스트']");
		await expect(img, "테스트 전제(img)가 슬롯 안에 없습니다.").not.toBeNull();

		// 픽스처 이미지는 **실제로 디코드돼야** 한다. 이 스토리는 Tests/ 가 아니라 사용자에게
		// 보이는 문서라, 깨진 data URI 는 문서에 깨진 이미지 아이콘을 남긴다. 잘린 GIF 로도
		// `img` 존재 단언은 통과하므로 이 줄이 없으면 결함이 조용히 샌다(실제로 샜다).
		await waitFor(() =>
			expect(img?.naturalWidth, "픽스처 이미지가 디코드되지 않았습니다 — data URI 가 깨졌습니다.").toBeGreaterThan(0),
		);
	},
};

/**
 * falsy 슬롯이 **유령 간격**을 남기지 않는다.
 *
 * 호출자는 `action={권한 && <Button/>}` · `icon={x ? <Icon/> : null}` 로 쓴다. `!== undefined` 로만
 * 판정하면 그때 넘어오는 `false`/`null` 이 빈 래퍼를 렌더해 간격과 높이를 잡아먹는다.
 */
export const FalsySlots: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-[600px]">
			<Alert data-alert="omitted">본문</Alert>
			<Alert action={false} data-alert="action-false">
				본문
			</Alert>
			<Alert icon={false} data-alert="icon-false">
				본문
			</Alert>
			<Alert action={<span>실행</span>} data-alert="action-real">
				본문
			</Alert>
		</div>
	),

	play: async ({ canvasElement }) => {
		const measure = (name: string) => {
			const root = canvasElement.querySelector<HTMLElement>(`[data-alert="${name}"]`) as HTMLElement;
			const text = within(root).getByText("본문").getBoundingClientRect();
			return [root.getBoundingClientRect().height, text.left, text.width];
		};
		await expect(measure("action-false")).toEqual(measure("omitted"));
		await expect(measure("icon-false")).toEqual(measure("omitted"));
		// 진짜 내용을 주면 달라진다 — 재는 방법이 둔하지 않다는 증거다.
		await expect(measure("action-real")).not.toEqual(measure("omitted"));
	},
};

/**
 * onClose 유무로 닫기 버튼 렌더 여부가 갈린다(Toast 패턴). 접근명은 closeLabel.
 */
export const Dismiss: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2 p-4">
			<Alert color="info" data-alert="no-close">
				닫기 버튼 없음
			</Alert>
			<Alert color="info" closeLabel="공지 닫기" onClose={closeSpy} data-alert="with-close">
				닫기 가능
			</Alert>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// onClose 없으면 닫기 버튼도 없다.
		await expect(
			canvasElement.querySelector('[data-alert="no-close"] button'),
			"onClose 가 없는데 버튼이 렌더됐습니다.",
		).toBeNull();
		// onClose 있으면 접근명이 closeLabel 인 버튼.
		const closeBtn = canvas.getByRole("button", { name: "공지 닫기" });
		await expect(closeBtn, "닫기 버튼 접근명이 closeLabel 이 아닙니다.").toBeTruthy();
		// 클릭 → onClose 호출.
		closeSpy.mockClear();
		await userEvent.click(closeBtn);
		await expect(closeSpy, "닫기 클릭이 onClose 를 호출하지 않았습니다.").toHaveBeenCalled();
	},
};

/**
 * 기본은 비-live(정적 "Callout" 용법이 마운트 시 발화하지 않는다). live 로만
 * role/aria-live 를 opt-in — polite→status, assertive→alert.
 */
export const LiveRegion: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2 p-4">
			<Alert color="info" data-alert="static">
				정적(기본)
			</Alert>
			<Alert color="info" live="polite" data-alert="polite">
				polite
			</Alert>
			<Alert color="danger" live="assertive" data-alert="assertive">
				assertive
			</Alert>
		</div>
	),
	play: async ({ canvasElement }) => {
		const el = (k: string) => canvasElement.querySelector<HTMLElement>(`[data-alert="${k}"]`) as HTMLElement;
		// 기본은 role/aria-live 없음 — 정적 Callout 이 마운트 시 발화하지 않는다.
		await expect(el("static").getAttribute("role"), "정적 Alert 에 role 이 붙었습니다.").toBeNull();
		await expect(el("static").getAttribute("aria-live"), "정적 Alert 에 aria-live 가 붙었습니다.").toBeNull();
		// polite → status.
		await expect(el("polite").getAttribute("role")).toBe("status");
		await expect(el("polite").getAttribute("aria-live")).toBe("polite");
		// assertive → alert.
		await expect(el("assertive").getAttribute("role")).toBe("alert");
		await expect(el("assertive").getAttribute("aria-live")).toBe("assertive");
	},
};

/** 닫기 단추가 제목 첫 줄의 가운데에 맞고, 알림의 높이를 키우지 않는다. */
export const CloseButtonAlign: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-2">
			<Alert title="제목" onClose={() => {}} data-alert="close">
				본문
			</Alert>
			<Alert title="제목" data-alert="plain">
				본문
			</Alert>
		</div>
	),
	play: async ({ canvasElement }) => {
		const root = (name: string) => canvasElement.querySelector<HTMLElement>(`[data-alert="${name}"]`) as HTMLElement;
		const title = within(root("close")).getByText("제목").getBoundingClientRect();
		const button = within(root("close")).getByRole("button", { name: "닫기" }).getBoundingClientRect();
		await expect(Math.abs(title.top + title.height / 2 - (button.top + button.height / 2))).toBeLessThan(1);
		await expect(root("close").getBoundingClientRect().height).toBe(root("plain").getBoundingClientRect().height);
	},
};

/**
 * live 미지정 시 호출자가 rest 로 준 role 이 **보존**돼야 한다. `Alert.tsx` 의 조건부 스프레드가
 * 이 가드의 load-bearing 지점이다 — `role={undefined}` 를 항상 스프레드하면 여기서 잡힌다.
 * `Banner` 에는 같은 가드가 있었고 `Alert` 에만 없었다(3-A 스윕 이월).
 */
export const RestRolePreserved: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Alert color="info" role="note" data-alert="rest-role">
			호출자 role 보존
		</Alert>
	),
	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector<HTMLElement>('[data-alert="rest-role"]') as HTMLElement;

		await expect(el.getAttribute("role"), "호출자 role 이 덮어써졌습니다.").toBe("note");
	},
};
