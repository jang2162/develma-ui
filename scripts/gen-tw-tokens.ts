import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = resolve(import.meta.dirname, "../src");
const css = ["theme-names.css", "ui.css"].map((file) => readFileSync(resolve(SRC, "styles", file), "utf8")).join("\n");

// `@theme { ... }` 블록만 본다. 바깥의 `:root` 선언은 유틸리티를 만들지 않는다.
//
// **`@theme` 블록은 여러 개다**(두 파일에 나뉘어 있다). 첫 블록만 보면 뒤 블록의 토큰이 통째로
// 빠지므로 모든 `@theme { ... }` 블록을 중괄호 깊이로 찾아 이어붙인다
// (`Tests/TwMergeContract` 의 `themeTokenNames` 와 같은 방식 — 대상이 같으니 파싱도 같다).
const extractThemeBlocks = (source: string): string => {
	const blocks: string[] = [];
	const openings = /@theme\b[^{]*\{/g;
	let opening = openings.exec(source);
	while (opening !== null) {
		let depth = 1;
		let index = openings.lastIndex;
		while (index < source.length && depth > 0) {
			const char = source[index];
			if (char === "{") depth++;
			else if (char === "}") depth--;
			index++;
		}
		blocks.push(source.slice(openings.lastIndex, index - 1));
		openings.lastIndex = index;
		opening = openings.exec(source);
	}
	return blocks.join("\n");
};

const themeBlock = extractThemeBlocks(css);

const collect = (prefix: string) => {
	const seen = new Set<string>();
	for (const m of themeBlock.matchAll(new RegExp(`^\\s*--${prefix}-([a-z0-9-]+)\\s*:`, "gm"))) {
		// `--text-display--line-height` 같은 수식자는 역할이 아니다.
		if (m[1].includes("--")) continue;
		seen.add(m[1]);
	}
	return [...seen].sort();
};

const out = `// 이 파일은 생성물이다 — 직접 고치지 마라.
// 출처: src/styles/{theme-names,ui}.css 의 @theme 블록. 재생성: pnpm gen:tw-tokens
//
// 손으로 동기화하던 시절 이 목록이 두 번 어긋났다(--text-{role} · --container-content-*).
// 어긋나면 커스텀 토큰이 twMerge 병합 그룹에 안 들어가 "호출자가 우리를 이긴다" 계약이 깨진다.

export const TEXT_ROLES = ${JSON.stringify(collect("text"), null, "\t")} as const;

export const CONTAINER_SCALE = ${JSON.stringify(collect("container"), null, "\t")} as const;

export const ANIMATE_NAMES = ${JSON.stringify(collect("animate"), null, "\t")} as const;
`;

writeFileSync(resolve(SRC, "tw.tokens.ts"), out);
console.log(
	`text ${collect("text").length} · container ${collect("container").length} · animate ${collect("animate").length}`,
);
