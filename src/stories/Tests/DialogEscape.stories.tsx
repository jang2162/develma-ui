import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { ConfirmDialog } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { Dialog, type DialogProps } from "../../primitives/modal/Dialog.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "../../primitives/popover/Popover.tsx";

/**
 * 창 안에서 포커스를 쥔 것이 꺼지거나 사라지면 포커스가 잠깐 `body` 로 떨어진다. react-aria 는 다음 그림에서야 되돌리는데, 그
 * 사이에 누른 Escape 는 창 밖에서 난 키라 창에 닿지 않는다. 그때도 창이 닫혀야 한다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const onOpenChange = fn<(isOpen: boolean) => void>();

const Subject = ({ children, ...props }: Partial<DialogProps> & { children?: ReactNode }) => {
	const [isOpen, setOpen] = useState(true);
	return (
		<Dialog
			title="바깥 창"
			{...props}
			isOpen={isOpen}
			onOpenChange={(next) => {
				onOpenChange(next);
				setOpen(next);
			}}
		>
			<Button label="보내기" />
			{children}
		</Dialog>
	);
};

/** 포커스를 떨어뜨리고, 되돌아오기 전에 Escape 를 누른다. */
const escapeWithoutFocus = async (init: KeyboardEventInit = {}) => {
	await waitFor(() => expect(document.activeElement).not.toBe(document.body));
	onOpenChange.mockClear();
	(document.activeElement as HTMLElement).blur();
	expect(document.activeElement).toBe(document.body);
	const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init });
	document.body.dispatchEvent(event);
	return event;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

export const Closes: Story = {
	render: () => <Subject />,
	play: async () => {
		const event = await escapeWithoutFocus();
		expect(onOpenChange.mock.calls).toEqual([[false]]);
		// 앱이 창 밖에서 받는 Escape 가 같은 키로 한 번 더 일하지 않는다.
		expect(event.defaultPrevented).toBe(true);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/** 조합을 취소하는 Escape, 앱이 이미 쓴 Escape, 닫지 못하게 한 창은 그대로 둔다. */
export const StaysOpen: Story = {
	render: () => <Subject />,
	play: async () => {
		await escapeWithoutFocus({ isComposing: true });
		const claim = (event: KeyboardEvent) => event.preventDefault();
		document.addEventListener("keydown", claim, { capture: true, once: true });
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
	},
};

export const Refused: Story = {
	render: () => <Subject onRequestClose={() => false} />,
	play: async () => {
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

export const KeyboardDisabled: Story = {
	render: () => <Subject isKeyboardDismissDisabled />,
	play: async () => {
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

const onInnerChange = fn<(isOpen: boolean) => void>();

/** 겹친 창에서는 맨 위의 것만 닫힌다. */
export const OnlyTheTopOne: Story = {
	render: () => (
		<Subject>
			<Dialog title="안쪽 창" trigger={<Button label="하나 더" />} onOpenChange={onInnerChange}>
				<Button label="안쪽 단추" />
			</Dialog>
		</Subject>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "하나 더" }));
		await screen.findByRole("dialog", { name: "안쪽 창" });
		onInnerChange.mockClear();
		await escapeWithoutFocus();
		await settle();
		expect(onInnerChange.mock.calls).toEqual([[false]]);
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

/** 창 안에서 연 메뉴가 위에 있으면 그 Escape 는 메뉴의 것이다. */
export const MenuOnTop: Story = {
	render: () => (
		<Subject>
			<Menu trigger={<Button label="더 보기" />}>
				<MenuItem>지우기</MenuItem>
			</Menu>
		</Subject>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "더 보기" }));
		await screen.findByRole("menuitem", { name: "지우기" });
		await escapeWithoutFocus();
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	},
};

/**
 * 위 창이 사라지는 동안(약 0.15초) 포커스는 아직 그 안에 있다. 그때 누른 Escape 를 닫히는 창이 먹으면, 빠르게 두 번 눌러 창 둘을
 * 닫으려던 사람은 아래 창이 안 닫힌 것을 본다. 움직임을 길게 붙들어 두고 재서 기계의 빠르기와 무관하게 한다.
 */
const Asking = (props: Partial<DialogProps>) => (
	<Subject {...props}>
		<Ask />
	</Subject>
);

const onAsk = fn<(isOpen: boolean) => void>();

const Ask = ({ isInitiallyOpen = false }: { isInitiallyOpen?: boolean }) => {
	const [isOpen, setOpen] = useState(isInitiallyOpen);
	return (
		<>
			<Button label="묻기" onClick={() => setOpen(true)} />
			<ConfirmDialog
				title="정말 지울까요"
				confirmLabel="지우기"
				isOpen={isOpen}
				onOpenChange={(next) => {
					onAsk(next);
					setOpen(next);
				}}
				onConfirm={() => {}}
			/>
		</>
	);
};

const press = (init: KeyboardEventInit = {}) => {
	const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, ...init });
	(document.activeElement ?? document.body).dispatchEvent(event);
	return event;
};

const confirm = () => screen.queryByText("정말 지울까요")?.closest('[role="dialog"]') ?? null;

/** 묻는 창을 닫고, 사라지는 움직임을 붙들어 둔다. 돌려주는 것을 부르면 마저 끝난다. 멈춰 두면 react-aria 가 기다리지 않는다. */
const closeAsk = async (close: () => unknown) => {
	await userEvent.click(await screen.findByRole("button", { name: "묻기" }));
	await waitFor(() => expect(confirm()).toContainElement(document.activeElement as HTMLElement));
	await waitFor(() => expect(confirm()?.closest("[data-entering]")).toBeNull());
	onOpenChange.mockClear();
	onAsk.mockClear();
	const sheet = document.createElement("style");
	sheet.textContent = "[data-exiting] { animation-duration: 600s !important; }";
	document.head.append(sheet);
	await close();
	await waitFor(() => expect(confirm()?.closest("[data-exiting]")).toBeInstanceOf(HTMLElement));
	expect(confirm()).toContainElement(document.activeElement as HTMLElement);
	return () => {
		sheet.remove();
		for (const each of document.querySelectorAll("[data-exiting]"))
			for (const animation of each.getAnimations()) animation.finish();
	};
};

const byEscape = () => press();
const byConfirm = () => userEvent.click(screen.getByRole("button", { name: "지우기" }));

const expectLowerCloses = async (close: () => unknown) => {
	const resume = await closeAsk(close);
	try {
		const event = press();
		expect(onOpenChange.mock.calls).toEqual([[false]]);
		expect(onAsk.mock.calls).toEqual([[false]]);
		expect(event.defaultPrevented).toBe(true);
	} finally {
		resume();
	}
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
};

export const WhileTheTopOneLeaves: Story = {
	render: () => <Asking />,
	play: () => expectLowerCloses(byEscape),
};

export const WhileTheConfirmedOneLeaves: Story = {
	render: () => <Asking />,
	play: () => expectLowerCloses(byConfirm),
};

/** 창이 아니라 `Popover` 가 아래에 있어도 같다. */
export const PopoverBelow: Story = {
	render: () => (
		<Popover defaultOpen onOpenChange={onOpenChange}>
			<PopoverTrigger>
				<Button label="열기" />
			</PopoverTrigger>
			<PopoverContent aria-label="상자">
				<Ask />
			</PopoverContent>
		</Popover>
	),
	play: () => expectLowerCloses(byEscape),
};

/** 조합 중의 Escape, 앱이 이미 쓴 Escape, 누르고 있는 Escape 는 아래 창을 닫지 않는다. 닫지 못하게 한 창도 그대로다. */
export const LeavingKeepsTheLowerOne: Story = {
	render: () => <Asking />,
	play: async () => {
		const resume = await closeAsk(byEscape);
		try {
			press({ repeat: true });
			press({ isComposing: true });
			const claim = (event: KeyboardEvent) => event.preventDefault();
			window.addEventListener("keydown", claim, { capture: true, once: true });
			press();
			await settle();
			expect(onOpenChange).not.toHaveBeenCalled();
		} finally {
			resume();
		}
		await waitFor(() => expect(confirm()).toBeNull());
		expect(screen.getByRole("dialog", { name: "바깥 창" })).toBeInTheDocument();
	},
};

export const LeavingAboveADisabledOne: Story = {
	render: () => <Asking isKeyboardDismissDisabled />,
	play: async () => {
		const resume = await closeAsk(byEscape);
		try {
			press();
			await settle();
			expect(onOpenChange).not.toHaveBeenCalled();
		} finally {
			resume();
		}
	},
};

/** 셋이 겹쳤으면 바로 아래 것 하나만 닫힌다. */
export const LeavingClosesOnlyTheNextOne: Story = {
	render: () => (
		<Subject>
			<Dialog title="가운데 창" trigger={<Button label="하나 더" />} onOpenChange={onInnerChange}>
				<Ask />
			</Dialog>
		</Subject>
	),
	play: async () => {
		await userEvent.click(await screen.findByRole("button", { name: "하나 더" }));
		const resume = await closeAsk(byEscape);
		onInnerChange.mockClear();
		try {
			press();
			expect(onInnerChange.mock.calls).toEqual([[false]]);
			expect(onOpenChange).not.toHaveBeenCalled();
		} finally {
			resume();
		}
	},
};

/** 누르고 있는 Escape 하나는 창 하나만 닫는다. 위 창이 사라지고 포커스가 돌아온 뒤에 이어지는 키도 마찬가지다. */
export const HeldEscapeClosesOne: Story = {
	render: () => <Asking />,
	play: async () => {
		const resume = await closeAsk(byEscape);
		resume();
		await waitFor(() => expect(confirm()).toBeNull());
		const outer = screen.getByRole("dialog", { name: "바깥 창" });
		await waitFor(() => expect(outer).toContainElement(document.activeElement as HTMLElement));
		press({ repeat: true });
		(document.activeElement as HTMLElement).blur();
		press({ repeat: true });
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
		await waitFor(() => expect(outer).toContainElement(document.activeElement as HTMLElement));
		press();
		await waitFor(() => expect(onOpenChange.mock.calls).toEqual([[false]]));
	},
};
