import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { TextInput } from "../../../primitives/input/TextInput.tsx";
import { Dialog } from "../../../primitives/modal/Dialog.tsx";
import { DENSITIES } from "../../../theme/density.ts";
import { UIScope } from "../../../UIScope.tsx";
import { settleMotion } from "../../test-utils/motion.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Dialog> = {
	component: Dialog,

	tags: ["autodocs"],

	// 스타일·동작 prop 만 컨트롤로 노출(children·footer·trigger·className 등은 제외).
	parameters: {
		controls: {
			include: ["title", "size", "showCloseButton", "isDismissable", "isKeyboardDismissDisabled"],
		},
	},

	argTypes: {
		title: { control: "text" },
		size: { control: "select", options: ["sm", "md", "lg", "xl"] },
		showCloseButton: { control: "boolean" },
		isDismissable: { control: "boolean" },
		isKeyboardDismissDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Dialog>;

export const Playground: Story = {
	args: { title: "설정" },

	render: (args) => (
		<Dialog {...args} trigger={<Button label="열기" />}>
			다이얼로그 본문입니다.
		</Dialog>
	),

	play: async () => {
		// 초기: 닫힘
		await expect(screen.queryByRole("dialog")).toBeNull();

		const trigger = screen.getByRole("button", { name: "열기" });
		await userEvent.click(trigger);

		// 열림 + title 이 접근성 이름이 된다(aria-labelledby 자동 배선)
		const dialog = await screen.findByRole("dialog", { name: "설정" });
		await expect(dialog).toBeInTheDocument();

		// 포커스가 다이얼로그 내부로 이동한다
		await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

		// 닫기 버튼으로 닫힌다
		await userEvent.click(screen.getByRole("button", { name: "닫기" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// 닫힌 뒤 포커스가 트리거로 복귀한다
		await waitFor(() => expect(trigger).toHaveFocus());
	},
};

export const EscapeToClose: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog title="확인" trigger={<Button label="열기" />}>
			Esc 로 닫힙니다.
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("dialog", { name: "확인" });

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

export const NotDismissableByDefault: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog title="유실 방지" trigger={<Button label="열기" />}>
			바깥을 눌러도 닫히지 않습니다.
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog", { name: "유실 방지" });

		// 기본값 isDismissable=false → 바깥(스크림) 클릭해도 유지된다
		await userEvent.click(document.body);
		await expect(dialog).toBeInTheDocument();
	},
};

export const Controlled: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const ControlledDemo = () => {
			const [isOpen, setIsOpen] = useState(false);

			return (
				<>
					<Button label="외부에서 열기" onClick={() => setIsOpen(true)} />
					<Dialog title="제어 모드" isOpen={isOpen} onOpenChange={setIsOpen}>
						isOpen / onOpenChange 로 제어됩니다.
					</Dialog>
				</>
			);
		};

		return <ControlledDemo />;
	},

	play: async () => {
		await expect(screen.queryByRole("dialog")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "외부에서 열기" }));
		await screen.findByRole("dialog", { name: "제어 모드" });

		// onOpenChange 로 상태가 되돌아가 닫힌다
		await userEvent.click(screen.getByRole("button", { name: "닫기" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

export const Dismissable: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog title="바깥 클릭 허용" trigger={<Button label="열기" />} isDismissable>
			스크림을 누르면 닫힙니다.
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog", { name: "바깥 클릭 허용" });

		// isDismissable=true 이므로 바깥 클릭으로 닫힌다 (기본값 동작과 대조)
		await userEvent.click(document.body);
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	},
};

export const WithFooterActions: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog
			title="삭제할까요?"
			trigger={<Button label="삭제" color="danger" />}
			footer={({ close }) => (
				<>
					<Button label="취소" buttonStyle="plain" onClick={close} />
					<Button label="삭제" color="danger" onClick={close} />
				</>
			)}
		>
			이 작업은 되돌릴 수 없습니다.
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "삭제" }));
		const dialog = await screen.findByRole("dialog", { name: "삭제할까요?" });

		// footer 의 close 콜백으로 닫힌다
		await userEvent.click(screen.getByRole("button", { name: "취소" }));
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	},
};

export const ChildrenAsFunction: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog title="본문에서 닫기" trigger={<Button label="열기" />}>
			{({ close }) => (
				<>
					<p>children 을 함수로 주면 close 를 받습니다.</p>
					<Button label="본문에서 닫기" onClick={close} />
				</>
			)}
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog", { name: "본문에서 닫기" });

		// children 함수가 받은 close 로 닫힌다
		await userEvent.click(screen.getByRole("button", { name: "본문에서 닫기" }));
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	},
};

export const WithLongContent: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog
			title="긴 본문"
			trigger={<Button label="열기" />}
			footer={({ close }) => <Button label="확인" onClick={close} />}
		>
			<div>
				{Array.from({ length: 40 }, (_, i) => (
					<p key={i}>
						문단 {i + 1}. 본문이 길어지면 다이얼로그 패널이 뷰포트를 넘지 않고, 본문 영역만 스크롤되며 푸터는 항상 화면
						안에 보여야 합니다.
					</p>
				))}
			</div>
		</Dialog>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog", { name: "긴 본문" });

		const confirmButton = screen.getByRole("button", { name: "확인" });

		// 본문이 실제로 스크롤 가능해야 한다(overflow 컨테이너가 축소됨)
		const body = dialog.querySelector(".ui\\:overflow-auto");
		if (!body) throw new Error("본문 스크롤 컨테이너를 찾지 못했습니다.");
		await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);

		// 푸터 버튼이 뷰포트 안에 실제로 보여야 한다(잘려서 탭 순서에만 남으면 안 됨)
		await settleMotion();
		const rect = confirmButton.getBoundingClientRect();
		await expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
		await expect(rect.top).toBeGreaterThanOrEqual(0);

		await userEvent.click(confirmButton);
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	},
};

export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			{(["sm", "md", "lg", "xl"] as const).map((s) => (
				<Dialog key={s} title={`size: ${s}`} size={s} trigger={<Button label={s} sizing="compact" />}>
					{s} 크기 다이얼로그입니다.
				</Dialog>
			))}
		</div>
	),

	play: async () => {
		await expect(screen.getAllByRole("button")).toHaveLength(4);

		// sm 패널을 열어 너비를 측정한 뒤 닫는다
		await userEvent.click(screen.getByRole("button", { name: "sm" }));
		const smDialog = await screen.findByRole("dialog", { name: "size: sm" });
		await settleMotion();
		const smWidth = smDialog.getBoundingClientRect().width;
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// xl 패널을 열어 너비를 측정한다 — size 가 실제로 cva 에 배선됐다면 더 넓어야 한다
		await userEvent.click(screen.getByRole("button", { name: "xl" }));
		const xlDialog = await screen.findByRole("dialog", { name: "size: xl" });
		await settleMotion();
		const xlWidth = xlDialog.getBoundingClientRect().width;

		await expect(xlWidth).toBeGreaterThan(smWidth);

		// 루트 글자가 13px, 14px 인 앱에서도 폭이 그대로다.
		document.documentElement.style.fontSize = "13px";
		try {
			await expect(xlDialog.getBoundingClientRect().width).toBe(xlWidth);
		} finally {
			document.documentElement.style.fontSize = "";
		}
	},
};

const requestClose = fn<() => boolean>();

/** `onRequestClose` 가 `false` 를 돌려주면 어느 길로도 안 닫힌다. */
export const KeepsUnsavedInput: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Dialog
			title="이름 바꾸기"
			trigger={<Button label="열기" />}
			isDismissable
			onRequestClose={requestClose}
			footer={({ close }) => <Button label="취소" color="neutral" onClick={close} />}
		>
			<TextInput aria-label="이름" defaultValue="회의록" />
		</Dialog>
	),

	play: async () => {
		requestClose.mockReset().mockReturnValue(false);
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		const dialog = await screen.findByRole("dialog", { name: "이름 바꾸기" });

		const ways = [
			() => userEvent.keyboard("{Escape}"),
			() => userEvent.click(screen.getByRole("button", { name: "닫기" })),
			() => userEvent.click(screen.getByRole("button", { name: "취소" })),
			() => userEvent.click(document.body),
		];
		for (const [index, close] of ways.entries()) {
			await close();
			await expect(requestClose).toHaveBeenCalledTimes(index + 1);
			await expect(dialog).toBeInTheDocument();
		}

		requestClose.mockReturnValue(true);
		await userEvent.click(screen.getByRole("button", { name: "취소" }));
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	},
};

/** 연 단추가 사라지는 화면에서는 돌아갈 자리를 정해 준다. */
export const ReturnsFocusToRef: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		const Demo = () => {
			const list = useRef<HTMLDivElement>(null);
			const [isOpen, setIsOpen] = useState(false);
			const [hasItem, setHasItem] = useState(true);

			return (
				<div ref={list} tabIndex={-1} data-testid="list">
					{hasItem ? <Button label="항목 지우기" onClick={() => setIsOpen(true)} /> : "비었음"}
					<Dialog
						title="지울까요?"
						isOpen={isOpen}
						onOpenChange={setIsOpen}
						returnFocusRef={list}
						footer={({ close }) => (
							<Button
								label="지우기"
								onClick={() => {
									setHasItem(false);
									close();
								}}
							/>
						)}
					>
						되돌릴 수 없습니다.
					</Dialog>
				</div>
			);
		};

		return <Demo />;
	},

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "항목 지우기" }));
		await screen.findByRole("dialog", { name: "지울까요?" });
		await userEvent.click(screen.getByRole("button", { name: "지우기" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await waitFor(() => expect(screen.getByTestId("list")).toHaveFocus());
	},
};

/** 창 둘을 이어 열고, 닫으면서 첫 단추를 지우거나 알림으로 옮길 수 있는 화면. */
const FocusDemo = () => {
	const title = useRef<HTMLHeadingElement>(null);
	const notice = useRef<HTMLParagraphElement>(null);
	const [open, setOpen] = useState<"first" | "second" | "pinned" | null>(null);
	const [hasOpener, setHasOpener] = useState(true);
	const [isNoticed, setNoticed] = useState(false);
	useEffect(() => {
		if (isNoticed) notice.current?.focus();
	}, [isNoticed]);

	const shared = { isOpen: true, onOpenChange: () => setOpen(null), fallbackFocusRef: title };
	return (
		<>
			<h2 ref={title} tabIndex={-1}>
				화면 제목
			</h2>
			{isNoticed && (
				<p ref={notice} tabIndex={-1}>
					지웠습니다
				</p>
			)}
			{hasOpener && <Button label="열기" onClick={() => setOpen("first")} />}
			<Button label="제목으로 가는 창" onClick={() => setOpen("pinned")} />
			{open === "first" && (
				<Dialog {...shared} title="첫째">
					<Button label="다음 창" onClick={() => setOpen("second")} />
					<Button
						label="지우고 닫기"
						onClick={() => {
							setHasOpener(false);
							setOpen(null);
						}}
					/>
				</Dialog>
			)}
			{open === "pinned" && (
				<Dialog {...shared} title="셋째" returnFocusRef={title}>
					<Button
						label="알리고 닫기"
						onClick={() => {
							setNoticed(true);
							setOpen(null);
						}}
					/>
				</Dialog>
			)}
			{open === "second" && (
				<Dialog {...shared} title="둘째" closeLabel="Close">
					<input aria-label="이름" autoFocus />
				</Dialog>
			)}
		</>
	);
};

/** 연 단추로 돌아가고, 창에서 창을 열어도 처음 단추다. 단추가 사라졌으면 `fallbackFocusRef`, 앱이 옮겼으면 그대로 둔다. */
export const ReturnsFocusToOpener: Story = {
	parameters: { controls: { disable: true } },

	render: () => <FocusDemo />,

	play: async ({ canvasElement }) => {
		const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
		const isClosed = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		const opener = within(canvasElement).getByRole("button", { name: "열기" });

		await press("열기");
		// 본문의 끝까지 밀어도 뒤 화면이 따라 스크롤되지 않는다.
		const body = screen.getByRole("button", { name: "다음 창" }).parentElement!;
		await expect(getComputedStyle(body).overscrollBehaviorY).toBe("contain");
		await press("닫기");
		await isClosed();
		await waitFor(() => expect(opener).toHaveFocus());

		await press("열기");
		await press("다음 창");
		await waitFor(() => expect(screen.getByRole("textbox", { name: "이름" })).toHaveFocus());
		await press("Close");
		await isClosed();
		await waitFor(() => expect(opener, "앞 창을 연 단추로 돌아가지 않았다").toHaveFocus());

		const title = screen.getByRole("heading", { name: "화면 제목" });
		await press("제목으로 가는 창");
		await press("닫기");
		await isClosed();
		await waitFor(() => expect(title).toHaveFocus());

		await press("제목으로 가는 창");
		await press("알리고 닫기");
		await isClosed();
		const notice = screen.getByText("지웠습니다");
		await waitFor(() => expect(notice).toHaveFocus());
		await new Promise((resolve) => setTimeout(resolve, 100));
		await expect(notice, "앱이 옮긴 포커스를 빼앗았다").toHaveFocus();

		await press("열기");
		await press("지우고 닫기");
		await isClosed();
		await waitFor(() => expect(title).toHaveFocus());
	},
};

/** 크기 3단계: 여백 12·16·20. 떠 있는 창만 그림자를 갖는다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			{DENSITIES.map((density) => (
				<UIScope key={density} density={density}>
					<Dialog
						title={density}
						trigger={<Button label={density} />}
						footer={({ close }) => <Button label="확인" onClick={close} />}
					>
						본문
					</Dialog>
				</UIScope>
			))}
		</div>
	),

	play: async () => {
		const sizes: unknown[] = [];
		for (const density of DENSITIES) {
			await userEvent.click(screen.getByRole("button", { name: density }));
			const dialog = await screen.findByRole("dialog", { name: density });
			const body = getComputedStyle(screen.getByText("본문"));
			const title = getComputedStyle(screen.getByRole("heading", { name: density }));
			const panel = getComputedStyle(dialog.parentElement as HTMLElement);
			sizes.push([body.paddingLeft, body.fontSize, title.fontSize, panel.borderTopLeftRadius]);
			await expect(panel.backgroundColor).toBe(uiColor("popover"));
			await expect(panel.boxShadow).not.toBe("none");
			await userEvent.click(screen.getByRole("button", { name: "확인" }));
			await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		}
		await expect(sizes).toEqual([
			["12px", "13px", "14px", "7px"],
			["16px", "14px", "16px", "8px"],
			["20px", "16px", "18px", "10px"],
		]);
	},
};
