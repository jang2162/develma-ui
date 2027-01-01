/** 이만큼까지는 접지 않는다. */
const WHOLE = { lines: 12, letters: 900 };
const HEAD = { lines: 7, letters: 500 };
const TAIL = { lines: 3, letters: 240 };

type FoldedCommand = {
	head: string;
	middle: string;
	tail: string;
	/** 접은 양. 한 줄의 가운데를 접었으면 줄이 아니라 글자로 센다 */
	count: number;
	unit: "lines" | "letters";
};

/** 이모지 하나를 둘로 가르지 않는다. */
const wholeLetter = (text: string, index: number): number =>
	/^[\uDC00-\uDFFF]/.test(text.slice(index, index + 1)) ? index - 1 : index;

/** 가운데를 접는다. 위험한 것은 끝에 붙는 일이 많아(`… && rm -rf ~`) 끝도 꼭 남긴다. 접을 만큼 길지 않으면 `null` 이다. */
const foldCommand = (command: string): FoldedCommand | null => {
	const lines = command.split("\n");
	if (lines.length <= WHOLE.lines && command.length <= WHOLE.letters) return null;

	const headLines = lines.slice(0, HEAD.lines).join("\n").length;
	const tailLines = lines.slice(-TAIL.lines).join("\n").length;
	const headEnd = wholeLetter(command, Math.min(headLines, HEAD.letters));
	const tailStart = Math.max(headEnd, wholeLetter(command, command.length - Math.min(tailLines, TAIL.letters)));

	const [head, middle, tail] = [
		command.slice(0, headEnd),
		command.slice(headEnd, tailStart),
		command.slice(tailStart),
	] as const;
	if (middle.length > 1 && middle.startsWith("\n") && middle.endsWith("\n")) {
		const inside = middle.slice(1, -1);
		return { head, middle: inside, tail, count: inside.split("\n").length, unit: "lines" };
	}
	return { head, middle, tail, count: Array.from(middle).length, unit: "letters" };
};

/**
 * 안 보이거나 글의 차례를 뒤집는 글자(둘째 갈래)와, 그런 글자를 정당하게 쓰는 이모지(첫째 갈래).
 *
 * 글자의 목록이 아니라 유니코드의 부류로 잡는다. 줄바꿈, 탭, 보통 빈칸만 뺀다. 한글 채움 문자와 점자 빈칸은 폭만 있고 그림이 없다.
 */
const HIDDEN =
	/[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]?)*|((?![\n\t ])[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}\p{Zs}\u2800])\1*/gu;

type CommandPiece = { text: string; isHidden: boolean };

/** 명령을 보이는 글과 드러낸 글자로 나눈다: `\u{202E}`, 잇따르면 `\u{200B}×3`. */
const revealHidden = (text: string): CommandPiece[] => {
	const pieces: CommandPiece[] = [];
	let from = 0;
	for (const match of text.matchAll(HIDDEN)) {
		const [run, letter] = match;
		if (letter === undefined) continue;
		if (match.index > from) pieces.push({ text: text.slice(from, match.index), isHidden: false });
		const code = letter.codePointAt(0)!.toString(16).toUpperCase();
		const times = run.length / letter.length;
		pieces.push({
			text: `${letter === "\r" ? "\\r" : `\\u{${code}}`}${times > 1 ? `×${times}` : ""}`,
			isHidden: true,
		});
		from = match.index + run.length;
	}
	if (from < text.length) pieces.push({ text: text.slice(from), isHidden: false });
	return pieces;
};

export { foldCommand, revealHidden };
