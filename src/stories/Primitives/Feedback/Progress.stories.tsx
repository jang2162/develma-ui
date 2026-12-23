import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, within } from "storybook/test";

import { Progress, type ProgressProps } from "../../../primitives/progress/Progress.tsx";
import { captureConsoleErrors } from "../../test-utils/consoleErrors.ts";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

/** DOM 구조는 [role=progressbar] > (Label?) + 트랙 div > 바 div 다. */
const queryTrack = (root: HTMLElement) => root.querySelector<HTMLElement>('[role="progressbar"] > div');
const queryBar = (root: HTMLElement) => queryTrack(root)?.firstElementChild as HTMLElement | undefined;

const COLORS = ["primary", "danger", "warn", "success", "info"] as const;

const meta: Meta<typeof Progress> = {
	component: Progress,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["variant", "size", "color", "value", "isIndeterminate", "showValue"] },
	},

	argTypes: {
		variant: { control: "select", options: ["linear", "circular"] },
		size: { control: "select", options: ["sm", "md", "lg", "xl"] },
		color: { control: "select", options: COLORS },
		value: { control: "number" },
		isIndeterminate: { control: "boolean" },
		showValue: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Progress>;

export const Playground: Story = {
	args: { value: 60, label: "업로드" },

	render: (args) => (
		<div className="w-64">
			<Progress {...args} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("progressbar")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — ARIA 계약.
 *
 * indeterminate 일 때 aria-valuenow/aria-valuetext 가 **빠지는 것**이 규격이다.
 * RAC useProgressBar 가 처리해 주지만, 우리가 값을 덧붙여 깨뜨릴 수 있다.
 */
export const AriaContract: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Progress value={75} label="확정" />
			<Progress isIndeterminate label="불확정" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const determinate = canvas.getByRole("progressbar", { name: "확정" });
		await expect(determinate).toHaveAttribute("aria-valuenow", "75");
		await expect(determinate).toHaveAttribute("aria-valuemin", "0");
		await expect(determinate).toHaveAttribute("aria-valuemax", "100");
		await expect(determinate).toHaveAttribute("aria-valuetext");

		const indeterminate = canvas.getByRole("progressbar", { name: "불확정" });
		await expect(indeterminate).not.toHaveAttribute("aria-valuenow");
		await expect(indeterminate).not.toHaveAttribute("aria-valuetext");
		// min/max 는 indeterminate 여도 남는다
		await expect(indeterminate).toHaveAttribute("aria-valuemin", "0");
		await expect(indeterminate).toHaveAttribute("aria-valuemax", "100");
	},
};

/**
 * 회귀 가드 — value 가 실제 바 폭에 반영된다.
 * 클래스로는 증명할 수 없다(width 가 인라인 style 이다).
 */
export const BarGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Progress value={75} label="진행" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const track = queryTrack(canvasElement);
		const bar = queryBar(canvasElement);

		await expect(track).not.toBeNull();
		await expect(bar).not.toBeUndefined();

		const trackWidth = (track as HTMLElement).getBoundingClientRect().width;
		const barWidth = (bar as HTMLElement).getBoundingClientRect().width;

		await expect(
			Math.abs(barWidth - trackWidth * 0.75),
			`바 폭이 ${barWidth}px 인데 트랙(${trackWidth}px)의 75% 가 아닙니다.`,
		).toBeLessThanOrEqual(1);
	},
};

/**
 * 회귀 가드 — indeterminate 는 애니메이션 토큰을 경유한다.
 * 정지한 바가 되면(토큰 미해석) "진행 중"이라는 정보가 사라진다.
 */
export const IndeterminateAnimation: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Progress isIndeterminate label="불확정" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const bar = queryBar(canvasElement);
		await expect(bar).not.toBeUndefined();

		await expect(getComputedStyle(bar as HTMLElement).animationName).toBe("ui-progress");
	},
};

/** 회귀 가드 — circular 이 SVG 를 만들고 dashoffset 이 value 를 따라간다. */
export const Circular: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4">
			<Progress variant="circular" value={75} label="확정" />
			<Progress variant="circular" isIndeterminate label="불확정" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const svg = canvas.getByRole("progressbar", { name: "확정" }).querySelector("svg");
		await expect(svg).not.toBeNull();

		const circles = (svg as SVGElement).querySelectorAll("circle");
		await expect(circles).toHaveLength(2);

		// r=20 → 둘레 ≈ 125.66. value=75 면 offset 은 둘레의 25% ≈ 31.4
		const circumference = 2 * Math.PI * 20;
		const offset = Number((circles[1] as SVGCircleElement).getAttribute("stroke-dashoffset"));

		await expect(
			Math.abs(offset - circumference * 0.25),
			`stroke-dashoffset 이 ${offset} 인데 value=75 의 기대값(${circumference * 0.25})과 다릅니다.`,
		).toBeLessThanOrEqual(0.5);

		// indeterminate 는 회전 토큰을 재사용한다
		const spinning = canvas.getByRole("progressbar", { name: "불확정" }).querySelector("svg");
		await expect(getComputedStyle(spinning as unknown as HTMLElement).animationName).toBe("ui-rotate");
	},
};

/** 회귀 가드 — label 이 RAC Label slot 으로 접근명에 배선된다. */
export const LabelWiring: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-64">
			<Progress value={40} label="파일 업로드" showValue />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const bar = canvas.getByRole("progressbar");

		await expect(bar).toHaveAccessibleName("파일 업로드");
		// aria-label 과 aria-labelledby 를 동시에 주면 react-aria 가 자기참조를 덧붙여
		// 접근명이 값으로 오염된다. 우리는 labelledby 경로만 쓴다.
		await expect(bar).not.toHaveAttribute("aria-label");

		// showValue 가 값 텍스트를 시각적으로도 노출한다
		await expect(canvas.getByText("40%")).toBeInTheDocument();
	},
};

/** 채운 부분은 기본이 진한 강조색이고, 나머지 넷은 상태색이다. 빈 부분은 언제나 `track` 이다. */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			{COLORS.map((color) => (
				<Progress key={color} value={50} color={color} label={color} />
			))}
			<Progress value={50} label="기본" />
			<Progress variant="circular" value={50} label="원" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const partsOf = (name: string) => {
			const track = canvas.getByRole("progressbar", { name }).querySelector("div") as HTMLElement;
			return [track, track.firstElementChild as HTMLElement].map((el) => getComputedStyle(el).backgroundColor);
		};

		for (const color of COLORS) {
			const expected = uiColor(color === "primary" ? "accent" : `${color}-text`);
			await expect(partsOf(color), color).toEqual([uiColor("track"), expected]);
		}
		await expect(partsOf("기본")).toEqual(partsOf("primary"));

		const circles = canvas.getByRole("progressbar", { name: "원" }).querySelectorAll("circle");
		await expect([...circles].map((el) => getComputedStyle(el).stroke)).toEqual([uiColor("track"), uiColor("accent")]);
	},
};

/** 막대의 두께는 크기 3단계를 따른다(4·6·8). `sm` 은 언제나 4px 다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<div className="w-40">
				<Progress value={50} aria-label="보통" />
				<Progress value={50} size="sm" aria-label="얇게" />
			</div>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const heightOf = (bar: HTMLElement) => (bar.querySelector("div") as HTMLElement).getBoundingClientRect().height;
		const heights = readDensities(canvasElement, (row) => row.getAllByRole("progressbar").map(heightOf));
		await expect(heights).toEqual([
			[4, 4],
			[6, 4],
			[8, 4],
		]);
	},
};

/**
 * 회귀 가드 — **circular 의 size 는 지름**이다(linear 의 두께와 다른 축).
 *
 * `size` 한 prop 이 variant 에 따라 다른 축을 가리키는 것이 이 컴포넌트의 실제 비용이고
 * (`Progress` JSDoc), 그 두 축 중 **linear 두께만** 가드가 있었다. `progressCircleCva` 의 size
 * 램프(`size-8/12/16/24`)를 통째로 지우거나 한 단계만 바꿔도 어떤 스토리도 실패하지 않았다.
 *
 * 절대값으로 잠근다 — 단조 증가만 보면 램프가 통째로 어긋나도 통과한다(`Sizes` 와 같은 판단).
 * 참조 스와치 `size-12` 를 나란히 두어 **측정 수단 자체**(같은 `getBoundingClientRect` 가 실제
 * 박스를 읽는다)와 md 가 그 토큰 단계라는 것을 함께 접지한다.
 */
export const CircularSizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-4">
			{(["sm", "md", "lg", "xl"] as const).map((size) => (
				<Progress key={size} variant="circular" value={50} size={size} label={size} />
			))}

			{/* 참조 스와치 — md 가 쓰는 토큰 단계를 독립 리터럴로 칠한다. */}
			<div data-testid="ref-size-12" className="size-12" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// sm=size-8 / md=size-12 / lg=size-16 / xl=size-24 → 32/48/64/96px(루트 16px 기준).
		const EXPECTED_DIAMETER: Record<string, number> = { sm: 32, md: 48, lg: 64, xl: 96 };

		// 측정 수단 접지 — 참조 박스가 0 이면 아래 비교가 아무것도 못 읽는 상태로 통과한다.
		const reference = canvas.getByTestId("ref-size-12").getBoundingClientRect();
		await expect(reference.width, "참조 스와치(size-12)가 48px 가 아닙니다.").toBe(48);

		for (const size of ["sm", "md", "lg", "xl"] as const) {
			const svg = canvas.getByRole("progressbar", { name: size }).querySelector("svg");
			await expect(svg, `${size} circular 이 SVG 를 만들지 않았습니다.`).not.toBeNull();

			const box = (svg as unknown as HTMLElement).getBoundingClientRect();

			await expect(box.width, `${size} circular 지름(가로)이 ${EXPECTED_DIAMETER[size]}px 가 아닙니다.`).toBe(
				EXPECTED_DIAMETER[size],
			);
			// 원이므로 가로·세로가 같아야 한다(한 축만 램프에 연동되는 회귀를 잡는다).
			await expect(box.height, `${size} circular 지름(세로)이 가로와 다릅니다.`).toBe(box.width);
		}

		// md 는 참조 스와치와 같은 토큰 단계다 — 절대값과 토큰 두 조각으로 잠근다.
		const md = (
			canvas.getByRole("progressbar", { name: "md" }).querySelector("svg") as unknown as HTMLElement
		).getBoundingClientRect();
		await expect(md.width, "md circular 지름이 참조 스와치(size-12)와 다릅니다.").toBe(reference.width);
	},
};

/**
 * 회귀 가드 — **접근명은 정확히 한 출처에서 온다.**
 *
 * 세 갈래가 각각 의도한 접근명을 만드는지 절대값으로 못박는다. 아래 타입 계약이 both/neither
 * 를 막지만, 타입이 막는 것과 실제 렌더 결과는 별개다(라벨 배선이 끊겨도 타입은 통과한다).
 */
export const LabelSources: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Progress value={60} label="업로드" />
			<Progress value={60} aria-label="다운로드" />
			<span id="ext-progress-label">외부 라벨</span>
			<Progress value={60} aria-labelledby="ext-progress-label" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const bars = canvas.getAllByRole("progressbar");
		await expect(bars).toHaveLength(3);

		await expect(bars[0]).toHaveAccessibleName("업로드");
		await expect(bars[1]).toHaveAccessibleName("다운로드");
		await expect(bars[2]).toHaveAccessibleName("외부 라벨");
	},
};

/**
 * 회귀 가드 — **값 수준 neither 를 런타임이 받는다.**
 *
 * 타입은 `label={undefined}`·`{null}`·`{false}` 를 JSX·객체 리터럴 두 위치 모두에서 막는다(실측).
 * 하지만 `label=""` 은 **어느 위치에서도 못 막는다** — `Exclude<string, "">` 가 `string` 이라
 * 빈 문자열이 `string` 에 흡수되고, 애초에 `label={fileName}` 처럼 런타임에만 비는 값은 타입이
 * 볼 수 없다. 그래서 컴포넌트가 폴백 접근명 + 개발 경고를 함께 낸다.
 *
 * 네 형태를 전부 렌더한다. 타입이 막는 세 형태는 **런타임 백스톱이 도는지** 보려는 것이므로
 * 아래 탈출구로 타입 검사를 우회한다 — 타입 잠금은 파일 하단의 `@ts-expect-error` 가 따로 진다.
 */
const UncheckedProgress = Progress as unknown as (props: { value?: number; label?: ReactNode }) => ReactNode;

/** 컴포넌트의 폴백 상수와 **의도적으로 독립된** 리터럴 — 상수를 바꾸면 이 가드가 물어야 한다. */
const FALLBACK_NAME = "진행률";

const EXPECTED_WARNING = `Progress: 접근명이 없습니다. label · aria-label · aria-labelledby 중 하나에 비어 있지 않은 값을 주세요. 임시로 "${FALLBACK_NAME}" 을 씁니다.`;

/** 값 수준 neither 네 형태. `value` 가 서로 달라 어느 칸이 깨졌는지 지목된다. */
const NEITHER_CASES: Array<{ form: string; value: number; label: ReactNode }> = [
	{ form: "label={undefined}", value: 10, label: undefined },
	{ form: "label={null}", value: 20, label: null },
	{ form: "label={false}", value: 30, label: false },
	{ form: 'label=""', value: 40, label: "" },
];

const consoleErrors: string[] = [];

export const UnnamedFallback: Story = {
	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			{NEITHER_CASES.map((probe) => (
				<UncheckedProgress key={probe.form} value={probe.value} label={probe.label} />
			))}

			{/* 참조 스와치 — 이름이 있는 갈래는 폴백도 경고도 받지 않는다(경고가 무조건 나는 것이 아님). */}
			<Progress value={50} label="정상" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const bars = canvas.getAllByRole("progressbar");
		await expect(bars).toHaveLength(NEITHER_CASES.length + 1);

		for (const [index, probe] of NEITHER_CASES.entries()) {
			const bar = bars[index] as HTMLElement;

			// 어느 칸을 보고 있는지 고정한다 — 순서가 어긋나면 여기서 먼저 잡힌다.
			await expect(bar).toHaveAttribute("aria-valuenow", String(probe.value));

			await expect(bar, `${probe.form} 이 무명 progressbar 를 만듭니다.`).toHaveAccessibleName(FALLBACK_NAME);

			// 이름이 하나도 없으면 라벨 슬롯을 아예 렌더하지 않는다 → 배선할 대상이 없어야 한다.
			// (`querySelector("label")` 로는 못 잰다 — RAC `useProgressBar` 는 라벨을 `<span>` 으로
			//  렌더하므로 그 셀렉터는 어떤 경우에도 null 이다. 변이로 확인한 장식 단언이었다.)
			await expect(bar, `${probe.form} 에서 빈 라벨 슬롯이 렌더돼 배선됐습니다.`).not.toHaveAttribute(
				"aria-labelledby",
			);
		}

		// 참조 스와치: 이름이 있으면 폴백이 끼어들지 않는다.
		const named = bars[NEITHER_CASES.length] as HTMLElement;
		await expect(named).toHaveAccessibleName("정상");
		await expect(named).not.toHaveAttribute("aria-label");

		// 개발 경고 — 네 칸에서만 나고, 문구가 정확히 하나다(참조 스와치는 안 낸다).
		const warnings = consoleErrors.filter((message) => message.startsWith("Progress:"));
		await expect([...new Set(warnings)]).toEqual([EXPECTED_WARNING]);
		await expect(warnings, `경고가 ${warnings.length}건입니다: ${warnings.join(" | ")}`).toHaveLength(
			NEITHER_CASES.length,
		);
	},
};

/** 숫자는 라벨이 있으면 라벨 줄 끝, 없으면 막대 오른쪽이다. 어느 쪽이든 막대의 오른쪽 끝을 넘지 않는다. */
export const ValuePlacement: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Progress value={40} label="올리는 중" showValue />
			<Progress value={60} aria-label="내려받기" showValue />
			<Progress value={80} aria-label="숫자 없음" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const rect = (el: Element | null | undefined) => (el as Element).getBoundingClientRect();
		const track = (name: string) => rect(canvas.getByRole("progressbar", { name }).querySelector("div"));

		await expect(rect(canvas.getByText("40%")).bottom).toBeLessThanOrEqual(track("올리는 중").top);
		await expect(rect(canvas.getByText("40%")).right).toBe(track("올리는 중").right);
		await expect(track("올리는 중").width).toBe(256);

		await expect(rect(canvas.getByText("60%")).left).toBeGreaterThan(track("내려받기").right);
		await expect(track("숫자 없음").width).toBe(256);
	},
};

/*
 * 타입 계약 — both/neither 는 **JSX 속성 위치에서도** 막혀야 한다.
 *
 * `Omit<…, "aria-label">` 이 JSX 에서 무효였던 전례가 있다(TS 는 하이픈이 든
 * 속성명을 미지-속성 검사에서 제외한다). 그래서 "타입으로 막았다"를 선언만 하지 않고 두 위치를
 * 나눠 못박는다. 유니온이 느슨해지면 아래 지시가 쓸모없어져(`Unused '@ts-expect-error'`)
 * typecheck 가 깨진다 — 런타임 스토리가 아니라 컴파일 타임 가드다.
 *
 * neither 는 **문법적 생략**과 **값 수준**(`label={undefined}` 등)이 다른 문제다. 유니온을 처음
 * 넣었을 때 `label` 갈래가 `ReactNode` 라 값 수준이 통째로 새어 무명 progressbar 가 나갔다.
 * 지금은 `Exclude<ReactNode, undefined | null | boolean>` 이 두 위치 모두에서 막는다(실측).
 * 타입이 못 막는 `label=""` 은 런타임 백스톱이 받고, 그 잠금은 `UnnamedFallback` 스토리다.
 */
// @ts-expect-error label 과 aria-label 을 함께 줄 수 없다(JSX 속성 위치)
const bothInJsx = <Progress value={1} label="라벨" aria-label="에이리어" />;
// @ts-expect-error 셋 중 하나는 반드시 있어야 한다(JSX 속성 위치)
const neitherInJsx = <Progress value={1} />;
// @ts-expect-error 값 수준 neither 도 막힌다 — `label={x ?? undefined}` 가 실사용에서 가장 흔하다(JSX 속성 위치)
const emptyLabelInJsx = <Progress value={1} label={undefined} />;
// @ts-expect-error 객체 리터럴 위치도 동일하다
const bothInLiteral: ProgressProps = { value: 1, label: "라벨", "aria-label": "에이리어" };
// @ts-expect-error 문법적 생략(neither)도 객체 리터럴 위치에서 막힌다 — JSX 칸(위)과 짝을 이룬다
const neitherInLiteral: ProgressProps = { value: 1 };
// @ts-expect-error 값 수준 neither 는 객체 리터럴 위치에서도 막힌다
const emptyLabelInLiteral: ProgressProps = { value: 1, label: undefined };
void [bothInJsx, neitherInJsx, emptyLabelInJsx, bothInLiteral, neitherInLiteral, emptyLabelInLiteral];
