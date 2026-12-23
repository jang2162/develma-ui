import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { ConfirmDialog } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { useConfirm } from "../../components/confirm-dialog/useConfirm.tsx";
import { Button } from "../../primitives/Button.tsx";
import { PinInput } from "../../primitives/input/PinInput.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Dialog } from "../../primitives/modal/Dialog.tsx";
import { Drawer } from "../../primitives/modal/Drawer.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { settleMotion } from "../test-utils/motion.ts";

/** 창 위에 띄운 창에서도 `autoFocus` 가 듣는지 본다. 바깥 창이 포커스를 가두고 있어 되가져가던 자리다. */
const meta: Meta = { parameters: { controls: { disable: true } } };

export default meta;

type Story = StoryObj;

const Outer = ({ children }: { children: ReactNode }) => (
	<Dialog title="바깥" trigger={<Button label="열기" />}>
		{children}
	</Dialog>
);

const staysOn = async (find: () => HTMLElement) => {
	await waitFor(() => expect(find()).toHaveFocus());
	await settleMotion();
	// react-aria 는 0.5초 뒤 창 자체에 포커스가 있으면 다시 준다. 그때도 그대로여야 한다.
	await new Promise((resolve) => setTimeout(resolve, 600));
	expect(find()).toHaveFocus();
};

const Second = ({ kind }: { kind: "Dialog" | "Drawer" }) => {
	const Shell = kind === "Dialog" ? Dialog : Drawer;
	return (
		<Shell title="안쪽" trigger={<Button label={`${kind} 열기`} />}>
			<TextInput aria-label="앞 칸" />
			<TextInput aria-label="이름" autoFocus />
		</Shell>
	);
};

export const Nested: Story = {
	render: () => (
		<Outer>
			<Second kind="Dialog" />
			<Second kind="Drawer" />
		</Outer>
	),
	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("dialog", { name: "바깥" });
		for (const kind of ["Dialog", "Drawer"]) {
			await userEvent.click(screen.getByRole("button", { name: `${kind} 열기` }));
			await staysOn(() => screen.getByRole("textbox", { name: "이름" }));
			// 바로 친 글자가 사라지지 않는다.
			await userEvent.keyboard("abc");
			expect(screen.getByRole("textbox", { name: "이름" })).toHaveValue("abc");
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("dialog", { name: "안쪽" })).toBeNull());
			await waitFor(() => expect(screen.getByRole("button", { name: `${kind} 열기` })).toHaveFocus());
		}
	},
};

/** 앱이 `isOpen` 을 쥐고, 창 안의 창 안에서 연다. */
const Controlled = () => {
	const [step, setStep] = useState(0);
	return (
		<>
			<Button label="열기" onClick={() => setStep(1)} />
			<Dialog title="하나" isOpen={step >= 1} onOpenChange={() => setStep(0)}>
				<Button label="둘째 열기" onClick={() => setStep(2)} />
			</Dialog>
			<Dialog title="둘" isOpen={step >= 2} onOpenChange={() => setStep(1)}>
				<Button label="셋째 열기" onClick={() => setStep(3)} />
				<Dialog title="셋" isOpen={step >= 3} onOpenChange={() => setStep(2)}>
					<PinInput aria-label="번호" autoFocus />
				</Dialog>
			</Dialog>
		</>
	);
};

export const ThreeDeep: Story = {
	render: () => <Controlled />,
	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await userEvent.click(await screen.findByRole("button", { name: "둘째 열기" }));
		await userEvent.click(await screen.findByRole("button", { name: "셋째 열기" }));
		await staysOn(() => screen.getAllByRole("textbox")[0]!);
	},
};

/** `autoFocus` 가 없으면 전처럼 창 자체가 포커스를 갖는다. */
export const WithoutAutoFocus: Story = {
	render: () => (
		<Outer>
			<Dialog title="안쪽" trigger={<Button label="안쪽 열기" />}>
				<TextInput aria-label="이름" />
			</Dialog>
		</Outer>
	),
	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await userEvent.click(await screen.findByRole("button", { name: "안쪽 열기" }));
		await staysOn(() => screen.getByRole("dialog", { name: "안쪽" }));
	},
};

const Asking = () => {
	const confirm = useConfirm();
	const [isOpen, setOpen] = useState(false);
	return (
		<Outer>
			<Button label="지우기" onClick={() => setOpen(true)} />
			<Button label="물어보기" onClick={() => void confirm({ title: "지울까요?" })} />
			<ConfirmDialog isOpen={isOpen} onOpenChange={setOpen} title="이름을 적으세요" onConfirm={() => undefined}>
				<TextInput aria-label="확인 문구" />
			</ConfirmDialog>
		</Outer>
	);
};

/** 확인 창은 창 안에서 열어도 입력이나 취소로 첫 포커스가 간다. */
export const ConfirmInDialog: Story = {
	render: () => (
		<UIProvider>
			<Asking />
		</UIProvider>
	),
	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await userEvent.click(await screen.findByRole("button", { name: "지우기" }));
		await staysOn(() => screen.getByRole("textbox", { name: "확인 문구" }));
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
		await userEvent.click(await screen.findByRole("button", { name: "물어보기" }));
		await staysOn(() => screen.getByRole("button", { name: "취소" }));
	},
};
