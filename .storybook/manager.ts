import { SET_GLOBALS, UPDATE_GLOBALS } from "storybook/internal/core-events";
import { addons } from "storybook/manager-api";

import { darkTheme, lightTheme } from "./themes.ts";

// preview 의 addon-themes(withThemeByClassName) 가 globals.theme 으로
// "light" / "dark" 를 broadcast 한다. 이 이벤트를 받아 manager UI 테마도 같이 토글.
const applyTheme = (themeName: unknown) => {
	addons.setConfig({
		theme: themeName === "dark" ? darkTheme : lightTheme,
	});
};

addons.register("manager-theme-sync", () => {
	const channel = addons.getChannel();

	const handler = ({ globals }: { globals: Record<string, unknown> }) => {
		if (globals.theme !== undefined) applyTheme(globals.theme);
	};

	channel.on(SET_GLOBALS, handler); // 최초 부팅 시 preview → manager 전체 globals 전송
	channel.on(UPDATE_GLOBALS, handler); // 사용자가 toolbar 에서 토글할 때
});
