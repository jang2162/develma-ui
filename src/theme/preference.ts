type ThemePreference = "light" | "dark" | "system";

const DEFAULT_KEY = "ui-theme";

/** `createTheme` 이 만든 색을 요소에 넣는다. CSSOM 이라 CSP 의 `style-src` 에 걸리지 않는다. */
const applyTheme = (target: HTMLElement, vars: Record<string, string>): void => {
	for (const [name, value] of Object.entries(vars)) target.style.setProperty(name, value);
};

/** 사용자가 고른 모드를 저장하고 바로 적용한다. `key` 는 `theme-boot.js` 의 `data-key` 와 같아야 한다. */
const setThemePreference = (preference: ThemePreference, key: string = DEFAULT_KEY): void => {
	document.documentElement.setAttribute("data-ui-theme", preference);
	try {
		localStorage.setItem(key, preference);
	} catch {
		// 저장이 막힌 창(개인 정보 보호 모드 등)에서는 이번 화면에만 적용된다.
	}
};

export { applyTheme, DEFAULT_KEY, setThemePreference };
export type { ThemePreference };
