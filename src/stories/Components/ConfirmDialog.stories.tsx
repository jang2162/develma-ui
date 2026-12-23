import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { ConfirmDialog, type ConfirmDialogProps } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { useConfirm } from "../../components/confirm-dialog/useConfirm.tsx";
import { Field } from "../../form/Field.tsx";
import { Button } from "../../primitives/Button.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { UIScope } from "../../UIScope.tsx";
import { engine } from "../test-utils/engine.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const meta: Meta<typeof ConfirmDialog> = {
	component: ConfirmDialog,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["title", "description", "tone", "confirmLabel", "cancelLabel", "isConfirmDisabled"] },
	},
	argTypes: {
		title: { control: "text" },
		description: { control: "text" },
		tone: { control: "select", options: ["default", "danger"] },
		confirmLabel: { control: "text" },
		cancelLabel: { control: "text" },
		isConfirmDisabled: { control: "boolean" },
	},
};
export default meta;
type Story = StoryObj<typeof ConfirmDialog>;

const Demo = (props: Omit<ConfirmDialogProps, "isOpen" | "onOpenChange">) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Button label="열기" color="neutral" onClick={() => setOpen(true)} />
			<ConfirmDialog {...props} isOpen={isOpen} onOpenChange={setOpen} />
		</>
	);
};

const open = () => userEvent.click(screen.getByRole("button", { name: "열기" }));
const button = (name: string) => screen.getByRole("button", { name });
const isClosed = () => waitFor(() => expect(document.querySelector('[role$="dialog"]')).toBeNull());

/** 끝낼 때를 시험이 정하는 일. */
const deferred = () => {
	let resolve!: () => void;
	let reject!: (error: unknown) => void;
	const promise = new Promise<void>((done, fail) => {
		resolve = done;
		reject = fail;
	});
	return { promise, resolve, reject };
};

export const Playground: Story = {
	args: {
		title: "프로젝트를 삭제할까요?",
		description: "안에 든 파일까지 지워지고 되돌릴 수 없습니다.",
		tone: "danger",
		confirmLabel: "삭제",
	},
	render: (args) => <Demo {...args} />,
	play: async () => {
		await open();
		const dialog = await screen.findByRole("alertdialog", { name: "프로젝트를 삭제할까요?" });
		await expect(dialog).toHaveAccessibleDescription("안에 든 파일까지 지워지고 되돌릴 수 없습니다.");
		await waitFor(() => expect(button("취소")).toHaveFocus());
		await expect(getComputedStyle(button("삭제")).backgroundColor).toBe(uiColor("danger-fill"));

		// 바깥을 눌러도 안 닫힌다. Enter 는 포커스가 있는 취소를 누른다.
		await userEvent.click(document.body);
		await expect(dialog).toBeInTheDocument();
		await waitFor(() => expect(button("취소")).toHaveFocus());
		await userEvent.keyboard("{Enter}");
		await isClosed();
		await waitFor(() => expect(button("열기")).toHaveFocus());
	},
};

/** 되돌릴 수 있는 일은 빨강이 아니고 역할도 보통 창이다. */
export const DefaultTone: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Demo title="보낼까요?" confirmLabel="보내기" />,
	play: async () => {
		await open();
		await screen.findByRole("dialog", { name: "보낼까요?" });
		await expect(screen.queryByRole("alertdialog")).toBeNull();
		await expect(getComputedStyle(button("보내기")).backgroundColor).toBe(uiColor("accent"));
		await userEvent.keyboard("{Escape}");
		await isClosed();
	},
};

const work = fn<() => Promise<void>>();

/** 도는 동안 어떤 길로도 안 닫히고 한 번만 부른다. 실패하면 남아서 까닭을 보인다. */
export const PendingAndFailure: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Demo title="삭제할까요?" tone="danger" confirmLabel="삭제" onConfirm={work} />,
	play: async () => {
		const first = deferred();
		work.mockReset().mockReturnValueOnce(first.promise).mockResolvedValue();
		await open();
		const dialog = await screen.findByRole("alertdialog");

		const confirm = button("삭제");
		confirm.click();
		confirm.click();
		await waitFor(() => expect(confirm).toHaveAttribute("aria-busy", "true"));
		await userEvent.keyboard("{Escape}");
		await userEvent.click(button("취소"));
		await expect(dialog).toBeInTheDocument();
		await expect(work).toHaveBeenCalledTimes(1);
		await expect(dialog.contains(document.activeElement)).toBe(true);

		first.reject(new Error("다른 사람이 쓰고 있습니다."));
		await expect(await screen.findByRole("alert")).toHaveTextContent("다른 사람이 쓰고 있습니다.");
		await expect(confirm).not.toHaveAttribute("aria-busy");

		await userEvent.click(confirm);
		await isClosed();
		await expect(work).toHaveBeenCalledTimes(2);

		// 다시 열면 앞의 오류가 남아 있지 않다.
		await open();
		await screen.findByRole("alertdialog");
		await expect(screen.queryByRole("alert")).toBeNull();
		await userEvent.keyboard("{Escape}");
		await isClosed();
	},
};

const TypeNameDemo = () => {
	const [name, setName] = useState("");
	return (
		<Demo title="저장소를 삭제할까요?" tone="danger" confirmLabel="삭제" isConfirmDisabled={name !== "ui"}>
			<Field label="확인을 위해 ui 를 적어 주세요">
				<TextInput value={name} onChange={(event) => setName(event.target.value)} />
			</Field>
		</Demo>
	);
};

/** 입력이 있으면 첫 포커스가 그 입력이고, 맞게 적어야 눌린다. */
export const TypeTheName: Story = {
	parameters: { controls: { disable: true } },
	render: () => <TypeNameDemo />,
	play: async () => {
		await open();
		await screen.findByRole("alertdialog");
		await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
		await expect(button("삭제")).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("ui");
		await expect(button("삭제")).not.toHaveAttribute("aria-disabled");
		// `uiColor` 는 요소를 붙였다 뗀다. `waitFor` 안에서 부르면 그 변화가 `waitFor` 를 끝없이 다시 부른다.
		const danger = uiColor("danger-fill");
		await waitFor(() => expect(getComputedStyle(button("삭제")).backgroundColor).toBe(danger));
		await userEvent.click(button("삭제"));
		await isClosed();
	},
};

const outerSubmit = fn();
const innerSubmit = fn();

/** 앱의 폼 안에 둔 창이고, 창 안에는 종류를 안 적은 단추가 있다. */
const EnterDemo = () => {
	const [name, setName] = useState("");
	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				outerSubmit();
			}}
		>
			<Demo
				title="저장소를 삭제할까요?"
				tone="danger"
				confirmLabel="삭제"
				isConfirmDisabled={name !== "ui"}
				onConfirm={work}
			>
				<Field label="이름">
					<TextInput value={name} onChange={(event) => setName(event.target.value)} />
				</Field>
				<button>자세히</button>
			</Demo>
		</form>
	);
};

/** 입력에서 Enter 를 누르면 확인이다. 막혀 있거나 도는 중이면 부르지 않고, 다른 단추와 바깥 폼은 확인과 섞이지 않는다. */
export const EnterConfirms: Story = {
	parameters: { controls: { disable: true } },
	render: () => <EnterDemo />,
	play: async () => {
		// 폼으로 만들면 Enter 를 브라우저가 처리하고, 합성 이벤트로는 일어나지 않는다. 진짜 키로 재야 방법과 무관하게 지킨다.
		const user = await trustedUserEvent();
		if (user === null) return;
		const first = deferred();
		work.mockReset().mockReturnValueOnce(first.promise);
		outerSubmit.mockReset();

		await open();
		await screen.findByRole("alertdialog");
		const input = screen.getByRole("textbox", { name: "이름" });
		await waitFor(() => expect(input).toHaveFocus());
		await user.keyboard("u{Enter}");
		await expect(work, "막힌 확인이 Enter 로 눌렸다").not.toHaveBeenCalled();

		await user.keyboard("i");
		await user.click(button("자세히"));
		await expect(work, "안의 다른 단추가 확인을 불렀다").not.toHaveBeenCalled();

		await user.click(input);
		await user.keyboard("{Enter}{Enter}");
		await expect(work, "Enter 가 확인하지 않았거나 두 번 불렀다").toHaveBeenCalledTimes(1);
		await expect(button("삭제")).toHaveAttribute("aria-busy", "true");
		first.resolve();
		await isClosed();
		await expect(outerSubmit, "창 밖의 폼까지 제출됐다").not.toHaveBeenCalled();
	},
};

const amounts = fn<(amount: number) => void>();

const AmountDemo = () => {
	const [amount, setAmount] = useState(1);
	return (
		<Demo title="몇 개를 지울까요?" onConfirm={() => amounts(amount)}>
			<NumberInput aria-label="개수" value={amount} onChange={setAmount} />
		</Demo>
	);
};

/** 숫자 입력은 Enter 에서 값을 굳힌다. 확인은 굳힌 뒤의 값으로 부른다. */
export const EnterUsesCommittedValue: Story = {
	parameters: { controls: { disable: true } },
	render: () => <AmountDemo />,
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		amounts.mockReset();
		await open();
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "개수" });
		await waitFor(() => expect(input).toHaveFocus());
		input.select();
		await user.keyboard("25{Enter}");
		await expect(amounts.mock.calls).toEqual([[25]]);
		await isClosed();
	},
};

/** 창 안에 앱의 폼이 따로 있으면 그 폼의 Enter 는 그 폼의 것이다. */
export const OwnFormStaysOwn: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Demo title="적용할까요?" onConfirm={work}>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					innerSubmit();
				}}
			>
				<TextInput aria-label="찾기" />
			</form>
		</Demo>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		work.mockReset();
		innerSubmit.mockReset();
		await open();
		await waitFor(() => expect(screen.getByRole("textbox", { name: "찾기" })).toHaveFocus());
		await user.keyboard("{Enter}");
		await expect(innerSubmit).toHaveBeenCalledTimes(1);
		await expect(work).not.toHaveBeenCalled();
		await userEvent.click(button("취소"));
		await isClosed();
	},
};

/** 한글을 조합하는 중의 Enter 는 글자를 확정할 뿐이다. 진짜 조합은 CDP 로만 흉내 낼 수 있다. */
export const ComposingEnterIsNotConfirm: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Demo title="이름을 바꿀까요?" onConfirm={work}>
			<TextInput aria-label="새 이름" />
		</Demo>
	),
	play: async () => {
		const [commands, user] = [await browserCommands(), await trustedUserEvent()];
		if (commands === null || user === null || engine() !== "chromium") return;
		work.mockReset().mockResolvedValue();
		await open();
		const input = screen.getByRole<HTMLInputElement>("textbox", { name: "새 이름" });
		await waitFor(() => expect(input).toHaveFocus());
		await commands.composeAndPressEnter("한");
		await expect(input).toHaveValue("한");
		await expect(work, "조합 중의 Enter 가 확인했다").not.toHaveBeenCalled();
		await user.keyboard("{Enter}");
		await expect(work).toHaveBeenCalledTimes(1);
		await isClosed();
	},
};

const closed = fn<(isOpen: boolean) => void>();

/** 확인이 끝나기 전에 앱이 창째로 치웠다. */
const RemovedDemo = () => {
	const [isShown, setShown] = useState(false);
	return (
		<>
			<Button label="열기" color="neutral" onClick={() => setShown(true)} />
			{isShown && <ConfirmDialog isOpen onOpenChange={closed} title="나갈까요?" onConfirm={work} />}
			<button type="button" data-testid="remove" onClick={() => setShown(false)} />
		</>
	);
};

/** 창이 사라진 뒤에 끝난 일은 닫으라고 부르지 않는다. 그사이 연 다른 창이 닫힌다. */
export const RemovedWhileRunning: Story = {
	parameters: { controls: { disable: true } },
	render: () => <RemovedDemo />,
	play: async () => {
		const first = deferred();
		work.mockReset().mockReturnValue(first.promise);
		closed.mockReset();
		await open();
		await userEvent.click(await screen.findByRole("button", { name: "확인" }));
		screen.getByTestId("remove").click();
		await isClosed();
		first.resolve();
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expect(closed).not.toHaveBeenCalled();
	},
};

const answers = fn<(answer: boolean) => void>();

const Asker = ({ label, title }: { label: string; title: string }) => {
	const confirm = useConfirm();
	return (
		<Button label={label} color="neutral" onClick={() => void confirm({ title, onConfirm: work }).then(answers)} />
	);
};

/** `useConfirm()` 은 답을 돌려주고, 부른 자리의 `UIScope` 를 따르고, 겹치면 차례로 묻는다. */
export const WithHook: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<UIProvider>
			<Asker label="바깥" title="바깥에서" />
			<UIScope density="compact" lock>
				<Asker label="촘촘" title="촘촘한 곳에서" />
			</UIScope>
		</UIProvider>
	),
	play: async () => {
		answers.mockReset();
		work.mockReset().mockResolvedValue();
		const height = (element: Element) => getComputedStyle(element).getPropertyValue("--ui-h").trim();

		const [outside, inside] = [button("바깥"), button("촘촘")];
		outside.click();
		inside.click();
		await expect(height(await screen.findByRole("dialog", { name: "바깥에서" }))).toBe("36px");
		await userEvent.click(button("취소"));

		await expect(height(await screen.findByRole("dialog", { name: "촘촘한 곳에서" }))).toBe("28px");
		await userEvent.click(button("확인"));
		await isClosed();
		await expect(answers.mock.calls).toEqual([[false], [true]]);
		await expect(work).toHaveBeenCalledTimes(1);
	},
};

const reopened = fn<(isOpen: boolean) => void>();

/** 앞 창의 일이 도는 동안 다른 항목으로 다시 열었다. */
const ReopenDemo = () => {
	const [item, setItem] = useState<{ name: string; work: () => Promise<void> } | null>(null);
	const [isOpen, setOpen] = useState(false);
	const show = (name: string) => {
		setItem({ name, work });
		setOpen(true);
	};
	return (
		<>
			<Button label="하나" color="neutral" onClick={() => show("하나")} />
			<button type="button" data-testid="swap" onClick={() => setOpen(false)} />
			<button type="button" data-testid="next" onClick={() => show("둘")} />
			<ConfirmDialog
				isOpen={isOpen}
				onOpenChange={(next) => {
					reopened(next);
					setOpen(next);
				}}
				title={`${item?.name} 삭제`}
				confirmLabel="삭제"
				onConfirm={item?.work}
			/>
		</>
	);
};

export const LateResultIsIgnored: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ReopenDemo />,
	play: async () => {
		for (const fails of [false, true]) {
			const first = deferred();
			work.mockReset().mockReturnValue(first.promise);
			reopened.mockReset();
			await userEvent.click(button("하나"));
			await screen.findByRole("dialog", { name: "하나 삭제" });
			button("삭제").click();
			await waitFor(() => expect(button("삭제")).toHaveAttribute("aria-busy", "true"));

			screen.getByTestId("swap").click();
			await isClosed();
			screen.getByTestId("next").click();
			await screen.findByRole("dialog", { name: "둘 삭제" });
			await expect(button("삭제")).not.toHaveAttribute("aria-busy");
			if (fails) first.reject(new Error("앞의 오류"));
			else first.resolve();
			await new Promise((resolve) => setTimeout(resolve, 100));
			await expect(screen.getByRole("dialog", { name: "둘 삭제" })).toBeInTheDocument();
			await expect(screen.queryByRole("alert")).toBeNull();
			await expect(reopened).not.toHaveBeenCalled();
			await userEvent.click(button("취소"));
			await isClosed();
		}
	},
};

const ChainDemo = () => {
	const confirm = useConfirm();
	const chain = async () => {
		if (await confirm({ title: "첫째" })) await confirm({ title: "둘째" });
	};
	return (
		<>
			<Button label="이어서" color="neutral" onClick={() => void chain()} />
			<Button
				label="겹쳐서"
				color="neutral"
				onClick={() => {
					void confirm({ title: "첫째" });
					void confirm({ title: "둘째" });
				}}
			/>
		</>
	);
};

/** 여러 번 물어도 마지막에 처음 연 단추로 포커스가 돌아온다. */
export const FocusReturnsAfterChain: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<UIProvider>
			<ChainDemo />
		</UIProvider>
	),
	play: async () => {
		for (const name of ["이어서", "겹쳐서"]) {
			const opener = button(name);
			opener.focus();
			await userEvent.keyboard("{Enter}");
			for (const title of ["첫째", "둘째"]) {
				await screen.findByRole("dialog", { name: title });
				await waitFor(() => expect(button("취소")).toHaveFocus());
				button("확인").focus();
				await userEvent.keyboard("{Enter}");
			}
			await isClosed();
			await waitFor(() => expect(opener).toHaveFocus());
			await new Promise((resolve) => setTimeout(resolve, 600));
		}
	},
};
