/**
 * `vite build` 가 못 내는 배포 파일을 만든다. `pnpm build` 의 마지막 단계다.
 *
 * - `dist/styles.css` — 토큰 + 부분 reset + 부품이 쓰는 모든 클래스. **미리 컴파일한다.** 앱에 Tailwind 가 필요 없다.
 * - `dist/tokens.css`, `dist/tailwind.css` — 그대로 옮긴다.
 * - `dist/theme.js` — React 도 CSS 도 부르지 않는 파일 하나짜리 ESM.
 * - `dist/build.json` — 이 빌드의 판. 배포 워크플로가 정식판인지 본다.
 * - `dist/theme-boot.js` — 첫 그림 전에 도는 고전 스크립트. 모듈이면 늦게 돌아 화면이 깜빡인다.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/postcss";
import { build } from "vite";

import { buildVersion } from "./build-info.mjs";
import { costlySelectors, selectorsOf } from "./css-cost.mjs";

const { LAYER_ORDER } = await import("../dist/theme/css.js");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (path) => join(root, "src", path);
const dist = (path) => join(root, "dist", path);

// `postcss` 는 `@tailwindcss/postcss` 가 데려온 것을 쓴다. 판이 갈리면 AST 가 안 맞는다.
const postcss = createRequire(import.meta.resolve("@tailwindcss/postcss"))("postcss");

/**
 * 순서 선언을 맨 위 한 곳에만 둔다.
 *
 * Tailwind 의 최적화가 `@layer ui.tokens, ui.theme, …;` 를 쪼개 파일 가운데에 `@layer ui.theme;` 을 남긴다.
 * Vite 는 `@import` 를 풀 때 본문 없는 `@layer` 를 모두 맨 위로 올리므로, 앱에서 `ui.theme` 이 `ui.tokens` 보다
 * 앞서게 되어 **앱의 색이 통째로 안 먹는다.**
 */
const withLayerOrder = (css) => `${LAYER_ORDER}\n${css.replace(/^\s*@layer [^{;]+;\n/gm, "")}`;

/**
 * Tailwind 는 못 푼 선언을 **버리고 경고만 찍는다.** `calc(var(--a)-var(--b))` 처럼 뺄셈에 빈칸이 없으면 그렇게 되어
 * 스위치 손잡이가 안 움직이는 식으로 드러난다. 배포 파일에서는 실패로 친다.
 */
const failOnWarning = async (run) => {
	const original = console.warn;
	const warnings = [];
	console.warn = (...args) => warnings.push(args.join(" "));
	try {
		await run();
	} finally {
		console.warn = original;
	}
	if (warnings.length > 0) throw new Error(`CSS 를 만들다 경고가 났습니다.\n${warnings.join("\n")}`);
};

const compile = async (from, to) => {
	const { css } = await postcss([tailwindcss({ base: root, optimize: { minify: false } })]).process(
		readFileSync(from, "utf8"),
		{ from },
	);
	const costly = costlySelectors(selectorsOf(css));
	if (costly.length > 0)
		throw new Error(
			`앱 전체를 느리게 하는 선택자가 있습니다. 까닭은 scripts/css-cost.mjs 에 있습니다.\n${costly.join("\n")}`,
		);
	writeFileSync(to, withLayerOrder(css));
};

const bundle = (name, entry, format) =>
	build({
		configFile: false,
		root,
		logLevel: "warn",
		build: {
			outDir: "dist",
			emptyOutDir: false,
			minify: false,
			copyPublicDir: false,
			lib: { entry, formats: [format], name: "develmaUi", fileName: () => name },
		},
	});

for (const name of ["tokens.css", "tailwind.css"]) copyFileSync(src(`styles/${name}`), dist(name));
await failOnWarning(() => compile(src("styles/ui.css"), dist("styles.css")));
await bundle("theme.js", src("theme/index.ts"), "es");
await bundle("theme-boot.js", src("theme/boot.ts"), "iife");

const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
writeFileSync(dist("build.json"), `${JSON.stringify({ version: buildVersion(version, { cwd: root }) })}\n`);
