import { engine } from "./engine.ts";
import { trustedUserEvent } from "./vitestBrowser.ts";

const swapProperty = async (target: object, key: string, value: unknown, run: () => Promise<void>) => {
	Object.defineProperty(target, key, { configurable: true, value });
	try {
		await run();
	} finally {
		Reflect.deleteProperty(target, key);
	}
};

/** 시험이 브라우저의 클립보드를 건드리지 않게 바꿔 끼운다. */
const withClipboard = (writeText: () => Promise<void>, run: () => Promise<void>) =>
	swapProperty(navigator, "clipboard", { writeText }, run);

/** `https` 가 아닌 주소처럼 `navigator.clipboard` 가 없다. */
const withoutClipboard = (run: () => Promise<void>) => swapProperty(navigator, "clipboard", undefined, run);

/** `execCommand` 로도 복사하지 못한다. */
const withoutCopyCommand = (run: () => Promise<void>) => swapProperty(document, "execCommand", () => false, run);

/** 진짜 클립보드를 쓰는가. 헤드리스 WebKit 은 macOS 에서 시험을 돌리는 사람의 클립보드를 덮는다. 나머지는 브라우저마다 따로 갖는다. */
const hasOwnClipboard = () => engine() !== "webkit";

/**
 * WebKit 의 `execCommand("copy")` 를 흉내 낸다. 진짜에서 잰 것이다: 고른 글이 있어야 `true` 이고, `copy` 이벤트에 실은 글이
 * 클립보드에 든다.
 */
const imitateWebKit = (write: (text: string) => void, run: () => Promise<void>) =>
	swapProperty(
		document,
		"execCommand",
		() => {
			const clipboardData = new DataTransfer();
			const event = new ClipboardEvent("copy", { bubbles: true, cancelable: true, composed: true });
			Object.defineProperty(event, "clipboardData", { value: clipboardData });
			const selection = document.getSelection();
			const isSelected = selection !== null && !selection.isCollapsed;
			const target = (isSelected && selection.anchorNode?.parentElement) || document.activeElement || document.body;
			if (!target.dispatchEvent(event)) write(clipboardData.getData("text/plain"));
			return isSelected;
		},
		run,
	);

/** `run` 이 복사한 글을 `into` 에 붙여 넣어 읽는다. 붙여 넣은 칸이 줄바꿈을 바꾸므로 이벤트에서 읽는다. */
const readCopied = async (run: () => Promise<void>, into: HTMLElement): Promise<string | null> => {
	let copied: string | null = null;
	if (!hasOwnClipboard()) {
		await imitateWebKit((text) => {
			copied = text;
		}, run);
		return copied;
	}
	await run();
	const onPaste = (event: ClipboardEvent) => {
		copied = event.clipboardData!.getData("text/plain");
		event.preventDefault();
	};
	into.addEventListener("paste", onPaste);
	into.focus();
	await (await trustedUserEvent())!.paste();
	into.removeEventListener("paste", onPaste);
	return copied;
};

export { readCopied, withClipboard, withoutClipboard, withoutCopyCommand };
