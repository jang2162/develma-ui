import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useRef } from "react";
import { useLandmark } from "react-aria";
import { flushSync } from "react-dom";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { createToaster, toast, viewTransitionWrapUpdate } from "../../../primitives/toast/toaster.ts";
import { ToastRegion } from "../../../primitives/toast/ToastRegion.tsx";
import { colorDifference, contrastRatio, deltaE00 } from "../../test-utils/colorMetrics.ts";
import { eventually } from "../../test-utils/eventually.ts";
import { settleMotion } from "../../test-utils/motion.ts";
import { hoverTrigger } from "../../test-utils/pointerModality.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";
import { trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

// controls.include/argTypes 는 prop 이 늘어날 때마다 함께 늘린다.
const meta: Meta<typeof ToastRegion> = {
	component: ToastRegion,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: ["placement", "closeLabel", "aria-label"],
		},
	},

	argTypes: {
		placement: {
			control: "select",
			options: ["top-start", "top", "top-end", "bottom-start", "bottom", "bottom-end"],
		},

		closeLabel: { control: "text" },

		// 리전 랜드마크 접근명 — 공개 prop 이므로 컨트롤로도 노출한다.
		"aria-label": { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof ToastRegion>;

// 스토리마다 자기 토스터를 만든다 — 싱글톤을 쓰면 스토리 간 큐가 새고,
// 기본 wrapUpdate 의 View Transition 이 play 함수의 타이밍에 노출된다.
const playgroundToaster = createToaster({ wrapUpdate: (update) => update() });

export const Playground: Story = {
	render: (args) => (
		<>
			<Button label="알림 띄우기" onPress={() => playgroundToaster({ title: "저장했습니다" })} />
			<ToastRegion {...args} queue={playgroundToaster.queue} />
		</>
	),

	play: async () => {
		playgroundToaster.clear();

		// 초기: 리전이 렌더되지 않는다(RAC 는 visibleToasts 가 0 이면 null 을 반환)
		await expect(screen.queryByRole("alertdialog")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));

		// 접근명은 title 과 정확히 일치해야 한다
		const toastEl = await screen.findByRole("alertdialog", { name: "저장했습니다" });
		await expect(toastEl).toBeInTheDocument();

		// 랜드마크 리전이 접근명을 갖는다
		await expect(screen.getByRole("region", { name: "알림" })).toBeInTheDocument();
	},
};

const closeToaster = createToaster({ wrapUpdate: (update) => update() });

export const CloseButton: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => closeToaster({ title: "닫을 수 있습니다" })} />
			<ToastRegion queue={closeToaster.queue} />
		</>
	),

	play: async () => {
		closeToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));

		await screen.findByRole("alertdialog", { name: "닫을 수 있습니다" });

		// 닫기 버튼의 접근명은 closeLabel 기본값을 따른다
		const closeButton = screen.getByRole("button", { name: "닫기" });
		await userEvent.click(closeButton);

		// 테스트 토스터의 wrapUpdate 는 동기(update => update())라서 클릭이 끝난 시점에 이미
		// 제거가 반영돼 있다 — waitForElementToBeRemoved(element) 는 이 경우 이미 떨어져
		// 나간 노드의 조상 체인을 놓쳐 타임아웃으로 오판하므로(testing-library 쪽 한계),
		// "이미 없음"을 바로 확인하는 쪽이 더 정확하다.
		await expect(screen.queryByRole("alertdialog")).toBeNull();
	},
};

const customCloseLabelToaster = createToaster({ wrapUpdate: (update) => update() });

export const CustomCloseLabel: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => customCloseLabelToaster({ title: "라벨 교체" })} />
			<ToastRegion queue={customCloseLabelToaster.queue} closeLabel="Dismiss" />
		</>
	),

	play: async () => {
		customCloseLabelToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		await screen.findByRole("alertdialog", { name: "라벨 교체" });

		await expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
		await expect(screen.queryByRole("button", { name: "닫기" })).toBeNull();
	},
};

const descriptionToaster = createToaster({ wrapUpdate: (update) => update() });

export const WithDescription: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button
				label="알림 띄우기"
				onPress={() =>
					descriptionToaster({
						title: "항목을 삭제했습니다",
						description: "휴지통에서 복원할 수 있습니다",
					})
				}
			/>
			<ToastRegion queue={descriptionToaster.queue} />
		</>
	),

	play: async () => {
		descriptionToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));

		// 접근명에는 title 만 들어간다 — description 은 describedby 로 분리된다
		const toastEl = await screen.findByRole("alertdialog", { name: "항목을 삭제했습니다" });

		await expect(toastEl).toHaveAccessibleDescription("휴지통에서 복원할 수 있습니다");

		// aria-describedby 가 실제 요소를 가리킨다
		const describedBy = toastEl.getAttribute("aria-describedby");
		await expect(describedBy).toBeTruthy();
		await expect(document.getElementById(describedBy as string)).toHaveTextContent("휴지통에서 복원할 수 있습니다");
	},
};

const colorToaster = createToaster({ maxVisibleToasts: 10, wrapUpdate: (update) => update() });

// 6 개 semantic 색. default 는 표면 전략이 달라(OVERLAY_SURFACE_BASE 소비) 따로 단언한다.
const STATUS_TOAST_COLORS = ["danger", "warn", "success", "info"] as const;

/** 뜻이 없는 토스트는 떠 있는 창의 바탕, 나머지는 상태의 옅은 바탕에 그 글자색이다. */
export const Colors: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Button label="중립" onPress={() => colorToaster({ title: "중립 알림" })} />
			{STATUS_TOAST_COLORS.map((color) => (
				<Button key={color} label={color} onPress={() => colorToaster({ title: `${color} 알림`, color })} />
			))}
			<ToastRegion queue={colorToaster.queue} />
		</>
	),
	play: async () => {
		colorToaster.clear();
		const look = async (button: string, name: string) => {
			await userEvent.click(screen.getByRole("button", { name: button }));
			const style = getComputedStyle(await screen.findByRole("alertdialog", { name }));
			return [style.backgroundColor, style.color];
		};
		await expect(await look("중립", "중립 알림")).toEqual([uiColor("popover"), uiColor("fg")]);
		for (const color of STATUS_TOAST_COLORS) {
			await expect(await look(color, `${color} 알림`), color).toEqual([
				uiColor(`${color}-soft`),
				uiColor(`${color}-text`),
			]);
		}
	},
};

const descColorToaster = createToaster({ maxVisibleToasts: 10, wrapUpdate: (update) => update() });

/**
 * 색별 설명 muted 토큰. `default` 만 surface 계열을 쓴다 — 무채색 muted 는
 * `--color-on-surface-caption` 이 이미 같은 역할이라 새 토큰을 만들지 않았다.
 */
const DESCRIPTION_COLOR_TOKENS = [
	["default", "text-muted"],
	["danger", "text-danger-text"],
	["warn", "text-warn-text"],
	["success", "text-success-text"],
	["info", "text-info-text"],
] as const;

/** 이 스토리들이 띄우는 toast 하나를 잡아 제목·설명 엘리먼트까지 돌려준다. */
const showToastWithDescription = async (color: (typeof DESCRIPTION_COLOR_TOKENS)[number][0]) => {
	await userEvent.click(screen.getByRole("button", { name: color }));

	const panel = await screen.findByRole("alertdialog", { name: `${color} 제목` });

	// 제목·설명은 RAC 이 aria-labelledby/-describedby 로 가리키는 그 요소를 쓴다 —
	// querySelector 로 찍으면 DOM 순서가 바뀔 때 조용히 다른 노드를 잰다.
	const title = document.getElementById(panel.getAttribute("aria-labelledby") as string) as HTMLElement;
	const description = document.getElementById(panel.getAttribute("aria-describedby") as string) as HTMLElement;

	return { panel, title, description };
};

/**
 * 회귀 가드 — 설명 텍스트 색이 **토큰**이다(불투명도 합성이 아니다).
 *
 * 옛 구현은 `opacity-80` 으로 본문색을 흐려 색을 만들었다. **그 결함은
 * `getComputedStyle(el).color` 로는 보이지 않는다** — `opacity` 는 색이 아니라 합성
 * 프로퍼티라 계산 `color` 는 상속받은 `on-{c}-container` 그대로 나오고(재현 실측: 설명·패널·
 * 참조 스와치가 셋 다 `rgb(69, 41, 0)`), 실제 화면 색은 페인트 시점에 배경과 섞여 만들어진다.
 *
 * 그래서 이 가드는 **참조 스와치 절대 대조 + `opacity === "1"`** 두 조각이다.
 * `opacity` 단언을 빼면 **교정 전 코드도 그대로 통과한다** — 색 단언만으로는 이빨이 없다.
 */
export const DescriptionColorTokens: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			{DESCRIPTION_COLOR_TOKENS.map(([color]) => (
				<Button
					key={color}
					label={color}
					onPress={() => descColorToaster({ title: `${color} 제목`, description: `${color} 설명`, color })}
				/>
			))}
			{DESCRIPTION_COLOR_TOKENS.map(([color, token]) => (
				<span key={color} data-testid={`ref-${color}`} className={token} />
			))}
			<ToastRegion queue={descColorToaster.queue} />
		</>
	),

	play: async ({ canvasElement }) => {
		descColorToaster.clear();

		for (const [color] of DESCRIPTION_COLOR_TOKENS) {
			const { description } = await showToastWithDescription(color);

			const swatch = canvasElement.querySelector<HTMLElement>(`[data-testid="ref-${color}"]`) as HTMLElement;
			const swatchColor = getComputedStyle(swatch).color;

			// 참조 접지 ① — 스와치가 색을 못 읽는 상태면 아래 대조가 정의상 통과한다.
			await expect(swatchColor, `${color}: muted 참조 스와치가 색을 못 읽습니다.`).toMatch(/^rgb\(/);

			// ③ 절대 대조 — 설명색 = muted 토큰.
			await expect(getComputedStyle(description).color, `${color}: 설명색이 muted 토큰이 아닙니다.`).toBe(swatchColor);

			// ④ 불투명도로 색을 만들지 않는다 — 이 단언이 옛 opacity-80 구현을 잡는다.
			//
			// `opacity` 는 상속되지 않고 요소 자신의 값이라, 패널이 진입 애니메이션으로 0→1 을
			// 지나는 중이어도 이 값은 흔들리지 않는다(패널 쪽을 재려다 실측으로 확인했다 —
			// 진입 첫 프레임의 패널 opacity 는 0 이다). 그래서 대상은 설명 요소 자신이어야 한다.
			await expect(getComputedStyle(description).opacity, `${color}: 설명이 불투명도로 색을 만들고 있습니다.`).toBe(
				"1",
			);
		}
	},
};

const contrastToaster = createToaster({ maxVisibleToasts: 10, wrapUpdate: (update) => update() });

/**
 * 옛 `opacity-80` 합성의 **최악 대비** — 다크 warn(합성색 `#e5ccad` on `#7b4d00`).
 *
 * 정밀값은 4.674 다. 토큰 교체의 채택 근거가 "최악값이 이보다
 * 좋아진다"(신규 최악 5.44, 같은 칸)였으므로 **그 근거 자체를 상수로 박는다.** 아래
 * `DescriptionContrast` 가 14칸의 최소값을 이 값과 대조한다.
 */
const LEGACY_WORST_CONTRAST = 4.67;

/**
 * 회귀 가드 — 7색 × 라이트/다크 전수로 설명 텍스트의 **대비를 계산한다**.
 *
 * 위 `DescriptionColorTokens` 는 매핑(어느 토큰인가)을 잠그지만 "읽히는가"는 값이 같은지가
 * 아니라 **얼마나 떨어져 있는지**의 문제라 대조로는 표현되지 않는다 — 토큰 값 자체가 나빠지면
 * 참조 스와치도 함께 움직여 대조는 통과한다.
 *
 * ### 기준
 *
 * | 대상                 | 채택 기준                          | 실측                                  |
 * | -------------------- | ---------------------------------- | ------------------------------------- |
 * | 설명 글자 ↔ 패널    | **WCAG 1.4.3 · 4.5:1**(칸별)       | 5.44(다크 warn) ~ 11.75(다크 default) |
 * | 설명색 ↔ 제목색     | **ΔE00 ≥ 3**(칸별)                 | 6.1(라이트 secondary) ~ 18.2          |
 * | 14칸 중 **최악값**  | **> 4.67**(옛 `opacity-80` 합성)   | 5.44(다크 warn)                       |
 *
 * ### 단언이 두 층인 이유 — 칸별 4.5 + 14칸 최악값의 하한선
 *
 * 칸별 임계(4.5)는 **접근성 기준선**이고, 토큰 교체의 채택 근거였던 **"최악값이 옛 값보다
 * 좋아진다"는 그것으로 잠기지 않는다.** 다크 warn muted 를 tone-70(4.67)으로 낮추면 칸별
 * 4.5 는 통과하고 tone-60(3.98)에서야 FAIL 한다 — 옛 최악값과 동률인 색이 무증상으로 지나간다.
 *
 * **그 칸을 다른 가드가 맡지도 않는다.** 위 `DescriptionColorTokens` 의 절대 대조는 참조
 * 스와치가 **같은 토큰**을 쓰므로 토큰 값이 나빠지면 스와치도 함께 움직여 그대로 통과한다
 * (변이 실측: 다크 warn muted 를 tone-70 으로 낮추자 toast 스토리 23개가 **전부** 통과했다).
 *
 * 그래서 **옛 최악값을 상수로 박고 14칸의 최소값을 그것과 대조한다**(`LEGACY_WORST_CONTRAST`).
 * 칸별로 옛 값과 대조하지 **않는** 이유: 근거는 "최악값"에 한정돼 있었고 칸별로는 실제로 두
 * 칸이 내려갔다(라이트 warn 6.53 → 6.28 · 라이트 default 8.92 → 7.51).
 * 칸별 하한선은 그 두 칸을 근거 없이 못박는다. 칸별 임계를 통째로 5.44 로 올리지 않는 것도
 * 같은 이유다 — 램프를 손볼 때마다 접근성과 무관한 실패가 난다.
 *
 * ΔE00 을 함께 재는 이유: 설명색이 제목색과 같아지면 대비 단언은 그대로 통과하지만 muted 라는
 * 위계가 죽는다. 배경끼리가 아니라 글자끼리라 대비비로도 잴 수는 있지만, 두 색이 밝기는 같고
 * 색상만 갈리는 경우를 대비비는 1.00 으로 읽으므로 지각 거리로 잰다(`colorMetrics` JSDoc).
 *
 * toast 는 포털로 `document.body` 에 나가 `<div data-ui-theme="dark">` 래퍼가 닿지 않는다. 그래서
 * **`documentElement` 에 `data-ui-theme="dark"` 를 걸고 `finally` 에서 반드시 벗긴다** — 안 그러면 이후 스토리가
 * 전부 다크로 오염된다.
 */
export const DescriptionContrast: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			{DESCRIPTION_COLOR_TOKENS.map(([color]) => (
				<Button
					key={color}
					label={color}
					onPress={() => contrastToaster({ title: `${color} 제목`, description: `${color} 설명`, color })}
				/>
			))}
			<ToastRegion queue={contrastToaster.queue} />
		</>
	),

	play: async () => {
		// ⓪ 측정 수단 접지 — 계산기가 아무것도 못 읽는 상태에서 통과하면 아래가 전부 장식이다.
		await expect(contrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)"), "대비비 계산기(흑↔백)").toBeCloseTo(21, 4);
		await expect(contrastRatio("rgb(18, 52, 86)", "rgb(18, 52, 86)"), "대비비 계산기(같은 색)").toBeCloseTo(1, 10);
		expect(() => contrastRatio("oklab(0.5 0 0)", "rgb(0, 0, 0)"), "해석 불가한 색을 조용히 삼킵니다.").toThrow();
		// Sharma·Wu·Dalal(2005) CIEDE2000 공개 검증쌍.
		await expect(deltaE00([50, 2.6772, -79.7751], [50, 0, -82.7485]), "ΔE00 검증쌍").toBeCloseTo(2.0425, 3);
		await expect(colorDifference("rgb(1, 2, 3)", "rgb(1, 2, 3)"), "ΔE00 동일색").toBe(0);

		const measure = async () => {
			contrastToaster.clear();
			await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));

			const rows: { color: string; bg: string; title: string; description: string }[] = [];

			for (const [color] of DESCRIPTION_COLOR_TOKENS) {
				const found = await showToastWithDescription(color);

				rows.push({
					color,
					bg: getComputedStyle(found.panel).backgroundColor,
					title: getComputedStyle(found.title).color,
					description: getComputedStyle(found.description).color,
				});
			}

			return rows;
		};

		const light = await measure();

		let dark: Awaited<ReturnType<typeof measure>>;
		try {
			document.documentElement.dataset["uiTheme"] = "dark";
			// 패널·텍스트에는 transition 이 없지만(색 보간 중간값 함정) 페인트를 한 번 넘긴다.
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			dark = await measure();
		} finally {
			document.documentElement.dataset["uiTheme"] = "light";
		}

		// 14칸의 최악값 — 채택 근거("최악값이 옛 값보다 좋아진다")를 잠그는 자리다.
		let worst = { ratio: Number.POSITIVE_INFINITY, label: "" };

		for (const [index, [color]] of DESCRIPTION_COLOR_TOKENS.entries()) {
			const l = light[index]!;
			const d = dark[index]!;

			// 다크가 실제로 적용됐다 — 같으면 아래 다크 단언은 라이트를 잰 것이다.
			await expect(d.bg, `${color}: 다크 패널 배경이 라이트와 같습니다(다크 미적용).`).not.toBe(l.bg);
			await expect(d.description, `${color}: 다크 설명색이 라이트와 같습니다(다크 미적용).`).not.toBe(l.description);

			for (const [scheme, m] of [
				["라이트", l],
				["다크", d],
			] as const) {
				const ratio = contrastRatio(m.description, m.bg);
				await expect(
					ratio,
					`${scheme}/${color}: 설명 대비가 ${ratio.toFixed(2)}:1 로 4.5:1 미만입니다(${m.description} on ${m.bg}).`,
				).toBeGreaterThanOrEqual(4.5);

				if (ratio < worst.ratio) worst = { ratio, label: `${scheme}/${color}` };
			}
		}

		// 채택 근거를 잠그는 줄 — 옛 최악값과 **동률이어도 실패**한다. 동률이면 토큰 교체가
		// 산 것이 없고(옛 값은 tone-70 과 대비가 사실상 같다), 그 상태로 되돌아간 것을
		// "AA 는 넘으니 괜찮다"로 넘기지 않기 위해서다.
		await expect(
			worst.ratio,
			`14칸 최악 대비가 ${worst.label} 의 ${worst.ratio.toFixed(2)}:1 로, 옛 opacity-80 합성의 최악값 ${LEGACY_WORST_CONTRAST}:1 보다 낫지 않습니다 — 토큰 교체의 채택 근거가 사라집니다.`,
		).toBeGreaterThan(LEGACY_WORST_CONTRAST);
	},
};

const actionToaster = createToaster({ wrapUpdate: (update) => update() });

// 스파이는 모듈 스코프에 둔다 — render 안에서 만들면 play 가 참조할 수 없다.
const undoSpy = fn();

export const WithAction: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button
				label="알림 띄우기"
				onPress={() =>
					actionToaster({
						title: "항목을 삭제했습니다",
						action: { label: "실행 취소", onPress: () => undoSpy() },
					})
				}
			/>
			<ToastRegion queue={actionToaster.queue} />
		</>
	),

	play: async () => {
		actionToaster.clear();
		undoSpy.mockClear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		await screen.findByRole("alertdialog", { name: "항목을 삭제했습니다" });

		await userEvent.click(screen.getByRole("button", { name: "실행 취소" }));
		await expect(undoSpy).toHaveBeenCalledTimes(1);
	},
};

const placementToaster = createToaster({ wrapUpdate: (update) => update() });

export const Placement: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => placementToaster({ title: "좌상단 알림" })} />
			<ToastRegion queue={placementToaster.queue} placement="top-start" />
		</>
	),

	play: async () => {
		placementToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "좌상단 알림" });

		const region = screen.getByRole("region", { name: "알림" });
		await expect(region).toHaveClass("ui:top-0");
		await expect(region).toHaveClass("ui:start-0");
		await expect(region).not.toHaveClass("ui:bottom-0");

		// 진입 애니메이션의 transform 이 섞이면 측정이 오염된다.
		await Promise.all(toastEl.getAnimations().map((a) => a.finished.catch(() => {})));

		/*
		 * 패널이 리전의 콘텐츠 박스를 꽉 채운다는 계약.
		 *
		 * 이게 참이면 교차축 정렬(items-*)은 원리적으로 무의미하므로 두지 않는다.
		 * 거짓이 되는 순간(패널의 w-full 을 떼는 등) 정렬 클래스가 다시 필요해지고,
		 * 없으면 배치가 조용히 어긋난다 — 그래서 여기서 잠근다.
		 */
		const rs = getComputedStyle(region);
		const contentWidth =
			region.getBoundingClientRect().width - parseFloat(rs.paddingLeft) - parseFloat(rs.paddingRight);

		await expect(toastEl.getBoundingClientRect().width).toBeCloseTo(contentWidth, 1);
	},
};

const iconToaster = createToaster({ wrapUpdate: (update) => update() });

export const Icons: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="성공" onPress={() => iconToaster({ title: "성공 알림", color: "success" })} />
			<Button label="아이콘 없음" onPress={() => iconToaster({ title: "민무늬 알림", color: "success", icon: null })} />
			<Button
				label="아이콘 교체"
				onPress={() => iconToaster({ title: "교체 알림", icon: <StoryIcon name="rocket" /> })}
			/>
			<ToastRegion queue={iconToaster.queue} />
		</>
	),

	play: async () => {
		iconToaster.clear();

		// 기본 아이콘이 붙되 접근명을 오염시키지 않는다 — useToast 가 aria-labelledby 를
		// titleId 로 고정하므로(useToast.mjs) 형제 텍스트는 애당초 집계되지 않는다.
		// 아이콘 자리에는 앱의 아무 요소나 올 수 있어 `aria-hidden` 래퍼 자체를 아래에서 검증한다.
		await userEvent.click(screen.getByRole("button", { name: "성공" }));
		const withIcon = await screen.findByRole("alertdialog", { name: "성공 알림" });
		await expect(withIcon.querySelector('[data-icon="success"]')).not.toBeNull();
		await expect(withIcon).toHaveAccessibleName("성공 알림");

		// 위 accessible-name 검증은 aria-labelledby 가 이름을 고정해 래퍼 유무와 무관하게
		// 통과한다 — 래퍼 회귀를 못 잡는다. 아이콘을 감싼 요소가 실제로 aria-hidden 인지
		// 직접 확인한다.
		const iconWrapper = withIcon.querySelector('span[aria-hidden="true"]');
		await expect(iconWrapper).not.toBeNull();
		await expect(iconWrapper).toHaveAttribute("aria-hidden", "true");
		await expect(iconWrapper!.querySelector('[data-icon="success"]')).not.toBeNull();

		// icon={null} 이면 글리프가 없다
		await userEvent.click(screen.getByRole("button", { name: "아이콘 없음" }));
		const withoutIcon = await screen.findByRole("alertdialog", { name: "민무늬 알림" });
		await expect(withoutIcon.querySelector('[data-icon="success"]')).toBeNull();

		// 교체 아이콘이 렌더되고 역시 접근명은 깨끗하다
		await userEvent.click(screen.getByRole("button", { name: "아이콘 교체" }));
		const custom = await screen.findByRole("alertdialog", { name: "교체 알림" });
		await expect(custom.querySelector('[data-icon="rocket"]')).not.toBeNull();
		await expect(custom).toHaveAccessibleName("교체 알림");
	},
};

const animationToaster = createToaster({ wrapUpdate: (update) => update() });

export const EnterAnimation: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="아래에서" onPress={() => animationToaster({ title: "아래 알림" })} />
			<ToastRegion queue={animationToaster.queue} placement="bottom-end" />
		</>
	),

	play: async () => {
		animationToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "아래에서" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "아래 알림" });

		// 토큰이 실제 animation-name 으로 해석돼야 한다 — 클래스만 보면
		// 토큰이 정의되지 않아도 통과한다.
		await expect(getComputedStyle(toastEl).animationName).toBe("ui-toast-bottom");
	},
};

const animationTopToaster = createToaster({ wrapUpdate: (update) => update() });

export const EnterAnimationTop: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="위에서" onPress={() => animationTopToaster({ title: "위 알림" })} />
			<ToastRegion queue={animationTopToaster.queue} placement="top-end" />
		</>
	),

	play: async () => {
		animationTopToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "위에서" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "위 알림" });

		await expect(getComputedStyle(toastEl).animationName).toBe("ui-toast-top");
	},
};

const timeoutToaster = createToaster({ wrapUpdate: (update) => update() });

export const AutoDismiss: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => timeoutToaster({ title: "잠시 뒤 사라짐" }, { timeout: 600 })} />
			<ToastRegion queue={timeoutToaster.queue} />
		</>
	),

	play: async () => {
		timeoutToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		await screen.findByRole("alertdialog", { name: "잠시 뒤 사라짐" });

		// waitForElementToBeRemoved(element) 는 쓰지 않는다 — RAC 이 리전 포털
		// 서브트리를 통째로 언마운트해서 testing-library 의 element-reference 형태가
		// stale ancestor 의 contains() 로 판정하다 타임아웃까지 매달린다.
		await eventually(() => expect(screen.queryByRole("alertdialog")).toBeNull(), 3000);
	},
};

const pauseToaster = createToaster({ wrapUpdate: (update) => update() });

export const HoverPausesTimer: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => pauseToaster({ title: "hover 하면 멈춤" }, { timeout: 600 })} />
			<ToastRegion queue={pauseToaster.queue} />
		</>
	),

	play: async () => {
		pauseToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "hover 하면 멈춤" });

		// useToastRegion 이 hover 중 pauseAll() 을 호출한다 — timeout 을 한참 넘겨도 남아야 한다.
		// useToastRegion 은 useHover({onHoverStart, onHoverEnd}) 로 이걸 배선하는데(useToastRegion.mjs),
		// useHover 는 요소 단위 pointerenter/pointerleave 에서 바로 발화하고 인터랙션 모달리티를
		// 따지지 않는다 — Tooltip 의 useTooltipTrigger 처럼 getInteractionModality() === "pointer"
		// 를 요구하는 게이트가 Toast 에는 없다. 그래서 순수 userEvent.hover 만으로도 pauseAll() 은
		// 걸린다. hoverTrigger() 는 그 사실과 무관하게 계속 쓴다 — hover 로 여는 모든 오버레이
		// 스토리가 공유하는 헬퍼라 모달리티를 실제로 요구하는 컴포넌트(Tooltip 등)와 동일하게
		// document pointermove 를 먼저 채워 두면 여기서도 해가 없고, 나중에 이 스토리가 그런
		// 컴포넌트를 참조하게 바뀌어도 관례가 깨지지 않는다.
		await hoverTrigger(toastEl);

		await new Promise((resolve) => setTimeout(resolve, 1200));
		await expect(toastEl).toBeInTheDocument();

		// 떠나면 다시 흐른다
		await userEvent.unhover(toastEl);
		await eventually(() => expect(screen.queryByRole("alertdialog")).toBeNull(), 3000);
	},
};

const maxVisibleToaster = createToaster({ maxVisibleToasts: 2, wrapUpdate: (update) => update() });

export const MaxVisible: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button
				label="세 개 띄우기"
				onPress={() => {
					maxVisibleToaster({ title: "첫 번째" });
					maxVisibleToaster({ title: "두 번째" });
					maxVisibleToaster({ title: "세 번째" });
				}}
			/>
			<ToastRegion queue={maxVisibleToaster.queue} />
		</>
	),

	play: async () => {
		maxVisibleToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "세 개 띄우기" }));

		// @react-stately/toast 의 ToastQueue.add 는 this.queue.unshift(toast) 로 최신을
		// 맨 앞에 꽂고, visibleToasts = queue.slice(0, maxVisibleToasts) 로 앞에서부터
		// 자른다(useToastState.mjs) — 즉 밀려나는 건 가장 오래된 항목이다. 첫 번째/두 번째/
		// 세 번째 순으로 추가하면 큐는 [세 번째, 두 번째, 첫 번째]가 되고, maxVisibleToasts=2
		// 에서 노출되는 건 "세 번째"와 "두 번째"이며 대기 중인 건 가장 먼저 넣은 "첫 번째"다.
		await waitFor(async () => {
			await expect(screen.getAllByRole("alertdialog")).toHaveLength(2);
		});

		await expect(screen.getByRole("alertdialog", { name: "세 번째" })).toBeInTheDocument();
		await expect(screen.getByRole("alertdialog", { name: "두 번째" })).toBeInTheDocument();
		await expect(screen.queryByRole("alertdialog", { name: "첫 번째" })).toBeNull();

		// 보이는 토스트 하나를 닫으면 대기 중이던 "첫 번째"가 그 자리를 채운다.
		const closeButtons = screen.getAllByRole("button", { name: "닫기" });
		await userEvent.click(closeButtons[0]);

		await waitFor(async () => {
			await expect(screen.getByRole("alertdialog", { name: "첫 번째" })).toBeInTheDocument();
		});
	},
};

const focusRingToaster = createToaster({ wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — WCAG 2.4.7(Focus Visible).
 *
 * toastCva 의 base 에 `outline-none` 이 있으면 Tailwind v4 컴파일 결과가
 * `--tw-outline-style: none` 을 고정해 버려서, 특이도가 같은
 * `data-[focus-visible]:outline-2`/`outline-focus` 이 색·굵기를 줘도
 * `outline-style` 은 여전히 none 으로 resolve 된다 — 즉 클래스는 다 붙는데 화면엔
 * 아무 링도 안 보인다. 클래스 존재 단언(`toHaveClass`)으로는 이 결함을 잡을 수
 * 없으므로, 반드시 실제 computed style 을 확인한다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="알림 띄우기" onPress={() => focusRingToaster({ title: "포커스 링 확인" })} />
			<ToastRegion queue={focusRingToaster.queue} />
		</>
	),

	play: async () => {
		focusRingToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "알림 띄우기" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "포커스 링 확인" });

		// 실제 키보드 포커스 이동 경로 — RAC useFocusRing 은 키보드 모달리티에서만
		// data-focus-visible 을 세우므로 userEvent.tab() 으로 진짜 Tab 키다운을 재현한다.
		// 토스트는 document.body 에 포털되어 트리거 버튼 뒤 DOM 순서에 붙으므로 tab 한 번으로
		// 도달한다.
		await userEvent.tab();

		await waitFor(() => expect(toastEl).toHaveFocus());
		await expect(toastEl).toHaveAttribute("data-focus-visible", "true");

		// 클래스가 아니라 computed style 을 본다 — outline-none 이 outline-style 커스텀
		// 프로퍼티를 고정해버리면 클래스는 그대로 붙어 있어도 링이 안 보이는 결함을
		// class 단언은 절대 못 잡는다.
		const style = getComputedStyle(toastEl);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};

/**
 * **앱이 실제로 쓰는 경로**.
 *
 * 다른 스토리는 전부 `createToaster()` 로 격리된 토스터를 쓴다(큐 누수·타이밍 때문).
 * 그래서 정작 "싱글톤 `toast(...)` 를 아무 데서나 부르고 bare `<ToastRegion />` 이
 * 받는다"는 기본 사용법이 한 번도 실행되지 않았다. 여기서만 그 경로를 탄다.
 *
 * 싱글톤은 기본 `wrapUpdate`(View Transition)를 쓰므로 add 는 즉시 반영되지만
 * close 는 전환을 거친다 — 그래서 사라짐은 `waitFor` 로 기다린다.
 */
export const SingletonQueue: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button label="싱글톤으로 띄우기" onPress={() => toast({ title: "싱글톤 알림" })} />
			<ToastRegion />
		</>
	),

	play: async () => {
		toast.clear();

		await userEvent.click(screen.getByRole("button", { name: "싱글톤으로 띄우기" }));

		// queue prop 을 넘기지 않은 ToastRegion 이 싱글톤 큐를 기본값으로 구독한다.
		await expect(await screen.findByRole("alertdialog", { name: "싱글톤 알림" })).toBeInTheDocument();

		// 리전 기본 접근명도 이 경로에서 확인한다.
		await expect(screen.getByRole("region", { name: "알림" })).toBeInTheDocument();

		// 뒷정리 — 싱글톤은 스토리 간 공유되므로 반드시 비운다.
		toast.clear();
		await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
	},
};

const imperativeToaster = createToaster({ wrapUpdate: (update) => update() });

const closeSpy = fn();

/**
 * 명령형 API 계약 — `toast(...)` 의 반환 key · `close(key)` · `clear()` · `onClose`.
 *
 * **세 닫힘 경로가 같은 계약을 갖는다**: `close(key)` · 타임아웃 자동 닫힘 · `clear()` 가
 * 각각 그 toast 의 `onClose` 를 **정확히 한 번, 인자 없이** 부른다.
 *
 * 이 스토리는 한때 반대를 못박고 있었다 — 업스트림 `ToastQueue.clear()` 가 배열만 비우는
 * 비대칭을 "알려진 것"으로 단언해 두었고, 그래서 `onClose` 에 정리 로직(타이머·구독·포커스
 * 복원)을 넣은 호출부는 `clear()` 에서 샜다. `toaster.ts` 가 그 구멍을 메우면서 단언을 뒤집었다.
 * 계약의 나머지(오버플로·순서·정확히 한 번)는 아래 `ClearCallsOnCloseOnce` 가 잠근다.
 */
export const ImperativeApi: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={imperativeToaster.queue} />,

	play: async () => {
		imperativeToaster.clear();
		closeSpy.mockClear();

		// add 는 key 를 반환한다
		const key = imperativeToaster({ title: "첫째" }, { onClose: closeSpy });
		await expect(typeof key).toBe("string");

		await screen.findByRole("alertdialog", { name: "첫째" });

		// close(key) → 해당 toast 만 사라지고 onClose 가 1회 호출된다
		imperativeToaster.close(key);
		await waitFor(() => expect(screen.queryByRole("alertdialog", { name: "첫째" })).toBeNull());
		await expect(closeSpy).toHaveBeenCalledTimes(1);

		// clear() → 남은 것이 전부 사라진다
		closeSpy.mockClear();
		imperativeToaster({ title: "둘째" }, { onClose: closeSpy });
		imperativeToaster({ title: "셋째" }, { onClose: closeSpy });
		await screen.findByRole("alertdialog", { name: "둘째" });
		await screen.findByRole("alertdialog", { name: "셋째" });

		imperativeToaster.clear();
		await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));

		// clear() 도 close(key) 와 같이 개별 onClose 를 부른다 — 남아 있던 둘 다, 인자 없이.
		await expect(closeSpy, "clear() 가 개별 onClose 를 건너뜁니다.").toHaveBeenCalledTimes(2);
		await expect(closeSpy.mock.calls, "clear() 의 onClose 인자가 close(key) 와 다릅니다.").toEqual([[], []]);
	},
};

const clearToaster = createToaster({ maxVisibleToasts: 2, wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — `clear()` 가 **모든** toast 의 `onClose` 를 정확히 한 번씩 부른다.
 *
 * **`maxVisibleToasts` 를 2로 잡은 것이 이 가드의 핵심이다.** 3번째 toast 는 큐에만 있고 화면에는
 * 없으므로, 공개 API 중 유일하게 읽을 수 있는 `visibleToasts` 만 훑는 구현은 **그것 하나를 조용히
 * 빠뜨린다**(`ToastQueue.queue` 는 `private` 이라 전체 큐를 타입 안전하게 읽을 수 없다). 그 칸이
 * 여기서 잡힌다 — cap 을 3 이상으로 올리면 이 가드는 오버플로를 더 이상 검사하지 않는다.
 *
 * 순서·인자·정확히-한-번도 함께 못박는다. 셋 다 `close(key)` 와 같아야 한다는 것이 계약이다.
 */
export const ClearCallsOnCloseOnce: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={clearToaster.queue} />,

	play: async () => {
		clearToaster.clear();

		const order: string[] = [];
		const first = fn(() => order.push("first"));
		const second = fn(() => order.push("second"));
		const third = fn(() => order.push("third"));

		clearToaster({ title: "첫째" }, { onClose: first });
		clearToaster({ title: "둘째" }, { onClose: second });
		clearToaster({ title: "셋째" }, { onClose: third });

		await screen.findByRole("alertdialog", { name: "셋째" });

		// 사전 조건 — 3번째는 화면 밖이다. 이게 깨지면 아래 오버플로 단언이 뜻을 잃는다.
		await expect(screen.queryAllByRole("alertdialog"), "maxVisibleToasts 캡이 걸리지 않았습니다.").toHaveLength(2);

		clearToaster.clear();
		await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));

		await expect(first, "화면 안 toast 의 onClose 가 clear() 에서 불리지 않았습니다.").toHaveBeenCalledTimes(1);
		await expect(second, "화면 안 toast 의 onClose 가 clear() 에서 불리지 않았습니다.").toHaveBeenCalledTimes(1);
		await expect(third, "화면 밖(오버플로) toast 의 onClose 가 clear() 에서 불리지 않았습니다.").toHaveBeenCalledTimes(
			1,
		);

		// 인자는 close(key) 와 같다 — 0개(실측: close(key) 의 호출 기록이 `[[]]`).
		await expect(first.mock.calls[0], "clear() 의 onClose 가 인자를 넘깁니다 — close(key) 와 달라집니다.").toEqual([]);

		// 순서는 최신 → 오래된. 큐 배열(unshift)·visibleToasts 인덱스·화면 위→아래가 모두 이 순서다.
		await expect(order, "clear() 의 onClose 호출 순서가 최신→오래된이 아닙니다.").toEqual(["third", "second", "first"]);

		// 두 번째 clear() 는 아무것도 다시 부르지 않는다 — 장부에서 지운 뒤 부르기 때문이다.
		clearToaster.clear();
		await expect(first, "이미 닫힌 toast 의 onClose 가 다시 불렸습니다.").toHaveBeenCalledTimes(1);
		await expect(third, "이미 닫힌 toast 의 onClose 가 다시 불렸습니다.").toHaveBeenCalledTimes(1);
	},
};

const clearTimeoutToaster = createToaster({ wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — 타임아웃 자동 닫힘과 `clear()` 가 겹쳐도 `onClose` 는 정확히 한 번이다.
 *
 * 같은 toast 를 두 경로가 상대할 수 있는 유일한 조합이라 두 방향을 모두 잰다.
 *
 * - **타임아웃이 먼저** → `clear()` 가 다시 부르지 않는다(장부에서 이미 지워졌다).
 * - **`clear()` 가 먼저** → 예약된 타이머가 뒤늦게 `onClose` 를 부르지 않는다. 실측 근거는
 *   `react-aria` 의 `useToast` effect 가 **언마운트에서 `timer.pause()`**(=`clearTimeout`)를
 *   한다는 것이고, 여기서는 그 결과를 타임아웃보다 긴 시간을 기다려 직접 확인한다.
 */
export const ClearAfterTimeoutFiresOnce: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={clearTimeoutToaster.queue} />,

	play: async () => {
		clearTimeoutToaster.clear();

		const closed = fn();
		clearTimeoutToaster({ title: "자동" }, { timeout: 300, onClose: closed });
		await screen.findByRole("alertdialog", { name: "자동" });

		// 타임아웃이 먼저 닫는다 — 1회.
		await eventually(() => expect(closed).toHaveBeenCalledTimes(1), 3000);

		// 이미 사라진 뒤의 clear() 는 다시 부르지 않는다.
		clearTimeoutToaster.clear();
		await expect(closed, "타임아웃으로 닫힌 toast 의 onClose 가 clear() 에서 또 불렸습니다.").toHaveBeenCalledTimes(1);

		// 반대 순서 — clear() 가 먼저면 타이머는 언마운트에서 취소되어 다시 불리지 않는다.
		const closedAgain = fn();
		clearTimeoutToaster({ title: "자동2" }, { timeout: 300, onClose: closedAgain });
		await screen.findByRole("alertdialog", { name: "자동2" });

		clearTimeoutToaster.clear();
		await expect(closedAgain, "clear() 가 onClose 를 부르지 않았습니다.").toHaveBeenCalledTimes(1);

		await new Promise((resolve) => setTimeout(resolve, 700));
		await expect(closedAgain, "clear() 뒤 타이머가 살아남아 onClose 를 또 불렀습니다.").toHaveBeenCalledTimes(1);
	},
};

const queueClearToaster = createToaster({ wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — 공개된 `toaster.queue` 로 직접 `add`/`clear` 해도 같은 계약이다.
 *
 * `queue` 는 `<ToastRegion queue={…}>` 때문에 반드시 공개된다. 그래서 계약을 `toaster.clear()`
 * 래퍼에만 걸면 **이 경로가 조용히 빠져나간다** — `createToaster` 클로저에 장부를 두는 대신
 * `ToastQueue` 서브클래스로 구현한 이유가 정확히 이것이다.
 *
 * **실측**: 구현을 클로저 장부 방식으로 되돌리자 나머지 22개는 전부 통과하고 이
 * 스토리만 FAIL 했다. 즉 이 스토리가 그 설계 판단의 **유일한 잠금**이다.
 */
export const QueueClearAlsoCallsOnClose: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={queueClearToaster.queue} />,

	play: async () => {
		queueClearToaster.clear();

		const closed = fn();
		queueClearToaster.queue.add({ title: "큐직접" }, { onClose: closed });
		await screen.findByRole("alertdialog", { name: "큐직접" });

		queueClearToaster.queue.clear();
		await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));

		await expect(closed, "queue.clear() 경로가 onClose 를 건너뜁니다.").toHaveBeenCalledTimes(1);
	},
};

const reentrantClearToaster = createToaster({ wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — `onClose` 안에서 띄운 새 toast 가 그 `clear()` 에 휩쓸리지 않는다.
 *
 * `clear()` 가 `onClose` 를 부르게 되면서 **`onClose` 는 재진입 지점**이 됐다. 호출자가 거기서
 * 새 toast 를 띄우는 것은 실제로 쓰이는 조합이다("실행 취소 만료 → 안내 toast").
 *
 * **순서가 계약을 정한다.** `#fire` 루프를 먼저 돌고 `super.clear()` 로 끝내면 그 사이에 들어온
 * toast 가 통째로 버려진다 — 실측: `outer=1 inner=0 화면=[]` 이고 그 `onClose` 는 장부에
 * 유령으로 남아 **다음 `clear()` 에서야** 불렸다(`inner=1`). `onClose` 누락이라는, 이 트랙이
 * 메우려던 바로 그 구멍이 재진입 경로로 되살아난 것이다. 그래서 `super.clear()` 를 **먼저**
 * 부른다.
 *
 * 잠그는 계약은 **"`clear()` 는 호출 시점에 살아 있던 toast 만 끝낸다"** 이다. 그 뒤에 생긴
 * toast 는 새 수명이므로 화면에 뜨고, 자기 `onClose` 는 자기가 닫힐 때 불린다.
 */
export const ClearSurvivesReentrantAdd: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={reentrantClearToaster.queue} />,

	play: async () => {
		reentrantClearToaster.clear();

		const inner = fn();
		let innerKey = "";

		// onClose 는 정확히 한 번이지만, 그 보장이 깨졌을 때 가드가 무한 재귀로 죽으면 원인이
		// 안 보인다. 한 번만 띄우고 나머지는 흘린다.
		let added = false;
		const outer = fn(() => {
			if (added) return;
			added = true;
			innerKey = reentrantClearToaster({ title: "재진입" }, { onClose: inner });
		});

		reentrantClearToaster({ title: "바깥" }, { onClose: outer });
		await screen.findByRole("alertdialog", { name: "바깥" });

		reentrantClearToaster.clear();

		// 새 toast 는 화면에 뜬다 — 유령이면 여기서 잡힌다(장부에는 있는데 화면에는 없는 상태).
		await screen.findByRole("alertdialog", { name: "재진입" });
		await waitFor(() => expect(screen.queryByRole("alertdialog", { name: "바깥" })).toBeNull());
		await expect(screen.queryAllByRole("alertdialog"), "clear() 뒤에 남은 toast 수가 다릅니다.").toHaveLength(1);

		await expect(outer, "clear() 가 재진입한 onClose 를 한 번만 부르지 않았습니다.").toHaveBeenCalledTimes(1);
		await expect(inner, "살아 있는 toast 의 onClose 가 먼저 불렸습니다.").not.toHaveBeenCalled();

		// 살아 있으므로 정상 경로로 정확히 한 번 닫힌다.
		reentrantClearToaster.close(innerKey);
		await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));
		await expect(inner, "재진입으로 띄운 toast 가 close(key) 로 닫히지 않습니다.").toHaveBeenCalledTimes(1);

		// 장부에 남은 것이 없다 — 뒤늦은 clear() 가 다시 부르지 않는다.
		reentrantClearToaster.clear();
		await expect(inner, "이미 닫힌 toast 의 onClose 가 뒤늦은 clear() 에서 또 불렸습니다.").toHaveBeenCalledTimes(1);
	},
};

const reentrantCloseToaster = createToaster({ maxVisibleToasts: 10, wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — `close(key)` 의 `onClose` 안에서 새 toast 를 띄워도 **지정한 toast 만** 닫힌다.
 *
 * 타임아웃 자동 닫힘도 이 경로를 지나므로("실행 취소 만료 → 안내 toast" 의 실제 트리거는
 * `clear()` 가 아니라 타임아웃이다) 재진입 위험은 `clear()` 쪽보다 오히려 흔하다.
 *
 * **업스트림의 인덱스가 밀린다.** `react-stately@3.48.0` 의 `close(key)` 는
 *
 * ```js
 * let index = this.queue.findIndex((t) => t.key === key);
 * if (index >= 0) { this.queue[index].onClose?.(); this.queue.splice(index, 1); }
 * ```
 *
 * 로 **`onClose` 를 부른 뒤 그 전에 찾아둔 인덱스로 자른다.** 그 사이 `add` 가 일어나면
 * `queue.unshift` 로 배열이 한 칸 밀려 **엉뚱한 toast 가 잘린다** — 실측: `[C,B,A]` 에서
 * `close(B)` 가 **C 를 지웠고**(화면 `[재진입, B, A]`) C 의 `onClose` 는 불리지 않은 채
 * 장부에 유령으로 남았다. toast 가 하나뿐이면 방금 띄운 toast 자신이 잘린다.
 *
 * 그래서 `close(key)` 는 **우리가 먼저 `onClose` 를 부르고 나서** `super.close(key)` 에 넘긴다.
 * 업스트림의 `findIndex` 가 `add` 이후의 배열을 보므로 인덱스가 맞고, 업스트림이 부르는 우리
 * 래퍼는 장부에서 이미 지워져 no-op 이다(정확히-한-번 유지).
 */
export const CloseSurvivesReentrantAdd: Story = {
	parameters: { controls: { disable: true } },

	render: () => <ToastRegion queue={reentrantCloseToaster.queue} />,

	play: async () => {
		reentrantCloseToaster.clear();

		const inner = fn();
		let added = false;
		const middle = fn(() => {
			if (added) return;
			added = true;
			reentrantCloseToaster({ title: "재진입" }, { onClose: inner });
		});
		const oldest = fn();
		const newest = fn();

		reentrantCloseToaster({ title: "A" }, { onClose: oldest });
		const middleKey = reentrantCloseToaster({ title: "B" }, { onClose: middle });
		reentrantCloseToaster({ title: "C" }, { onClose: newest });
		await screen.findByRole("alertdialog", { name: "C" });

		reentrantCloseToaster.close(middleKey);

		await waitFor(() => expect(screen.queryByRole("alertdialog", { name: "B" })).toBeNull());
		await screen.findByRole("alertdialog", { name: "재진입" });

		// 이웃은 그대로다 — 인덱스가 밀리면 여기서 C 가 사라진다.
		await expect(
			screen.queryByRole("alertdialog", { name: "C" }),
			"close(key) 가 이웃 toast 를 닫았습니다.",
		).not.toBeNull();
		await expect(
			screen.queryByRole("alertdialog", { name: "A" }),
			"close(key) 가 이웃 toast 를 닫았습니다.",
		).not.toBeNull();
		await expect(screen.queryAllByRole("alertdialog"), "close(key) 뒤에 남은 toast 수가 다릅니다.").toHaveLength(3);

		await expect(middle, "close(key) 가 onClose 를 한 번만 부르지 않았습니다.").toHaveBeenCalledTimes(1);
		await expect(newest, "닫으라고 하지 않은 toast 의 onClose 가 불렸습니다.").not.toHaveBeenCalled();
		await expect(oldest, "닫으라고 하지 않은 toast 의 onClose 가 불렸습니다.").not.toHaveBeenCalled();
		await expect(inner, "살아 있는 toast 의 onClose 가 먼저 불렸습니다.").not.toHaveBeenCalled();

		// toast 가 하나뿐일 때 — 잘리는 것이 방금 띄운 toast 자신이 되는 경우.
		reentrantCloseToaster.clear();
		await waitFor(() => expect(screen.queryAllByRole("alertdialog")).toHaveLength(0));

		const lone = fn();
		let addedAgain = false;
		const only = fn(() => {
			if (addedAgain) return;
			addedAgain = true;
			reentrantCloseToaster({ title: "안내" }, { onClose: lone });
		});
		const onlyKey = reentrantCloseToaster({ title: "만료 대상" }, { onClose: only });
		await screen.findByRole("alertdialog", { name: "만료 대상" });

		reentrantCloseToaster.close(onlyKey);
		await waitFor(() => expect(screen.queryByRole("alertdialog", { name: "만료 대상" })).toBeNull());
		await screen.findByRole("alertdialog", { name: "안내" });
		await expect(screen.queryAllByRole("alertdialog"), "안내 toast 가 자기 자리에서 잘렸습니다.").toHaveLength(1);
		await expect(lone, "살아 있는 안내 toast 의 onClose 가 불렸습니다.").not.toHaveBeenCalled();
	},
};

/**
 * 기본 `wrapUpdate`(View Transition) 자체의 계약 — 다른 스토리는 전부
 * `wrapUpdate: (u) => u()` 로 이걸 우회하므로 커버리지가 0 이었다.
 *
 * 핵심은 **`action === "add"` 를 그냥 통과시키는 것**이다. add 까지 전환에 태우면
 * CSS 진입 애니메이션과 View Transition 이 같은 프레임에서 겹친다.
 * 여기서는 실제 브라우저 API 대신 호출 기록을 봐서 그 분기를 직접 단언한다.
 */
export const WrapUpdateSkipsAdd: Story = {
	parameters: { controls: { disable: true } },

	render: () => <div />,

	play: async () => {
		const calls: string[] = [];
		let startViewTransitionCalled = 0;

		const originalStart = document.startViewTransition;

		// startViewTransition 을 가로채 "전환에 태워졌는지"를 관찰한다.
		// 미지원 브라우저에서도 결정적으로 돌도록 항상 우리 것으로 덮는다.
		(document as Document).startViewTransition = ((update: () => void) => {
			startViewTransitionCalled += 1;
			update();
			return { ready: Promise.resolve(), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() };
		}) as Document["startViewTransition"];

		try {
			viewTransitionWrapUpdate(() => calls.push("add"), "add");

			// add 는 전환 없이 즉시 실행된다
			await expect(calls).toEqual(["add"]);
			await expect(startViewTransitionCalled).toBe(0);

			viewTransitionWrapUpdate(() => calls.push("remove"), "remove");
			viewTransitionWrapUpdate(() => calls.push("clear"), "clear");

			// remove/clear 는 전환을 거치지만 업데이트 자체는 반드시 실행된다
			await expect(calls).toEqual(["add", "remove", "clear"]);
			await expect(startViewTransitionCalled).toBe(2);
		} finally {
			if (originalStart === undefined) {
				delete (document as Partial<Document>).startViewTransition;
			} else {
				document.startViewTransition = originalStart;
			}
		}
	},
};

const slotToaster = createToaster({ wrapUpdate: (update) => update() });

/**
 * 회귀 가드 — `icon` 슬롯의 "무조건 장식" 계약(`Menu` 의 `DecorativeIconSlot` 과 짝).
 *
 * Toast 는 `useToast` 가 `aria-labelledby` 를 title id 로 고정하므로 **접근명은
 * 애초에 오염되지 않는다** — 그래서 `Menu` 쪽과 달리 접근명 단언으로는 이 래퍼를
 * 지킬 수 없다. 여기서 막는 것은 아이콘이 **다이얼로그 콘텐츠**로 AT 탐색에
 * 노출되는 것이므로, 슬롯에 넣은 노드가 접근성 트리에서 조회되지 않는지를 본다.
 */
export const DecorativeIconSlot: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Button
				label="로고 알림"
				onPress={() =>
					slotToaster({
						title: "업로드 완료",
						// 1x1 투명 GIF — 네트워크 없이 alt 를 가진 진짜 img 를 만든다.
						icon: (
							<img
								alt="회사 로고"
								src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
							/>
						),
					})
				}
			/>
			<ToastRegion queue={slotToaster.queue} />
		</>
	),

	play: async () => {
		slotToaster.clear();

		await userEvent.click(screen.getByRole("button", { name: "로고 알림" }));
		const toastEl = await screen.findByRole("alertdialog", { name: "업로드 완료" });

		// 슬롯이 장식을 강제하므로 img 는 접근성 트리에 없다.
		// (DOM 에는 있다 — aria-hidden 이라 role 조회로만 안 잡히는 것)
		await expect(within(toastEl).queryByRole("img", { name: "회사 로고" })).toBeNull();
		await expect(within(toastEl).queryByAltText("회사 로고")).not.toBeNull();
	},
};

const newToaster = () => createToaster({ wrapUpdate: (update) => update() });
const toastCount = () => screen.queryAllByRole("alertdialog").length;

const sameIdToaster = newToaster();

/** 같은 `id` 는 하나만 뜨고, 처음 것과 나중 것의 `onClose` 가 모두 한 번씩 불린다. */
export const SameIdReplaces: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={sameIdToaster.queue} />,
	play: async () => {
		sameIdToaster.clear();
		const first = fn();
		const second = fn();
		const key = sameIdToaster({ id: "offline", title: "연결이 끊겼습니다", color: "warn" }, { onClose: first });
		await expect(sameIdToaster({ id: "offline", title: "다시 잇는 중" }, { onClose: second })).toBe(key);
		await screen.findByRole("alertdialog", { name: "다시 잇는 중" });
		await expect(toastCount()).toBe(1);

		await expect(sameIdToaster.update("offline", { description: "3초 뒤 다시 시도합니다" })).toBe(true);
		await screen.findByText("3초 뒤 다시 시도합니다");
		await expect(screen.getByRole("alertdialog")).toHaveAccessibleName("다시 잇는 중");
		await expect(first).not.toHaveBeenCalled();

		sameIdToaster.close("offline");
		await waitFor(() => expect(toastCount()).toBe(0));
		await expect([first, second].map((spy) => spy.mock.calls.length)).toEqual([1, 1]);
		await expect(sameIdToaster.update("offline", { title: "되살아남" })).toBe(false);
		await expect(toastCount()).toBe(0);
	},
};

const progressToaster = newToaster();
const cancelUpload = fn();

/** 진행 중에는 저절로 안 닫히고, 끝나면 준 시간 뒤에 닫힌다. */
export const ProgressToast: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={progressToaster.queue} />,
	play: async () => {
		progressToaster.clear();
		cancelUpload.mockReset();
		progressToaster({ id: "up", title: "업로드 중", progress: 10, onCancel: cancelUpload }, { timeout: 300 });
		const bar = await screen.findByRole("progressbar", { name: "업로드 중" });
		await expect(bar).toHaveAttribute("aria-valuenow", "10");
		await expect(bar.closest('[role="alert"]')).toBeNull();

		progressToaster.update("up", { progress: 60 });
		await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "60"));
		await new Promise((resolve) => setTimeout(resolve, 600));
		await expect(toastCount()).toBe(1);

		progressToaster.update("up", { title: "올렸습니다", color: "success", progress: undefined });
		await screen.findByRole("alertdialog", { name: "올렸습니다" });
		await expect(screen.queryByRole("progressbar")).toBeNull();
		await expect(screen.queryByRole("button", { name: "취소" })).toBeNull();
		await eventually(() => expect(toastCount()).toBe(0), 2000);

		progressToaster({ title: "내보내는 중", progress: "indeterminate", onCancel: cancelUpload });
		await expect(await screen.findByRole("progressbar")).not.toHaveAttribute("aria-valuenow");
		await userEvent.click(screen.getByRole("button", { name: "취소" }));
		await waitFor(() => expect(toastCount()).toBe(0));
		await expect(cancelUpload).toHaveBeenCalledTimes(1);
	},
};

const failureToaster = newToaster();

/** 실패는 시간을 줘도 저절로 닫히지 않는다. 진행이 실패로 바뀐 것도 같다. */
export const FailureStays: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={failureToaster.queue} />,
	play: async () => {
		failureToaster.clear();
		failureToaster({ title: "저장하지 못했습니다", color: "danger" }, { timeout: 200 });
		failureToaster({ id: "up", title: "업로드 중", progress: 40 }, { timeout: 200 });
		failureToaster.update("up", { title: "올리지 못했습니다", color: "danger", progress: undefined });
		await screen.findByRole("alertdialog", { name: "올리지 못했습니다" });
		await new Promise((resolve) => setTimeout(resolve, 600));
		await expect(toastCount()).toBe(2);
		failureToaster.clear();
	},
};

const undoToaster = newToaster();
const undo = fn();

/** 「되돌리기」는 8초 떠 있고, 포커스가 있으면 멈추고, 두 번 눌러도 한 번만 부른다. */
export const UndoToast: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={undoToaster.queue} />,
	play: async () => {
		undoToaster.clear();
		undo.mockReset();

		const delays: unknown[] = [];
		const original = window.setTimeout;
		window.setTimeout = ((...args: Parameters<typeof original>) => {
			delays.push(args[1]);
			return original(...args);
		}) as typeof original;
		try {
			undoToaster.undo({ title: "메모를 삭제했습니다", onUndo: undo });
			await screen.findByRole("alertdialog", { name: "메모를 삭제했습니다" });
			await waitFor(() => expect(delays).toContain(8000));
		} finally {
			window.setTimeout = original;
		}

		const button = screen.getByRole("button", { name: "되돌리기" });
		await userEvent.dblClick(button);
		await waitFor(() => expect(toastCount()).toBe(0));
		await expect(undo).toHaveBeenCalledTimes(1);

		undoToaster.undo({ title: "할 일을 삭제했습니다", onUndo: undo, timeout: 300 });
		(await screen.findByRole("button", { name: "되돌리기" })).focus();
		await new Promise((resolve) => setTimeout(resolve, 700));
		await expect(toastCount()).toBe(1);
		(document.activeElement as HTMLElement).blur();
		await userEvent.unhover(screen.getByRole("alertdialog"));
		await eventually(() => expect(toastCount()).toBe(0), 2000);
		await expect(undo).toHaveBeenCalledTimes(1);
	},
};

const alignToaster = newToaster();

/** 아이콘, 제목 첫 줄, 단추, 닫기가 한 줄로 맞는다. 할 일이 있어도 없어도 같다. */
export const FirstLineAligned: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={alignToaster.queue} />,
	play: async () => {
		alignToaster.clear();
		alignToaster({ title: "저장했습니다", color: "success" });
		alignToaster.undo({ title: "삭제했습니다", onUndo: undo });
		await waitFor(() => expect(toastCount()).toBe(2));
		await settleMotion();
		const middle = (element: Element) => {
			const { top, height } = element.getBoundingClientRect();
			return top + height / 2;
		};
		for (const item of screen.getAllByRole("alertdialog")) {
			const title = item.querySelector("[slot=title]")!;
			const others = [...item.querySelectorAll("button, svg")];
			await expect(others.length).toBeGreaterThan(0);
			for (const other of others) await expect(Math.abs(middle(other) - middle(title))).toBeLessThanOrEqual(1);
			// 위아래 여백이 같다.
			const box = item.getBoundingClientRect();
			await expect(Math.abs(middle(title) - (box.top + box.height / 2))).toBeLessThanOrEqual(1);
		}
		alignToaster.clear();
	},
};

const focusToaster = newToaster();

/** 포커스가 있던 취소 단추가 진행과 함께 사라져도 포커스는 토스트에 남고, 나가면 시간이 다시 흐른다. */
export const FocusSurvivesProgressEnd: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<button type="button">밖</button>
			<ToastRegion queue={focusToaster.queue} />
		</>
	),
	play: async ({ canvas }) => {
		focusToaster.clear();
		focusToaster({ id: "up", title: "업로드 중", progress: 0, onCancel: () => {} }, { timeout: 300 });
		(await screen.findByRole("button", { name: "취소" })).focus();
		focusToaster.update("up", { title: "올렸습니다", progress: undefined });
		await waitFor(() => expect(screen.getByRole("button", { name: "닫기" })).toHaveFocus());
		await new Promise((resolve) => setTimeout(resolve, 600));
		await expect(toastCount()).toBe(1);
		canvas.getByRole("button", { name: "밖" }).focus();
		await eventually(() => expect(toastCount()).toBe(0), 2000);
	},
};

const followUpToaster = newToaster();

/** 되돌린 뒤 바로 띄운 토스트도 포커스가 있으면 안 닫힌다. */
export const FollowUpStaysPaused: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={followUpToaster.queue} />,
	play: async () => {
		followUpToaster.clear();
		followUpToaster.undo({
			title: "삭제했습니다",
			onUndo: () => followUpToaster({ title: "되돌렸습니다" }, { timeout: 300 }),
		});
		(await screen.findByRole("button", { name: "되돌리기" })).focus();
		await userEvent.keyboard("{Enter}");
		const next = await screen.findByRole("alertdialog", { name: "되돌렸습니다" });
		await waitFor(() => expect(next.contains(document.activeElement)).toBe(true));
		await new Promise((resolve) => setTimeout(resolve, 700));
		await expect(toastCount()).toBe(1);
		followUpToaster.clear();
	},
};

const syncToaster = createToaster({ wrapUpdate: (update) => flushSync(update) });

/** 앱이 `flushSync` 로 바로 그려도 시간이 흐른다. */
export const SyncUpdatesStillExpire: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ToastRegion queue={syncToaster.queue} />,
	play: async () => {
		syncToaster.clear();
		syncToaster({ title: "잠깐" }, { timeout: 200 });
		await expect(toastCount()).toBe(1);
		await eventually(() => expect(toastCount()).toBe(0), 2000);
	},
};

// 기본 `wrapUpdate` 를 쓴다. 닫힐 때의 View Transition 을 재는 유일한 스토리다.
const movingToaster = createToaster();
const appPressed = fn();

/** 토스트가 닫히는 움직임이 도는 동안에도 앱이 눌리고, 끝나면 표시가 남지 않는다. 화면 전체를 전환에 넣으면 그동안 아무것도 안 눌린다. */
export const ClosingDoesNotBlockTheApp: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Button label="앱의 단추" onClick={appPressed} />
			<ToastRegion queue={movingToaster.queue} />
		</>
	),
	play: async () => {
		appPressed.mockClear();
		const root = document.documentElement;
		const key = movingToaster({ title: "저장했습니다" });
		await screen.findByText("저장했습니다");
		await settleMotion();
		const { left, top } = screen.getByRole("button", { name: "앱의 단추" }).getBoundingClientRect();
		const under = () => document.elementFromPoint(left + 8, top + 8)?.closest("button");
		movingToaster.close(key);
		const seen: (string | null | undefined)[] = [];
		while (root.hasAttribute("data-ui-toast-moving")) {
			await expect(getComputedStyle(root).viewTransitionName).toBe("none");
			seen.push(under()?.textContent);
			await new Promise(requestAnimationFrame);
		}
		// 화면을 찍는 처음 한두 그림 동안은 브라우저가 아무것도 안 눌리게 한다.
		await expect(seen.length).toBeGreaterThan(4);
		await expect(seen.slice(3).every((name) => name === "앱의 단추")).toBe(true);
		await expect(screen.queryByText("저장했습니다")).toBeNull();
		await expect(getComputedStyle(root).viewTransitionName).not.toBe("none");
	},
};

const landmarkToaster = newToaster();

/** F6 으로 알림에 가고, 다시 누르면 있던 자리로 돌아온다. 닫아도 있던 자리다. 마우스 없이는 이것이 되돌리기에 가는 빠른 길이다. */
export const F6GoesAndComesBack: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<button type="button">밖</button>
			<ToastRegion queue={landmarkToaster.queue} />
		</>
	),
	play: async ({ canvas }) => {
		landmarkToaster.clear();
		const user = await trustedUserEvent();
		if (!user) return;
		const outside = canvas.getByRole("button", { name: "밖" });
		// Safari 는 누른 단추에 포커스를 주지 않는다.
		outside.focus();
		await user.keyboard("{F6}");
		await expect(outside).toHaveFocus();

		// 영역이 선 뒤에 온 알림, 알림이 모두 사라졌다가 다시 온 알림 둘 다 닿는다.
		for (const title of ["첫 알림", "다음 알림"]) {
			landmarkToaster.undo({ title, onUndo: () => {} });
			const undo = await screen.findByRole("button", { name: "되돌리기" });
			await user.keyboard("{F6}");
			await waitFor(() => expect(undo, title).toHaveFocus());
			await expect(getComputedStyle(undo).outlineStyle, title).toBe("solid");
			await user.keyboard("{F6}");
			await waitFor(() => expect(outside, title).toHaveFocus());
			await user.keyboard("{Shift>}{F6}{/Shift}");
			await waitFor(() => expect(undo, title).toHaveFocus());
			await user.keyboard("{Tab}{Enter}");
			await waitFor(() => expect(toastCount(), title).toBe(0));
			await waitFor(() => expect(outside, title).toHaveFocus());
		}
	},
};

const Main = ({ children }: { children: ReactNode }) => {
	const ref = useRef<HTMLElement>(null);
	const { landmarkProps } = useLandmark({ role: "main" }, ref);
	return (
		<main ref={ref} {...landmarkProps}>
			{children}
		</main>
	);
};

const sharedToaster = newToaster();

/** 앱이 react-aria 의 랜드마크를 쓰면 그 차례에 함께 든다. 알림에서 나갈 때도 그 차례를 따른다. */
export const F6SharesLandmarks: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<button type="button">밖</button>
			<Main>
				<button type="button">본문의 단추</button>
			</Main>
			<ToastRegion queue={sharedToaster.queue} />
		</>
	),
	play: async ({ canvas }) => {
		sharedToaster.clear();
		const user = await trustedUserEvent();
		if (!user) return;
		sharedToaster({ title: "저장했습니다" }, { timeout: 0 });
		const close = await screen.findByRole("button", { name: "닫기" });
		canvas.getByRole("button", { name: "밖" }).focus();
		await user.keyboard("{F6}");
		await waitFor(() => expect(canvas.getByRole("main")).toHaveFocus());
		await user.keyboard("{F6}");
		await waitFor(() => expect(close).toHaveFocus());
		await user.keyboard("{F6}");
		await waitFor(() => expect(canvas.getByRole("main")).toHaveFocus());
		sharedToaster.clear();
	},
};
