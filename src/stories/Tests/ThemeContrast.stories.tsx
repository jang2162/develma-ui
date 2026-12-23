import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { createTheme, deriveDarkAccent, type ThemeInput, type ThemeVars } from "../../theme/createTheme.ts";
import { colorDifference, compositeSrgb8, contrastRatio } from "../test-utils/colorMetrics.ts";
import { APP_COLORS, USER_THEMES } from "../test-utils/themeSamples.ts";

/**
 * `createTheme` 이 만든 색이 `docs/guides/design-system.md` 의 대비 표를 지키는지 잰다.
 *
 * `createTheme` 이 돌려준 `issues` 를 믿지 않고 여기서 **다시** 잰다 — 검사와 생성이 같은 코드면
 * 표에서 빠뜨린 쌍을 아무도 못 본다.
 *
 * 못 잡는 것: 부품이 이 색들을 표에 없는 짝으로 쓰는 것. 그것은 부품 쪽 시험의 몫이다.
 */
const meta: Meta = {
	render: () => (
		<div style={{ display: "grid", gap: 4 }}>
			{appInputs().map(({ name, input }) => {
				const { vars } = createTheme(input);
				return (
					<div key={name} style={{ display: "flex", alignItems: "center", gap: 4 }}>
						<span style={{ width: 180 }}>{name}</span>
						{Object.entries(vars)
							.filter(([, value]) => value.startsWith("#"))
							.map(([token, value]) => (
								<span key={token} title={`${token} ${value}`} style={{ width: 20, height: 20, background: value }} />
							))}
					</div>
				);
			})}
		</div>
	),
};
export default meta;
type Story = StoryObj;

const SURFACES = ["bg", "sunken", "card", "popover"] as const;
const STATUS = ["danger", "warn", "success", "info"] as const;

const failures = (vars: ThemeVars): string[] => {
	const v = (name: string): string => {
		const value = vars[`--ui-${name}`];
		if (value === undefined) throw new Error(`--ui-${name} 이 없습니다.`);
		return value;
	};
	const surfaces = SURFACES.map((name) => [name, v(name)] as const);
	const hovered = surfaces.map(([name, color]) => [`${name}+hover`, compositeSrgb8(v("hover"), color)] as const);
	const pressed = surfaces.map(([name, color]) => [`${name}+press`, compositeSrgb8(v("press"), color)] as const);
	const soft = ["accent-soft", v("accent-soft")] as const;
	const everywhere = [...surfaces, ...hovered, ...pressed, soft];

	const out: string[] = [];
	const contrast = (fg: string, backgrounds: readonly (readonly [string, string])[], min: number) => {
		for (const [name, bg] of backgrounds) {
			const ratio = contrastRatio(v(fg), bg);
			if (ratio < min) out.push(`${fg} / ${name} ${ratio.toFixed(2)} < ${min}`);
		}
	};
	const pick = (...names: string[]) => names.map((name) => [name, v(name)] as const);

	contrast("fg", everywhere, 7);
	contrast("muted", everywhere, 4.5);
	contrast("accent-text", everywhere, 4.5);
	for (const s of STATUS) contrast(`${s}-text`, [...everywhere, ...pick(`${s}-soft`)], 4.5);
	contrast("on-accent", pick("accent", "accent-hover", "accent-press"), 4.5);
	contrast("on-danger", pick("danger-fill", "danger-fill-hover", "danger-fill-press"), 4.5);
	contrast("control", surfaces, 3);
	contrast("focus", surfaces, 3);
	contrast("accent", pick("bg", "card"), 3);
	for (const [name, color] of hovered) {
		const distance = colorDifference(soft[1], color);
		if (distance < 5) out.push(`accent-soft ~ ${name} ΔE ${distance.toFixed(2)} < 5`);
	}
	const danger = colorDifference(v("accent"), v("danger-fill"));
	if (danger < 10) out.push(`accent ~ danger-fill ΔE ${danger.toFixed(2)} < 10`);
	return out;
};

const appInputs = (): { name: string; input: ThemeInput }[] =>
	APP_COLORS.flatMap(({ app, light, dark, bgDark, danger }) => [
		...(light === undefined
			? []
			: [{ name: `${app} 라이트`, input: { mode: "light" as const, accent: light, danger, adjustAccent: true } }]),
		{
			name: `${app} 다크`,
			input: {
				mode: "dark" as const,
				accent: dark ?? deriveDarkAccent(light!),
				bg: bgDark,
				danger,
				adjustAccent: true,
			},
		},
	]);

export const AppColorsPass: Story = {
	play: async () => {
		const inputs = appInputs();
		await expect(inputs.length).toBeGreaterThanOrEqual(23);
		for (const { name, input } of inputs) {
			const { vars, issues } = createTheme(input);
			await expect({ name, failures: failures(vars), issues }).toEqual({ name, failures: [], issues: [] });
		}
	},
};

/** 빨강 강조색은 기본 위험색과 거의 같다. 그대로 두지 않고 알려야 한다. */
export const RedAccentAsksForDanger: Story = {
	play: async () => {
		const { issues } = createTheme({ mode: "light", accent: "#d63e45" });
		await expect(issues.map((issue) => [issue.token, issue.against])).toEqual([["accent", "danger-fill"]]);
	},
};

export const ExtremesPass: Story = {
	play: async () => {
		for (const accent of ["#2cc7a8", "#ffd400", "#111111", "#ffffff", "#808080"])
			for (const mode of ["light", "dark"] as const) {
				const { vars } = createTheme({ mode, accent, adjustAccent: true });
				await expect({ accent, mode, failures: failures(vars) }).toEqual({ accent, mode, failures: [] });
			}
		await expect(createTheme({ mode: "light", accent: "#2cc7a8", adjustAccent: true }).vars["--ui-accent"]).toBe(
			"#00a388",
		);
	},
};

/** 남색 바탕 기준 — 바탕은 그대로, 카드는 눈으로 구별되지 않게. */
export const SurfaceBaseIsKept: Story = {
	play: async () => {
		const { vars } = createTheme({ mode: "dark", accent: "#2cc7a8", bg: "#0f172a", adjustAccent: true });
		await expect(vars["--ui-bg"]).toBe("#0f172a");
		await expect(colorDifference(vars["--ui-card"]!, "#1b2336")).toBeLessThan(1);
		await expect(failures(vars)).toEqual([]);
	},
};

/**
 * 테두리가 어느 바탕에도 묻히지 않고, 올림이 어느 바탕에서나 보인다.
 *
 * 둘 다 실제로 있던 결함이다 — 테두리 토큰이 바탕 토큰과 같은 색을 가리켜 사라진 적이 있고, 올림을 고정
 * 색으로 두면 옆 메뉴와 다크 메뉴에서 안 보인다(ΔE00 1.1, 1.9).
 */
export const LinesAndHoverAreVisible: Story = {
	play: async () => {
		for (const { name, input } of appInputs()) {
			const { vars } = createTheme(input);
			for (const surface of SURFACES) {
				const color = vars[`--ui-${surface}`]!;
				const border = colorDifference(vars["--ui-border"]!, color);
				const hover = colorDifference(compositeSrgb8(vars["--ui-hover"]!, color), color);
				const press = colorDifference(compositeSrgb8(vars["--ui-press"]!, color), color);
				await expect(border, `${name} ${surface} 테두리`).toBeGreaterThanOrEqual(4);
				await expect(hover, `${name} ${surface} 올림`).toBeGreaterThanOrEqual(2.8);
				await expect(press - hover, `${name} ${surface} 누름`).toBeGreaterThanOrEqual(1.5);
			}
		}
	},
};

const INPUT_TO_TOKEN = {
	bg: "bg",
	card: "card",
	popover: "popover",
	sunken: "sunken",
	border: "border",
	fg: "fg",
	muted: "muted",
	accent: "accent",
	onAccent: "on-accent",
	accentHover: "accent-hover",
	accentPress: "accent-press",
	accentSoft: "accent-soft",
	accentText: "accent-text",
	dangerText: "danger-text",
	warnText: "warn-text",
} as const;

export const GivenColorsStay: Story = {
	play: async () => {
		for (const { name, input } of USER_THEMES) {
			const { vars, issues } = createTheme(input);
			for (const [key, token] of Object.entries(INPUT_TO_TOKEN)) {
				const given = input[key as keyof typeof INPUT_TO_TOKEN];
				if (given === undefined || !given.startsWith("#")) continue;
				await expect({ name, token, value: vars[`--ui-${token}`] }).toEqual({ name, token, value: given });
			}
			// 우리가 만든 색의 문제는 없어야 한다. 테마가 준 색의 문제만 알린다(J4).
			await expect({ name, ours: issues.filter((issue) => !issue.given) }).toEqual({ name, ours: [] });
		}
		const dracula = createTheme(USER_THEMES.find((theme) => theme.name === "Dracula")!.input);
		await expect(dracula.issues.some((issue) => issue.token === "muted" && issue.given)).toBe(true);
	},
};

export const TranslucentIsFlattened: Story = {
	play: async () => {
		const theme = USER_THEMES.find(({ name }) => name === "주황 라이트")!;
		await expect(createTheme(theme.input).vars["--ui-accent-soft"]).toMatch(/^#[0-9a-f]{6}$/);
		const percent = createTheme({
			mode: "light",
			accent: "#00708c",
			bg: "#ffffff",
			accentSoft: "rgb(0 112 140 / 20%)",
		});
		await expect(percent.vars["--ui-accent-soft"]).toBe("#cce2e8");
		await expect(() => createTheme({ mode: "light", accent: "tomato" })).toThrow(/accent/);
	},
};

/** 위험색을 안 주고 위험 글자색만 준 테마는 그 색상으로 채운 빨강까지 이어진다. */
export const DangerFollowsGivenText: Story = {
	play: async () => {
		const red = createTheme(USER_THEMES[0]!.input);
		await expect(colorDifference(red.vars["--ui-accent"]!, red.vars["--ui-danger-fill"]!)).toBeGreaterThan(10);
	},
};
