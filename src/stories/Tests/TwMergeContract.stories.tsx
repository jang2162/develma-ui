import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import themeNames from "../../styles/theme-names.css?raw";
import uiCss from "../../styles/ui.css?raw";
import { ANIMATE_NAMES, CONTAINER_SCALE, TEXT_ROLES } from "../../tw.tokens.ts";
import { twMerge } from "../../tw.ts";

/**
 * `twMerge` 는 이제 **부품 안에서** 우리 클래스끼리 부딪힐 때만 일한다(`ui:h-9` 뒤의 `ui:h-7`).
 *
 * 앱이 넘긴 클래스가 우리를 이기는 근거는 여기가 아니라 레이어다 — `Tests/LegacyLayer` 의
 * `AppClassesWin` 이 계산된 스타일로 잰다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
	render: () => <p>twMerge 의 출력 문자열만 검사한다 — 렌더할 것이 없다.</p>,
};
export default meta;
type Story = StoryObj;

export const OurClassesMerge: Story = {
	play: async () => {
		await expect(twMerge("ui:h-9 ui:px-2", "ui:h-7")).toBe("ui:px-2 ui:h-7");
		await expect(twMerge("ui:bg-card", "ui:bg-accent-soft")).toBe("ui:bg-accent-soft");
		await expect(twMerge("ui:animate-skeleton", "ui:animate-none")).toBe("ui:animate-none");
		await expect(twMerge("ui:max-w-content-md", "ui:max-w-content-sm")).toBe("ui:max-w-content-sm");
		// 상태 변형이 다르면 서로 다른 말이다.
		await expect(twMerge("ui:bg-card", "ui:hovered:bg-track")).toBe("ui:bg-card ui:hovered:bg-track");
	},
};

/** 글자 크기 토큰을 등록하지 않으면 색 클래스로 오인해 단추의 글자색을 지운다. */
export const SizeAndColorDoNotCollide: Story = {
	play: async () => {
		for (const role of TEXT_ROLES) {
			await expect(twMerge(`ui:text-${role}`, "ui:text-on-accent")).toBe(`ui:text-${role} ui:text-on-accent`);
			await expect(twMerge("ui:text-on-accent", `ui:text-${role}`)).toBe(`ui:text-on-accent ui:text-${role}`);
			await expect(twMerge(`ui:text-${role}`, "ui:text-sub")).toBe("ui:text-sub");
		}
	},
};

/** 접두사가 없는 앱의 클래스는 건드리지 않고 넘긴다. */
export const AppClassesPassThrough: Story = {
	play: async () => {
		await expect(twMerge("ui:h-9", "my-class h-7", undefined)).toBe("ui:h-9 my-class h-7");
	},
};

const CUSTOM_UTILITIES: Record<string, [string, string, string][]> = {
	"focus-ring": [
		["ui:outline-0 ui:outline-offset-0", "ui:focus-ring", "ui:focus-ring"],
		["ui:focus-ring", "ui:outline-4", "ui:focus-ring ui:outline-4"],
	],
	"overlay-hover": [["ui:overlay-hover", "ui:overlay-none", "ui:overlay-none"]],
	"overlay-press": [["ui:overlay-hover", "ui:overlay-press", "ui:overlay-press"]],
	"overlay-none": [["ui:overlay-none", "ui:overlay-hover", "ui:overlay-hover"]],
	// 자기가 아니라 자식의 테두리를 정한다. 같은 요소에서 부딪힐 상대가 없다.
	rows: [],
	// 화살표 자리와 색을 함께 정한다. 다른 바탕 그림과 겹쳐 쓰지 않는다.
	"select-arrow": [],
	// 여러 속성을 한꺼번에 정하는 전이라 부딪힐 상대가 없다.
	"transition-focus": [],
};

export const CustomUtilitiesAreRegistered: Story = {
	play: async () => {
		const declared = [...uiCss.matchAll(/^@utility\s+([^\s{]+)\s*\{/gm)].map((match) => match[1]!);
		await expect(declared.sort()).toEqual(Object.keys(CUSTOM_UTILITIES).sort());
		for (const pairs of Object.values(CUSTOM_UTILITIES))
			for (const [first, second, merged] of pairs) await expect(twMerge(first, second)).toBe(merged);
	},
};

export const GeneratedTokenListsAreFresh: Story = {
	play: async () => {
		// 다르면 `pnpm gen:tw-tokens` 를 돌린다.
		const names = (prefix: string) =>
			[
				...new Set(
					[
						...[themeNames, uiCss]
							.join("\n")
							.replace(/\/\*[\s\S]*?\*\//g, "")
							.matchAll(new RegExp(`^\\s*--${prefix}-([a-z0-9-]+)\\s*:`, "gm")),
					].map((match) => match[1]!),
				),
			]
				.filter((name) => !name.includes("--"))
				.sort();
		await expect(names("text")).toEqual([...TEXT_ROLES]);
		await expect(names("container")).toEqual([...CONTAINER_SCALE]);
		await expect(names("animate")).toEqual([...ANIMATE_NAMES]);
	},
};
