import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { List } from "../../../components/list/List.tsx";
import { ListItem } from "../../../components/list/ListItem.tsx";
import { Button } from "../../../primitives/Button.tsx";
import { TextInput } from "../../../primitives/input/TextInput.tsx";
import { Dialog } from "../../../primitives/modal/Dialog.tsx";
import { DENSITIES } from "../../../theme/density.ts";
import { UIScope } from "../../../UIScope.tsx";
import { settleMotion } from "../../test-utils/motion.ts";
import { uiColor } from "../../test-utils/uiColor.ts";
import { atViewport } from "../../test-utils/vitestBrowser.ts";

const meta: Meta<typeof Dialog> = {
	component: Dialog,

	tags: ["autodocs"],

	// 스타일·동작 prop 만 컨트롤로 노출(children·footer·trigger·className 등은 제외).
	parameters: {
		controls: {
			include: [
				"title",
				"size",
				"flush",
				"isMaximizable",
				"showCloseButton",
				"isDismissable",
				"isKeyboardDismissDisabled",
			],
		},
	},

	argTypes: {
		title: { control: "text" },
		size: { control: "select", options: ["sm", "md", "lg", "xl", "2xl", "window"] },
		flush: { control: "boolean" },
		isMaximizable: { control: "boolean" },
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

const SettingsWindow = (args: Partial<ComponentProps<typeof Dialog>>) => {
	const [page, setPage] = useState("일반");
	return (
		<Dialog
			title="설정"
			size="window"
			isMaximizable
			trigger={<Button label="설정 열기" />}
			headerEnd={<Button label="기본값으로" size="sm" color="neutral" />}
			nav={
				<nav aria-label="설정 묶음">
					<List>
						{["일반", "모양", "단축키"].map((name) => (
							<ListItem key={name} title={name} isCurrent={page === name} onClick={() => setPage(name)} />
						))}
					</List>
				</nav>
			}
			{...args}
		>
			{args.children ?? <div style={{ height: page === "단축키" ? 2000 : 40 }}>{page} 내용</div>}
		</Dialog>
	);
};

const openWindow = async (name = "설정") => {
	await userEvent.click(screen.getByRole("button", { name: "설정 열기" }));
	const dialog = await screen.findByRole("dialog", { name });
	await settleMotion();
	return dialog;
};

const rect = (element: Element) => element.getBoundingClientRect();

const boxOf = (element: Element) => {
	const { left, top, width, height } = rect(element);
	return { left, top, width, height };
};

/** 설정처럼 안을 오가는 창. 왼쪽 목록과 본문이 따로 스크롤되고, 내용이 바뀌어도 창의 크기는 그대로다. */
export const Window: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SettingsWindow />,
	play: async () => {
		await atViewport(1600, 1000, async () => {
			const dialog = await openWindow();
			const panel = dialog.parentElement!;
			const before = boxOf(panel);
			await expect(before).toEqual({ left: 200, top: 70, width: 1200, height: 860 });

			const nav = screen.getByRole("navigation", { name: "설정 묶음" });
			const body = screen.getByText("일반 내용").parentElement!;
			await expect(nav.getBoundingClientRect().right).toBeLessThanOrEqual(body.getBoundingClientRect().left);
			const header = screen.getByRole("heading", { name: "설정" }).parentElement!;
			await expect(getComputedStyle(header).borderBottomWidth).toBe("1px");

			await userEvent.click(screen.getByRole("button", { name: "단축키" }));
			await expect(boxOf(panel)).toEqual(before);
			await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
			await expect(body.getBoundingClientRect().bottom).toBeLessThanOrEqual(before.top + before.height);

			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(dialog).not.toBeInTheDocument());
		});
	},
};

/** 「크게 보기」는 화면을 채우고, 다시 누르면 돌아온다. 누른 상태는 `aria-pressed` 로 읽힌다. */
export const Maximize: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SettingsWindow />,
	play: async () => {
		await atViewport(1000, 700, async () => {
			const panel = (await openWindow()).parentElement!;
			const before = boxOf(panel);
			await expect(before).toEqual({ left: 16, top: 16, width: 968, height: 668 });

			const button = screen.getByRole("button", { name: "크게 보기" });
			await expect(button).toHaveAttribute("aria-pressed", "false");
			await userEvent.click(button);
			await expect(button).toHaveAttribute("aria-pressed", "true");
			await expect(button).toHaveFocus();
			await expect(boxOf(panel)).toEqual({ left: 0, top: 0, width: 1000, height: 700 });

			await userEvent.click(button);
			await expect(boxOf(panel)).toEqual(before);
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 좁은 화면에서는 화면을 채운다. 목록은 본문 위로, 머리의 도구는 제목 아래로 가고, 닫기는 제목 줄에 남는다. */
export const WindowOnNarrowScreen: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SettingsWindow />,
	play: async () => {
		await atViewport(390, 700, async () => {
			const dialog = await openWindow();
			await expect(boxOf(dialog.parentElement!)).toEqual({ left: 0, top: 0, width: 390, height: 700 });
			await expect(screen.queryByRole("button", { name: "크게 보기" })).toBeNull();

			const title = rect(screen.getByRole("heading", { name: "설정" }));
			const close = rect(screen.getByRole("button", { name: "닫기" }));
			const tool = rect(screen.getByRole("button", { name: "기본값으로" }));
			const nav = rect(screen.getByRole("navigation", { name: "설정 묶음" }));
			const body = rect(screen.getByText("일반 내용"));
			await expect(close.top).toBeLessThan(title.bottom);
			await expect(tool.top).toBeGreaterThanOrEqual(title.bottom);
			await expect(nav.top).toBeGreaterThanOrEqual(tool.bottom);
			await expect(body.top).toBeGreaterThanOrEqual(nav.bottom);
			await expect(dialog.scrollWidth).toBeLessThanOrEqual(390);
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** `flush` 는 본문의 여백을 없앤다. 안에서 `flex-1` 을 주면 그림이 남은 높이를 다 쓴다. */
export const Flush: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<SettingsWindow nav={undefined} headerEnd={undefined} title="그래프" flush>
			<div data-testid="canvas" className="bg-track flex-1" />
		</SettingsWindow>
	),
	play: async () => {
		await atViewport(1000, 700, async () => {
			const dialog = await openWindow("그래프");
			const panel = boxOf(dialog);
			const canvas = boxOf(screen.getByTestId("canvas"));
			await expect([canvas.left, canvas.width]).toEqual([panel.left, panel.width]);
			await expect(Math.abs(canvas.top + canvas.height - panel.top - panel.height)).toBeLessThan(1);
			await expect(canvas.height).toBeGreaterThan(500);
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 목록이나 `flush` 가 없는 창은 예전 그대로 머리와 본문을 나누는 선이 없다. `2xl` 은 896px 까지 넓어지고 높이는 내용을 따른다. */
export const WideByContent: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SettingsWindow size="2xl" nav={undefined} title="미리보기" isMaximizable={false} />,
	play: async () => {
		await atViewport(1200, 700, async () => {
			const dialog = await openWindow("미리보기");
			const { width, height } = boxOf(dialog.parentElement!);
			await expect(width).toBe(896);
			await expect(height).toBeLessThan(200);
			const header = screen.getByRole("heading", { name: "미리보기" }).parentElement!;
			await expect(getComputedStyle(header).borderBottomWidth).toBe("0px");
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 내용을 따르는 창도 화면을 채운다. 앱이 `className` 으로 폭을 정해 두었어도 같다. 닫았다 열어도 키운 채다. */
export const MaximizeByContent: Story = {
	parameters: { controls: { disable: true } },
	render: () => <SettingsWindow size="md" nav={undefined} headerEnd={undefined} className="ui:max-w-sm" />,
	play: async () => {
		await atViewport(1000, 700, async () => {
			const full = { left: 0, top: 0, width: 1000, height: 700 };
			const dialog = await openWindow();
			await expect(rect(dialog.parentElement!).width).toBe(384);
			await userEvent.click(screen.getByRole("button", { name: "크게 보기" }));
			await expect(boxOf(dialog.parentElement!)).toEqual(full);
			await expect(boxOf(dialog)).toEqual(full);
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(dialog).not.toBeInTheDocument());
			await expect(boxOf((await openWindow()).parentElement!)).toEqual(full);
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 내용을 따르는 좁은 창에서 목록이 길어도 본문이 창 안에 남는다. */
export const LongNavInContentDialog: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<SettingsWindow
			size="xl"
			headerEnd={undefined}
			nav={
				<nav aria-label="긴 목록">
					<div style={{ height: 1200 }}>항목 서른 개</div>
				</nav>
			}
			footer={<Button label="저장" />}
		/>
	),
	play: async () => {
		await atViewport(500, 600, async () => {
			const panel = rect((await openWindow()).parentElement!);
			const body = rect(screen.getByText("일반 내용").parentElement!);
			await expect(panel.bottom).toBeLessThanOrEqual(600);
			await expect(body.height).toBeGreaterThan(40);
			await expect(body.bottom).toBeLessThanOrEqual(panel.bottom);
			await expect(rect(screen.getByRole("button", { name: "저장" })).bottom).toBeLessThanOrEqual(panel.bottom);
			const footer = screen.getByRole("button", { name: "저장" }).parentElement!;
			await expect(getComputedStyle(footer).borderTopWidth).toBe("1px");
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 머리에 도구가 많아도 제목이 남는다. 도구가 줄을 바꾼다. */
export const ManyHeaderTools: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<SettingsWindow
			nav={undefined}
			headerEnd={Array.from({ length: 14 }, (_, index) => (
				<Button key={index} label={`도구 ${index + 1}`} size="sm" color="neutral" />
			))}
		/>
	),
	play: async () => {
		await atViewport(1000, 700, async () => {
			await openWindow();
			const title = rect(screen.getByRole("heading", { name: "설정" }));
			await expect(title.width).toBeGreaterThanOrEqual(120);
			await expect(rect(screen.getByRole("button", { name: "도구 1" })).left).toBeGreaterThanOrEqual(title.right);
			await expect(rect(screen.getByRole("button", { name: "닫기" })).right).toBeLessThanOrEqual(984);
			await userEvent.keyboard("{Escape}");
		});
	},
};

/** 앱이 폭을 내용에 맞춘 창에서 제목이 폭에 들어간다. */
export const FitContentWidth: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Dialog title="제목이 본문보다 긴 창" className="ui:w-fit" trigger={<Button label="설정 열기" />}>
			짧다
		</Dialog>
	),
	play: async () => {
		const dialog = await openWindow("제목이 본문보다 긴 창");
		await expect(rect(screen.getByRole("heading", { name: "제목이 본문보다 긴 창" })).height).toBeLessThan(30);
		await expect(rect(dialog).width).toBeGreaterThan(150);
		await userEvent.keyboard("{Escape}");
	},
};
