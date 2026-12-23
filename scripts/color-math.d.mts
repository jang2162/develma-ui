// `color-math.mjs` 는 소비처에서 도는 CLI(`develma-ui theme`)와 저장소 안 생성기가 함께
// 쓰는 순수 JS 다(소비처엔 TS 로더가 없다). 저장소 안에서는 브라우저 가드와
// `src/stories/test-utils/colorMetrics.ts` 가 import 하므로 타입 선언이 필요하다.
// `scripts/cli/issue-contract.d.mts`·`story-groups.d.mts` 와 같은 이유·같은 배치다 —
// tsconfig 의 `include` 는 `**/*.ts` 라 이 파일을 직접 잡지 않지만, TS 는
// `./color-math.mjs` 를 해석할 때 같은 이름의 `.d.mts` 를 자동으로 찾는다.
//
// **`color-math.mjs` 의 export 를 더하거나 시그니처를 바꾸면 여기도 함께 고쳐라.** 여기가
// 낡으면 타입만 조용히 어긋난다(런타임은 멀쩡하다).

/** CIE L\*a\*b\* — 순서대로 L\*(0~100) · a\* · b\* */
export type Lab = [number, number, number];

/** OKLCh — `l` 명도(0~1) · `c` 크로마(sRGB 안에서 0 ~ 약 0.32) · `h` 색상각(0~360°) */
export type Oklch = { l: number; c: number; h: number };

/** 0~255 sRGB 채널 + 0~1 알파 */
export type Srgb = { r: number; g: number; b: number; alpha: number };

export declare const parseSrgb: (color: string) => Srgb;

export declare const toLinear: (c: number) => number;
export declare const toGamma: (c: number) => number;
export declare function linToOklab(r: number, g: number, b: number): [number, number, number];
export declare function oklabToLin(L: number, a: number, b: number): [number, number, number];

export declare const compositeSrgb8: (foreground: string, background: string) => string;
export declare const mixOklab: (a: string, b: string, ratioPercent: number) => string;

export declare const relativeLuminance: (color: string) => number;
export declare const contrastRatio: (foreground: string, background: string) => number;

export declare const toLab: (color: string) => Lab;
export declare const toOklch: (color: string) => Oklch;
export declare const deltaE00: (lab1: Lab, lab2: Lab) => number;
export declare const colorDifference: (a: string, b: string) => number;
