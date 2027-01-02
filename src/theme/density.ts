/**
 * 크기 3단계의 값. 규칙은 `docs/guides/design-system.md` 에 있다. CSS 와 `useDensity` 가 같은 표를 쓴다.
 *
 * 단위가 rem 이 아니라 px 인 이유: 앱이 루트 글자 크기를 13px, 14px 로 두면 rem 은 부품을 조용히 줄인다.
 */

type Density = "compact" | "regular" | "comfortable";

const DENSITIES: readonly Density[] = ["compact", "regular", "comfortable"];

/** 이름 → [촘촘, 기본, 넉넉]. */
type DensityTable = Record<string, readonly [number, number, number]>;

const DENSITY_TOKENS = {
	h: [28, 36, 44],
	"h-sm": [24, 32, 40],
	text: [13, 14, 16],
	"text-sub": [12, 12, 14],
	"text-title": [14, 16, 18],
	"text-heading": [16, 20, 24],
	"text-display": [22, 28, 32],
	radius: [5, 6, 8],
	"radius-sm": [3, 4, 6],
	"radius-lg": [7, 8, 10],
	px: [8, 12, 16],
	"px-sm": [8, 12, 16],
	"px-button": [12, 16, 20],
	gap: [8, 12, 16],
	icon: [16, 16, 20],
	"icon-sm": [14, 14, 18],
} as const satisfies DensityTable;

/** 부품 안에서만 쓴다. `--_ui-` 로 나가고 앱과의 약속이 아니다. */
const PART_TOKENS = {
	"textarea-py": [4, 7, 10],
	box: [14, 16, 20],
	"radius-box": [3, 4, 4],
	dot: [6, 6, 8],
	swatch: [24, 24, 28],
	"swatch-sm": [20, 20, 24],
	"switch-w": [28, 34, 44],
	"switch-h": [16, 20, 26],
	"choice-py": [0, 4, 6],
	"cell-py": [4, 6, 8],
	"badge-h": [18, 20, 24],
	"badge-px": [6, 8, 8],
	"chip-h": [24, 28, 32],
	"alert-py": [6, 8, 12],
	"alert-px": [10, 12, 16],
	"card-py": [10, 12, 16],
	"card-px": [12, 16, 20],
	"dialog-p": [12, 16, 20],
	"setting-h": [36, 44, 56],
	"setting-py": [8, 10, 12],
	"setting-px": [12, 12, 16],
	"toast-py": [8, 10, 12],
	"toast-px": [12, 12, 16],
	bar: [4, 6, 8],
	"fab-h": [40, 48, 56],
} as const satisfies DensityTable;

const densityValue = (token: keyof typeof DENSITY_TOKENS, density: Density): number =>
	DENSITY_TOKENS[token][DENSITIES.indexOf(density) as 0 | 1 | 2];

const densityDeclarations = (density: Density): [name: string, value: string][] => {
	const index = DENSITIES.indexOf(density) as 0 | 1 | 2;
	return [
		...Object.entries(DENSITY_TOKENS).map(([name, values]): [string, string] => [`--ui-${name}`, `${values[index]}px`]),
		...Object.entries(PART_TOKENS).map(([name, values]): [string, string] => [`--_ui-${name}`, `${values[index]}px`]),
	];
};

export { DENSITIES, DENSITY_TOKENS, densityDeclarations, densityValue, PART_TOKENS };
export type { Density };
