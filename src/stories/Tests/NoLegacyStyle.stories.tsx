import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

/** 새 설계가 없앤 것이 소스에 다시 들어오지 않는가. 부품 파일의 글자를 본다. */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const SOURCES = import.meta.glob(["../../**/*.{ts,tsx}", "!../../stories/**", "!../../tw.tokens.ts"], {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

/** 막는 것: 이름 → [찾는 꼴, 그래도 되는 파일] */
const BANNED: Record<string, [pattern: RegExp, allowed?: string[]]> = {
	"옛 색 이름": [/\b(?:bg|text|border|outline|ring|divide)-(?:surface|on-surface|primary|secondary|direct|inverse)\b/],
	"옛 상태색 이름": [/-(?:container|tint|state-hover|state-press|border-subtle)\b(?=[" ])/],
	"옛 글자 역할": [/\btext-(?:body|label|caption|heading-(?:sm|md|lg))\b/],
	"누를 때 줄이기": [/\bscale-\d/],
	그림자: [/\bshadow-(?!overlay)\w/],
	"바탕색에 투명도": [/\b(?:bg|text|border)-[a-z-]+\/\d/],
	// 색 견본은 앱이 준 색이라 비활성 색으로 바꿀 수 없다.
	"흐리게 만들기": [/\bopacity-(?!0\b|100\b)\d/, ["color-picker.styles.ts"]],
	"글꼴 아이콘": [/\bgl=|material-symbols/i],
	// 손잡이의 9px 은 부품의 높이가 아니라 선 둘레의 잡는 자리다.
	"고정 px 높이": [/ui:(?:min-)?h-\[\d+px\]/, ["resize-handle.styles.ts"]],
};

const withoutComments = (source: string) => source.replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

export const SourceIsClean: Story = {
	render: () => <p>소스 글자만 본다.</p>,
	play: async () => {
		const files = Object.entries(SOURCES);
		await expect(files.length, "소스를 못 읽었습니다.").toBeGreaterThan(80);
		// 찾는 꼴이 실제로 찾는지 먼저 본다.
		await expect(BANNED["옛 색 이름"]![0].test("ui:hovered:bg-surface-2")).toBe(true);
		await expect(BANNED["그림자"]![0].test("ui:shadow-sm")).toBe(true);
		await expect(BANNED["그림자"]![0].test("ui:shadow-overlay")).toBe(false);

		const found = files.flatMap(([path, source]) =>
			Object.entries(BANNED)
				.filter(([, [pattern, allowed]]) => {
					if (allowed?.some((name) => path.endsWith(name))) return false;
					return pattern.test(withoutComments(source));
				})
				.map(([name]) => `${path}: ${name}`),
		);
		await expect(found).toEqual([]);
	},
};
