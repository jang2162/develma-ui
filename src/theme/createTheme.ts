import {
	colorDifference,
	compositeSrgb8,
	contrastRatio,
	oklabToLin,
	parseSrgb,
	toGamma,
	toOklch,
} from "../../scripts/color-math.mjs";

/**
 * 강조색 하나에서 색 변수 전부를 만든다. 규칙은 `docs/guides/design-system.md` 에 있다.
 *
 * DOM 도 React 도 부르지 않는다 — 앱이 실행 중에 사용자 테마로 부르고, CLI 가 node 에서 부른다.
 */

type ThemeMode = "light" | "dark";

type ThemeInput = {
	mode: ThemeMode;
	/** 그 모드의 강조색. */
	accent: string;
	/** 강조색이 바탕과 구별되지 않으면 명도를 옮긴다. 앱 색을 만드는 명령만 켠다. */
	adjustAccent?: boolean;
	/** 화면 바탕. 주면 나머지 층과 회색이 강조색 대신 이 색을 따른다. */
	bg?: string;
	sunken?: string;
	card?: string;
	popover?: string;
	border?: string;
	control?: string;
	fg?: string;
	muted?: string;
	onAccent?: string;
	accentHover?: string;
	accentPress?: string;
	accentSoft?: string;
	accentText?: string;
	/** 위험색의 **색상각만** 쓴다. 없으면 `dangerText` 의 색상각, 그것도 없으면 빨강이다. */
	danger?: string;
	dangerText?: string;
	warnText?: string;
	successText?: string;
	infoText?: string;
};

type ThemeVars = Record<`--ui-${string}`, string>;

type ThemeIssue = {
	/** `--ui-` 를 뺀 변수 이름. */
	token: string;
	against: string;
	/** 대비비. 두 색의 거리를 잰 항목은 ΔE00 이다. */
	ratio: number;
	required: number;
	/** 입력으로 받은 색의 문제인가. 고치지 않고 알리기만 한다. */
	given: boolean;
};

const DEFAULT_ACCENT = "#4f52d6";

const STEP = 0.0025;
const STATUS_HUE = { danger: 25, warn: 80, success: 150, info: 240 } as const;
type Status = keyof typeof STATUS_HUE;
const STATUSES = Object.keys(STATUS_HUE) as Status[];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const isLight = (color: string) => contrastRatio(color, "#000000") > contrastRatio(color, "#ffffff");

/** OKLCH → `#rrggbb`. sRGB 밖이면 채도만 줄인다. */
const toHex = (lightness: number, chroma: number, hue: number): string => {
	const L = clamp01(lightness);
	const angle = (hue * Math.PI) / 180;
	const at = (c: number) => oklabToLin(L, c * Math.cos(angle), c * Math.sin(angle));
	const inside = (c: number) => at(c).every((v) => v >= -0.0005 && v <= 1.0005);

	let c = chroma;
	if (!inside(c)) {
		let low = 0;
		let high = chroma;
		for (let i = 0; i < 16; i += 1) {
			const middle = (low + high) / 2;
			if (inside(middle)) low = middle;
			else high = middle;
		}
		c = low;
	}
	return rgbToHex(at(c).map((v) => toGamma(clamp01(v)) * 255));
};

const rgbToHex = (channels: readonly number[]) =>
	`#${channels
		.map((v) =>
			Math.round(Math.min(255, Math.max(0, v)))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

/** 입력 색을 불투명한 16진으로. 반투명이면 `over` 위에 합성한다. */
const readColor = (name: string, color: string, over?: string): string => {
	try {
		// `rgb(0 0 0 / 12%)` 의 퍼센트 알파는 `parseSrgb` 가 받지 않는다.
		const { r, g, b, alpha } = parseSrgb(color.replace(/([\d.]+)%\s*\)$/, (_, n: string) => `${Number(n) / 100})`));
		if (alpha >= 1) return color.startsWith("#") && color.length === 7 ? color.toLowerCase() : rgbToHex([r, g, b]);
		if (over === undefined) throw new Error("불투명해야 합니다");
		const base = parseSrgb(over);
		const mix = (top: number, bottom: number) => top * alpha + bottom * (1 - alpha);
		return rgbToHex([mix(r, base.r), mix(g, base.g), mix(b, base.b)]);
	} catch {
		throw new Error(`${name} 을(를) 색으로 읽지 못했습니다: ${JSON.stringify(color)}. #rrggbb 나 rgb() 로 주세요.`);
	}
};

/** 라이트 강조색에서 다크 강조색을 만든다. */
const deriveDarkAccent = (accent: string): string => {
	const { l, c, h } = toOklch(readColor("accent", accent));
	return toHex(Math.max(0.74, l), Math.min(c, 0.14), h);
};

const createTheme = (input: ThemeInput): { vars: ThemeVars; issues: ThemeIssue[] } => {
	const dark = input.mode === "dark";
	/** 글자를 옮기는 방향. 라이트는 어둡게, 다크는 밝게. */
	const away = dark ? 1 : -1;

	const given = new Set<string>();
	const vars: Record<string, string> = {};
	const giveColor = (token: string, color: string | undefined, over?: string) => {
		if (color === undefined) return false;
		vars[token] = readColor(token, color, over);
		given.add(token);
		return true;
	};
	const get = (token: string) => vars[token]!;

	const seed = readColor("accent", input.accent);
	const accentSeed = toOklch(seed);

	// ── 바탕과 회색 ───────────────────────────────────────────────────────
	giveColor("bg", input.bg);
	const base = given.has("bg") ? toOklch(get("bg")) : undefined;
	const baseChroma = Math.min(0.05, base?.c ?? 0);
	const mix = Math.min(1, accentSeed.c / 0.08);
	const grayHue = base?.h ?? accentSeed.h;

	/** `offset` 은 바탕색 기준이 있을 때 그 색에서 떨어진 거리다. */
	const layer = (token: string, light: [number, number], night: [number, number], offset: [number, number]) => {
		if (given.has(token)) return;
		const [L, C] = dark ? night : light;
		vars[token] =
			base === undefined ? toHex(L, C * mix, grayHue) : toHex(base.l + offset[0], baseChroma * offset[1], grayHue);
	};
	layer("bg", [0.98, 0.006], [0.2, 0.012], [0, 1]);
	const flat = (token: string, color: string | undefined) => giveColor(token, color, get("bg"));
	flat("sunken", input.sunken);
	flat("card", input.card);
	flat("popover", input.popover);
	flat("border", input.border);
	layer("sunken", [0.955, 0.012], [0.17, 0.012], [dark ? -0.03 : -0.025, 1]);
	layer("card", [1, 0], [0.25, 0.014], dark ? [0.05, 0.9] : [0.02, 0.5]);
	layer("popover", [1, 0], [0.285, 0.015], dark ? [0.085, 0.9] : [0.02, 0.5]);
	layer("track", [0.9, 0.014], [0.33, 0.015], [dark ? 0.13 : -0.08, 1]);
	layer("border", [0.88, 0.014], [0.36, 0.016], [dark ? 0.16 : -0.1, 1]);
	const surfaces = ["bg", "sunken", "card", "popover"];

	const grayChroma = (nominal: number, ofBase: number) => (base === undefined ? nominal * mix : baseChroma * ofBase);

	// 올림과 누름은 시작값 글자색으로 굳힌다 — 뒤에서 글자가 움직여도 앞의 계산이 안 흔들린다.
	const ink = parseSrgb(toHex(dark ? 0.94 : 0.24, grayChroma(0.012, 0.25), grayHue));
	const overlay = (alpha: number) => `rgb(${ink.r} ${ink.g} ${ink.b} / ${alpha})`;
	vars["hover"] = overlay(0.07);
	vars["press"] = overlay(0.12);

	const under = (token: string) => {
		const [surface, state] = token.split("+");
		const color = get(surface!);
		if (state === undefined) return color;
		const top = compositeSrgb8(get(state), color);
		const { r, g, b } = parseSrgb(top);
		return rgbToHex([r, g, b]);
	};
	const hovered = surfaces.map((name) => `${name}+hover`);
	const pressed = surfaces.map((name) => `${name}+press`);

	/** 시작 명도에서 한쪽으로 옮기며 처음 만족하는 값. 끝까지 못 찾으면 끝값이다. */
	const search = (L: number, C: number, H: number, direction: number, ok: (color: string) => boolean): string => {
		let color = toHex(L, C, H);
		for (let l = L; !ok(color) && l > 0 && l < 1;) {
			l = clamp01(l + direction * STEP);
			color = toHex(l, C, H);
		}
		return color;
	};
	const readable = (backgrounds: readonly string[], min: number) => {
		const colors = backgrounds.map(under);
		return (color: string) => colors.every((bg) => contrastRatio(color, bg) >= min);
	};

	// ── 강조색 ────────────────────────────────────────────────────────────
	const darkInk = toHex(0.2, 0.04 * mix, accentSeed.h);
	const onColor = (color: string) => (contrastRatio("#ffffff", color) >= 4.5 ? "#ffffff" : darkInk);
	/** 글자색과 멀어지는 쪽으로 옮긴다 — 흰 글자면 어둡게, 어두운 글자면 밝게. */
	const shifted = (color: string, on: string, distance: number) => {
		const { l, c, h } = toOklch(color);
		return toHex(l + (isLight(on) ? -distance : distance), c, h);
	};
	const accentIsClear = (color: string) => {
		const on = onColor(color);
		return (
			readable(["bg", "card"], 3)(color) &&
			[color, shifted(color, on, 0.04), shifted(color, on, 0.08)].every((c) => contrastRatio(on, c) >= 4.5)
		);
	};
	vars["accent"] =
		input.adjustAccent === true && !accentIsClear(seed)
			? search(accentSeed.l, accentSeed.c, accentSeed.h, away, accentIsClear)
			: seed;
	if (vars["accent"] === seed) given.add("accent");
	const accent = toOklch(get("accent"));

	if (!flat("on-accent", input.onAccent)) vars["on-accent"] = onColor(get("accent"));
	if (!flat("accent-hover", input.accentHover)) vars["accent-hover"] = shifted(get("accent"), get("on-accent"), 0.04);
	if (!flat("accent-press", input.accentPress)) vars["accent-press"] = shifted(get("accent"), get("on-accent"), 0.08);

	if (!flat("accent-soft", input.accentSoft)) {
		const hoverColors = hovered.map(under);
		vars["accent-soft"] = search(
			dark ? 0.36 : 0.93,
			dark ? Math.min(0.06, accentSeed.c * 0.45) : Math.min(0.04, accentSeed.c * 0.35),
			accentSeed.h,
			away,
			(color) => hoverColors.every((bg) => colorDifference(color, bg) >= 5),
		);
	}

	// ── 글자와 테두리 ─────────────────────────────────────────────────────
	const everywhere = [...surfaces, ...hovered, ...pressed, "accent-soft"];
	const text = (token: string, L: number, C: number, H: number, backgrounds: readonly string[], min: number) => {
		if (!given.has(token)) vars[token] = search(L, C, H, away, readable(backgrounds, min));
	};
	flat("fg", input.fg);
	flat("muted", input.muted);
	flat("control", input.control);
	flat("accent-text", input.accentText);
	text("fg", dark ? 0.94 : 0.24, grayChroma(0.012, 0.25), grayHue, everywhere, 7);
	text("muted", dark ? 0.74 : 0.47, grayChroma(0.02, 0.8), grayHue, everywhere, 4.5);
	text("control", dark ? 0.58 : 0.6, grayChroma(0.02, 1), grayHue, surfaces, 3);
	text(
		"accent-text",
		dark ? Math.max(0.8, accent.l) : Math.min(0.48, accent.l),
		Math.min(0.13, accentSeed.c),
		accentSeed.h,
		everywhere,
		4.5,
	);
	vars["focus"] = get("accent-text");
	if (given.has("accent-text")) given.add("focus");

	const statusText = {
		danger: input.dangerText,
		warn: input.warnText,
		success: input.successText,
		info: input.infoText,
	} as const;
	const dangerSource = input.danger ?? input.dangerText;
	const hues: Record<Status, number> = {
		...STATUS_HUE,
		...(dangerSource === undefined ? {} : { danger: toOklch(readColor("danger", dangerSource, get("bg"))).h }),
	};
	for (const status of STATUSES) {
		vars[`${status}-soft`] = dark ? toHex(0.31, 0.05, hues[status]) : toHex(0.955, 0.03, hues[status]);
		flat(`${status}-text`, statusText[status]);
		text(
			`${status}-text`,
			dark ? 0.8 : 0.48,
			status === "warn" ? 0.1 : 0.14,
			hues[status],
			[...everywhere, `${status}-soft`],
			4.5,
		);
	}
	vars["danger-fill"] = toHex(0.55, 0.19, hues.danger);
	vars["danger-fill-hover"] = toHex(0.51, 0.19, hues.danger);
	vars["danger-fill-press"] = toHex(0.47, 0.19, hues.danger);
	vars["on-danger"] = "#ffffff";

	// ── 나머지 ────────────────────────────────────────────────────────────
	vars["disabled-bg"] = dark
		? toHex(0.31, grayChroma(0.01, 0.8), grayHue)
		: toHex(0.92, grayChroma(0.008, 0.6), grayHue);
	vars["disabled-fg"] = toHex(dark ? 0.62 : 0.56, grayChroma(0.015, 0.8), grayHue);
	vars["scrim"] = dark ? "rgb(0 0 0 / 0.6)" : "rgb(0 0 0 / 0.4)";
	vars["shadow-overlay"] = dark ? "0 8px 28px rgb(0 0 0 / 0.45)" : "0 8px 28px rgb(0 0 0 / 0.16)";

	// ── 마지막 검사 ───────────────────────────────────────────────────────
	const issues: ThemeIssue[] = [];
	const isGiven = (...tokens: string[]) => tokens.some((token) => given.has(token.split("+")[0]!));
	const checkContrast = (token: string, backgrounds: readonly string[], required: number) => {
		for (const against of backgrounds) {
			const ratio = contrastRatio(get(token), under(against));
			if (ratio < required) issues.push({ token, against, ratio, required, given: isGiven(token, against) });
		}
	};
	const checkDistance = (token: string, backgrounds: readonly string[], required: number) => {
		for (const against of backgrounds) {
			const ratio = colorDifference(get(token), under(against));
			if (ratio < required) issues.push({ token, against, ratio, required, given: isGiven(token, against) });
		}
	};
	checkContrast("fg", everywhere, 7);
	for (const token of ["muted", "accent-text"]) checkContrast(token, everywhere, 4.5);
	for (const status of STATUSES) checkContrast(`${status}-text`, [...everywhere, `${status}-soft`], 4.5);
	checkContrast("on-accent", ["accent", "accent-hover", "accent-press"], 4.5);
	for (const token of ["control", "focus"]) checkContrast(token, surfaces, 3);
	checkContrast("accent", ["bg", "card"], 3);
	checkDistance("accent-soft", hovered, 5);
	checkDistance("accent", ["danger-fill"], 10);

	return {
		vars: Object.fromEntries(Object.entries(vars).map(([token, value]) => [`--ui-${token}`, value])),
		issues,
	};
};

export { createTheme, DEFAULT_ACCENT, deriveDarkAccent };
export type { ThemeInput, ThemeIssue, ThemeMode, ThemeVars };
