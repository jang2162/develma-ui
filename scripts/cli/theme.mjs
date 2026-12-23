// `develma-ui theme` — 강조색에서 앱의 색 파일을 만든다.
//
// CSS 는 stdout, 대비 표와 알림은 stderr 로 낸다. 소비처가 `> src/brand.css` 로 받기 때문이다.
import { parseArgs } from "node:util";

import { createTheme, deriveDarkAccent } from "../../dist/theme/createTheme.js";
import { renderThemeCss } from "../../dist/theme/css.js";

const USAGE = `사용법: develma-ui theme --accent <#색> [옵션] > src/brand.css

옵션
  --accent <#색>         강조색. 보통 로고 색
  --accent-dark <#색>    다크 강조색. 없으면 --accent 에서 만든다
  --surface <#색>        바탕색 기준. 주면 회색과 카드가 이 색을 따른다
  --surface-dark <#색>   다크 바탕색 기준
  --danger <#색>         위험색의 색상. 강조색이 빨강에 가까울 때 준다
  --mode both|light|dark 한 모드만 쓰는 앱은 light 나 dark. 이때 --accent 와 --surface 가 그 모드의 색이다

끝내 기준에 못 미치는 색이 있으면 exit 1 이다.`;

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** 색 파일 하나를 만든다. `ok` 는 모든 쌍이 기준을 지켰는가. */
export const buildTheme = (options) => {
	const { mode } = options;
	const inputs =
		mode === "both"
			? {
					light: { accent: options.accent, bg: options.surface },
					dark: { accent: options.accentDark ?? deriveDarkAccent(options.accent), bg: options.surfaceDark },
				}
			: { [mode]: { accent: options.accent, bg: options.surface } };

	const themes = Object.entries(inputs).map(([name, { accent, bg }]) => ({
		name,
		accent,
		...createTheme({ mode: name, accent, bg, danger: options.danger, adjustAccent: true }),
	}));
	const notes = themes.flatMap(({ name, accent, vars, issues }) => [
		...(vars["--ui-accent"].toLowerCase() === longHex(accent)
			? []
			: [`${name}: 강조색 ${accent} 는 바탕과 구별이 모자라 ${vars["--ui-accent"]} 로 옮겼다.`]),
		...issues.map(({ token, against, ratio, required }) =>
			token === "danger-fill" || against === "danger-fill"
				? `${name}: 강조색과 위험색이 거의 같다(ΔE00 ${ratio.toFixed(1)} < ${required}). --danger 로 다른 색을 준다. 예: --danger '#ad115c'`
				: `${name}: ${token} 과 ${against} 의 값이 ${ratio.toFixed(2)} 로 ${required} 에 못 미친다.`,
		),
	]);
	const modes = Object.fromEntries(themes.map(({ name, vars }) => [name, vars]));
	return {
		modes,
		css: renderThemeCss(modes),
		notes,
		ok: themes.every(({ issues }) => issues.length === 0),
	};
};

/** `#0af` 를 `#00aaff` 로 편다. 만든 값은 언제나 6자리다. */
const longHex = (hex) => hex.toLowerCase().replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, "#$1$1$2$2$3$3");

/** 인자를 읽는다. 잘못되면 문장을 던진다. */
export const parseThemeArgs = (argv, extra = {}) => {
	const { values } = parseArgs({
		args: argv,
		options: {
			accent: { type: "string" },
			"accent-dark": { type: "string" },
			surface: { type: "string" },
			"surface-dark": { type: "string" },
			danger: { type: "string" },
			mode: { type: "string", default: "both" },
			help: { type: "boolean", short: "h" },
			...extra,
		},
	});
	if (values.help) return { help: true };
	if (values.accent === undefined) throw new Error("--accent 가 없다.");
	if (!["both", "light", "dark"].includes(values.mode)) throw new Error("--mode 는 both, light, dark 중 하나다.");
	if (values.mode !== "both" && (values["accent-dark"] ?? values["surface-dark"]) !== undefined)
		throw new Error("한 모드만 만들 때는 --accent 와 --surface 를 쓴다.");
	for (const name of ["accent", "accent-dark", "surface", "surface-dark", "danger"]) {
		if (values[name] !== undefined && !HEX.test(values[name]))
			throw new Error(`--${name} 은 '#00708c' 처럼 16진으로 적는다: ${values[name]}`);
	}
	return {
		...values,
		accentDark: values["accent-dark"],
		surfaceDark: values["surface-dark"],
	};
};

export const runTheme = (argv) => {
	let options;
	try {
		options = parseThemeArgs(argv);
	} catch (error) {
		console.error(error.message);
		console.error("");
		console.error(USAGE);
		process.exit(1);
	}
	if (options.help) {
		console.log(USAGE);
		return;
	}
	const { css, notes, ok } = buildTheme(options);
	process.stdout.write(css);
	for (const note of notes) console.error(note);
	console.error(ok ? "모든 글자와 테두리가 기준을 지킨다." : "기준에 못 미치는 색이 있다.");
	if (!ok) process.exitCode = 1;
};
