/** `@develma/ui/theme` — React 도 CSS 도 부르지 않는다. React 가 없는 앱도 쓴다. */
export { createTheme, DEFAULT_ACCENT, deriveDarkAccent } from "./createTheme.ts";
export type { ThemeInput, ThemeIssue, ThemeVars } from "./createTheme.ts";
export { applyTheme, setThemePreference } from "./preference.ts";
export type { ThemePreference } from "./preference.ts";
export { readColor, watchMode } from "./watch.ts";
