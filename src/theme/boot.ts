/*
 * 첫 그림 전에 사용자가 고른 모드를 단다. `<head>` 에서 `defer` 와 `module` 없이 부른다.
 *
 *   <script src="…/theme-boot.js" data-key="ui-theme"></script>
 *
 * 파일이라 `script-src 'self'` 에 막히지 않는다. 다른 것을 import 하지 않는다 — 한 파일로 실린다.
 */
(() => {
	const script = document.currentScript;
	const key = (script instanceof HTMLScriptElement && script.dataset["key"]) || "ui-theme";
	try {
		const saved = localStorage.getItem(key);
		if (saved === "light" || saved === "dark") document.documentElement.setAttribute("data-ui-theme", saved);
	} catch {
		// 저장소가 막혀 있으면 HTML 에 적힌 모드를 그대로 쓴다.
	}
})();
