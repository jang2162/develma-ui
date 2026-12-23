// `develma-ui css` — React 를 안 쓰는 앱의 폴더에 CSS 를 넣는다.
//
// 앱은 이 파일들을 저장소에 커밋한다. 그래서 파일 머리에 무엇으로 만들었는지와 본문의 해시를 적고,
// `--check` 가 손으로 고쳤거나 낡은 것을 잡는다. Node 가 없는 앱은 해시만 자기 언어로 견주면 된다.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { renderTokensCss } from "../../dist/theme/css.js";
import { buildTheme, parseThemeArgs } from "./theme.mjs";

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), "../..");
const dist = (name) => readFileSync(join(PACKAGE, "dist", name), "utf8");

const USAGE = `사용법: develma-ui css --out <폴더> --accent <#색> [옵션]

  tokens.css(앱 색 포함)와 components.css 를 폴더에 쓴다. 앱은 두 파일을 이 순서로 부른다.
  라이선스 고지(develma-ui-LICENSE.txt, develma-ui-THIRD_PARTY.md)도 함께 쓴다. 앱과 함께 배포한다.

옵션
  --out <폴더>           쓸 곳. 없으면 만든다
  --check                쓰지 않고, 폴더의 파일이 지금 판에서 만든 것과 같은지 본다. 다르면 exit 1
  --with-theme-js        theme.js 도 넣는다. 사용자가 색을 고르는 앱용
  --with-theme-watch     theme-watch.js 도 넣는다. 차트처럼 CSS 변수를 못 읽는 그림이 색과 모드를 따라가게 한다.
                         theme.js 에도 들어 있으므로 둘 다 넣지는 않는다
  --with-theme-boot      theme-boot.js 도 넣는다. 라이트·다크를 고르는 앱의 첫 화면 깜빡임을 막는다
  --accent, --accent-dark, --surface, --surface-dark, --danger, --mode
                         \`develma-ui theme\` 과 같다. --check 에는 주지 않아도 된다(파일 머리에 적혀 있다)`;

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/** Windows 의 git 은 받을 때 줄 끝을 CRLF 로 바꾼다. 내용이 같으면 같은 파일이다. */
const readText = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

const HEADER = /^\/\*!\n \* @develma\/ui (\S+)\n \* 인자: (.*)\n \* sha256: ([0-9a-f]{64})\n[\s\S]*?\*\/\n/;

const withHeader = (body, version, args) => `/*!
 * @develma/ui ${version}
 * 인자: ${args.join(" ")}
 * sha256: ${sha256(body)}
 * MIT License. 만든 파일이다. 고치지 말고 \`develma-ui css\` 로 다시 만든다.
 */
${body}`;

/** 셸에 그대로 붙여 넣을 수 있게 적는다. */
const quote = (value) => (/^[\w./-]+$/.test(value) ? value : `'${value}'`);
const unquote = (text) => (text.match(/'[^']*'|\S+/g) ?? []).map((part) => part.replace(/^'(.*)'$/, "$1"));

const THEME_ARGS = ["mode", "accent", "accent-dark", "surface", "surface-dark", "danger"];

/** 옵션 → 함께 넣는 파일 */
const SCRIPTS = {
	"with-theme-js": "theme.js",
	"with-theme-watch": "theme-watch.js",
	"with-theme-boot": "theme-boot.js",
};

/** 머리를 달지 않고 그대로 옮기는 것. 고지는 원문이어야 한다. 이름은 앱 자신의 LICENSE 를 덮지 않게 갈라 둔다. */
const NOTICES = { "develma-ui-LICENSE.txt": "LICENSE", "develma-ui-THIRD_PARTY.md": "THIRD_PARTY.md" };

const EXTRA_OPTIONS = {
	out: { type: "string" },
	check: { type: "boolean" },
	"with-theme-js": { type: "boolean" },
	"with-theme-watch": { type: "boolean" },
	"with-theme-boot": { type: "boolean" },
};

const render = (options) => {
	const { modes, notes, ok } = buildTheme(options);
	const args = [
		...THEME_ARGS.filter((name) => options[name] !== undefined).flatMap((name) => [`--${name}`, quote(options[name])]),
		...Object.keys(SCRIPTS)
			.filter((name) => options[name])
			.map((name) => `--${name}`),
	];
	const { version } = JSON.parse(dist("build.json"));
	const files = {
		"tokens.css": renderTokensCss(modes),
		"components.css": dist("components.css"),
		...Object.fromEntries(
			Object.entries(SCRIPTS)
				.filter(([name]) => options[name])
				.map(([, file]) => [file, dist(file)]),
		),
	};
	return {
		notes,
		ok,
		files: Object.fromEntries([
			...Object.entries(files).map(([name, body]) => [name, withHeader(body, version, args)]),
			...Object.entries(NOTICES).map(([name, from]) => [name, readText(join(PACKAGE, from))]),
		]),
	};
};

const check = (out) => {
	const path = join(out, "tokens.css");
	if (!existsSync(path)) throw new Error(`${path} 가 없다. 먼저 --check 없이 만든다.`);
	const header = readText(path).match(HEADER);
	if (header === null) throw new Error(`${path} 의 머리를 읽을 수 없다. \`develma-ui css\` 로 만든 파일이 아니다.`);
	const { files } = render(parseThemeArgs(unquote(header[2]), EXTRA_OPTIONS));
	// 옵션을 바꿔 다시 만들면 앞의 스크립트가 남아 낡아 간다. 앱의 파일일 수도 있어 지우지는 않는다.
	const leftover = Object.values(SCRIPTS)
		.filter((name) => !(name in files) && existsSync(join(out, name)) && HEADER.test(readText(join(out, name))))
		.map((name) => `${name}: 지금 인자로는 안 만드는 파일이다. 안 쓰면 지운다`);
	const stale = Object.entries(files).flatMap(([name, text]) => {
		if (!existsSync(join(out, name))) return [`${name}: 없다`];
		const actual = readText(join(out, name));
		if (actual === text) return [];
		if (name in NOTICES) return [`${name}: 지금 판의 고지와 다르다`];
		const [head, version, , hash] = actual.match(HEADER) ?? [];
		if (head === undefined) return [`${name}: 머리가 없다`];
		if (sha256(actual.slice(head.length)) !== hash) return [`${name}: 만든 뒤에 손으로 고쳤다`];
		// 판만 다르고 내용이 같으면 낡은 것이 아니다. 개발판으로 넣은 것이 정식판에서도 그대로 통과한다.
		return hash === text.match(HEADER)[3] ? [] : [`${name}: ${version} 으로 만든 것이라 낡았다`];
	});
	return [...stale, ...leftover];
};

export const runCss = (argv) => {
	try {
		if (argv.includes("--check")) {
			// 색은 파일 머리에 있다. 만들 때의 명령에 `--check` 만 붙여 불러도 되게 나머지는 받고 쓰지 않는다.
			const ignored = Object.fromEntries(THEME_ARGS.map((name) => [name, { type: "string" }]));
			const { out } = parseArgs({ args: argv, options: { ...ignored, ...EXTRA_OPTIONS } }).values;
			if (out === undefined) throw new Error("--out 이 없다.");
			const stale = check(out);
			for (const line of stale) console.error(line);
			console.error(stale.length === 0 ? "모두 지금 판과 같다." : "`develma-ui css` 로 다시 만든다.");
			if (stale.length > 0) process.exitCode = 1;
			return;
		}
		const options = parseThemeArgs(argv, EXTRA_OPTIONS);
		if (options.help) {
			console.log(USAGE);
			return;
		}
		if (options.out === undefined) throw new Error("--out 이 없다.");
		const { files, notes, ok } = render(options);
		for (const note of notes) console.error(note);
		if (!ok) {
			console.error("기준에 못 미치는 색이 있어 쓰지 않았다.");
			process.exitCode = 1;
			return;
		}
		mkdirSync(options.out, { recursive: true });
		for (const [name, text] of Object.entries(files)) {
			writeFileSync(join(options.out, name), text);
			console.log(join(options.out, name));
		}
	} catch (error) {
		console.error(error.message);
		console.error("");
		console.error(USAGE);
		process.exitCode = 1;
	}
};
