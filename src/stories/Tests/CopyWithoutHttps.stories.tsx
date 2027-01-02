import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentType, useEffect } from "react";
import { expect, screen, waitFor, within } from "storybook/test";

import { CopyButton } from "../../components/copy-field/CopyButton.tsx";
import { CopyField } from "../../components/copy-field/CopyField.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { readCopied, withClipboard, withoutClipboard, withoutCopyCommand } from "../test-utils/clipboard.ts";
import { settleMotion } from "../test-utils/motion.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * `https` 가 아닌 주소에는 `navigator.clipboard` 가 없다. 그래도 복사되고, 그동안 초점과 고른 글과 화면은 `https` 에서와 같다.
 *
 * Chromium 과 Firefox 는 클립보드에 든 글을 붙여 넣어 읽는다. WebKit 은 흉내로 잰다. 까닭은 `test-utils/clipboard.ts` 에 있다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const TOKEN = "ui_9f2c-가나다";
/** 입력칸을 거치면 바뀌는 것들: 앞뒤 공백, 탭, 두 가지 줄바꿈, 끝의 빈 줄 */
const EXACT = "  앞 공백\n둘째 줄\r\n\t셋째 줄 👩‍💻\u00A0 \n\n";
const LONG = "한 줄에 서른 글자쯤 되는 글을 아주 많이 이어 붙인 것\n".repeat(20_000);

const Parts = () => (
	<div className="flex flex-col gap-3">
		<p data-testid="text">골라 둔 글입니다</p>
		<CopyField aria-label="토큰" value={TOKEN} copyLabel="토큰 복사" />
		<CopyButton value={EXACT} label="그대로 복사" />
		<CopyButton value={() => LONG} label="긴 글 복사" />
		<textarea aria-label="붙여 넣을 곳" />
	</div>
);

const Outside = () => (
	<div style={{ paddingBlock: 1200 }}>
		<Parts />
	</div>
);
const Inside = () => (
	<Dialog isOpen onOpenChange={() => {}} title="새 토큰">
		<Parts />
	</Dialog>
);

/** 복사하는 동안 달라지면 안 되는 것 */
const surroundings = () => {
	const selection = document.getSelection()!;
	const scrolled = [...document.querySelectorAll("*")].filter(({ scrollTop }) => scrollTop > 0);
	return {
		focused: document.activeElement,
		selected: selection.toString(),
		anchor: [selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset],
		scroll: [scrollY, ...scrolled.map(({ scrollTop }) => scrollTop)],
		// 단추의 그림은 「복사됨」 으로 바뀐다.
		elements: document.querySelectorAll(":not(svg, svg *)").length,
	};
};

const button = (name: string) => screen.getByRole("button", { name });
const pasteHere = () => screen.getByRole("textbox", { name: "붙여 넣을 곳" });

/** 단추에 초점을 두고 본문의 글을 골라 둔 채 Enter 로 복사한다. 그 둘레가 그대로인지도 본다. */
const copyByKey = async (name: string) => {
	const user = (await trustedUserEvent())!;
	const copy = button(name);
	copy.focus();
	const text = screen.getByTestId("text").firstChild!;
	document.getSelection()!.setBaseAndExtent(text, 5, text, 1);
	// 앞에서 굴린 것의 `scroll` 은 다음 그림에서 온다.
	await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	const moved: string[] = [];
	const onMove = ({ type }: Event) => moved.push(type);
	for (const type of ["focusin", "focusout", "scroll"]) document.addEventListener(type, onMove, true);
	const before = surroundings();
	await user.keyboard("{Enter}");
	await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
	await expect(surroundings()).toEqual(before);
	await expect(moved).toEqual([]);
	for (const type of ["focusin", "focusout", "scroll"]) document.removeEventListener(type, onMove, true);
};

const copyByMouse = async (name: string) => {
	const copy = button(name);
	await (await trustedUserEvent())!.click(copy);
	await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
	await expect(copy).toHaveFocus();
	await expect(document.getSelection()!.toString()).toBe("");
};

const everyWay = async () => {
	if ((await trustedUserEvent()) === null) return;
	await settleMotion();
	button("그대로 복사").scrollIntoView({ block: "center" });
	await expect(await readCopied(() => copyByMouse("토큰 복사"), pasteHere())).toBe(TOKEN);
	await expect(await readCopied(() => copyByMouse("그대로 복사"), pasteHere())).toBe(EXACT);
	await expect((await readCopied(() => copyByMouse("긴 글 복사"), pasteHere())) === LONG).toBe(true);
};
const byKey = async () => {
	if ((await trustedUserEvent()) === null) return;
	await settleMotion();
	button("그대로 복사").scrollIntoView({ block: "center" });
	await expect(await readCopied(() => copyByKey("토큰 복사"), pasteHere())).toBe(TOKEN);
	await expect(await readCopied(() => copyByKey("그대로 복사"), pasteHere())).toBe(EXACT);
};
const denied = () => Promise.reject(new DOMException("막힘", "NotAllowedError"));

const story = (Where: ComponentType, play: () => Promise<void>): Story => ({ render: () => <Where />, play });

export const MissingOnThePage = story(Outside, () => withoutClipboard(everyWay));
export const MissingInADialog = story(Inside, () => withoutClipboard(everyWay));
export const MissingByKeyOnThePage = story(Outside, () => withoutClipboard(byKey));
export const MissingByKeyInADialog = story(Inside, () => withoutClipboard(byKey));
export const DeniedOnThePage = story(Outside, () => withClipboard(denied, everyWay));
export const DeniedInADialog = story(Inside, () => withClipboard(denied, everyWay));

/** 둘 다 안 되면 전과 같다: 값을 골라 두고 못 했다고 알린다. */
const nothingWorks = async () => {
	const user = await trustedUserEvent();
	if (user === null) return;
	await settleMotion();
	await user.click(button("토큰 복사"));
	await expect(await screen.findByText(/^복사하지 못했습니다\. 선택된 값을/)).toBeVisible();
	const field = screen.getByRole<HTMLInputElement>("textbox", { name: "토큰" });
	await expect(field).toHaveFocus();
	await expect([field.selectionStart, field.selectionEnd]).toEqual([0, TOKEN.length]);
	await user.click(button("그대로 복사"));
	await expect(await screen.findByRole("button", { name: "복사하지 못했습니다" })).toBeVisible();
	await expect([...document.querySelectorAll("span")].filter(({ textContent }) => textContent === ".")).toEqual([]);
};
export const NothingWorksOnThePage = story(Outside, () => withoutClipboard(() => withoutCopyCommand(nothingWorks)));
export const NothingWorksInADialog = story(Inside, () => withClipboard(denied, () => withoutCopyCommand(nothingWorks)));

const Crowded = () => {
	useEffect(() => {
		const onCopy = (event: ClipboardEvent) => {
			event.preventDefault();
			event.clipboardData?.setData("text/plain", "편집기가 바꾼 글");
		};
		document.addEventListener("copy", onCopy, true);
		return () => document.removeEventListener("copy", onCopy, true);
	}, []);
	return (
		<>
			<input type="password" aria-label="비밀번호" defaultValue="비밀" />
			<Parts />
		</>
	);
};

/**
 * 브라우저는 비밀번호를 고른 동안 `copy` 이벤트를 내지 않는다. 그래도 우리의 글이 복사되고, 비밀번호가 복사되지 않는다. 앱이 `copy` 를
 * 스스로 다뤄도 글은 그대로다.
 */
export const BesideAPasswordAndAnEditor: Story = {
	render: () => <Crowded />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (user === null) return;
		const password = within(canvasElement).getByLabelText<HTMLInputElement>("비밀번호");
		const copy = button("그대로 복사");
		await withoutClipboard(async () => {
			const copied = await readCopied(async () => {
				await user.click(password);
				password.setSelectionRange(0, 2);
				// 초점을 가져가지 않는 단추처럼 부른다. 앞의 누름이 있어 브라우저는 사람이 누른 것으로 친다.
				copy.click();
				await waitFor(() => expect(copy).toHaveAccessibleName("복사됨"));
				await expect(password).toHaveFocus();
				await expect([password.selectionStart, password.selectionEnd]).toEqual([0, 2]);
			}, pasteHere());
			await expect(copied).toBe(EXACT);
		});
	},
};
