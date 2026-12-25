import type { Meta, StoryObj } from "@storybook/react-vite";
import { Suspense, use, useRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { ConfirmDialog, type ConfirmDialogProps } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { useConfirm } from "../../components/confirm-dialog/useConfirm.tsx";
import { Field } from "../../form/Field.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Combobox, ComboboxItem } from "../../primitives/combobox/Combobox.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Select, SelectItem } from "../../primitives/select/Select.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { UIScope } from "../../UIScope.tsx";
import { engine } from "../test-utils/engine.ts";
import { eventually } from "../test-utils/eventually.ts";
import { settleMotion } from "../test-utils/motion.ts";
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
const isClosed = () => eventually(() => expect(document.querySelector('[role$="dialog"]')).toBeNull());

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
			<Field label="확인을 위해 ui를 입력하세요">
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
				confirmsOnEnter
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

/**
 * 되돌릴 수 없는 일은 글 입력의 Enter 로 확인하지 않는다. 이름을 다 치고 습관으로 누른 Enter 가 바로 지웠다. 확인 단추에서 누른
 * Enter 와 Space 는 듣는다. 보통 창도 `confirmsOnEnter={false}` 로 끌 수 있다.
 */
export const DangerNeedsTheButton: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Demo title="삭제할까요?" tone="danger" confirmLabel="삭제" onConfirm={work}>
				<TextInput aria-label="이름" />
			</Demo>
			<Demo title="바꿀까요?" confirmsOnEnter={false} confirmLabel="바꾸기" onConfirm={work}>
				<TextInput aria-label="이름" />
			</Demo>
		</>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		const openers = screen.getAllByRole("button", { name: "열기" });
		for (const [index, label] of ["삭제", "바꾸기"].entries()) {
			for (const key of ["{Enter}", " "]) {
				work.mockReset().mockResolvedValue();
				await userEvent.click(openers[index]!);
				const input = await screen.findByRole("textbox", { name: "이름" });
				await waitFor(() => expect(input).toHaveFocus());
				await user.keyboard("ui{Enter}{Enter}");
				await new Promise((resolve) => setTimeout(resolve, 100));
				await expect(work, `${label}: 글 입력의 Enter 가 확인했다`).not.toHaveBeenCalled();
				await expect(input, `${label}: Enter 가 포커스를 옮겼다`).toHaveFocus();

				button(label).focus();
				await user.keyboard(key);
				await eventually(() => expect(work, `${label}: 단추에서 누른 ${key}`).toHaveBeenCalledTimes(1));
				await isClosed();
			}
		}
	},
};

const amounts = fn<(amount: number) => void>();

const AmountDemo = () => {
	const [amount, setAmount] = useState(1);
	return (
		<Demo title="몇 개를 삭제할까요?" onConfirm={() => amounts(amount)}>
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

const inner = fn();

/** 확인 창 안에 다른 창과 여러 입력이 있다. */
const NestedDemo = () => {
	const [isInnerOpen, setInnerOpen] = useState(false);
	return (
		<Demo title="바깥" tone="danger" confirmsOnEnter onConfirm={work}>
			<TextInput aria-label="바깥 이름" />
			<SearchInput aria-label="찾기" />
			<Checkbox>동의</Checkbox>
			<Combobox aria-label="고르기">
				<ComboboxItem id="a">하나</ComboboxItem>
			</Combobox>
			<Button label="안쪽 창" onClick={() => setInnerOpen(true)} />
			<ConfirmDialog isOpen={isInnerOpen} onOpenChange={setInnerOpen} title="안쪽" onConfirm={inner}>
				<TextInput aria-label="안쪽 이름" />
			</ConfirmDialog>
		</Demo>
	);
};

/** Enter 는 그 창의 글 입력에서만 확인이다. 안에서 연 창, 찾기, 고르기, 체크박스의 Enter 는 바깥을 확인하지 않는다. */
export const EnterStaysInItsDialog: Story = {
	parameters: { controls: { disable: true } },
	render: () => <NestedDemo />,
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		work.mockReset();
		inner.mockReset();
		await open();
		await screen.findByRole("alertdialog");

		for (const element of [
			screen.getByRole("searchbox", { name: "찾기" }),
			screen.getByRole("checkbox", { name: "동의" }),
			screen.getByRole("combobox", { name: "고르기" }),
		]) {
			element.focus();
			if (element.getAttribute("role") === "combobox") await user.keyboard("없는말");
			await user.keyboard("{Enter}");
			await expect(work, element.outerHTML.slice(0, 80)).not.toHaveBeenCalled();
		}
		await userEvent.click(button("안쪽 창"));
		const name = await screen.findByRole("textbox", { name: "안쪽 이름" });
		await waitFor(() => expect(name).toHaveFocus());
		await user.keyboard("{Enter}");
		await waitFor(() => expect(inner).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByRole("dialog", { name: "안쪽" })).toBeNull());
		await expect(work, "안쪽 창의 Enter 가 바깥까지 확인했다").not.toHaveBeenCalled();
		await userEvent.click(button("취소"));
		await isClosed();
	},
};

/** 닫히는 움직임이 도는 동안의 Enter 와 누르기는 받지 않는다. 취소한 뒤에 지워지거나 두 번 지워진다. */
export const ClosingIgnoresConfirm: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Demo title="삭제할까요?" onConfirm={work}>
			<TextInput aria-label="이름" />
		</Demo>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (user === null) return;
		work.mockReset();
		const input = () => screen.getByRole("textbox", { name: "이름" });
		/** 닫히기 시작했고 아직 화면에 있다. */
		const isClosing = async (element: Element) => {
			await waitFor(() => expect(element.closest("[data-exiting]")).not.toBeNull());
		};

		await open();
		await waitFor(() => expect(input()).toHaveFocus());
		const [first, confirm] = [input(), button("확인")];
		await userEvent.keyboard("{Escape}");
		await isClosing(first);
		first.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));
		confirm.click();
		await isClosed();
		await expect(work, "취소한 창이 확인됐다").not.toHaveBeenCalled();

		await open();
		await waitFor(() => expect(input()).toHaveFocus());
		const second = input();
		await user.keyboard("{Enter}");
		await isClosing(second);
		second.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));
		await isClosed();
		await expect(work).toHaveBeenCalledTimes(1);
	},
};

const Reader = ({ data }: { data: Promise<void> }) => {
	use(data);
	return <p>다 읽었다</p>;
};

/** 확인이 같은 경계 안의 목록을 다시 읽게 해, 도는 동안 화면이 잠깐 가려진다. */
const SuspendScreen = () => {
	const [data, setData] = useState<Promise<void> | null>(null);
	const reload = async () => {
		setData(new Promise((resolve) => setTimeout(resolve, 300)));
		await new Promise((resolve) => setTimeout(resolve, 100));
	};
	return (
		<Suspense fallback={<p>읽는 중</p>}>
			{data === null ? null : <Reader data={data} />}
			<Demo title="다시 읽을까요?" onConfirm={reload} />
		</Suspense>
	);
};

/** 앞 창의 결과를 거르는 것이, 확인이 다시 읽게 한 화면에 잠깐 가려진 같은 창까지 거르면 안 된다. */
export const SurvivesSuspense: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SuspendScreen />,
	play: async () => {
		await open();
		await userEvent.click(await screen.findByRole("button", { name: "확인" }));
		await screen.findByText("읽는 중");
		await waitFor(() => expect(screen.queryByText("읽는 중")).toBeNull());
		await isClosed();
	},
};

const ListInDialog = () => {
	const title = useRef<HTMLHeadingElement>(null);
	const [hasItem, setHasItem] = useState(true);
	const [isAsking, setAsking] = useState(false);
	return (
		<Dialog title="기기" trigger={<Button label="기기 보기" />}>
			<h3 ref={title} tabIndex={-1}>
				내 기기
			</h3>
			{hasItem && <Button label="기기 삭제" onClick={() => setAsking(true)} />}
			<ConfirmDialog
				isOpen={isAsking}
				onOpenChange={setAsking}
				title="삭제할까요?"
				fallbackFocusRef={title}
				onConfirm={() => setHasItem(false)}
			/>
		</Dialog>
	);
};

/** 창 안의 목록에서 지우면 그 창 안의 `fallbackFocusRef` 로 간다. 바깥 창을 연 단추는 있어도 가려져 있어 포커스를 주지 않는다. */
export const FallbackInsideDialog: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ListInDialog />,
	play: async () => {
		await userEvent.click(button("기기 보기"));
		await userEvent.click(await screen.findByRole("button", { name: "기기 삭제" }));
		await userEvent.click(await screen.findByRole("button", { name: "확인" }));
		await waitFor(() => expect(screen.queryByRole("dialog", { name: "삭제할까요?" })).toBeNull());
		await waitFor(() => expect(screen.getByRole("heading", { name: "내 기기" })).toHaveFocus());
		await userEvent.keyboard("{Escape}");
		await isClosed();
		await waitFor(() => expect(button("기기 보기")).toHaveFocus());
	},
};

/** 고르기 안의 숨은 `<select>` 는 첫 입력이 아니다. */
export const HiddenInputIsSkipped: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Demo title="옮길까요?">
			<Select aria-label="폴더">
				<SelectItem id="a">하나</SelectItem>
			</Select>
		</Demo>
	),
	play: async () => {
		await open();
		await screen.findByRole("dialog");
		await waitFor(() => expect(button("취소")).toHaveFocus());
		await userEvent.keyboard("{Escape}");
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
				await eventually(() => expect(button("취소")).toHaveFocus());
				button("확인").focus();
				await userEvent.keyboard("{Enter}");
			}
			await isClosed();
			await eventually(() => expect(opener).toHaveFocus());
			await new Promise((resolve) => setTimeout(resolve, 600));
		}
	},
};

/** 묻는 단추를 확인 단추가 설 자리에 둔다. */
const Overlapping = ({ onConfirm }: { onConfirm: () => void }) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<button type="button" data-ask="" style={{ position: "fixed", left: 0, top: 0 }} onClick={() => setOpen(true)}>
				지우기
			</button>
			<ConfirmDialog
				isOpen={isOpen}
				onOpenChange={setOpen}
				tone="danger"
				title="삭제할까요?"
				confirmLabel="삭제"
				onConfirm={onConfirm}
			/>
		</>
	);
};

/** 묻는 단추를 두 번 빠르게 눌러도 둘째 누름이 막 뜬 창의 단추에 답하지 않는다. */
export const DoublePressOnlyAsks: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <Overlapping onConfirm={() => void onConfirm?.()} />,
	play: async ({ args, canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const ask = canvasElement.querySelector<HTMLElement>("[data-ask]")!;
		for (const label of ["삭제", "취소"]) {
			Object.assign(ask.style, { left: "0px", top: "0px", width: "60px", height: "30px" });
			await user.click(ask);
			const answer = await screen.findByRole("button", { name: label });
			await settleMotion();
			const box = answer.getBoundingClientRect();
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());

			Object.assign(ask.style, {
				left: `${box.left}px`,
				top: `${box.top}px`,
				width: `${box.width}px`,
				height: `${box.height}px`,
			});
			await user.dblClick(ask);
			await screen.findByRole("alertdialog");
			await new Promise((resolve) => setTimeout(resolve, 600));
			await expect(args.onConfirm).not.toHaveBeenCalled();
			await waitFor(() => expect(screen.getByRole("alertdialog")).toBeVisible());
			if (label === "취소") await user.click(screen.getByRole("button", { name: "삭제" }));
			else await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
		}
		await expect(args.onConfirm).toHaveBeenCalledTimes(1);
	},
};

const MountedOnAsk = ({ onConfirm }: { onConfirm: () => void }) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<button type="button" data-ask="" style={{ position: "fixed", left: 0, top: 0 }} onClick={() => setOpen(true)}>
				지우기
			</button>
			{isOpen ? (
				<ConfirmDialog isOpen onOpenChange={setOpen} title="삭제할까요?" confirmLabel="삭제" onConfirm={onConfirm} />
			) : null}
		</>
	);
};

/**
 * 몇 번을 두드려도 마찬가지다. 셋째 누름의 바로 앞은 창이 열린 뒤의 것이라, 둘만 견주면 새로 누른 것으로 보인다. 창을 그때 처음
 * 붙이는 앱도 같다. 그 창은 저를 연 누름을 못 보았다.
 */
const manyPressesOnlyAsk = (Subject: typeof MountedOnAsk): Story => ({
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <Subject onConfirm={() => void onConfirm?.()} />,
	play: async ({ args, canvasElement }) => {
		const user = await trustedUserEvent();
		const commands = await browserCommands();
		if (!user || !commands) return;
		const ask = canvasElement.querySelector<HTMLElement>("[data-ask]")!;
		await user.click(ask);
		const box = (await screen.findByRole("button", { name: "삭제" })).getBoundingClientRect();
		await settleMotion();
		await user.keyboard("{Escape}");
		await isClosed();
		Object.assign(ask.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: "30px" });
		await new Promise((resolve) => setTimeout(resolve, 600));

		// 휴대폰은 이어 두드려도 `detail` 이 늘 1 이다.
		const asOne = (event: MouseEvent) => Object.defineProperty(event, "detail", { value: 1 });
		window.addEventListener("click", asOne, true);
		try {
			await user.hover(ask);
			for (let left = 6; left > 0; left--) {
				await commands.setRealPointerDown(true);
				await commands.setRealPointerDown(false);
				await new Promise((resolve) => setTimeout(resolve, 120));
			}
			await expect(args.onConfirm).not.toHaveBeenCalled();
			await expect(screen.getByText("삭제할까요?")).toBeVisible();
			// 쉬었다 누른 것은 듣는다.
			await new Promise((resolve) => setTimeout(resolve, 600));
			await user.click(screen.getByRole("button", { name: "삭제" }));
			await eventually(() => expect(args.onConfirm).toHaveBeenCalledTimes(1));
		} finally {
			window.removeEventListener("click", asOne, true);
		}
	},
});

export const ManyPressesOnlyAsk = manyPressesOnlyAsk(Overlapping);
export const ManyPressesOnlyAskWhenMounted = manyPressesOnlyAsk(MountedOnAsk);

/** 뗀 바로 뒤에 화면을 멈춘다. */
const freeze = () =>
	setTimeout(() => {
		const until = performance.now() + 400;
		while (performance.now() < until);
	});

/**
 * 둘째 누름의 `click` 이 부품에 닿지 않아도 마찬가지다. react-aria 는 뗀 뒤 80ms 안에 `click` 을 못 보면 스스로 `click()` 을 부르고,
 * 그것은 `detail` 이 0 이라 키보드로 누른 것처럼 보인다. 휴대폰은 두 번 두드려도 `detail` 이 1 이거나 둘째 `click` 이 아예 없다.
 */
export const LateClickIsNotAnswer: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <Overlapping onConfirm={() => void onConfirm?.()} />,
	play: async ({ args, canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const ask = canvasElement.querySelector<HTMLElement>("[data-ask]")!;
		await user.click(ask);
		const answer = await screen.findByRole("button", { name: "삭제" });
		await settleMotion();
		const box = answer.getBoundingClientRect();
		await user.keyboard("{Escape}");
		await isClosed();
		Object.assign(ask.style, {
			left: `${box.left}px`,
			top: `${box.top}px`,
			width: `${box.width}px`,
			height: `${box.height}px`,
		});

		let swallowed = 0;
		const swallow = (event: MouseEvent) => {
			if (event.detail < 2) return;
			swallowed += 1;
			event.stopImmediatePropagation();
			event.preventDefault();
		};
		window.addEventListener("click", swallow, true);
		// 느린 기계에서는 react-aria 의 80ms 가 훨씬 늦게 돈다.
		window.addEventListener("pointerup", freeze, true);
		try {
			await user.dblClick(ask);
			await screen.findByRole("alertdialog");
			await new Promise((resolve) => setTimeout(resolve, 600));
		} finally {
			window.removeEventListener("click", swallow, true);
			window.removeEventListener("pointerup", freeze, true);
		}
		await expect(swallowed).toBe(1);
		await expect(args.onConfirm).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getByRole("alertdialog")).toBeVisible());

		// 버린 뒤의 진짜 누름은 듣는다.
		await user.click(screen.getByRole("button", { name: "삭제" }));
		await eventually(() => expect(args.onConfirm).toHaveBeenCalledTimes(1));
	},
};

const OpensOnEnter = ({ onConfirm, hasInput = true }: { onConfirm: () => unknown; hasInput?: boolean }) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<input aria-label="명령" onKeyDown={(event) => event.key === "Enter" && setOpen(true)} />
			<ConfirmDialog title="바꿀까요?" isOpen={isOpen} onOpenChange={setOpen} onConfirm={onConfirm}>
				{hasInput ? <TextInput aria-label="이름" defaultValue="가" /> : "글 입력이 없다."}
			</ConfirmDialog>
		</>
	);
};

/** 창을 연 Enter 가 새 창을 확인하지 않는다. 누르고 있어도 마찬가지고, 새로 누른 Enter 는 듣는다. */
export const OpeningEnterIsNotConfirm: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <OpensOnEnter onConfirm={() => void onConfirm?.()} />,
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("textbox", { name: "명령" }));
		await user.keyboard("{Enter>3}");
		const name = await screen.findByRole("textbox", { name: "이름" });
		await waitFor(() => expect(name).toHaveFocus());
		await new Promise((resolve) => setTimeout(resolve, 300));
		await user.keyboard("{/Enter}");
		await expect(args.onConfirm).not.toHaveBeenCalled();
		await user.keyboard("{Enter}");
		await eventually(() => expect(args.onConfirm).toHaveBeenCalledTimes(1));
	},
};

/** 보조기술은 `click` 만 보낸다. 두 번 눌러 연 창이라도 누름이 끝난 지 오래면 그 `click` 을 듣는다. */
export const ClickAloneIsHeard: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <Overlapping onConfirm={() => void onConfirm?.()} />,
	play: async ({ args, canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.dblClick(canvasElement.querySelector<HTMLElement>("[data-ask]")!);
		const answer = await screen.findByRole("button", { name: "삭제" });
		await new Promise((resolve) => setTimeout(resolve, 1200));
		await expect(args.onConfirm).not.toHaveBeenCalled();
		answer.click();
		await eventually(() => expect(args.onConfirm).toHaveBeenCalledTimes(1));
	},
};

/** 글 입력이 없는 창에서는 같은 Enter 가 포커스를 받은 취소를 눌러, 묻지도 않고 닫혔다. */
export const OpeningEnterIsNotCancel: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <OpensOnEnter onConfirm={() => void onConfirm?.()} hasInput={false} />,
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(screen.getByRole("textbox", { name: "명령" }));
		await user.keyboard("{Enter>3}");
		await new Promise((resolve) => setTimeout(resolve, 500));
		await user.keyboard("{/Enter}");
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
		await expect(button("취소")).toHaveFocus();
		await expect(args.onConfirm).not.toHaveBeenCalled();
		// 새로 누른 것은 단추에서도 듣는다.
		await user.keyboard("{Enter}");
		await isClosed();
	},
};

/** 앞서 연 창에서 누른 Enter 가 남아, 다시 연 창을 확인하지 않는다. */
export const EarlierEnterIsForgotten: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <OpensOnEnter onConfirm={() => void onConfirm?.()} />,
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const command = screen.getByRole("textbox", { name: "명령" });
		await user.click(command);
		await user.keyboard("{Enter}");
		await screen.findByRole("dialog");
		await settleMotion();
		button("취소").focus();
		await user.keyboard("{Enter}");
		await isClosed();
		command.focus();
		await user.keyboard("{Enter}");
		await screen.findByRole("dialog");
		await new Promise((resolve) => setTimeout(resolve, 300));
		await expect(args.onConfirm).not.toHaveBeenCalled();
	},
};

/** 누르고 있는 Enter 는 한 번이다. 실패해 다시 누를 수 있게 된 뒤에도 이어지지 않는다. */
export const HeldEnterConfirmsOnce: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => (
		<Demo
			title="바꿀까요?"
			onConfirm={() => {
				void onConfirm?.();
				throw new Error("안 됐습니다");
			}}
		>
			<TextInput aria-label="이름" defaultValue="가" />
		</Demo>
	),
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(button("열기"));
		await waitFor(() => expect(screen.getByRole("textbox", { name: "이름" })).toHaveFocus());
		for (let count = 1; count <= 2; count += 1) {
			await user.keyboard("{Enter>5}");
			await expect(await screen.findByRole("alert")).toHaveTextContent("안 됐습니다");
			await user.keyboard("{/Enter}");
			await expect(args.onConfirm).toHaveBeenCalledTimes(count);
		}
	},
};

const SlowAsk = ({ onConfirm }: { onConfirm: () => void }) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<button
				type="button"
				data-slow-ask=""
				style={{ position: "fixed" }}
				onClick={() => {
					const until = performance.now() + 1300;
					while (performance.now() < until);
					setOpen(true);
				}}
			>
				묻기
			</button>
			<ConfirmDialog
				title="삭제할까요?"
				tone="danger"
				confirmLabel="삭제"
				isOpen={isOpen}
				onOpenChange={setOpen}
				onConfirm={onConfirm}
			/>
			<button type="button" onClick={() => setOpen(true)}>
				자리 재기
			</button>
		</>
	);
};

/**
 * 창을 여는 일이 1초 넘게 걸려도, 그동안 누른 둘째 누름은 답이 아니다.
 *
 * Playwright 의 Firefox 는 누름을 화면이 풀린 뒤에 만들어 1.3초 뒤의 누름이 된다. 거기서는 재지 못한다.
 */
export const FrozenDoublePressOnlyAsks: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => <SlowAsk onConfirm={() => void onConfirm?.()} />,
	play: async ({ args, canvasElement }) => {
		const user = await trustedUserEvent();
		const commands = await browserCommands();
		if (!user || !commands || engine() === "firefox") return;
		await user.click(button("자리 재기"));
		const answer = await screen.findByRole("button", { name: "삭제" });
		await settleMotion();
		const box = answer.getBoundingClientRect();
		await user.keyboard("{Escape}");
		await isClosed();
		const ask = canvasElement.querySelector<HTMLElement>("[data-slow-ask]")!;
		Object.assign(ask.style, {
			left: `${box.left}px`,
			top: `${box.top}px`,
			width: `${box.width}px`,
			height: `${box.height}px`,
		});
		await user.hover(ask);
		// 기다리지 않고 보낸다. 둘째는 화면이 멈춘 동안 도착한다.
		await Promise.all([true, false, true, false].map((down) => commands.setRealPointerDown(down)));
		await screen.findByRole("alertdialog");
		await new Promise((resolve) => setTimeout(resolve, 600));
		await expect(args.onConfirm).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getByRole("alertdialog")).toBeVisible());
	},
};

/** 여러 줄 입력에서 Enter 를 누르고 있으면 줄이 이어서 바뀐다. */
export const HeldEnterBreaksLines: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => (
		<Demo title="보낼까요?" onConfirm={() => void onConfirm?.()}>
			<Textarea aria-label="메모" />
		</Demo>
	),
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(button("열기"));
		const memo = screen.getByRole("textbox", { name: "메모" });
		await waitFor(() => expect(memo).toHaveFocus());
		await user.keyboard("{Enter>5}{/Enter}");
		await expect(memo).toHaveValue("\n".repeat(5));
		await expect(args.onConfirm).not.toHaveBeenCalled();
	},
};

const HeardAtOnce = ({ onConfirm }: { onConfirm: () => void }) => {
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Button label="바로 듣는 창" onClick={() => setOpen(true)} />
			<ConfirmDialog title="바로" ignorePressFor={0} {...{ isOpen, onConfirm }} onOpenChange={setOpen} />
		</>
	);
};

/** 창이 뜬 직후의 누름을 버린다. 묻는 단추를 누른 손이 옮겨 가며 한 번 더 누른 것이다. 켠 앱에서만이고, 키보드는 그대로 듣는다. */
export const IgnoresEarlyPress: Story = {
	parameters: { controls: { disable: true } },
	args: { onConfirm: fn() },
	render: ({ onConfirm }) => {
		const [ms, setMs] = useState(60_000);
		return (
			<UIProvider confirmIgnorePressFor={ms}>
				<Demo title="삭제할까요?" confirmLabel="삭제" tone="danger" onConfirm={() => onConfirm?.()} />
				<HeardAtOnce onConfirm={() => onConfirm?.()} />
				<Button label="짧게" onClick={() => setMs(200)} />
			</UIProvider>
		);
	},
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const onConfirm = args.onConfirm as ReturnType<typeof fn>;
		onConfirm.mockClear();
		await user.click(button("열기"));
		await screen.findByRole("alertdialog");
		await user.click(button("삭제"));
		await user.click(button("취소"));
		// react-aria 는 `click` 이 사라지면 80ms 뒤에 스스로 부른다. 그것도 버린다.
		await new Promise((resolve) => setTimeout(resolve, 200));
		await expect(onConfirm).not.toHaveBeenCalled();
		await expect(screen.getByRole("alertdialog")).toBeVisible();
		await user.keyboard("{Tab}{Enter}");
		await expect(onConfirm).toHaveBeenCalledTimes(1);
		await isClosed();

		// 부품에 준 값이 먼저다.
		await user.click(button("바로 듣는 창"));
		await screen.findByRole("dialog");
		await user.click(button("확인"));
		await expect(onConfirm).toHaveBeenCalledTimes(2);
		await isClosed();

		await user.click(button("짧게"));
		await user.click(button("열기"));
		await screen.findByRole("alertdialog");
		await new Promise((resolve) => setTimeout(resolve, 500));
		await user.click(button("삭제"));
		await expect(onConfirm).toHaveBeenCalledTimes(3);
		await isClosed();
	},
};
