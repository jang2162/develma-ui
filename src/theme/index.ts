/** `@develma/ui/theme` — React 도 CSS 도 부르지 않는다. 확장의 iframe 처럼 React 밖의 화면도 쓴다. */
export { createTheme, DEFAULT_ACCENT, deriveDarkAccent } from "./createTheme.ts";
export type { ThemeInput, ThemeIssue, ThemeVars } from "./createTheme.ts";
export { applyTheme, setThemePreference } from "./preference.ts";
export type { ThemePreference } from "./preference.ts";
export { readColor, watchMode } from "./watch.ts";
