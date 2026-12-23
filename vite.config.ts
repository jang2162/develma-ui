import react from "@vitejs/plugin-react";
import { globSync } from "glob";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

// 정렬한다 — glob 은 순서를 약속하지 않고, 엔트리 순서가 vite-plugin-dts 가 타입을 펼치는
// 순서를 정해 `.d.ts` 의 속성 순서까지 바꾼다. glob 13 → 15 에서 순서만 바뀌었는데
// `etc/develma-ui.api.md` 가 순서 재배열 diff 로 빨개졌다. 내용은 같다.
const entry = globSync("src/**/*.{ts,tsx}", {
	// `boot.ts` 는 모듈이 아니라 고전 스크립트로 나간다(`scripts/build-assets.mjs`).
	ignore: ["src/stories/**", "src/theme/boot.ts"],
})
	.sort()
	.reduce((acc: Record<string, string>, filePath) => {
		const name = filePath

			.substring(4) // src 폴더를 기준으로 경로를 정리
			.replace(/\.(ts|tsx)$/, ""); // 확장자를 제거해서 key로 사용

		acc[name] = filePath;

		return acc;
	}, {});

export default defineConfig({
	build: {
		lib: {
			entry,

			formats: ["es"],
		},

		rollupOptions: {
			external: [
				"react",

				"react-dom",

				"react/jsx-runtime",

				"react-aria",

				"react-aria-components",

				"tailwind-merge",

				"cva",
			],

			output: {
				dir: "./dist",

				entryFileNames: "[name].js",

				assetFileNames: "assets/[name][extname]",

				chunkFileNames: "chunks/[hash].js",

				globals: {
					react: "React",

					"react-dom": "ReactDOM",
				},
			},
		},
	},

	plugins: [
		react(),

		dts({
			// vite-plugin-dts 5(unplugin-dts 기반)에서 outDir → outDirs 로 개명됐다.
			outDirs: "./dist",

			tsconfigPath: "tsconfig.build.json",
		}),
	],
});
