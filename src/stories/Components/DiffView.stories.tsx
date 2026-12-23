import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";

import { DiffView, type DiffRow } from "../../components/diff-view/DiffView.tsx";
import { Button } from "../../primitives/Button.tsx";
import { CodeBlock } from "../../primitives/typography/CodeBlock.tsx";
import { createTheme } from "../../theme/createTheme.ts";
import { UIScope } from "../../UIScope.tsx";
import { colorDifference, contrastRatio } from "../test-utils/colorMetrics.ts";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { APP_COLORS, USER_THEMES } from "../test-utils/themeSamples.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const CODE: DiffRow[] = [
	{ kind: "gap", text: "@@ -12,6 +12,7 @@" },
	{ kind: "unchanged", text: "const save = async (note) => {" },
	{ kind: "removed", text: "\tawait write(note);" },
	{ kind: "added", text: "\tif (note.isLocked) return;" },
	{ kind: "added", text: "" },
	{ kind: "added", text: "\tawait write(note, { retry: true });" },
	{ kind: "unchanged", text: "};" },
	{ kind: "gap", text: "… 바뀌지 않은 24줄 …" },
	{ kind: "unchanged", text: "export { save };" },
];

const PROSE: DiffRow[] = [
	{ kind: "unchanged", text: "# 주간 회의" },
	{ kind: "unchanged", text: "" },
	{
		kind: "removed",
		text: "다음 배포는 금요일 오후에 하고, 배포 전에 모든 팀이 자기 화면을 한 번씩 확인하기로 했다.",
	},
	{
		kind: "added",
		text: "다음 배포는 목요일 오전에 하고, 배포 전에 모든 팀이 자기 화면을 한 번씩 확인하기로 했다. 확인한 사람은 표에 이름을 적는다.",
	},
	{ kind: "unchanged", text: "- 링크: https://example.com/a/very/long/path/without/any/space/that/does/not/fit" },
];

const meta: Meta<typeof DiffView> = {
	component: DiffView,
	tags: ["autodocs"],
	parameters: { controls: { include: ["emptyLabel", "addedLabel", "removedLabel", "unchangedLabel"] } },
	argTypes: {
		emptyLabel: { control: "text" },
		addedLabel: { control: "text" },
		removedLabel: { control: "text" },
		unchangedLabel: { control: "text" },
	},
	args: { rows: CODE },
};
export default meta;
type Story = StoryObj<typeof DiffView>;

const lineOf = (text: string) =>
	screen.getByText((_, element) => element?.textContent === text && !element.children[0]);
const signOf = (line: Element) => getComputedStyle(line, "::before").content.replaceAll('"', "");

/** 더함과 뺌은 바탕색, `+` 와 `−`, 낭독기가 읽는 말로 함께 알린다. 말은 줄마다가 아니라 묶음마다 한 번이다. */
export const Playground: Story = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const added = canvas.getAllByRole("insertion");
		const removed = canvas.getAllByRole("deletion");
		await expect(added.map((run) => run.textContent)).toEqual([
			"추가\tif (note.isLocked) return;\tawait write(note, { retry: true });",
		]);
		await expect(removed.map((run) => run.textContent)).toEqual(["삭제\tawait write(note);"]);
		await expect(getComputedStyle(added[0]!).backgroundColor).toBe(uiColor("success-soft"));
		await expect(getComputedStyle(removed[0]!).backgroundColor).toBe(uiColor("danger-soft"));

		await expect(signOf(lineOf("\tif (note.isLocked) return;"))).toBe("+");
		await expect(signOf(lineOf("\tawait write(note);"))).toBe("−");
		await expect(signOf(lineOf("};"))).toBe("");
		await expect(canvas.getAllByText("그대로")).toHaveLength(3);
		// 말이 묶음 안에 놓여야 스크롤되는 상자 안에서도 화면 밖으로 새지 않는다.
		await expect(canvas.getByText<HTMLElement>("추가").offsetParent).toBe(added[0]);
	},
};

/** 가운데서 나뉜 한글 낱말 */
const splitWords = (text: Node): string[] =>
	[...text.textContent!.matchAll(/[가-힣]+/g)]
		.filter(({ 0: word, index }) => {
			const range = document.createRange();
			range.setStart(text, index);
			range.setEnd(text, index + word.length);
			return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1;
		})
		.map(([word]) => word);

/** 한글 글. 긴 줄은 낱말 사이에서 꺾이고, 꺾인 줄은 `+` 아래가 아니라 글 아래에서 이어진다. */
export const LongLines: Story = {
	args: { rows: PROSE },
	parameters: { controls: { disable: true } },
	render: (args) => (
		<div style={{ width: 320 }}>
			<DiffView {...args} data-testid="diff" />
		</div>
	),
	play: async () => {
		const root = screen.getByTestId("diff");
		await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
		for (const { text } of PROSE.slice(2)) {
			const line = lineOf(text as string);
			const range = document.createRange();
			range.selectNodeContents(line);
			// 줄마다 가장 왼쪽 자리. Chromium 은 꺾인 자리의 빈칸을 따로 센다.
			const starts = new Map<number, number>();
			for (const { left, top, width } of range.getClientRects()) {
				if (width > 0) starts.set(Math.round(top), Math.min(left, starts.get(Math.round(top)) ?? left));
			}
			await expect(starts.size).toBeGreaterThan(1);
			await expect(new Set([...starts.values()].map(Math.round)).size).toBe(1);
			await expect(splitWords(line.firstChild!)).toEqual([]);
		}
	},
};

/** 골라서 복사하면 줄의 글만 나온다. `+`, `−`, 건너뛴 곳의 말, 낭독기용 말은 섞이지 않고 빈 줄은 남는다. */
export const CopyKeepsOnlyText: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<div>
			<DiffView {...args} data-testid="diff" />
			<textarea aria-label="붙여 넣을 곳" rows={10} cols={60} />
		</div>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		getSelection()!.selectAllChildren(screen.getByTestId("diff"));
		await user.copy();
		const target = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "붙여 넣을 곳" });
		await user.click(target);
		await user.paste();
		const lines = CODE.filter((row) => row.kind !== "gap").map((row) => row.text);
		await expect(target.value.trimEnd().split("\n")).toEqual(lines);
	},
};

/** 견준 결과가 같으면 빈 배열을 준다. */
export const Empty: Story = {
	args: { rows: [] },
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector("pre")!.textContent).toBe("바뀐 내용이 없습니다.");
	},
};

const LINES = 8000;

const MANY: DiffRow[] = (["removed", "added"] as const).flatMap((kind) =>
	Array.from({ length: LINES }, (_, index) => ({ kind, text: `${index + 1}번째 줄. ${kind} 쪽의 글이다.` })),
);

/** 줄이 모두 다른 긴 비교. 앱이 다른 일로 다시 그려도 같은 `rows` 면 줄을 다시 만들지 않는다. */
export const ThousandsOfLines: Story = {
	parameters: { controls: { disable: true } },
	render: function Render() {
		const [count, setCount] = useState(0);
		return (
			<div>
				<Button onPress={() => setCount(count + 1)}>{`다시 그리기 ${count}`}</Button>
				<DiffView rows={MANY} className="mt-2" />
			</div>
		);
	},
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelectorAll("ins > span:not(:first-child)")).toHaveLength(LINES);
	},
};

const read = fn();
const COUNTED: DiffRow[] = [
	{
		get kind() {
			read();
			return "added" as const;
		},
		text: "줄",
	},
];

/** 같은 `rows` 로 다시 그리면 줄을 다시 훑지 않는다. */
export const RedrawKeepsLines: Story = {
	parameters: { controls: { disable: true } },
	render: function Render() {
		const [count, setCount] = useState(0);
		return (
			<div>
				<Button onPress={() => setCount(count + 1)}>{`다시 그리기 ${count}`}</Button>
				<DiffView rows={COUNTED} data-count={count} />
			</div>
		);
	},
	play: async ({ canvasElement }) => {
		await expect(read).toHaveBeenCalled();
		read.mockClear();
		await userEvent.click(screen.getByRole("button"));
		await expect(canvasElement.querySelector("pre")!.dataset["count"]).toBe("1");
		await expect(read).not.toHaveBeenCalled();
	},
};

const textLook = (element: Element, pseudo?: string) => {
	const { fontFamily, fontSize, lineHeight } = getComputedStyle(element, pseudo);
	return [fontFamily, fontSize, lineHeight];
};
const boxLook = (element: Element) => {
	const { backgroundColor, borderTopColor, borderTopWidth, borderTopLeftRadius } = getComputedStyle(element);
	return [backgroundColor, borderTopColor, borderTopWidth, borderTopLeftRadius];
};

/** 크기 3단계. 글자, 바탕, 테두리, 모서리가 `CodeBlock` 과 같다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<DensityRows>
			<CodeBlock data-testid="code">{"pnpm install\npnpm build"}</CodeBlock>
			<DiffView {...args} data-testid="diff" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const rows = readDensities(canvasElement, (row) => {
			const code = row.getByTestId("code");
			const diff = row.getByTestId("diff");
			// 부분 reset 이 요소마다 글꼴을 되돌린다. 바깥이 아니라 글이 든 줄에서 잰다.
			const line = within(diff).getByText("};");
			return {
				text: textLook(code),
				texts: [textLook(line), textLook(line, "::before")],
				box: boxLook(code),
				diffBox: boxLook(diff),
				gapFont: [code, within(diff).getByText("@@ -12,6 +12,7 @@")].map((el) => getComputedStyle(el).fontFamily),
			};
		});
		for (const { text, texts, box, diffBox, gapFont } of rows) {
			await expect(texts).toEqual([text, text]);
			await expect(diffBox).toEqual(box);
			await expect(gapFont[1]).toBe(gapFont[0]);
		}
		await expect(new Set(rows.map(({ text }) => text[1])).size).toBe(3);
	},
};

const THEMES = [
	...APP_COLORS.flatMap(({ app, light, dark, bgDark, danger }) => [
		...(light === undefined
			? []
			: [{ name: `${app} 라이트`, input: { mode: "light" as const, accent: light, ...(danger && { danger }) } }]),
		...(dark === undefined
			? []
			: [{ name: `${app} 다크`, input: { mode: "dark" as const, accent: dark, ...(bgDark && { bg: bgDark }) } }]),
	]),
	...USER_THEMES,
];

/**
 * 어느 강조색에서도 글자와 표시가 4.5:1 이고, 더함과 뺌의 바탕이 서로도 상자와도 다르다.
 *
 * 사용자가 고른 테마 가운데 본문이 카드 위에서 이미 4.5:1 이 안 되는 것(Solarized 둘)은 본문을 재지 않는다. 사용자의 색은
 * 고치지 않는다. 표시는 규칙이 만든 색이라 거기서도 잰다.
 */
export const ReadableInEveryTheme: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<div className="grid grid-cols-3 gap-2">
			{THEMES.map(({ name, input }) => (
				<UIScope key={`${name} ${input.accent}`} vars={createTheme(input).vars}>
					<DiffView {...args} aria-label={name} />
				</UIScope>
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		const failures: string[] = [];
		const dim: string[] = [];
		const blocks = canvasElement.querySelectorAll("pre");
		await expect(blocks.length).toBe(THEMES.length);
		for (const [index, block] of blocks.entries()) {
			const vars = createTheme(THEMES[index]!.input).vars;
			const isDim = contrastRatio(vars["--ui-fg"]!, vars["--ui-card"]!) < 4.5;
			if (isDim) dim.push(block.ariaLabel!);
			const box = getComputedStyle(block).backgroundColor;
			const backgrounds = (["ins", "del"] as const).map((tag) => {
				const run = block.querySelector(tag)!;
				const background = getComputedStyle(run).backgroundColor;
				const line = run.lastElementChild!;
				for (const pseudo of isDim ? ["::before"] : [undefined, "::before"]) {
					const ratio = contrastRatio(getComputedStyle(line, pseudo).color, background);
					if (ratio < 4.5) failures.push(`${block.ariaLabel} ${tag} ${pseudo ?? "글자"} ${ratio.toFixed(2)}`);
				}
				return background;
			});
			const [added, removed] = backgrounds as [string, string];
			for (const [name, a, b] of [
				["더함과 뺌", added, removed],
				["더함과 상자", added, box],
				["뺌과 상자", removed, box],
			] as const) {
				const distance = colorDifference(a, b);
				if (distance < 4) failures.push(`${block.ariaLabel} ${name} ΔE ${distance.toFixed(2)}`);
			}
		}
		await expect(failures).toEqual([]);
		await expect(dim).toEqual(["Solarized Light", "Solarized Dark"]);
	},
};
