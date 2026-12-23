import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { createTheme, DEFAULT_ACCENT, deriveDarkAccent } from "../src/theme/createTheme.ts";
import { renderTokensCss } from "../src/theme/css.ts";

// `src/styles/tokens.css` 를 만든다. 낡으면 `Tests/ThemeSelectors` 의 `TokensAreFresh` 가 잡는다.
const css = renderTokensCss({
	light: createTheme({ mode: "light", accent: DEFAULT_ACCENT }).vars,
	dark: createTheme({ mode: "dark", accent: deriveDarkAccent(DEFAULT_ACCENT) }).vars,
});

writeFileSync(
	resolve(import.meta.dirname, "../src/styles/tokens.css"),
	`/* 생성물이다. 손으로 고치지 말고 \`pnpm gen:tokens\` 를 돌린다. 원본은 src/theme/. */\n${css}`,
);
