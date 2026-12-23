import type { StorybookConfig } from "@storybook/react-vite";

import { componentsCss } from "../scripts/css/vite-plugin.mjs";
import { STORY_GROUPS } from "../src/stories/story-groups.ts";

const config: StorybookConfig = {
	stories: [
		"../src/stories/**/*.mdx",

		"../src/stories/**/*.stories.@(js|jsx|mjs|ts|tsx)",
	],

	// 사이드바 최상위 그룹 순서. Storybook 11 부터 preview 의 `storySort` 는 읽히지 않고 여기서만
	// 정한다. main 은 Node 에서 **평가되는** 프리셋 값이라(preview 처럼 정적 파싱하지 않는다)
	// 배열을 값으로 import 해도 된다 — 그래서 리터럴 사본을 두지 않는다.
	storySorts: [{ order: [...STORY_GROUPS] }],

	addons: [
		"@storybook/addon-themes",

		"@storybook/addon-links",

		"@storybook/addon-docs",

		"@storybook/addon-vitest",
	],

	framework: {
		name: "@storybook/react-vite",

		options: {},
	},

	viteFinal: (viteConfig, { configType }) => {
		viteConfig.server ??= {};

		viteConfig.server.allowedHosts = true;

		// 라이브러리 빌드의 타입 생성 플러그인을 뺀다. 두면 `build-storybook` 이 `dist/**/*.d.ts` 를
		// `../node_modules/.pnpm/…` 경로로 덮어써, 그 상태로 배포하면 소비처의 타입이 깨진다.
		const plugins = (viteConfig.plugins ?? []).flat(2);
		const kept = plugins.filter(
			(plugin) => !(plugin && "name" in plugin && typeof plugin.name === "string" && /dts/.test(plugin.name)),
		);
		// `pnpm test` 도 이 함수를 부르는데 그쪽은 `vitest.config.ts` 라 그 플러그인이 원래 없다. 덮어쓰는 것은 빌드뿐이다.
		if (configType === "PRODUCTION" && kept.length === plugins.length)
			throw new Error("타입 생성 플러그인을 못 찾았다. 이름이 바뀌었는지 본다.");

		viteConfig.plugins = [...kept, componentsCss()];

		return viteConfig;
	},
};

export default config;
