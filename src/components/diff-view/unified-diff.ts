import type { DiffRow } from "./DiffView.tsx";

const HUNK = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/;

/** `+++ b/src/a.ts\t2026-01-01` 에서 파일 이름만 */
const nameOf = (line: string) =>
	line
		.slice(4)
		.split("\t")[0]!
		.replace(/^[ab]\//, "");

/**
 * unified diff 글자를 `DiffView` 의 `rows` 로 바꾼다. `diff -u`, `git diff` 와 그 모양을 내는 라이브러리의 글을 읽는다.
 *
 * `@@` 줄은 건너뛴 곳이 된다. 파일이 여럿이면 파일마다 이름이 한 줄 앞에 온다. 하나면 이름을 빼므로 앱이 제목으로 적는다.
 *
 * 머리는 자리로 가른다. `@@` 가 적은 줄 수만큼은 `---` 로 시작해도 내용이다.
 */
const parseUnifiedDiff = (text: string): DiffRow[] => {
	const files: { name: string; rows: DiffRow[] }[] = [];
	let oldName = "";
	let before = 0;
	let after = 0;

	for (const line of text.split(/\r?\n/)) {
		const rows = files[files.length - 1]?.rows;
		if (rows !== undefined && (before > 0 || after > 0)) {
			const mark = line[0];
			if (mark === "\\") {
				rows.push({ kind: "gap", text: line });
				continue;
			}
			if (mark !== "+") before -= 1;
			if (mark !== "-") after -= 1;
			rows.push({ kind: mark === "+" ? "added" : mark === "-" ? "removed" : "unchanged", text: line.slice(1) });
			continue;
		}

		const hunk = HUNK.exec(line);
		if (hunk !== null) {
			// 파일 머리 없이 `@@` 부터 시작하는 글도 있다.
			if (files.length === 0) files.push({ name: "", rows: [] });
			files[files.length - 1]!.rows.push({ kind: "gap", text: line });
			before = Number(hunk[1] ?? 1);
			after = Number(hunk[2] ?? 1);
		} else if (line.startsWith("--- ")) oldName = nameOf(line);
		else if (line.startsWith("+++ ")) {
			const name = nameOf(line);
			files.push({ name: name === "/dev/null" ? oldName : name, rows: [] });
		} else if (line.startsWith("\\") && rows !== undefined) rows.push({ kind: "gap", text: line });
	}

	return files.length === 1
		? files[0]!.rows
		: files.flatMap(({ name, rows }): DiffRow[] => [{ kind: "gap", text: name }, ...rows]);
};

export { parseUnifiedDiff };
