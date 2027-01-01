import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, within } from "storybook/test";

import { DiffView, type DiffRow } from "../../components/diff-view/DiffView.tsx";
import { parseUnifiedDiff } from "../../components/diff-view/unified-diff.ts";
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
		await expect(canvas.getAllByText("변경 없음")).toHaveLength(3);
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
		await expect(within(canvasElement).getByRole("group").textContent).toBe("변경 사항이 없습니다");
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
		await expect(within(canvasElement).getByRole("group").dataset["count"]).toBe("1");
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
		const blocks = canvasElement.querySelectorAll<HTMLElement>('[role="group"]');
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

const UNIFIED = [
	"diff --git a/src/a.sql b/src/a.sql",
	"index 1..2 100644",
	"--- a/src/a.sql\t2026-01-01",
	"+++ b/src/a.sql\t2026-01-02",
	"@@ -1,3 +1,3 @@ create",
	" select 1",
	"--- 지운 설명",
	"+-- 새 설명",
	" ",
	"\\ No newline at end of file",
	"--- /dev/null",
	"+++ b/new.txt",
	"@@ -0,0 +1 @@",
	"+++ 처음부터 더하기 표시인 글",
	"",
].join("\n");

/** unified diff 글자를 그대로 받는다. `---` 와 `+++` 로 시작하는 내용을 파일 머리로 잘못 보지 않는다. */
export const FromUnifiedDiff: Story = {
	parameters: { controls: { disable: true } },
	render: () => <DiffView rows={parseUnifiedDiff(UNIFIED)} />,
	play: async () => {
		await expect(parseUnifiedDiff(UNIFIED)).toEqual([
			{ kind: "gap", text: "src/a.sql" },
			{ kind: "gap", text: "@@ -1,3 +1,3 @@ create" },
			{ kind: "unchanged", text: "select 1" },
			{ kind: "removed", text: "-- 지운 설명" },
			{ kind: "added", text: "-- 새 설명" },
			{ kind: "unchanged", text: "" },
			{ kind: "gap", text: "\\ No newline at end of file" },
			{ kind: "gap", text: "new.txt" },
			{ kind: "gap", text: "@@ -0,0 +1 @@" },
			{ kind: "added", text: "++ 처음부터 더하기 표시인 글" },
		]);
		// 파일이 하나면 이름을 빼고, 머리 없이 `@@` 부터 시작해도 읽는다.
		const one = [
			{ kind: "gap", text: "@@ -1 +1 @@" },
			{ kind: "removed", text: "가" },
			{ kind: "added", text: "나" },
		];
		await expect(parseUnifiedDiff("--- a/x\n+++ b/x\n@@ -1 +1 @@\n-가\n+나\n")).toEqual(one);
		await expect(parseUnifiedDiff("@@ -1 +1 @@\r\n-가\r\n+나")).toEqual(one);
		await expect(parseUnifiedDiff("")).toEqual([]);
	},
};

const LONG = "select ".repeat(30);

/** `wrap={false}` 면 줄을 꺾지 않고 상자 안에서만 밀린다. 바탕은 가장 긴 줄 끝까지 찬다. */
export const NoWrap: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 300 }} data-testid="frame">
			<DiffView
				aria-label="변경"
				wrap={false}
				rows={[
					{ kind: "removed", text: "짧은 줄" },
					{ kind: "added", text: LONG },
				]}
			/>
		</div>
	),
	play: async ({ canvasElement }) => {
		const box = within(canvasElement).getByRole("group", { name: "변경" });
		await expect(within(canvasElement).getByTestId("frame").scrollWidth).toBe(300);
		await expect(box.scrollWidth).toBeGreaterThan(600);
		const [removed, added] = [box.querySelector("del")!, box.querySelector("ins")!];
		await expect(added.getBoundingClientRect().height).toBeLessThan(30);
		await expect(removed.getBoundingClientRect().width).toBeGreaterThanOrEqual(298);
		await userEvent.tab();
		await expect(box, "키보드로 밀 수 없다").toHaveFocus();
	},
};

const FIVE = ["가", "나", "다", "라", "마"].map((text) => ({ kind: "added" as const, text }));

/** `maxRows` 를 넘은 줄은 접는다. 펼치면 글이 접기로 바뀐다. 앱이 `moreLabel` 만 준 곳은 펼쳐도 그 글이다. */
export const Folded: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<DiffView aria-label="긴 것" maxRows={2} rows={FIVE} />
			<DiffView aria-label="앱의 글" maxRows={2} rows={FIVE} moreLabel={(count) => `${count} more`} />
			<DiffView
				aria-label="앱의 글 둘"
				maxRows={2}
				rows={FIVE}
				moreLabel={(count) => `${count} more`}
				lessLabel={(count) => `${count} less`}
			/>
			<DiffView aria-label="짧은 것" maxRows={2} rows={[{ kind: "added", text: "가" }]} />
		</>
	),
	play: async ({ canvasElement }) => {
		const [long, short] = ["긴 것", "짧은 것"].map((name) => within(canvasElement).getByRole("group", { name }));
		await expect(short!.querySelector("details")).toBeNull();
		await expect(within(long!).getByText("나")).toBeVisible();
		await expect(within(long!).getByText("다")).not.toBeVisible();
		const summary = (name: string) =>
			within(canvasElement).getByRole("group", { name }).querySelector<HTMLElement>("summary")!;
		await expect(summary("긴 것").innerText).toBe("나머지 3줄 보기");
		await userEvent.click(summary("긴 것"));
		await expect(within(long!).getByText("마")).toBeVisible();
		await expect(summary("긴 것").innerText).toBe("3줄 접기");
		await userEvent.click(summary("긴 것"));
		await expect(within(long!).getByText("마")).not.toBeVisible();
		await expect(summary("긴 것").innerText).toBe("나머지 3줄 보기");

		for (const [name, opened] of [
			["앱의 글", "3 more"],
			["앱의 글 둘", "3 less"],
		] as const) {
			await expect(summary(name).innerText).toBe("3 more");
			await userEvent.click(summary(name));
			await expect(summary(name).innerText).toBe(opened);
		}
	},
};

/** 줄이 없는 바뀜도 바뀐 것이다. 말없이 빼면 「변경 사항이 없습니다」가 뜬다. */
export const FilesWithoutLines: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DiffView
			aria-label="이름만"
			rows={parseUnifiedDiff(
				"diff --git a/옛것.txt b/새것.txt\nsimilarity index 100%\nrename from 옛것.txt\nrename to 새것.txt\n",
			)}
		/>
	),
	play: async ({ canvas }) => {
		await expect(canvas.getByRole("group", { name: "이름만" })).toHaveTextContent(/rename from 옛것\.txt/);
		const gap = (text: string) => ({ kind: "gap", text });
		await expect(
			parseUnifiedDiff("diff --git a/x.png b/x.png\nindex 1..2 100644\nBinary files a/x.png and b/x.png differ\n"),
		).toEqual([gap("Binary files a/x.png and b/x.png differ")]);
		await expect(parseUnifiedDiff("diff --git a/run.sh b/run.sh\nold mode 100644\nnew mode 100755\n")).toEqual([
			gap("old mode 100644"),
			gap("new mode 100755"),
		]);
		await expect(
			parseUnifiedDiff("diff --git a/빈.txt b/빈.txt\nnew file mode 100644\nindex 0000000..e69de29\n"),
		).toEqual([gap("new file mode 100644")]);
		// 다른 파일과 섞여도 이름이 남는다. 줄이 있는 파일의 「새 파일」 표시는 군더더기라 뺀다.
		await expect(
			parseUnifiedDiff(
				[
					"diff --git a/a b.txt b/c.txt",
					"rename from a b.txt",
					"rename to c.txt",
					"diff --git a/new.txt b/new.txt",
					"new file mode 100644",
					"--- /dev/null",
					"+++ b/new.txt",
					"@@ -0,0 +1 @@",
					"+가",
					"diff --git a/z.bin b/z.bin",
					"GIT binary patch",
					"literal 3",
					"KcmZQzU|?ckU|;|M00aO50RR9100000000000",
				].join("\n"),
			),
		).toEqual([
			gap("c.txt"),
			gap("rename from a b.txt"),
			gap("rename to c.txt"),
			gap("new.txt"),
			gap("@@ -0,0 +1 @@"),
			{ kind: "added", text: "가" },
			gap("z.bin"),
			gap("GIT binary patch"),
		]);
	},
};

const QUOTED = [
	String.raw`diff --git "a/\355\225\234.txt" "b/\355\225\234.txt"`,
	String.raw`--- "a/\355\225\234.txt"`,
	String.raw`+++ "b/\355\225\234.txt"`,
	"@@ -1 +1 @@",
	"-가",
	"+나",
	String.raw`diff --git "a/\355\225\234.txt" b/b.txt`,
	String.raw`rename from "\355\225\234.txt"`,
	"rename to b.txt",
].join("\n");

/** git 은 한글 파일 이름을 8진수로 적는다. 읽을 수 있게 푼다. */
const NO_PREFIX = `diff --git src/a.ts src/new name.ts
similarity index 100%
rename from src/a.ts
rename to src/new name.ts
diff --cc src/b.ts
index 1,2..3
--- a/src/b.ts
+++ b/src/b.ts
@@@ -1,2 -1,2 +1,3 @@@
  같은 줄
- 우리 줄
 -저쪽 줄
++합친 줄
diff --git a/c.txt b/c.txt
--- a/c.txt
+++ b/c.txt
@@ -1 +1 @@
-전
+후
`;

/** 앞붙이 없이 만든 차이의 이름과, 병합의 차이를 읽는다. */
export const NoPrefixAndMerge: Story = {
	parameters: { controls: { disable: true } },
	render: () => <DiffView rows={parseUnifiedDiff(NO_PREFIX)} />,
	play: async () => {
		await expect(parseUnifiedDiff(NO_PREFIX).map(({ kind, text }) => `${kind} ${text as string}`)).toEqual([
			"gap src/new name.ts",
			"gap rename from src/a.ts",
			"gap rename to src/new name.ts",
			"gap src/b.ts",
			"gap @@@ -1,2 -1,2 +1,3 @@@",
			"unchanged 같은 줄",
			"removed 우리 줄",
			"removed 저쪽 줄",
			"added 합친 줄",
			"gap c.txt",
			"gap @@ -1 +1 @@",
			"removed 전",
			"added 후",
		]);
	},
};

export const KoreanFileNames: Story = {
	parameters: { controls: { disable: true } },
	render: () => <DiffView rows={parseUnifiedDiff(QUOTED)} />,
	play: async () => {
		const names = parseUnifiedDiff(QUOTED)
			.filter(({ text }) => typeof text === "string" && !text.startsWith("@@"))
			.filter(({ kind }) => kind === "gap")
			.map(({ text }) => text);
		await expect(names).toEqual(["한.txt", "b.txt", "rename from 한.txt", "rename to b.txt"]);
	},
};

/** 읽을 줄이 없어도 다르면 다르다고 한다. 빈 배열은 받은 글이 비었을 때뿐이다. */
export const NeverSaysSame: Story = {
	parameters: { controls: { disable: true } },
	render: () => <DiffView rows={parseUnifiedDiff("--- 원본\n+++ 지금\n파일 끝 줄바꿈만 다름\n")} />,
	play: async ({ canvasElement }) => {
		await expect(canvasElement).toHaveTextContent("파일 끝 줄바꿈만 다름");
		const read = (...args: Parameters<typeof parseUnifiedDiff>) =>
			parseUnifiedDiff(...args).map(({ kind, text }) => `${kind} ${text as string}`);
		await expect(read("")).toEqual([]);
		await expect(read("\n")).toEqual([]);
		await expect(read("--- 원본\n+++ 지금\n")).toEqual(["gap --- 원본", "gap +++ 지금"]);
		await expect(read("--- 원본\n")).toEqual(["gap --- 원본"]);
		await expect(read("파일이 서로 다릅니다\n")).toEqual(["gap 파일이 서로 다릅니다"]);
		await expect(read("Only in 옛것: 가.txt\n")).toEqual(["gap Only in 옛것: 가.txt"]);

		const one = "--- 원본\n+++ 지금\n@@ -1 +1 @@\n-가\n+나\n";
		await expect(read(one)).toEqual(["gap @@ -1 +1 @@", "removed 가", "added 나"]);
		await expect(read(one, { keepSides: true })).toEqual([
			"gap --- 원본",
			"gap +++ 지금",
			"gap @@ -1 +1 @@",
			"removed 가",
			"added 나",
		]);
		await expect(read("--- 원본\n+++ 지금\n끝만 다름", { keepSides: true })).toEqual([
			"gap --- 원본",
			"gap +++ 지금",
			"gap 끝만 다름",
		]);
		await expect(read(`${one}Only in 옛것: 가.txt\n`)).toEqual([
			"gap 지금",
			"gap @@ -1 +1 @@",
			"removed 가",
			"added 나",
			"gap Only in 옛것: 가.txt",
		]);
	},
};
