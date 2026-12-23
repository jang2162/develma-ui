/**
 * 단축키 문자열 `CmdOrCtrl+Shift+N` 을 만들고 읽는다. Tauri 와 Electron 이 함께 읽는 표기다.
 */

/** 누른 키 조합. 이름은 `KeyboardEvent` 와 같다. */
type ShortcutPress = {
	/** 물리 키(`KeyK`). 한글 입력 상태나 ⌥ 를 누른 채여도 같다. */
	code: string;
	ctrlKey: boolean;
	altKey: boolean;
	shiftKey: boolean;
	metaKey: boolean;
	isMac: boolean;
};

/** 이름이 둘 이상인 것은 앞의 것으로 적고, 읽을 때는 모두 받는다. */
const KEY_NAMES: Record<string, readonly string[]> = {
	ArrowUp: ["Up", "ArrowUp"],
	ArrowDown: ["Down", "ArrowDown"],
	ArrowLeft: ["Left", "ArrowLeft"],
	ArrowRight: ["Right", "ArrowRight"],
	Enter: ["Enter", "Return"],
	Escape: ["Escape", "Esc"],
	Space: ["Space"],
	Tab: ["Tab"],
	Backspace: ["Backspace"],
	Delete: ["Delete"],
	Insert: ["Insert"],
	Home: ["Home"],
	End: ["End"],
	PageUp: ["PageUp"],
	PageDown: ["PageDown"],
	Backquote: ["`", "Backquote"],
	Backslash: ["\\", "Backslash"],
	BracketLeft: ["[", "BracketLeft"],
	BracketRight: ["]", "BracketRight"],
	Comma: [",", "Comma"],
	Equal: ["=", "Equal"],
	Minus: ["-", "Minus"],
	Period: [".", "Period"],
	Quote: ["'", "Quote"],
	Semicolon: [";", "Semicolon"],
	Slash: ["/", "Slash"],
};

const CODE_BY_NAME = new Map(
	Object.entries(KEY_NAMES).flatMap(([code, names]) => names.map((name) => [name.toLowerCase(), code] as const)),
);

/** 두 틀이 이름을 다르게 부르는 키패드의 기호는 적지 않는다. */
const nameOfCode = (code: string): string | undefined => {
	if (/^(Key[A-Z]|Digit\d)$/.test(code)) return code.slice(-1);
	if (/^Numpad\d$/.test(code)) return `num${code.slice(-1)}`;
	if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
	return KEY_NAMES[code]?.[0];
};

/**
 * 누른 조합 → `CmdOrCtrl+Shift+N`. `ShortcutInput` 의 기본 `read` 다.
 *
 * - Backspace 나 Delete 만 누르면 `null`(지우기)이다.
 * - 글자만 누르거나 Shift 만 더하면 글자 입력과 겹치므로 받지 않는다(`undefined`). F1–F24 는 혼자서도 된다.
 * - macOS 의 ⌘ 와 그 밖의 Ctrl 을 `CmdOrCtrl` 로 적어, 한 기기에서 정한 값이 다른 기기에서도 맞는다.
 */
const acceleratorFromPress = (press: ShortcutPress): string | null | undefined => {
	const { code, ctrlKey, altKey, shiftKey, metaKey, isMac } = press;
	const hasCommand = ctrlKey || altKey || metaKey;
	if (!hasCommand && !shiftKey && (code === "Backspace" || code === "Delete")) return null;

	const key = nameOfCode(code);
	if (key === undefined || !(hasCommand || /^F\d+$/.test(key))) return undefined;

	const [primary, secondary] = isMac ? [metaKey, ctrlKey] : [ctrlKey, metaKey];
	return [primary && "CmdOrCtrl", secondary && (isMac ? "Ctrl" : "Super"), altKey && "Alt", shiftKey && "Shift", key]
		.filter(Boolean)
		.join("+");
};

type Modifier = "ctrl" | "alt" | "shift" | "meta";

/** 그리는 순서이기도 하다. macOS 의 메뉴가 쓰는 순서다. */
const MODIFIER_KEYS: Record<Modifier, { mac: string; other: string }> = {
	ctrl: { mac: "⌃", other: "Ctrl" },
	alt: { mac: "⌥", other: "Alt" },
	shift: { mac: "⇧", other: "Shift" },
	meta: { mac: "⌘", other: "Win" },
};

const modifierOf = (name: string, isMac: boolean): Modifier | undefined => {
	switch (name.toLowerCase()) {
		case "cmdorctrl":
		case "cmdorcontrol":
		case "commandorctrl":
		case "commandorcontrol":
			return isMac ? "meta" : "ctrl";
		case "cmd":
		case "command":
		case "super":
		case "meta":
			return "meta";
		case "ctrl":
		case "control":
			return "ctrl";
		case "alt":
		case "option":
			return "alt";
		case "shift":
			return "shift";
		default:
			return undefined;
	}
};

const modifierKeys = (held: Record<Modifier, boolean>, isMac: boolean): string[] =>
	(Object.keys(MODIFIER_KEYS) as Modifier[])
		.filter((name) => held[name])
		.map((name) => MODIFIER_KEYS[name][isMac ? "mac" : "other"]);

const MAC_KEYS: Record<string, string> = { Enter: "↩", Tab: "⇥", Backspace: "⌫", Delete: "⌦" };
const ARROW_KEYS: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };

const keyCap = (name: string, isMac: boolean): string => {
	const code = CODE_BY_NAME.get(name.toLowerCase());
	if (code !== undefined) {
		return ARROW_KEYS[code] ?? (isMac ? MAC_KEYS[code] : undefined) ?? KEY_NAMES[code]?.[0] ?? name;
	}
	const pad = /^num(?:pad)?(\d)$/i.exec(name);
	if (pad) return `Num ${pad[1]}`;
	// Tauri 는 읽은 값을 `KeyN`, `Digit1` 로 돌려준다.
	const bare = name.replace(/^(?:key(?=[a-z]$)|digit(?=\d$))/i, "");
	return bare.length === 1 || /^f\d+$/i.test(bare) ? bare.toUpperCase() : bare;
};

/**
 * `CmdOrCtrl+Shift+N` → 키마다 하나씩, macOS 는 `["⇧", "⌘", "N"]`, 그 밖은 `["Ctrl", "Shift", "N"]`. `ShortcutInput` 의 기본
 * `keysOf` 이고, 메뉴 옆에 단축키를 적을 때 `Kbd` 의 `keys` 로도 넘긴다. 못 읽는 값은 그대로 한 키로 돌려준다.
 */
const acceleratorKeys = (accelerator: string, isMac: boolean): string[] => {
	const parts = accelerator.split("+").map((part) => part.trim());
	const key = parts.pop();
	const held = { ctrl: false, alt: false, shift: false, meta: false };
	for (const part of parts) {
		const modifier = modifierOf(part, isMac);
		if (modifier === undefined) return [accelerator];
		held[modifier] = true;
	}
	return key ? [...modifierKeys(held, isMac), keyCap(key, isMac)] : [accelerator];
};

/** 기호와 문장부호는 낭독기가 건너뛰거나 제각각 읽는다. */
const SPOKEN_KEYS: Record<string, string> = {
	"⌃": "Control",
	"⌥": "Option",
	"⇧": "Shift",
	"⌘": "Command",
	"↩": "Enter",
	"⇥": "Tab",
	"⌫": "Backspace",
	"⌦": "Delete",
	"↑": "위쪽 화살표",
	"↓": "아래쪽 화살표",
	"←": "왼쪽 화살표",
	"→": "오른쪽 화살표",
	"`": "백틱",
	"\\": "역슬래시",
	"[": "여는 대괄호",
	"]": "닫는 대괄호",
	",": "쉼표",
	"=": "등호",
	"-": "빼기",
	".": "마침표",
	"'": "작은따옴표",
	";": "세미콜론",
	"/": "슬래시",
};

const spokenKeys = (keys: readonly string[]): string => keys.map((key) => SPOKEN_KEYS[key] ?? key).join(" ");

export { acceleratorFromPress, acceleratorKeys, modifierKeys, spokenKeys };
export type { ShortcutPress };
