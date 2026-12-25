import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, waitFor } from "storybook/test";

import { CommandItem, CommandPalette } from "../../components/command-palette/CommandPalette.tsx";
import { ConfirmDialog } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 창을 열고 닫은 **뒤에도** `body` 끝에 무엇이 붙을 때 문서 전체를 다시 계산하지 않는가.
 *
 * WebKit 은 창 위에 창을 띄우거나 명령 창을 한 번 열면 그 뒤로 `.x > :not(:last-child)` 같은 규칙의 값을 치른다. 새로 연 화면에서만
 * 재면 안 보인다. 선택자의 모양은 `Tests/SelectorCost` 가 막고, 여기서는 진짜로 잰다.
 *
 * 밀리초로 자르지 않는다. 같은 화면에서 일부러 전체를 다시 계산시킨 시간과 견준다. 기계가 느리면 둘 다 느려진다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const Page = () => {
	const [isUnder, setUnder] = useState(false);
	const [isOver, setOver] = useState(false);
	const [isPalette, setPalette] = useState(false);

	return (
		<>
			<Button label="창" onClick={() => setUnder(true)} />
			<Button label="명령" onClick={() => setPalette(true)} />
			<Dialog title="아래" isOpen={isUnder} onOpenChange={setUnder}>
				<Button label="묻기" onClick={() => setOver(true)} />
				<ConfirmDialog title="위" isOpen={isOver} onOpenChange={setOver} onConfirm={() => {}} />
			</Dialog>
			<CommandPalette isOpen={isPalette} onOpenChange={setPalette} shortcut={null}>
				<CommandItem id="x" onAction={() => {}}>
					명령 하나
				</CommandItem>
			</CommandPalette>
			<div data-testid="많은 요소" style={{ blockSize: 40, overflow: "auto" }}>
				{Array.from({ length: 4000 }, (_, i) => (
					<p key={i}>
						<span>{i}</span>
					</p>
				))}
			</div>
		</>
	);
};

type End = "append" | "prepend";

/** 앱의 `#root` 처럼 화면의 뿌리를 `body` 의 마지막(첫) 자식으로 둔다. 창은 그 뒤에 붙었다가 사라진다. */
const putRoot = (end: End) => {
	let root: Element = screen.getByTestId("많은 요소");
	while (root.parentElement && root.parentElement !== document.body) root = root.parentElement;
	document.body[end](root);
};

/** 붙이고 떼는 값을 전체를 다시 계산하는 값으로 나눈 것. 멈춤이 끼지 않은 가장 빠른 것끼리 견준다. */
const shareOfFullRecalc = (end: End) => {
	// 화면의 뿌리가 `body` 의 그쪽 끝이라야 붙일 때 자리가 바뀐다. 아니면 이 시험은 늘 통과한다.
	expect(end === "append" ? document.body.lastElementChild : document.body.firstElementChild).toContainElement(
		screen.getByTestId("많은 요소"),
	);
	const last = [...screen.getByTestId("많은 요소").querySelectorAll("span")].at(-1);
	if (!last) throw new Error("잴 요소가 없다");
	const force = () => getComputedStyle(last).color;
	const timed = (change: (step: number) => void) => {
		const start = performance.now();
		for (let step = 0; step < 6; step++) {
			change(step);
			force();
		}
		return performance.now() - start;
	};
	const box = document.createElement("div");
	force();
	// 붙이는 값을 먼저 다 잰다. WebKit 은 `body` 를 다시 계산하면 비싸던 상태가 풀려서, 번갈아 재면 결함이 가려진다.
	const appended = Array.from({ length: 7 }, () =>
		timed((step) => (step % 2 === 0 ? document.body[end](box) : box.remove())),
	);
	const whole = Array.from({ length: 7 }, () =>
		timed((step) => {
			document.body.style.color = step % 2 === 0 ? "rgb(1, 2, 3)" : "";
		}),
	);
	// 시계가 1ms 단위인 엔진이 있다. 견줄 값이 너무 작으면 재지 않은 것과 같다.
	expect(Math.min(...whole)).toBeGreaterThan(3);
	return Math.min(...appended) / Math.min(...whole);
};

/** 열린 창이 모두 사라질 때까지 Escape 를 누른다. */
const closeAll = async (press: () => Promise<void>) => {
	// 위의 창이 떠 있는 동안 아래 창은 낭독기에서 가려져 있다.
	const open = () => screen.queryAllByRole("dialog", { hidden: true });
	for (let left = open().length; left > 0; left--) {
		await press();
		await waitFor(() => expect(open().length).toBeLessThan(left));
	}
	expect(open()).toEqual([]);
};

const afterStackedDialogs = (end: End): Story => ({
	render: () => <Page />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		putRoot(end);
		await user.click(screen.getByRole("button", { name: "창" }));
		await user.click(await screen.findByRole("button", { name: "묻기" }));
		await waitFor(() => expect(screen.getByRole("heading", { name: "위" })).toBeVisible());
		await closeAll(() => user.keyboard("{Escape}"));
		expect(shareOfFullRecalc(end)).toBeLessThan(0.3);
	},
});

export const AfterStackedDialogs = afterStackedDialogs("append");

/** 낭독 상자처럼 `body` 의 맨 앞에 들어가는 것 */
export const AtTheFrontAfterStackedDialogs = afterStackedDialogs("prepend");

export const AfterTheCommandPalette: Story = {
	render: () => <Page />,
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		putRoot("append");
		await user.click(screen.getByRole("button", { name: "명령" }));
		await waitFor(() => expect(screen.getByText("명령 하나")).toBeVisible());
		await closeAll(() => user.keyboard("{Escape}"));
		expect(shareOfFullRecalc("append")).toBeLessThan(0.3);
	},
};
