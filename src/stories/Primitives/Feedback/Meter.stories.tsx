import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { Meter, type MeterProps, type MeterThresholds } from "../../../primitives/meter/Meter.tsx";
import { Progress } from "../../../primitives/progress/Progress.tsx";
import { colorDifference, contrastRatio, deltaE00, parseSrgb } from "../../test-utils/colorMetrics.ts";
import { captureConsoleErrors } from "../../test-utils/consoleErrors.ts";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";

/**
 * DOM 구조는 `[role~=meter] > (Label?) + 트랙 div > 바 div` 다.
 *
 * `role` 속성값은 RAC 1.19 에서 `"meter progressbar"`(ARIA 폴백 role 목록), 1.23 부터 `"meter"` 다.
 * `~=` (공백 구분 토큰 포함)로 질의하면 **두 형태를 다 잡는다** — peer 하한(`>=1.19.0`)의 소비처도
 * 같은 DOM 을 낼 수 있으므로 `=` 로 좁히지 않는다.
 */
const queryTrack = (root: HTMLElement) => root.querySelector<HTMLElement>('[role~="meter"] > div');

/** 참조 스와치용 기대 배경 클래스 — 컴포넌트 코드와 무관하게 따로 적는다. */
const SEMANTIC_BG_REFERENCE: Record<string, string> = {
	primary: "bg-accent",
	danger: "bg-danger-text",
	warn: "bg-warn-text",
	success: "bg-success-text",
	info: "bg-info-text",
};

const meta: Meta<typeof Meter> = {
	component: Meter,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["color", "thresholds", "value", "minValue", "maxValue", "showValue"] },
	},

	argTypes: {
		color: { control: "select", options: Object.values(SEMANTIC_COLOR_MAP) },
		// 객체 컨트롤은 보통 노출하지 않지만(관례) `thresholds` 는 이 컴포넌트의 본체라 예외로 둔다.
		// 타입은 `color` 와 `thresholds` 를 함께 주는 것을 막지만 **컨트롤 패널은 그 제약을 표현하지
		// 못한다** — 패널에서 굳이 둘 다 채우면 타입상 도달 불가한 조합이 되고, 그때는 임계 색이
		// 이긴다(색이 값에서 계산되므로). 실제 코드에서는 컴파일이 먼저 막는다.
		thresholds: { control: "object" },
		value: { control: "number" },
		minValue: { control: "number" },
		maxValue: { control: "number" },
		showValue: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Meter>;

export const Playground: Story = {
	args: { value: 72, label: "디스크 사용량", showValue: true },

	render: (args) => (
		<div className="w-64">
			<Meter {...args} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("meter")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — **role 과 ARIA 값 계약**(런타임 실측. 하드코딩·폴백 금지).
 *
 * RAC 실측: `useMeter` 는 `useProgressBar` 를 그대로 부르고 **`role` 만 갈아끼운다**.
 * 1.19.0 에서는 그 값이 `"meter progressbar"` 라는 **폴백 role 목록**(Firefox 의 meter 미지원
 * 대비)이었고, 1.23.0(react-aria 3.54.0)부터는 폴백 없이 **`"meter"` 하나**다(
 * `useMeter.mjs` 의 `role: 'meter'`). 어느 쪽이든 질의는 첫 토큰만 본다 → `getByRole("meter")` 는
 * 잡고 **`getByRole("progressbar")` 는 못 잡는다.** 그 비대칭을 여기서 못박는다 —
 * 짐작으로 `progressbar` 를 질의하면 거짓 실패가 난다.
 *
 * `aria-valuenow/min/max` 와 `aria-valuetext` 도 함께 잰다. `Progress` 와 달리
 * **indeterminate 갈래가 없으므로** 값이 빠지는 상태가 존재하지 않는다.
 */
export const AriaContract: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={30} maxValue={50} label="저장 공간" />
			{/* 범위 밖 값 — RAC 가 clamp 한다 */}
			<Meter value={999} label="초과" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const gauge = canvas.getByRole("meter", { name: "저장 공간" });

		// role 은 단일 토큰 meter 다(RAC 1.23 부터. 1.19 는 폴백 목록 "meter progressbar").
		await expect(gauge).toHaveAttribute("role", "meter");

		// 질의 비대칭 — meter 로는 잡히고 progressbar 로는 안 잡힌다.
		await expect(canvas.queryAllByRole("meter"), "meter 로 잡히지 않습니다.").toHaveLength(2);
		await expect(
			canvas.queryAllByRole("progressbar"),
			"Meter 가 progressbar 로도 잡힙니다 — 가드 질의 전제가 바뀌었습니다.",
		).toHaveLength(0);

		// 값 계약 — 30/50 → 60%
		await expect(gauge).toHaveAttribute("aria-valuenow", "30");
		await expect(gauge).toHaveAttribute("aria-valuemin", "0");
		await expect(gauge).toHaveAttribute("aria-valuemax", "50");
		await expect(gauge).toHaveAttribute("aria-valuetext", "60%");

		// clamp — 범위 밖 값은 최댓값으로 잘린다.
		const over = canvas.getByRole("meter", { name: "초과" });
		await expect(over).toHaveAttribute("aria-valuenow", "100");
		await expect(over).toHaveAttribute("aria-valuetext", "100%");
	},
};

// 비-DOM prop 누출 가드는 **일부러 두지 않았다** — 이 컴포넌트에서는 장식이 되기 때문이다.
//
// 처음에는 `getAttributeNames()` allowlist 가드를 넣었다(이 저장소의 표준 방식). 그런데 이빨을
// 확인하려고 `<AriaMeter>` 에 `{...{ valuelabel: "leak" }}` 를 스프레드하는 변이를 걸었더니
// **9/9 무증상 통과**했다. 원인은 약한 가드가 아니라 **경로를 닫는 주체가 우리가 아니라
// 의존성**이라는 것이다: `Meter` 는 `{...rest}` 를 DOM 요소가 아니라 RAC `Meter` 로 넘기고,
// RAC 가 `filterDOMProps(props, { global: true })` 를 통과한 것만 `<div>` 에 쓴다(dist 소스 확인).
// 그래서 `valueLabel`·`formatOptions` 는 **RAC 의 현재 필터 정책 아래에서** 속성이 되지 않는다.
//
// "누출 경로가 구조적으로 없다"고 읽으면 한 칸 강하다 — 우리 구조는 RAC 의 필터 **위에 얹혀**
// 있다. 즉 여기 allowlist 를 두면 **우리 코드를 지워도 값이 안 변하는 자리**이지만, 값이 영원히
// 안 변한다는 뜻은 아니다.
//
// 다시 필요해지는 조건은 **둘**이다.
//   ① 누군가 `{...rest}` 를 우리가 직접 만드는 `<div>`(트랙·바) 쪽으로 옮기는 순간 — 우리 변경.
//   ② RAC 가 `filterDOMProps` 정책을 넓히는 순간 — 업스트림 변경이라 우리가 먼저 못 알아챈다.
//      ②에 대한 실질 방어는 이 파일의 나머지 가드다(role 폴백 목록·clamp·라벨 배선을 재므로
//      RAC 업그레이드가 계약을 건드리면 함께 움직인다). allowlist 가 아니라 그쪽을 믿는다.
//
// (블록 주석 두 개를 연달아 두면 뒤 선언이 앞 주석을 흡수해 autodocs 에서 사라진다 —
//  `tests/StoryDocComments` 가 이 배치를 실제로 잡았다. 그래서 줄 주석으로 둔다.)

/**
 * 회귀 가드 — **`Progress` 와의 경계**.
 *
 * 두 컴포넌트가 시각적으로 같은 트랙·바를 쓰기 때문에(의도된 재사용) **role 만이 둘을 가른다.**
 * 하나가 다른 하나의 RAC 원시로 잘못 갈아끼워지면 화면은 그대로이고 의미만 조용히 바뀐다 —
 * 그 회귀를 여기서 잡는다.
 *
 * 판별식: *"이 값이 저절로 100% 를 향해 가는가?"* → 예면 `Progress`(`progressbar`),
 * 아니면 `Meter`(`meter`).
 */
export const ProgressBoundary: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Progress value={40} label="업로드 중" />
			<Meter value={40} label="디스크 사용량" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 각자 자기 role 로만 잡힌다 — 서로의 role 로는 안 잡힌다.
		await expect(canvas.getByRole("progressbar", { name: "업로드 중" })).toBeInTheDocument();
		await expect(canvas.getByRole("meter", { name: "디스크 사용량" })).toBeInTheDocument();
		await expect(canvas.queryAllByRole("progressbar"), "progressbar 가 하나여야 합니다.").toHaveLength(1);
		await expect(canvas.queryAllByRole("meter"), "meter 가 하나여야 합니다.").toHaveLength(1);

		// role 속성 자체도 대조한다 — 둘 다 단일 토큰이고 서로 다르다.
		await expect(canvas.getByRole("progressbar", { name: "업로드 중" })).toHaveAttribute("role", "progressbar");
		await expect(canvas.getByRole("meter", { name: "디스크 사용량" })).toHaveAttribute("role", "meter");
	},
};

/**
 * 회귀 가드 — **바 폭이 값을 따라간다.**
 *
 * `aria-valuenow` 만 보는 가드는 CSS 가 통째로 죽어도 통과한다. 트랙과 바의
 * 실제 박스를 재 비율을 절대값으로 단언한다.
 */
export const BarGeometry: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={0} label="0" />
			<Meter value={25} label="25" />
			<Meter value={100} label="100" />
			{/* min/max 가 0/100 이 아닌 경우 — 3/4 = 75% */}
			<Meter value={30} minValue={10} maxValue={50} label="비율" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const ratioOf = (name: string) => {
			const track = queryTrack(canvas.getByRole("meter", { name }));
			const bar = track?.firstElementChild as HTMLElement;
			const trackWidth = (track as HTMLElement).getBoundingClientRect().width;
			// 접지 — 트랙이 0폭이면 아래 비율이 전부 NaN/0 이 되어 무의미하다.
			expect(trackWidth, `${name}: 트랙 폭이 0 입니다.`).toBeGreaterThan(0);
			return bar.getBoundingClientRect().width / trackWidth;
		};

		await expect(ratioOf("0"), "0% 바가 폭을 갖습니다.").toBeCloseTo(0, 3);
		await expect(ratioOf("25"), "25% 바 폭이 어긋납니다.").toBeCloseTo(0.25, 2);
		await expect(ratioOf("100"), "100% 바가 트랙을 채우지 않습니다.").toBeCloseTo(1, 3);
		await expect(ratioOf("비율"), "min/max 를 반영한 비율이 어긋납니다.").toBeCloseTo(0.5, 2);
	},
};

/** 두께는 `Progress` 와 같이 크기 3단계를 따른다(4·6·8). `sm` 은 언제나 4px 다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<div className="w-40">
				<Meter value={50} aria-label="보통" />
			</div>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const heightOf = (meter: HTMLElement) => (queryTrack(meter) as HTMLElement).getBoundingClientRect().height;
		const heights = readDensities(canvasElement, (row) => row.getAllByRole("meter").map(heightOf));
		await expect(heights).toEqual([[4], [6], [8]]);
	},
};

/** 회귀 가드 — 6색이 semantic 토큰에 고정된다(참조 스와치 절대 대조). */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			{Object.values(SEMANTIC_COLOR_MAP).map((color) => (
				<Meter key={color} value={50} color={color} label={color} />
			))}

			{/* 기대 배경 참조 스와치 — 시각에는 안 보이지만 computed 배경은 읽힌다. */}
			<div className="sr-only">
				{Object.values(SEMANTIC_COLOR_MAP).map((color) => (
					<div key={color} data-color-ref={color} className={SEMANTIC_BG_REFERENCE[color]} />
				))}
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const colorValues = Object.values(SEMANTIC_COLOR_MAP);

		const expected = new Map<string, string>();
		for (const el of canvasElement.querySelectorAll<HTMLElement>("[data-color-ref]")) {
			expected.set(el.dataset.colorRef as string, getComputedStyle(el).backgroundColor);
		}

		const actual = new Map<string, string>();
		for (const color of colorValues) {
			const bar = queryTrack(canvas.getByRole("meter", { name: color }))?.firstElementChild as HTMLElement;
			actual.set(color, getComputedStyle(bar).backgroundColor);
		}

		// ① 각 바가 올바른 semantic 토큰에 고정됐다 — 뒤바뀐 색을 잡는다.
		for (const color of colorValues) {
			await expect(actual.get(color), `${color} 바 배경이 bg-${color} 과 다릅니다.`).toBe(expected.get(color));
		}

		// ② 색이 실제로 서로 다르다(토큰이 우연히 겹치지 않았다).
		await expect(
			new Set(actual.values()).size,
			`색이 서로 다른 배경을 만들지 않습니다: ${[...actual.values()].join(", ")}`,
		).toBe(5);
	},
};

/** 회귀 가드 — 세 접근명 출처가 각각 동작한다(RAC 배선 실측). */
export const LabelSources: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={60} label="디스크" />
			<Meter value={60} aria-label="메모리" />
			<span id="ext-meter-label">외부 라벨</span>
			<Meter value={60} aria-labelledby="ext-meter-label" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const gauges = canvas.getAllByRole("meter");
		await expect(gauges).toHaveLength(3);

		await expect(gauges[0]).toHaveAccessibleName("디스크");
		await expect(gauges[1]).toHaveAccessibleName("메모리");
		await expect(gauges[2]).toHaveAccessibleName("외부 라벨");
	},
};

/** 회귀 가드 — `formatOptions`·`valueLabel`·`showValue` 가 `aria-valuetext` 와 화면 양쪽에 닿는다. */
export const ValueText: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={2} maxValue={8} formatOptions={{ style: "unit", unit: "gigabyte" }} label="용량" showValue />
			<Meter value={70} valueLabel="위험" label="온도" showValue />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const capacity = canvas.getByRole("meter", { name: "용량" });
		await expect(capacity, "formatOptions 가 aria-valuetext 에 닿지 않습니다.").toHaveAttribute(
			"aria-valuetext",
			expect.stringMatching(/^2 ?GB$/),
		);
		// showValue 는 같은 문자열을 화면에도 낸다.
		await expect(capacity).toHaveTextContent(/2 ?GB/);

		const temperature = canvas.getByRole("meter", { name: "온도" });
		await expect(temperature, "valueLabel 이 자동 포맷을 이기지 못합니다.").toHaveAttribute("aria-valuetext", "위험");
		await expect(temperature).toHaveTextContent("위험");
	},
};

/**
 * 회귀 가드 — **값 수준 neither 를 런타임이 받는다**(`Progress` 와 같은 계약).
 *
 * 타입은 `label={undefined}`·`{null}`·`{false}` 를 두 위치에서 막지만 `label=""` 은 어디서도
 * 못 막는다(`Exclude<string, "">` 가 `string` 이라 빈 문자열이 흡수된다). RAC 실측에서 라벨을
 * 하나도 안 주면 `aria-label`·`aria-labelledby` 가 **둘 다 없어** 접근명이 `""` 였다.
 * 그래서 폴백 접근명 + 개발 경고를 둔다.
 *
 * 타입이 막는 세 형태도 **런타임 백스톱이 도는지** 보려고 렌더하므로 아래 탈출구로 타입 검사를
 * 우회한다 — 타입 잠금은 파일 하단의 `@ts-expect-error` 가 따로 진다.
 */
const UncheckedMeter = Meter as unknown as (props: { value?: number; label?: ReactNode }) => ReactNode;

/** 컴포넌트의 폴백 상수와 **의도적으로 독립된** 리터럴 — 상수를 바꾸면 이 가드가 물어야 한다. */
const FALLBACK_NAME = "측정값";

const EXPECTED_WARNING = `Meter: 접근명이 없습니다. label · aria-label · aria-labelledby 중 하나에 비어 있지 않은 값을 주세요. 임시로 "${FALLBACK_NAME}" 을 씁니다.`;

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
				<UncheckedMeter key={probe.form} value={probe.value} label={probe.label} />
			))}

			{/* 참조 스와치 — 이름이 있는 갈래는 폴백도 경고도 받지 않는다(경고가 무조건 나는 것이 아님). */}
			<Meter value={50} label="정상" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const gauges = canvas.getAllByRole("meter");
		await expect(gauges).toHaveLength(NEITHER_CASES.length + 1);

		for (const [index, probe] of NEITHER_CASES.entries()) {
			const gauge = gauges[index] as HTMLElement;

			// 어느 칸을 보고 있는지 고정한다 — 순서가 어긋나면 여기서 먼저 잡힌다.
			await expect(gauge).toHaveAttribute("aria-valuenow", String(probe.value));

			await expect(gauge, `${probe.form} 이 무명 meter 를 만듭니다.`).toHaveAccessibleName(FALLBACK_NAME);

			// 이름이 하나도 없으면 라벨 슬롯을 아예 렌더하지 않는다 → 배선할 대상이 없어야 한다.
			await expect(gauge, `${probe.form} 에서 빈 라벨 슬롯이 렌더돼 배선됐습니다.`).not.toHaveAttribute(
				"aria-labelledby",
			);
		}

		// 참조 스와치: 이름이 있으면 폴백이 끼어들지 않는다.
		const named = gauges[NEITHER_CASES.length] as HTMLElement;
		await expect(named).toHaveAccessibleName("정상");
		await expect(named).not.toHaveAttribute("aria-label");

		// 개발 경고 — 네 칸에서만 나고, 문구가 정확히 하나다(참조 스와치는 안 낸다).
		const warnings = consoleErrors.filter((message) => message.startsWith("Meter:"));
		await expect([...new Set(warnings)]).toEqual([EXPECTED_WARNING]);
		await expect(warnings, `경고가 ${warnings.length}건입니다: ${warnings.join(" | ")}`).toHaveLength(
			NEITHER_CASES.length,
		);
	},
};

// ─────────────────────────────── 임계 색(thresholds) ───────────────────────────────
// (구분선을 블록 주석으로 두면 다음 블록 주석과 연달아 붙어 `tests/StoryDocComments` 가 잡는다 —
//  뒤 선언이 앞 주석을 흡수하는 배치라서다. 실제로 이 파일에서 한 번 걸렸다.)

/**
 * 임계 색을 실제 쓰임으로 보여준다 — **같은 92% 가 한쪽에서는 위험, 다른 쪽에서는 정상이다.**
 *
 * 디스크 사용량은 비어 있을수록 좋으니 `optimum` 이 최솟값 쪽이고, 배터리는 가득 찰수록 좋으니
 * `optimum` 이 최댓값 쪽이다. 방향은 `optimum` 하나가 정한다 — `low`/`high` 는 경계일 뿐
 * "위/아래 중 어디가 나쁜가"를 담고 있지 않다.
 *
 * 문서용이면서 동시에 가드다. 값과 경계가 같아도 `optimum` 만으로 색이 뒤집히는 것을 두 줄로
 * 대조해 두면, 방향 처리를 잃은 구현(예: "값이 크면 위험")이 이 스토리에서 바로 드러난다.
 */
export const Thresholds: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter label="디스크 사용량" value={92} showValue thresholds={{ low: 60, high: 85, optimum: 0 }} />
			<Meter label="배터리" value={92} showValue thresholds={{ low: 20, high: 60, optimum: 100 }} />

			<div className="sr-only">
				<div data-color-ref="danger" className="bg-danger-text" />
				<div data-color-ref="success" className="bg-success-text" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const swatch = new Map<string, string>();
		for (const el of canvasElement.querySelectorAll<HTMLElement>("[data-color-ref]")) {
			swatch.set(el.dataset.colorRef as string, getComputedStyle(el).backgroundColor);
		}
		await expect(swatch.get("danger"), "참조 스와치 두 색이 같습니다.").not.toBe(swatch.get("success"));

		const disk = canvas.getByRole("meter", { name: "디스크 사용량" });
		const battery = canvas.getByRole("meter", { name: "배터리" });

		// 값은 둘 다 92% 다 — 접지. 값이 갈리면 아래 색 대조가 다른 것을 재고 있다.
		await expect(disk).toHaveAttribute("aria-valuenow", "92");
		await expect(battery).toHaveAttribute("aria-valuenow", "92");

		await expect(getComputedStyle(queryBar(disk)).backgroundColor, "가득 찬 디스크는 위험이어야 합니다.").toBe(
			swatch.get("danger"),
		);
		await expect(getComputedStyle(queryBar(battery)).backgroundColor, "가득 찬 배터리는 정상이어야 합니다.").toBe(
			swatch.get("success"),
		);

		// 보조기술 쪽도 함께 뒤집힌다.
		await expect(disk).toHaveAccessibleDescription("위험 범위");
		await expect(battery).toHaveAccessibleDescription("정상 범위");
	},
};

/** 구간 → 기대 색. **컴포넌트의 `ZONE_COLOR` 와 의도적으로 독립된** 리터럴이다. */
const ZONE_REFERENCE = { optimal: "success", suboptimal: "warn", "least-good": "danger" } as const;

type Zone = keyof typeof ZONE_REFERENCE;

/** 트랙 안의 바(첫 자식). 눈금은 바 뒤에 오므로 이 전제가 유지돼야 기존 기하 가드가 산다. */
const queryBar = (root: HTMLElement) => queryTrack(root)?.firstElementChild as HTMLElement;

/**
 * 회귀 가드 — **임계 구간이 `optimum` 위치에 따라 뒤집힌다**(HTML `<meter>` 의미론).
 *
 * 네이티브 `<meter>` 를 Chromium 에 렌더해 실측한 표를 그대로 재현한다
 * (`min=0 max=100 low=30 high=70`, 12칸):
 *
 * | optimum   | value=15 | value=50 | value=85 |
 * | --------- | -------- | -------- | -------- |
 * | 10        | 초록     | 노랑     | **빨강** |
 * | 50        | 노랑     | 초록     | 노랑     |
 * | 90        | **빨강** | 노랑     | 초록     |
 * | (생략=50) | 노랑     | 초록     | 노랑     |
 *
 * **뒤집힘이 이 가드의 요점이다** — `value=15` 는 `optimum=10` 에서 초록이고 `optimum=90` 에서
 * 빨강이다. "값이 크면 위험" 같은 단조 규칙으로 구현하면 절반이 반대로 칠해지는데, 단조 규칙도
 * 세 색을 다 쓰므로 "색이 나온다"만 보는 가드는 통과한다. 그래서 **칸마다 기대색을 절대 대조**한다.
 */
export const ThresholdZones: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			{([10, 50, 90, null] as const).map((optimum) =>
				[15, 50, 85].map((value) => (
					<Meter
						key={`${optimum}-${value}`}
						value={value}
						label={`o${optimum ?? "-"}v${value}`}
						thresholds={optimum === null ? { low: 30, high: 70 } : { low: 30, high: 70, optimum }}
					/>
				)),
			)}

			<div className="sr-only">
				{Object.values(ZONE_REFERENCE).map((color) => (
					<div key={color} data-color-ref={color} className={SEMANTIC_BG_REFERENCE[color]} />
				))}
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const swatch = new Map<string, string>();
		for (const el of canvasElement.querySelectorAll<HTMLElement>("[data-color-ref]")) {
			swatch.set(el.dataset.colorRef as string, getComputedStyle(el).backgroundColor);
		}

		// 접지 — 세 참조색이 실제로 서로 다른 셋이어야 아래 대조가 의미를 갖는다.
		await expect(new Set(swatch.values()).size, `참조 스와치가 겹칩니다: ${[...swatch.values()].join(", ")}`).toBe(3);

		/** 실측표. `null` 은 `optimum` 생략(명세 기본값 = 중점)이다. */
		const EXPECTED: Array<{ optimum: number | null; cells: [Zone, Zone, Zone] }> = [
			{ optimum: 10, cells: ["optimal", "suboptimal", "least-good"] },
			{ optimum: 50, cells: ["suboptimal", "optimal", "suboptimal"] },
			{ optimum: 90, cells: ["least-good", "suboptimal", "optimal"] },
			{ optimum: null, cells: ["suboptimal", "optimal", "suboptimal"] },
		];

		for (const { optimum, cells } of EXPECTED) {
			for (const [index, value] of [15, 50, 85].entries()) {
				const name = `o${optimum ?? "-"}v${value}`;
				const zone = cells[index] as Zone;
				const bar = queryBar(canvas.getByRole("meter", { name }));

				await expect(
					getComputedStyle(bar).backgroundColor,
					`${name}: ${zone}(bg-${ZONE_REFERENCE[zone]}) 이어야 합니다.`,
				).toBe(swatch.get(ZONE_REFERENCE[zone]));
			}
		}
	},
};

/** 경계 칸 하나. `optimum` 을 **축으로** 둔다 — 갈래마다 경계 취급이 달라서다. */
type BoundaryCase = { name: string; value: number; thresholds: MeterThresholds; zone: Zone; why: string };

/**
 * 경계 칸 — **세 갈래 × `value` 가 `low`/`high` 전후**, 그리고 명세 기본값·클램프.
 *
 * 기대값은 전부 Chromium 네이티브 `<meter>` 를 렌더해 **스크린샷 픽셀을 디코드**해 읽었다
 * (`low=30 high=70` × `optimum ∈ {10,30,50,70,90,생략}` × `value ∈
 * {15,29.9,30,30.1,50,69.9,70,70.1,85}` = 54칸 + 아래 명세 칸 6개. 불일치 0).
 * 의사요소 `getComputedStyle(m, "::-webkit-meter-optimum-value")` 는 Chromium 이 노출하지 않아
 * 전부 `rgba(0,0,0,0)` 이 나온다 — 그 경로로는 잴 수 없다.
 *
 * **왜 `optimum` 이 축인가.** 경계값은 언제나 `optimum` 에 가까운(= 더 좋은) 쪽으로 귀속되므로
 * 부등호의 자리가 갈래마다 다르다. 한 갈래만 깔면 나머지 두 갈래의 경계는 **아무도 안 본다** —
 * 실제로 앞선 구현이 `optimum > high` 갈래에만 가드가 있어 나머지 둘이 네이티브와 갈린 채
 * 742개를 전부 통과했다. 특히 **`optimum` 생략(기본)** 갈래가 그중 하나였다.
 */
const BOUNDARY_CASES: BoundaryCase[] = [
	// ── 갈래 ①: optimum < low → 낮은 쪽이 최적. 경계는 **아래쪽**으로 붙는다 ──
	{
		name: "lt-underLow",
		value: 29.9,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "optimal",
		why: "low 아래는 최적",
	},
	{
		name: "lt-atLow",
		value: 30,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "optimal",
		why: "value === low 가 **최적**(경계가 optimum 쪽으로 붙는다)",
	},
	{
		name: "lt-overLow",
		value: 30.1,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "suboptimal",
		why: "low 를 넘으면 가운데",
	},
	{
		name: "lt-underHigh",
		value: 69.9,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "suboptimal",
		why: "high 아래는 가운데",
	},
	{
		name: "lt-atHigh",
		value: 70,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "suboptimal",
		why: "value === high 가 **가운데**",
	},
	{
		name: "lt-overHigh",
		value: 70.1,
		thresholds: { low: 30, high: 70, optimum: 10 },
		zone: "least-good",
		why: "high 를 넘어야 최악",
	},

	// ── 갈래 ②: optimum 생략(= 중점) → 가운데가 최적. 양끝 경계를 **둘 다 포함**한다 ──
	{ name: "mid-underLow", value: 29.9, thresholds: { low: 30, high: 70 }, zone: "suboptimal", why: "가운데 밖" },
	{
		name: "mid-atLow",
		value: 30,
		thresholds: { low: 30, high: 70 },
		zone: "optimal",
		why: "value === low 가 최적(양끝 포함)",
	},
	{ name: "mid-overLow", value: 30.1, thresholds: { low: 30, high: 70 }, zone: "optimal", why: "가운데 안" },
	{ name: "mid-underHigh", value: 69.9, thresholds: { low: 30, high: 70 }, zone: "optimal", why: "가운데 안" },
	{
		name: "mid-atHigh",
		value: 70,
		thresholds: { low: 30, high: 70 },
		zone: "optimal",
		why: "value === high 가 **최적** — optimum 생략이라 가장 흔한 입력이고, 여기가 틀렸었다",
	},
	{ name: "mid-overHigh", value: 70.1, thresholds: { low: 30, high: 70 }, zone: "suboptimal", why: "가운데 밖" },

	// ── 갈래 ③: optimum > high → 높은 쪽이 최적. 경계는 **위쪽**으로 붙는다 ──
	{
		name: "gt-underLow",
		value: 29.9,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "least-good",
		why: "low 아래가 최악",
	},
	{
		name: "gt-atLow",
		value: 30,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "suboptimal",
		why: "value === low 가 가운데",
	},
	{
		name: "gt-overLow",
		value: 30.1,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "suboptimal",
		why: "가운데",
	},
	{
		name: "gt-underHigh",
		value: 69.9,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "suboptimal",
		why: "high 아래는 가운데",
	},
	{
		name: "gt-atHigh",
		value: 70,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "optimal",
		why: "value === high 가 **최적**",
	},
	{
		name: "gt-overHigh",
		value: 70.1,
		thresholds: { low: 30, high: 70, optimum: 90 },
		zone: "optimal",
		why: "high 위는 최적",
	},

	// ── 명세 기본값·클램프 (갈래와 무관하게 잠근다) ──
	{
		name: "spec-optAtLow",
		value: 15,
		thresholds: { low: 30, high: 70, optimum: 30 },
		zone: "suboptimal",
		why: "optimum === low 는 갈래 ② — 가운데가 최적이라 바깥은 노랑",
	},
	{
		name: "spec-optAtHigh",
		value: 15,
		thresholds: { low: 30, high: 70, optimum: 70 },
		zone: "suboptimal",
		why: "optimum === high 도 갈래 ②",
	},
	{
		name: "spec-collapsed",
		value: 50,
		thresholds: { low: 50, high: 50, optimum: 90 },
		zone: "optimal",
		why: "low === high — 갈래 ③ 이라 value === high 는 최적",
	},
	{
		name: "spec-lowOnly",
		value: 80,
		thresholds: { low: 30, optimum: 0 },
		zone: "suboptimal",
		why: "high 생략 → max. 갈래 ① 의 가운데",
	},
	{
		name: "spec-highOnly",
		value: 20,
		thresholds: { high: 70, optimum: 100 },
		zone: "suboptimal",
		why: "low 생략 → min. 갈래 ③ 의 가운데",
	},
	{
		name: "spec-clamped",
		value: 50,
		thresholds: { low: 80, high: 20, optimum: 90 },
		zone: "least-good",
		why: "high 가 low(80) 로 클램프 → 갈래 ③ 에서 value < low 라 최악",
	},
];

/**
 * 회귀 가드 — **경계 귀속과 명세 기본값**(전부 Chromium 네이티브 `<meter>` 실측 재현).
 *
 * 여기가 짐작이 가장 잘 새는 자리다. 실측이 말하는 규칙은 하나다 —
 * **경계값은 언제나 `optimum` 에 가까운(= 더 좋은) 쪽 구간에 귀속된다.**
 * 그래서 `<` 와 `<=` 의 자리가 `optimum` 위치에 따라 세 갈래로 갈린다(`BOUNDARY_CASES` 참조).
 *
 * 한 갈래의 부등호만 되돌리는 변이는 **그 갈래의 칸만** FAIL 해야 한다 — 세 갈래가 각각
 * 자기 이빨을 갖고 있다는 뜻이고, 변이 3건으로 실제로 확인했다.
 */
export const ThresholdBoundaries: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			{BOUNDARY_CASES.map((probe) => (
				<Meter key={probe.name} value={probe.value} label={probe.name} thresholds={probe.thresholds} />
			))}

			<div className="sr-only">
				{Object.values(ZONE_REFERENCE).map((color) => (
					<div key={color} data-color-ref={color} className={SEMANTIC_BG_REFERENCE[color]} />
				))}
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const swatch = new Map<string, string>();
		for (const el of canvasElement.querySelectorAll<HTMLElement>("[data-color-ref]")) {
			swatch.set(el.dataset.colorRef as string, getComputedStyle(el).backgroundColor);
		}
		await expect(new Set(swatch.values()).size, "참조 스와치가 겹칩니다.").toBe(3);

		// 접지 — 세 갈래가 실제로 다 깔려 있는가. 갈래 하나가 통째로 빠지면 여기서 먼저 잡힌다.
		for (const prefix of ["lt-", "mid-", "gt-"]) {
			await expect(
				BOUNDARY_CASES.filter((probe) => probe.name.startsWith(prefix)).length,
				`${prefix} 갈래의 경계 칸이 부족합니다 — optimum 축이 무너졌습니다.`,
			).toBe(6);
		}

		for (const { name, zone, why } of BOUNDARY_CASES) {
			const bar = queryBar(canvas.getByRole("meter", { name }));
			await expect(getComputedStyle(bar).backgroundColor, `${name}: ${why}`).toBe(swatch.get(ZONE_REFERENCE[zone]));
		}
	},
};

/**
 * 회귀 가드 — **임계 눈금의 위치와 가시성**.
 *
 * 눈금이 나르는 것은 **경계의 위치**다(등급이 아니다 — 등급은 `ThresholdPattern` 의 무늬가
 * 진다). 위치가 틀리면 색과 어긋난 거짓 정보가 되므로 **트랙 폭 대비 비율을 절대값으로** 잰다.
 *
 * ## 위치만 재면 눈금을 **지워도** 통과한다 (실측으로 드러난 사각)
 *
 * 위치 가드는 `getBoundingClientRect().left` 만 쓰는데 **폭이 0 이어도, 높이가 0 이어도 `left`
 * 는 그대로 나온다.** 색 대비 가드(`ThresholdColorContrast`)도 못 막는다 — `colorDifference`
 * 는 알파를 버리므로 `rgba(0,0,0,0)` 을 **검정**으로 읽어 ΔE00 이 오히려 커진다. 그래서
 * `w-px`→`w-0` · `inset-y-0` 제거 · `bg-control`→`bg-transparent` 세 변이가 전부 무증상
 * 통과했다.
 *
 * 그래서 **폭 1px · 높이 = 트랙 높이 · 알파 1** 을 절대값으로 잠근다. 위치와는 다른 축이다.
 *
 * 양 끝(0%·100%)에 걸리는 눈금은 트랙 테두리와 겹쳐 정보가 되지 않으므로 렌더하지 않는다 —
 * 그 생략도 함께 잠근다(안 잠그면 "눈금 두 개"만 세는 가드가 되어 끝점 처리가 조용히 바뀐다).
 * `low === high` 로 두 경계가 같은 좌표면 눈금 하나로 접는 것도 같은 자리에서 잠근다.
 */
export const ThresholdTicks: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={50} label="t-inside" thresholds={{ low: 25, high: 80 }} />
			{/* 값 축이 0~100 이 아닌 경우 — low=30 → (30-20)/(60-20) = 25% */}
			<Meter value={40} minValue={20} maxValue={60} label="t-scaled" thresholds={{ low: 30, high: 50 }} />
			{/* low 생략(= min = 0%) · high 생략(= max = 100%) → 눈금이 하나도 안 남는다 */}
			<Meter value={50} label="t-edges" thresholds={{ optimum: 0 }} />
			{/* low === high — 두 경계가 같은 좌표라 눈금 하나로 접힌다 */}
			<Meter value={50} label="t-collapsed" thresholds={{ low: 50, high: 50 }} />
			{/* thresholds 없음 → 눈금 자체가 없다 */}
			<Meter value={50} label="t-none" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const ticksOf = (name: string) => {
			const track = queryTrack(canvas.getByRole("meter", { name })) as HTMLElement;
			const trackBox = track.getBoundingClientRect();
			// 접지 — 트랙이 0폭/0높이면 아래 비율과 높이 대조가 전부 무의미하다.
			expect(trackBox.width, `${name}: 트랙 폭이 0 입니다.`).toBeGreaterThan(0);
			expect(trackBox.height, `${name}: 트랙 높이가 0 입니다.`).toBeGreaterThan(0);

			return [...track.querySelectorAll<HTMLElement>("[data-meter-tick]")].map((tick) => {
				const box = tick.getBoundingClientRect();

				return {
					label: `${name}/${tick.dataset.meterTick}`,
					edge: tick.dataset.meterTick as string,
					percent: ((box.left - trackBox.left) / trackBox.width) * 100,
					width: box.width,
					height: box.height,
					trackHeight: trackBox.height,
					alpha: parseSrgb(getComputedStyle(tick).backgroundColor).alpha,
				};
			});
		};

		const inside = ticksOf("t-inside");
		await expect(
			inside.map((t) => t.edge),
			"t-inside: 눈금이 low·high 두 개여야 합니다.",
		).toEqual(["low", "high"]);
		await expect(inside[0]?.percent, "t-inside: low 눈금 위치").toBeCloseTo(25, 1);
		await expect(inside[1]?.percent, "t-inside: high 눈금 위치").toBeCloseTo(80, 1);

		// 값 축이 0~100 이 아니어도 트랙 축으로 정규화된다 — 백분율을 그대로 쓰면 여기가 틀린다.
		const scaled = ticksOf("t-scaled");
		await expect(
			scaled.map((t) => t.edge),
			"t-scaled: 눈금이 두 개여야 합니다.",
		).toEqual(["low", "high"]);
		await expect(scaled[0]?.percent, "t-scaled: low=30 → 25%").toBeCloseTo(25, 1);
		await expect(scaled[1]?.percent, "t-scaled: high=50 → 75%").toBeCloseTo(75, 1);

		await expect(ticksOf("t-edges"), "양 끝에 걸린 눈금은 렌더하지 않습니다.").toHaveLength(0);
		await expect(ticksOf("t-none"), "thresholds 없이 눈금이 생겼습니다.").toHaveLength(0);

		// low === high — 같은 자리에 둘을 겹쳐 그리지 않는다(화면은 같은데 노드만 는다).
		const collapsed = ticksOf("t-collapsed");
		await expect(
			collapsed.map((t) => t.edge),
			"t-collapsed: 겹친 두 경계는 눈금 하나로 접혀야 합니다.",
		).toEqual(["low"]);
		await expect(collapsed[0]?.percent, "t-collapsed: 눈금 위치").toBeCloseTo(50, 1);

		// **가시성** — 폭 0 · 높이 0 · 투명은 전부 "눈금이 없다"인데 위치 단언은 셋 다 통과시킨다.
		for (const tick of [...inside, ...scaled, ...collapsed]) {
			await expect(tick.width, `${tick.label}: 눈금 폭이 1px 이 아닙니다(0 이면 안 보입니다).`).toBe(1);
			await expect(tick.height, `${tick.label}: 눈금이 트랙 높이를 채우지 않습니다.`).toBe(tick.trackHeight);
			await expect(tick.alpha, `${tick.label}: 눈금이 투명합니다.`).toBe(1);
		}

		// 눈금은 바 **뒤**에 온다 — 트랙의 첫 자식이 바라는 전제(다른 가드들이 의존한다)를 잠근다.
		const track = queryTrack(canvas.getByRole("meter", { name: "t-inside" })) as HTMLElement;
		await expect(
			(track.firstElementChild as HTMLElement).hasAttribute("data-meter-tick"),
			"트랙의 첫 자식이 바가 아닙니다 — 기하 가드의 전제가 깨졌습니다.",
		).toBe(false);
	},
};

/** 무늬의 절대 형태 — **컴포넌트의 `ZONE_PATTERN` 과 의도적으로 독립된** 기대값이다. */
const PATTERN_LAYERS: Record<Zone, number> = { optimal: 0, suboptimal: 1, "least-good": 2 };

/** 무늬 문자열에서 첫 색을 뽑는다. 계산값은 `repeating-linear-gradient(45deg, rgb(…) 0px, …)` 형태다. */
const stripeColorOf = (backgroundImage: string, where: string): string => {
	const match = /rgba?\([^)]*\)/.exec(backgroundImage);
	expect(match, `${where}: 무늬에서 색을 읽지 못했습니다 — ${JSON.stringify(backgroundImage)}`).not.toBeNull();

	return (match as RegExpExecArray)[0];
};

/**
 * 회귀 가드 — **등급이 색 없이도 읽힌다**(WCAG 1.4.1 의 비-색 채널).
 *
 * ## 왜 눈금이 아니라 무늬를 재는가
 *
 * 앞선 구현은 눈금을 1.4.1 의 비-색 채널이라고 적었는데, 실측이 뒤집었다.
 * `low`·`high`·`value` 가 **같고** `optimum` 만 반대인 두 게이지를 재면 —
 *
 * ```
 * barWidthPct 동일 · barRadius 동일 · trackH 동일 · ticks 동일 · barColor 만 다름
 * ```
 *
 * 색을 빼면 두 게이지가 **픽셀 단위로 같다.** 한쪽은 위험이고 다른 쪽은 정상인데 비-색 채널이
 * 그 차이를 하나도 나르지 않았다. 등급을 정하는 `optimum` 이 화면에 표시가 없기 때문이다.
 * 눈금은 "값이 어느 구간인가"(위치)만 나른다.
 *
 * 그래서 등급을 **무늬 밀도**(민무늬 → 빗금 → 교차빗금)에 얹었고, 이 가드가 그 채널을 잠근다.
 * 마지막 단언이 바로 위 반례 쌍이다 — **`optimum` 만 반대인 두 게이지가 무늬로 갈리는가**.
 *
 * ## 무엇을 절대값으로 잠그나
 *
 * ① 구간별 무늬 레이어 수(0·1·2)와 세 값이 서로 다름 ② `least-good` 의 두 레이어가 서로 다른
 * 각도임(같은 빗금을 두 번 겹치면 시각적으로 빗금 하나와 구별되지 않는다) ③ 무늬 색이 **자기
 * 바 색**과 ΔE00 ≥ 3(라이트·다크 양쪽) — 안 그러면 무늬가 바에 묻혀 채널이 죽는다.
 */
export const ThresholdPattern: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			<Meter value={15} label="p-optimal" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={50} label="p-suboptimal" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={85} label="p-least-good" thresholds={{ low: 30, high: 70, optimum: 0 }} />

			{/* 1.4.1 반례 쌍 — low·high·value 가 같고 optimum 만 반대다. 색 말고 무엇이 다른가? */}
			<Meter value={85} label="p-bad" thresholds={{ low: 30, high: 70, optimum: 10 }} />
			<Meter value={85} label="p-good" thresholds={{ low: 30, high: 70, optimum: 90 }} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const barOf = (name: string) => queryBar(canvas.getByRole("meter", { name }));

		const measure = () => {
			const zones = Object.fromEntries(
				(Object.keys(PATTERN_LAYERS) as Zone[]).map((zone) => {
					const style = getComputedStyle(barOf(`p-${zone}`));

					return [zone, { image: style.backgroundImage, color: style.backgroundColor }];
				}),
			) as Record<Zone, { image: string; color: string }>;

			const bad = getComputedStyle(barOf("p-bad"));
			const good = getComputedStyle(barOf("p-good"));

			return {
				zones,
				bad: { image: bad.backgroundImage, color: bad.backgroundColor },
				good: { image: good.backgroundImage, color: good.backgroundColor },
			};
		};

		const light = measure();

		document.documentElement.dataset["uiTheme"] = "dark";
		let dark: ReturnType<typeof measure>;
		try {
			dark = measure();
		} finally {
			document.documentElement.dataset["uiTheme"] = "light";
		}

		for (const [scheme, m] of [
			["라이트", light],
			["다크", dark],
		] as const) {
			// ① 레이어 수가 구간별 절대값이다 — 무늬를 통째로 걷어내면 셋 다 "none" 이 되어 여기서 잡힌다.
			for (const zone of Object.keys(PATTERN_LAYERS) as Zone[]) {
				const image = m.zones[zone].image;
				const layers = image === "none" ? 0 : (image.match(/repeating-linear-gradient/g) ?? []).length;

				await expect(layers, `${scheme}/${zone}: 무늬 레이어 수가 어긋납니다 — ${JSON.stringify(image)}`).toBe(
					PATTERN_LAYERS[zone],
				);
			}

			// ② 세 구간의 무늬가 서로 다르다 — 등급이 무늬로 구분된다는 것 자체.
			await expect(
				new Set((Object.keys(PATTERN_LAYERS) as Zone[]).map((zone) => m.zones[zone].image)).size,
				`${scheme}: 세 구간의 무늬가 서로 다르지 않습니다.`,
			).toBe(3);

			// ③ least-good 의 두 레이어는 서로 다른 각이어야 격자가 된다(같은 빗금 둘은 빗금 하나로 보인다).
			const [first, second] = m.zones["least-good"].image.split(/,\s*(?=repeating-linear-gradient)/);
			await expect(second, "least-good 무늬의 두 번째 레이어가 없습니다.").toBeDefined();
			await expect(first, `${scheme}: least-good 의 두 레이어가 같습니다 — 교차빗금이 아닙니다.`).not.toBe(second);

			// ④ 무늬 색 ↔ 자기 바 색 — 묻히면 채널이 죽는다.
			for (const zone of ["suboptimal", "least-good"] as const) {
				await expect(
					colorDifference(stripeColorOf(m.zones[zone].image, `${scheme}/${zone}`), m.zones[zone].color),
					`${scheme}/${zone}: 무늬가 바 색에 묻힙니다.`,
				).toBeGreaterThanOrEqual(3);
			}

			// ⑤ **1.4.1 반례 쌍** — optimum 만 반대인 두 게이지가 색 말고도 갈리는가.
			await expect(m.bad.color, `${scheme}: 반례 쌍의 색이 같습니다 — 접지가 깨졌습니다.`).not.toBe(m.good.color);
			await expect(
				m.bad.image,
				`${scheme}: optimum 만 반대인 두 게이지가 **색으로만** 갈립니다 — 1.4.1 미충족입니다.`,
			).not.toBe(m.good.image);
		}
	},
};

/**
 * 회귀 가드 — **구간이 보조기술에도 닿는다**(`aria-describedby` 배선 실측).
 *
 * 색과 눈금은 눈으로 읽는 채널이다. 스크린리더에는 구간 이름이 설명으로 붙어야 한다.
 *
 * RAC 실측이 필요한 자리다 — RAC `Meter` 자신의 `filterDOMProps(props, {global:true})` 는
 * 라벨 계열을 통과시키지 않지만, `useProgressBar` 가 `filterDOMProps(props, {labelable:true})`
 * 로 따로 받아 병합한다. **하드코딩·짐작 금지** 대상이라 실제 접근 가능 설명을 읽는다.
 */
export const ThresholdDescription: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-4">
			<Meter value={85} label="d-danger" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={50} label="d-warn" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={15} label="d-ok" thresholds={{ low: 30, high: 70, optimum: 0 }} />

			{/* 호출자 자신의 설명 — 우리 것이 덮어쓰지 않고 함께 붙어야 한다 */}
			<span id="meter-own-hint">호출자 설명</span>
			<Meter
				value={85}
				label="d-merged"
				aria-describedby="meter-own-hint"
				thresholds={{ low: 30, high: 70, optimum: 0 }}
			/>

			{/* thresholds 없음 → 설명을 만들지 않는다 */}
			<Meter value={50} label="d-none" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByRole("meter", { name: "d-danger" })).toHaveAccessibleDescription("위험 범위");
		await expect(canvas.getByRole("meter", { name: "d-warn" })).toHaveAccessibleDescription("주의 범위");
		await expect(canvas.getByRole("meter", { name: "d-ok" })).toHaveAccessibleDescription("정상 범위");

		// 호출자 설명이 살아 있고 우리 것이 뒤에 이어진다(순서까지 고정 — 덮어쓰기 회귀를 잡는다).
		await expect(
			canvas.getByRole("meter", { name: "d-merged" }),
			"호출자의 aria-describedby 를 덮어썼습니다.",
		).toHaveAccessibleDescription("호출자 설명 위험 범위");

		// thresholds 가 없으면 설명 자체가 없다 — 빈 설명 요소를 그려 두지 않는다.
		await expect(canvas.getByRole("meter", { name: "d-none" })).not.toHaveAttribute("aria-describedby");

		// 값 텍스트는 건드리지 않는다 — 구간은 설명이지 값이 아니다(설계 결정).
		await expect(
			canvas.getByRole("meter", { name: "d-danger" }),
			"구간 이름이 aria-valuetext 에 새어 들어갔습니다.",
		).toHaveAttribute("aria-valuetext", "85%");
	},
};

/**
 * 회귀 가드 — **임계 3색과 눈금이 라이트/다크 양쪽에서 서로 구분된다**(수치 단언).
 *
 * 게이트는 **CIEDE2000 ΔE00 ≥ 3** 이다. 대비비(WCAG 1.4.11)를 쓸 수 없는 이유는 이 팔레트에서
 * 배경 쌍 대비비가 전수 1.00~1.70 이라 어떤 임계값을 잡아도 지금 디자인이 전부 실패하기
 * 때문이다(3차 스윕 H 의 근거). 실제로 라이트 `warn` ↔ 트랙은 대비비 1.64 인데 ΔE00 은 32 다.
 *
 * 재는 쌍은 셋이다 — ① 존 색 ↔ 트랙(바가 트랙에서 보이는가) ② 존 색끼리(세 등급이 구분되는가)
 * ③ 눈금 ↔ 트랙·세 존(눈금이 어디에 놓여도 보이는가).
 */
export const ThresholdColorContrast: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-64 flex-col gap-2">
			<Meter value={85} label="c-least-good" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={50} label="c-suboptimal" thresholds={{ low: 30, high: 70, optimum: 0 }} />
			<Meter value={15} label="c-optimal" thresholds={{ low: 30, high: 70, optimum: 0 }} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ⓪ 측정 수단 접지 — 계산기가 아무것도 못 읽는 상태로 통과하면 아래가 전부 장식이 된다.
		await expect(contrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)"), "대비비 계산기(흑↔백)").toBeCloseTo(21, 4);
		await expect(deltaE00([50, 2.6772, -79.7751], [50, 0, -82.7485]), "ΔE00 검증쌍").toBeCloseTo(2.0425, 3);
		await expect(colorDifference("rgb(1, 2, 3)", "rgb(1, 2, 3)"), "ΔE00 동일색").toBe(0);
		expect(() => colorDifference("oklab(0.5 0 0)", "rgb(0, 0, 0)"), "해석 불가한 색을 조용히 삼킵니다.").toThrow();

		const ZONES = ["optimal", "suboptimal", "least-good"] as const;

		const measure = () => {
			const track = queryTrack(canvas.getByRole("meter", { name: "c-optimal" })) as HTMLElement;
			const tick = track.querySelector<HTMLElement>("[data-meter-tick]");
			expect(tick, "눈금을 찾지 못했습니다 — 측정 대상이 없습니다.").not.toBeNull();

			return {
				track: getComputedStyle(track).backgroundColor,
				tick: getComputedStyle(tick as HTMLElement).backgroundColor,
				zones: Object.fromEntries(
					ZONES.map((zone) => [
						zone,
						getComputedStyle(queryBar(canvas.getByRole("meter", { name: `c-${zone}` }))).backgroundColor,
					]),
				) as Record<(typeof ZONES)[number], string>,
			};
		};

		const light = measure();

		document.documentElement.dataset["uiTheme"] = "dark";
		let dark: ReturnType<typeof measure>;
		try {
			dark = measure();
		} finally {
			document.documentElement.dataset["uiTheme"] = "light";
		}

		// ① 다크가 실제로 적용됐다 — 같으면 아래는 라이트를 두 번 잰 것이다(sanity: 상대 비교 허용).
		await expect(dark.track, "다크 트랙색이 라이트와 같습니다(다크 미적용).").not.toBe(light.track);
		await expect(dark.zones.optimal, "다크 존 색이 라이트와 같습니다(다크 미적용).").not.toBe(light.zones.optimal);

		for (const [scheme, m] of [
			["라이트", light],
			["다크", dark],
		] as const) {
			// ② 존 색 ↔ 트랙
			for (const zone of ZONES) {
				await expect(
					colorDifference(m.zones[zone], m.track),
					`${scheme}/${zone}: 바가 트랙과 구분되지 않습니다.`,
				).toBeGreaterThanOrEqual(3);
			}

			// ③ 존 색끼리 — 세 등급이 서로 구분돼야 등급이 정보가 된다.
			for (let i = 0; i < ZONES.length; i += 1) {
				for (let j = i + 1; j < ZONES.length; j += 1) {
					await expect(
						colorDifference(m.zones[ZONES[i] as (typeof ZONES)[number]], m.zones[ZONES[j] as (typeof ZONES)[number]]),
						`${scheme}: ${ZONES[i]} 과 ${ZONES[j]} 이 구분되지 않습니다.`,
					).toBeGreaterThanOrEqual(3);
				}
			}

			// ④ 눈금 ↔ 트랙·세 존 — 눈금은 어느 배경 위에 놓여도 보여야 한다.
			for (const [where, background] of [["트랙", m.track], ...ZONES.map((z) => [z, m.zones[z]] as const)] as const) {
				await expect(
					colorDifference(m.tick, background),
					`${scheme}: 눈금이 ${where} 위에서 보이지 않습니다.`,
				).toBeGreaterThanOrEqual(3);
			}
		}
	},
};

/*
 * 타입 계약 — both/neither 는 **JSX 속성 위치에서도** 막혀야 한다.
 *
 * `Progress` 와 같은 이유로 두 위치를 나눠 못박는다(TS 는 하이픈이 든 속성명을 미지-속성
 * 검사에서 제외하므로 "타입으로 막았다"를 선언만 해서는 안 된다). 유니온이 느슨해지면 아래
 * 지시가 쓸모없어져(`Unused '@ts-expect-error'`) typecheck 가 깨진다.
 */
// @ts-expect-error label 과 aria-label 을 함께 줄 수 없다(JSX 속성 위치)
const bothInJsx = <Meter value={1} label="라벨" aria-label="에이리어" />;
// @ts-expect-error 셋 중 하나는 반드시 있어야 한다(JSX 속성 위치)
const neitherInJsx = <Meter value={1} />;
// @ts-expect-error 값 수준 neither 도 막힌다 — `label={x ?? undefined}` 가 실사용에서 가장 흔하다(JSX 속성 위치)
const emptyLabelInJsx = <Meter value={1} label={undefined} />;
// @ts-expect-error 객체 리터럴 위치도 동일하다
const bothInLiteral: MeterProps = { value: 1, label: "라벨", "aria-label": "에이리어" };
// @ts-expect-error 문법적 생략(neither)도 객체 리터럴 위치에서 막힌다 — JSX 칸(위)과 짝을 이룬다
const neitherInLiteral: MeterProps = { value: 1 };
// @ts-expect-error 값 수준 neither 는 객체 리터럴 위치에서도 막힌다
const emptyLabelInLiteral: MeterProps = { value: 1, label: undefined };

/*
 * 타입 계약 — `color` 와 `thresholds` 는 **함께 줄 수 없다**.
 *
 * 바는 색이 하나라 둘을 받으면 반드시 한쪽이 조용히 죽는다. 우선순위 규칙 대신 상호배타로
 * 두어 **컴파일 단계에서** 고르게 한 결정이다(근거는 `Meter.tsx` 의 `MeterColorProps` JSDoc).
 * 유니온이 느슨해지면 아래 지시가 쓸모없어져(`Unused '@ts-expect-error'`) typecheck 가 깨진다.
 *
 * 한쪽만 주는 두 갈래는 **통과해야 한다** — 아래 `void` 에 함께 넣어 실제로 타입이 붙는지 본다.
 */
// @ts-expect-error color 와 thresholds 를 함께 줄 수 없다(JSX 속성 위치)
const bothColorInJsx = <Meter value={1} label="라벨" color="primary" thresholds={{ low: 10 }} />;
// @ts-expect-error 객체 리터럴 위치도 동일하다
const bothColorInLiteral: MeterProps = { value: 1, label: "라벨", color: "primary", thresholds: { low: 10 } };
const colorOnly: MeterProps = { value: 1, label: "라벨", color: "primary" };
const thresholdsOnly: MeterProps = { value: 1, label: "라벨", thresholds: { low: 10, high: 90, optimum: 0 } };

void [
	bothInJsx,
	neitherInJsx,
	emptyLabelInJsx,
	bothInLiteral,
	neitherInLiteral,
	emptyLabelInLiteral,
	bothColorInJsx,
	bothColorInLiteral,
	colorOnly,
	thresholdsOnly,
];
