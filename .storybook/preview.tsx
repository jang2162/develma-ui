import "../src/styles/ui.css";
import "../src/stories/stories.css";
import "./storybook.css";
import { DocsContainer, type DocsContainerProps } from "@storybook/addon-docs/blocks";
import { withThemeByDataAttribute } from "@storybook/addon-themes";
import type { Preview, ReactRenderer } from "@storybook/react-vite";
import { type ComponentType, useEffect, useState } from "react";
import { GLOBALS_UPDATED } from "storybook/internal/core-events";
import { addons } from "storybook/preview-api";

import { darkTheme, lightTheme } from "./themes.ts";

// Docs 패널은 default DocsContainer 만으로는 manager 테마를 따라가지 않는다
// (theme prop 변화에만 반응). 따라서 preview iframe 의 channel 에서 fire 되는
// GLOBALS_UPDATED 를 구독해 globals.theme 변화를 React state 로 추적한다.
//
// - 초기값: props.context.store.userGlobals 에서 직접 추출 (channel 은 mount
//   시점에 cache 된 값을 emit 해주지 않음 → URL 의 theme:dark 가 무시되지 않게)
// - 변경: GLOBALS_UPDATED 이벤트 ("globalsUpdated") — manager 의 toolbar 토글
//   시 manager → preview 의 store 갱신 후 preview 내부에서 emit 됨
//
// 참고: storybook/internal/core-events 의 SET_GLOBALS / UPDATE_GLOBALS 는
// manager iframe 채널에서만 fire 되어 preview 쪽에서는 못 받음 (.storybook/manager.ts
// 가 그 이벤트를 사용).
type DocsContextWithStore = DocsContainerProps["context"] & {
	store?: { userGlobals?: { get?: () => Record<string, unknown> } };
};

const readInitialTheme = (context: DocsContainerProps["context"]): "light" | "dark" => {
	const globals = (context as DocsContextWithStore)?.store?.userGlobals?.get?.();
	return globals?.theme === "dark" ? "dark" : "light";
};

const ThemedDocsContainer: ComponentType<DocsContainerProps> = (props) => {
	const [themeName, setThemeName] = useState<"light" | "dark">(() => readInitialTheme(props.context));

	useEffect(() => {
		const channel = addons.getChannel();
		const handler = ({ globals }: { globals?: Record<string, unknown> }) => {
			if (globals?.theme === "dark" || globals?.theme === "light") {
				setThemeName(globals.theme);
			}
		};
		channel.on(GLOBALS_UPDATED, handler);
		return () => {
			channel.off(GLOBALS_UPDATED, handler);
		};
	}, []);

	// Story decorator 는 docs viewMode 의 mdx root 에 적용되지 않으므로 docs 페이지에서는
	// html 의 `data-ui-theme` 이 바뀌지 않는다. ThemedDocsContainer 에서 직접 처리한다.
	useEffect(() => {
		document.documentElement.dataset["uiTheme"] = themeName;
	}, [themeName]);

	return <DocsContainer {...props} theme={themeName === "dark" ? darkTheme : lightTheme} />;
};

const preview: Preview = {
	globalTypes: {
		density: {
			description: "크기 3단계",
			toolbar: {
				title: "크기",
				icon: "ruler",
				items: [
					{ value: "compact", title: "촘촘" },
					{ value: "regular", title: "기본" },
					{ value: "comfortable", title: "넉넉" },
				],
				dynamicTitle: true,
			},
		},
	},
	initialGlobals: { density: "regular" },

	parameters: {
		controls: {
			matchers: {
				color: /(background|color)$/i,

				date: /Date$/i,
			},
		},

		docs: {
			codePanel: true,

			container: ThemedDocsContainer,
		},
	},

	decorators: [
		// addon-themes 의 데코레이터는 툴바 등록만 믿는다. 토글에 맞춰 다시 돌지 않는 판이 있어서,
		// manager.ts 처럼 GLOBALS_UPDATED 채널을 직접 구독해 속성을 바꾼다.
		withThemeByDataAttribute<ReactRenderer>({
			themes: { light: "light", dark: "dark" },
			defaultTheme: "light",
			attributeName: "data-ui-theme",
		}),
		(Story, context) => {
			useEffect(() => {
				const channel = addons.getChannel();
				const sync = (globals: Record<string, unknown> | undefined) => {
					const root = document.documentElement;
					root.dataset["uiTheme"] = globals?.theme === "dark" ? "dark" : "light";
					root.dataset["uiDensity"] = typeof globals?.density === "string" ? globals.density : "regular";
				};
				sync(context.globals);
				const handler = ({ globals }: { globals?: Record<string, unknown> }) => {
					if (globals !== undefined) sync(globals);
				};
				channel.on(GLOBALS_UPDATED, handler);
				return () => {
					channel.off(GLOBALS_UPDATED, handler);
				};
				// eslint-disable-next-line react-hooks/exhaustive-deps
			}, []);
			return Story();
		},
	],
};

export default preview;
