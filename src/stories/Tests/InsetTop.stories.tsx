import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { flushSync } from "react-dom";
import { expect, screen } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { createToaster } from "../../primitives/toast/toaster.ts";
import { ToastRegion } from "../../primitives/toast/ToastRegion.tsx";
import { settleMotion } from "../test-utils/motion.ts";
import { atViewport } from "../test-utils/vitestBrowser.ts";

/**
 * `--ui-inset-top`: 화면 위쪽에서 비워 둘 높이. 제목 표시줄을 겹쳐 쓰는 macOS 앱의 창 단추나 휴대폰의 노치다. 떠 있는 창의 내용이 그 밑에
 * 깔리지 않는다. 안 주면 데스크톱의 자리는 그대로다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true }, layout: "fullscreen" } };
export default meta;
type Story = StoryObj;

const LONG = <div style={{ height: 1200 }}>긴 글</div>;
const nothing = () => {};
const toaster = createToaster();

/** 이름 → 창과, 위에서 처음 보이는 것 */
const CASES: Record<string, ReactNode> = {
	"큰 Dialog": (
		<Dialog isOpen onOpenChange={nothing} title="첫 줄" size="window">
			{LONG}
		</Dialog>
	),
	"내용이 긴 Dialog": (
		<Dialog isOpen onOpenChange={nothing} title="첫 줄">
			{LONG}
		</Dialog>
	),
	"화면을 채운 Dialog": (
		<Dialog isOpen onOpenChange={nothing} title="첫 줄" size="window" isMaximizable>
			{LONG}
		</Dialog>
	),
	"옆 Drawer": (
		<Drawer isOpen onOpenChange={nothing} title="첫 줄" placement="start">
			{LONG}
		</Drawer>
	),
	"위 Drawer": (
		<Drawer isOpen onOpenChange={nothing} title="첫 줄" placement="top">
			{LONG}
		</Drawer>
	),
	CommandPalette: (
		<CommandPalette isOpen onOpenChange={nothing} shortcut={null} placeholder="첫 줄">
			<CommandItem onAction={nothing}>가</CommandItem>
		</CommandPalette>
	),
	토스트: <ToastRegion queue={toaster.queue} placement="top" />,
};

let show: (name: string) => void;
const One = () => {
	const [name, setName] = useState("");
	show = setName;
	return <div key={name}>{CASES[name]}</div>;
};

const firstLine = (name: string) =>
	name === "CommandPalette" ? screen.getByPlaceholderText("첫 줄") : screen.getByText("첫 줄");
/** 떠 있는 상자의 위와 아래 */
const boxOf = (name: string) =>
	firstLine(name).closest<HTMLElement>('.ui\\:shadow-overlay, [role="alertdialog"]')!.getBoundingClientRect();

const measure = async (name: string) => {
	flushSync(() => show(name));
	if (name === "토스트") toaster({ title: "첫 줄" });
	await screen.findAllByText(/첫 줄|가/);
	if (name === "화면을 채운 Dialog") screen.getByRole("button", { name: "크게 보기" }).click();
	await settleMotion();
	const { top } = firstLine(name).getBoundingClientRect();
	const box = boxOf(name);
	toaster.clear();
	flushSync(() => show(""));
	await settleMotion();
	return { line: top, top: box.top, bottom: window.innerHeight - box.bottom };
};

export const NothingUnderTheButtons: Story = {
	render: () => <One />,
	play: async () => {
		const root = document.documentElement;
		await atViewport(900, 420, async () => {
			for (const name of Object.keys(CASES)) {
				const plain = await measure(name);
				root.style.setProperty("--ui-inset-top", "60px");
				try {
					const inset = await measure(name);
					await expect(inset.line, name).toBeGreaterThanOrEqual(60);
					if (name.endsWith("Dialog") && !name.startsWith("화면")) {
						// 가운데에 뜨는 창은 가운데에 남는다.
						await expect(plain.top, name).toBeCloseTo(16, 0);
						await expect(inset.top, name).toBeCloseTo(60, 0);
						await expect(inset.bottom, name).toBeCloseTo(60, 0);
					}
				} finally {
					root.style.removeProperty("--ui-inset-top");
				}
			}
		});
	},
};
