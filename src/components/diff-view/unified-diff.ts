import type { DiffRow } from "./DiffView.tsx";

const HUNK = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/;

/** 병합의 차이(`git diff --cc`). 부모마다 표시가 한 칸씩 붙는다. */
const MERGE_HUNK = /^(@@@+) -/;

/** 줄이 없어도 바뀐 것을 말해 주는 머리. */
const CHANGE = /^(?:(?:rename|copy) (?:from|to) |(?:old|new) mode |Binary files |GIT binary patch)/;

/** 파일이 생기거나 없어졌다는 머리. 줄이 있으면 군더더기라 빈 파일일 때만 쓴다. */
const EXISTENCE = /^(?:new|deleted) file mode /;

const ESCAPES: Record<string, string> = { a: "\x07", b: "\b", t: "\t", n: "\n", v: "\v", f: "\f", r: "\r" };

/** git 은 ASCII 가 아닌 이름을 따옴표로 싸고 UTF-8 의 바이트를 8진수로 적는다. */
const unquote = (text: string) =>
	text.replace(/"((?:\\.|[^"\\])*)"/g, (_, body: string) => {
		const bytes: number[] = [];
		const encoder = new TextEncoder();
		for (const [part, octal, escaped] of body.matchAll(/\\([0-7]{3})|\\(.)|[^\\]+/g)) {
			if (octal !== undefined) bytes.push(Number.parseInt(octal, 8));
			else bytes.push(...encoder.encode(escaped === undefined ? part : (ESCAPES[escaped] ?? escaped)));
		}
		return new TextDecoder().decode(new Uint8Array(bytes));
	});

const withoutSide = (path: string) => path.replace(/^[ab]\//, "");

/** `+++ b/src/a.ts\t2026-01-01` 에서 파일 이름만 */
const nameOf = (line: string) => withoutSide(unquote(line.slice(4).split("\t")[0]!));

/** `diff --git a/x b/x` 의 이름. 이름에 빈칸이 있으면 두 쪽이 같아지는 자리에서 가른다. */
const gitNameOf = (line: string) => {
	const paths = unquote(line.slice("diff --git ".length));
	const middle = (paths.length - 1) / 2;
	const [before, after] = [paths.slice(0, middle), paths.slice(middle + 1)];
	if (withoutSide(before) === withoutSide(after)) return withoutSide(after);
	const side = paths.lastIndexOf(" b/");
	return side < 0 ? paths : paths.slice(side + 3);
};

type DiffFile = {
	name: string;
	rows: DiffRow[];
	/** `EXISTENCE` 줄. 다른 줄이 하나도 없으면 보인다. */
	existence: string | null;
	/** `---` 와 `+++` 줄 */
	sides: string[];
	/** 뜻을 모르는 줄. 다른 줄이 하나도 없으면 보인다. */
	unread: string[];
	/** `diff --git` 이 연 파일. 뒤따르는 `---`, `+++` 는 이 파일의 것이다. */
	isOpen: boolean;
};

/**
 * unified diff 글자를 `DiffView` 의 `rows` 로 바꾼다. `diff -u`, `git diff` 와 그 모양을 내는 라이브러리의 글을 읽는다.
 *
 * `@@` 줄은 건너뛴 곳이 된다. 파일이 여럿이면 파일마다 이름이 한 줄 앞에 온다. 하나면 이름을 빼므로 앱이 제목으로 적는다. 이름이나
 * 권한만 바뀐 파일, 바이너리 파일, 빈 파일은 git 이 적은 머리를 그대로 남긴다.
 *
 * 줄을 하나도 못 읽으면 받은 글을 그대로 건너뛴 곳으로 돌려준다. 빈 배열은 받은 글이 비었을 때뿐이다 — 다른데 「바뀐 내용이
 * 없습니다」 로 보이면 안 된다.
 *
 * `keepSides` 를 주면 파일 이름 대신 `--- 원본`, `+++ 지금` 두 줄을 남긴다. 어느 쪽이 무엇인지를 그 줄이 말해 주는 글에 쓴다.
 *
 * 머리는 자리로 가른다. `@@` 가 적은 줄 수만큼은 `---` 로 시작해도 내용이다.
 */
const parseUnifiedDiff = (text: string, { keepSides = false }: { keepSides?: boolean } = {}): DiffRow[] => {
	const files: DiffFile[] = [];
	const open = (name: string, isOpen: boolean) =>
		files.push({ name, rows: [], existence: null, sides: [], unread: [], isOpen });
	let oldName = "";
	let oldSide: string[] = [];
	/** 첫 파일보다 앞에 있는, 뜻을 모르는 줄 */
	const lost: string[] = [];
	let before = 0;
	let after = 0;
	/** 병합의 차이에서 표시가 차지하는 칸. 줄 수를 세지 않고 다음 파일이 나올 때까지 읽는다. */
	let marks = 0;

	for (const line of text.split(/\r?\n/)) {
		const file = files[files.length - 1];
		if (file !== undefined && (before > 0 || after > 0)) {
			const mark = line[0];
			if (mark === "\\") {
				file.rows.push({ kind: "gap", text: line });
				continue;
			}
			if (mark !== "+") before -= 1;
			if (mark !== "-") after -= 1;
			file.rows.push({ kind: mark === "+" ? "added" : mark === "-" ? "removed" : "unchanged", text: line.slice(1) });
			continue;
		}

		const merge = MERGE_HUNK.exec(line);
		if (merge !== null && file !== undefined) {
			marks = merge[1]!.length - 1;
			file.isOpen = false;
			file.rows.push({ kind: "gap", text: line });
			continue;
		}
		if (marks > 0 && file !== undefined && !line.startsWith("diff ") && line !== "") {
			const mark = line.slice(0, marks);
			const kind = mark.includes("+") ? "added" : mark.includes("-") ? "removed" : "unchanged";
			file.rows.push(line[0] === "\\" ? { kind: "gap", text: line } : { kind, text: line.slice(marks) });
			continue;
		}
		marks = 0;

		const hunk = HUNK.exec(line);
		if (hunk !== null) {
			// 파일 머리 없이 `@@` 부터 시작하는 글도 있다.
			if (file === undefined) open("", false);
			const current = files[files.length - 1]!;
			current.isOpen = false;
			current.rows.push({ kind: "gap", text: line });
			before = Number(hunk[1] ?? 1);
			after = Number(hunk[2] ?? 1);
		} else if (line.startsWith("diff --git ")) open(gitNameOf(line), true);
		else if (/^diff --(?:cc|combined) /.test(line)) open(unquote(line.replace(/^diff --\w+ /, "")), true);
		else if (line.startsWith("--- ")) {
			oldName = nameOf(line);
			oldSide = [line];
		} else if (line.startsWith("+++ ")) {
			const name = nameOf(line);
			const shown = name === "/dev/null" ? oldName : name;
			if (file?.isOpen) file.name = shown;
			else open(shown, false);
			files[files.length - 1]!.sides = [...oldSide, line];
			oldSide = [];
		} else if (file?.isOpen && EXISTENCE.test(line)) file.existence = line;
		else if ((file?.isOpen && CHANGE.test(line)) || line.startsWith("Binary files ")) {
			// `diff -r` 은 머리 없이 이 줄만 적는다.
			if (file === undefined) open("", false);
			const current = files[files.length - 1]!;
			current.rows.push({ kind: "gap", text: unquote(line) });
			// `diff --git` 줄의 두 이름은 앞붙이가 없으면(`--no-prefix`) 어디서 갈리는지 알 수 없다.
			const renamed = /^(?:rename|copy) to (.+)/.exec(line);
			if (renamed !== null) current.name = unquote(renamed[1]!);
		} else if (line.startsWith("\\") && file !== undefined) file.rows.push({ kind: "gap", text: line });
		// `diff -r` 은 한쪽에만 있는 파일을 한 줄로 적는다.
		else if (line.startsWith("Only in ")) open(line, false);
		else if (line.trim() !== "") (file?.unread ?? lost).push(line);
	}

	const gaps = (lines: string[]) => lines.map((line): DiffRow => ({ kind: "gap", text: line }));
	for (const file of files) {
		if (file.rows.length > 0) continue;
		if (file.existence !== null) file.rows = gaps([file.existence]);
		else if (file.unread.length > 0) file.rows = gaps(file.unread);
		else if (files.length === 1 && !(keepSides && file.sides.length > 0)) {
			file.rows = gaps(file.sides.length > 0 ? file.sides : [file.name]);
		}
	}
	if (files.length === 0) return gaps([...lost, ...oldSide]);

	const nameRows = ({ name, sides }: DiffFile): DiffRow[] => {
		if (keepSides && sides.length > 0) return gaps(sides);
		return files.length === 1 ? [] : gaps([name]);
	};
	return files.flatMap((file) => [...nameRows(file), ...file.rows]);
};

export { parseUnifiedDiff };
