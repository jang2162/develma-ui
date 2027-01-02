import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import {
	CommandItem,
	CommandPalette,
	type CommandPaletteProps,
	CommandSection,
} from "../../components/command-palette/CommandPalette.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";
import { normalizeBoxAlignment } from "../test-utils/boxAlignment.ts";
import { engine } from "../test-utils/engine.ts";
import { settleMotion } from "../test-utils/motion.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { uiColor } from "../test-utils/uiColor.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const meta: Meta<typeof CommandPalette> = {
	component: CommandPalette,

	tags: ["autodocs"],

	// 조작 가능한 prop 만 컨트롤로 노출(isOpen/onOpenChange/children/className 제외).
	parameters: {
		controls: {
			include: ["placeholder", "shortcut", "aria-label", "emptyState"],
		},
	},

	argTypes: {
		placeholder: { control: "text" },
		shortcut: { control: "text" },
		"aria-label": { control: "text" },
		emptyState: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof CommandPalette>;

// 스파이는 모듈 스코프에 둔다(render 안이면 play 가 참조 못 함). 각 play 시작 시 mockClear.
const actionSpy = fn();
const openChangeSpy = fn();

/** mac 여부에 따라 mod 수식어를 고른다(컴포넌트와 동일 규칙) — ⌘K 테스트가 크로스플랫폼으로 돌게. */
const MOD_KEY = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? "Meta" : "Control";

const StandardItems = () => (
	<>
		<CommandSection label="파일">
			<CommandItem
				id="new"
				icon={<StoryIcon name="plus" />}
				shortcut="⌘N"
				keywords={["new", "만들기"]}
				onAction={() => actionSpy("new")}
			>
				새 문서
			</CommandItem>
			<CommandItem id="open" icon={<StoryIcon name="folderOpen" />} shortcut="⌘O" onAction={() => actionSpy("open")}>
				열기
			</CommandItem>
		</CommandSection>
		<CommandItem id="delete" icon={<StoryIcon name="trash" />} color="danger" onAction={() => actionSpy("delete")}>
			삭제
		</CommandItem>
	</>
);

type HarnessProps = {
	paletteProps?: Partial<CommandPaletteProps>;
	defaultOpen?: boolean;
	children?: ReactNode;
	/** 팔레트를 조건부로 마운트 해제하는 토글(정리 테스트용) */
	unmountable?: boolean;
};

const Harness = ({ paletteProps, defaultOpen = false, children, unmountable = false }: HarnessProps) => {
	const [open, setOpen] = useState(defaultOpen);
	const [mounted, setMounted] = useState(true);

	return (
		<>
			<Button label="팔레트 열기" onClick={() => setOpen(true)} />
			{unmountable ? <Button label="언마운트" onClick={() => setMounted(false)} /> : null}
			{mounted ? (
				<CommandPalette
					{...paletteProps}
					isOpen={open}
					onOpenChange={(next) => {
						openChangeSpy(next);
						setOpen(next);
					}}
				>
					{children ?? <StandardItems />}
				</CommandPalette>
			) : null}
		</>
	);
};

const openPalette = async () => {
	await userEvent.click(screen.getByRole("button", { name: "팔레트 열기" }));
	return screen.findByRole("dialog", { name: "명령 팔레트" });
};

/**
 * 기본 열림/포커스/역할 가드 + 문서용 Playground.
 * 열릴 때 검색 입력에 자동 포커스가 가는지, Dialog 접근명이 붙는지 실측한다.
 */
export const Playground: Story = {
	args: { placeholder: "명령 검색…", shortcut: "mod+k", "aria-label": "명령 팔레트" },

	render: (args) => <Harness paletteProps={args} />,

	play: async () => {
		actionSpy.mockClear();
		openChangeSpy.mockClear();

		// 초기: 닫힘
		await expect(screen.queryByRole("dialog")).toBeNull();

		const dialog = await openPalette();
		await expect(dialog).toBeInTheDocument();

		// 열릴 때 검색 입력에 자동 포커스
		const input = screen.getByRole("textbox", { name: "명령 검색" });
		await waitFor(() => expect(input).toHaveFocus());

		// placeholder 반영
		await expect(input).toHaveAttribute("placeholder", "명령 검색…");
	},
};

/**
 * RAC 가 내는 role/aria 를 런타임에서 직접 단언한다(추정·하드코딩 금지).
 * 입력 aria-autocomplete=list, 컬렉션 role=menu, 항목 role=menuitem.
 */
export const RolesAndAria: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		await openPalette();

		const input = screen.getByRole("textbox", { name: "명령 검색" });
		await expect(input).toHaveAttribute("aria-autocomplete", "list");

		const menu = await screen.findByRole("menu");
		await expect(input).toHaveAttribute("aria-controls", menu.id);

		// 실행형 컬렉션 — 항목은 menuitem(option 이 아니다).
		await expect(screen.getAllByRole("menuitem")).toHaveLength(3);
		await expect(screen.queryAllByRole("option")).toHaveLength(0);

		// 섹션 라벨이 렌더된다.
		await expect(screen.getByText("파일")).toBeInTheDocument();
	},
};

/**
 * 필터 — 타이핑 시 매칭만 남는다(절대 수/텍스트). keyword 별칭도 매칭한다.
 */
export const FilterAndKeyword: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		await openPalette();
		const input = screen.getByRole("textbox", { name: "명령 검색" });

		// 가시 라벨 필터: "열" → "열기"만.
		await userEvent.type(input, "열");
		await waitFor(() => expect(screen.getAllByRole("menuitem")).toHaveLength(1));
		await expect(screen.getByRole("menuitem")).toHaveTextContent("열기");

		// keyword 별칭: "new"(영문, 가시 라벨엔 없음) → "새 문서"만.
		await userEvent.clear(input);
		await userEvent.type(input, "new");
		await waitFor(() => expect(screen.getAllByRole("menuitem")).toHaveLength(1));
		await expect(screen.getByRole("menuitem")).toHaveTextContent("새 문서");
	},
};

/**
 * 빈 상태 — 무매칭이면 emptyState 노출.
 * RAC 는 emptyState 노드를 role=menuitem 로 감싸므로, "명령 항목 이름 부재 + 빈상태 텍스트"로 단언한다.
 */
export const EmptyStateDefault: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		await openPalette();
		const input = screen.getByRole("textbox", { name: "명령 검색" });

		await userEvent.type(input, "존재하지않는명령");
		await waitFor(() => expect(screen.queryByRole("menuitem", { name: /새 문서|열기|삭제/ })).toBeNull());
		await expect(screen.getByText("검색 결과가 없습니다")).toBeInTheDocument();
	},
};

export const EmptyStateCustom: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness paletteProps={{ emptyState: "일치하는 명령이 없어요" }} />,

	play: async () => {
		await openPalette();
		const input = screen.getByRole("textbox", { name: "명령 검색" });

		await userEvent.type(input, "zzzzz");
		await waitFor(() => expect(screen.getByText("일치하는 명령이 없어요")).toBeInTheDocument());
	},
};

/**
 * 실행 — 클릭 시 onAction 호출 + 팔레트 닫힘(onOpenChange(false)).
 */
export const RunOnClick: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		actionSpy.mockClear();
		openChangeSpy.mockClear();

		await openPalette();

		await userEvent.click(screen.getByRole("menuitem", { name: "삭제" }));

		await waitFor(() => expect(actionSpy).toHaveBeenCalledWith("delete"));
		await waitFor(() => expect(openChangeSpy).toHaveBeenCalledWith(false));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/**
 * 키보드 — ↓, ↑ 로 항목 가상 활성(aria-activedescendant 실측), Enter 로 실행 + 닫힘.
 */
export const KeyboardActivateAndRun: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		actionSpy.mockClear();

		await openPalette();
		const input = screen.getByRole("textbox", { name: "명령 검색" });
		await waitFor(() => expect(input).toHaveFocus());

		// 첫 항목은 열 때부터 골라져 있다. ↓ 로 다음 항목이 가상 포커스된다 — aria-activedescendant 가 실제 항목 id 를 가리킨다.
		await waitFor(() => expect(pickedRow()).toContain("새 문서"));
		await userEvent.keyboard("{ArrowDown}{ArrowUp}");
		let activeId = "";
		await waitFor(() => {
			activeId = input.getAttribute("aria-activedescendant") ?? "";
			return expect(activeId).toBeTruthy();
		});
		const activeItem = document.getElementById(activeId);
		await expect(activeItem).not.toBeNull();
		await expect(activeItem).toHaveAttribute("role", "menuitem");
		await expect(activeItem).toHaveTextContent("새 문서");

		// Enter 로 활성 항목 실행 + 닫힘.
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(actionSpy).toHaveBeenCalledWith("new"));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/**
 * 비활성 항목 — 실행되지 않고 팔레트도 닫히지 않는다.
 */
export const DisabledItem: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			<CommandItem id="run" onAction={() => actionSpy("run")}>
				실행
			</CommandItem>
			<CommandItem id="blocked" isDisabled onAction={() => actionSpy("blocked")}>
				비활성
			</CommandItem>
		</Harness>
	),

	play: async () => {
		actionSpy.mockClear();

		await openPalette();

		const disabled = screen.getByRole("menuitem", { name: "비활성" });
		await expect(disabled).toHaveAttribute("data-disabled");

		await userEvent.click(disabled);
		// 한 틱 settle 시켜 "아직 안 일어남"이 아니라 "일어나지 않음"을 확인.
		await screen.findByRole("menuitem", { name: "비활성" });

		await expect(actionSpy).not.toHaveBeenCalled();
		await expect(screen.getByRole("dialog")).toBeInTheDocument();
	},
};

/**
 * 내장 ⌘K — mod+k 로 열림/닫힘 토글. onOpenChange 로 "요청"만 하고 상태는 앱이 소유한다.
 */
export const BuiltInShortcut: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async ({ canvasElement }) => {
		openChangeSpy.mockClear();
		await expect(screen.queryByRole("dialog")).toBeNull();

		// 포커스를 캔버스 안에 두어 키 이벤트가 document 로 버블링되게 한다.
		within(canvasElement).getByRole("button", { name: "팔레트 열기" }).focus();

		// ⌘K → 열림
		await userEvent.keyboard(`{${MOD_KEY}>}k{/${MOD_KEY}}`);
		await waitFor(() => expect(openChangeSpy).toHaveBeenLastCalledWith(true));
		await screen.findByRole("dialog", { name: "명령 팔레트" });

		// ⌘K 다시 → 닫힘(토글)
		await userEvent.keyboard(`{${MOD_KEY}>}k{/${MOD_KEY}}`);
		await waitFor(() => expect(openChangeSpy).toHaveBeenLastCalledWith(false));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/**
 * shortcut={null} — 내장 단축키 미등록. ⌘K 무반응.
 */
export const ShortcutOptOut: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness paletteProps={{ shortcut: null }} />,

	play: async ({ canvasElement }) => {
		openChangeSpy.mockClear();
		within(canvasElement).getByRole("button", { name: "팔레트 열기" }).focus();

		await userEvent.keyboard(`{${MOD_KEY}>}k{/${MOD_KEY}}`);
		// 한 틱 뒤에도 열리지 않고 콜백도 안 불린다.
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expect(screen.queryByRole("dialog")).toBeNull();
		await expect(openChangeSpy).not.toHaveBeenCalled();
	},
};

/**
 * 언마운트 정리 — 팔레트가 사라지면 전역 keydown 리스너도 제거된다.
 * 언마운트 후 ⌘K 를 눌러도 onOpenChange 가 호출되지 않는다(리스너가 남았다면 호출됨).
 */
export const ShortcutCleanupOnUnmount: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness unmountable />,

	play: async ({ canvasElement }) => {
		openChangeSpy.mockClear();
		const canvas = within(canvasElement);

		// 먼저 ⌘K 가 살아있음을 확인(리스너 등록됨) — 열림.
		canvas.getByRole("button", { name: "팔레트 열기" }).focus();
		await userEvent.keyboard(`{${MOD_KEY}>}k{/${MOD_KEY}}`);
		await waitFor(() => expect(openChangeSpy).toHaveBeenLastCalledWith(true));
		await screen.findByRole("dialog", { name: "명령 팔레트" });

		// 스크림이 언마운트 버튼 클릭을 막지 않도록 먼저 닫는다(팔레트는 여전히 마운트 상태).
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		// 팔레트 언마운트 → cleanup 이 리스너를 제거해야 한다.
		await userEvent.click(canvas.getByRole("button", { name: "언마운트" }));
		openChangeSpy.mockClear();

		canvas.getByRole("button", { name: "팔레트 열기" }).focus();
		await userEvent.keyboard(`{${MOD_KEY}>}k{/${MOD_KEY}}`);
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expect(openChangeSpy).not.toHaveBeenCalled();
	},
};

/**
 * Esc 로 닫힘 — 텍스트가 있어도 첫 Esc 로 닫힌다(TextField 는 Esc 를 가로채지 않는다).
 */
export const EscapeCloses: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		openChangeSpy.mockClear();
		await openPalette();
		const input = screen.getByRole("textbox", { name: "명령 검색" });

		await userEvent.type(input, "새");
		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(openChangeSpy).toHaveBeenCalledWith(false));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/**
 * 배경(스크림) 클릭으로 닫힘 — isDismissable.
 */
export const DismissOnScrim: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		await openPalette();

		await userEvent.click(document.body);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/**
 * 상단 정렬 — 오버레이가 items-start(중앙 아님)이고 패널이 뷰포트 상단부에 위치한다.
 * "다르다≠옳다" 금지: 절대 스타일(align-items)과 위치로 단언한다.
 */
export const TopAligned: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Harness />,

	play: async () => {
		const dialog = await openPalette();
		const panel = dialog.parentElement as HTMLElement; // Modal
		const overlay = panel.parentElement as HTMLElement; // ModalOverlay(스크림)

		// 오버레이가 상단 정렬(중앙이면 "center"). 중앙정렬 회귀를 잡는다.
		const overlayStyle = getComputedStyle(overlay);
		await expect(normalizeBoxAlignment(overlayStyle.alignItems)).toBe("flex-start");
		await expect(overlayStyle.justifyContent).toBe("center");

		// 패널이 뷰포트 상단부에 있다(중앙보다 위).
		await settleMotion();
		const top = panel.getBoundingClientRect().top;
		await expect(top).toBeGreaterThan(0);
		await expect(top).toBeLessThan(window.innerHeight / 2);
	},
};

/**
 * 항목 색 — color 가 텍스트 색 클래스로 실제 반영되는지(default 중립 / danger).
 */
export const ItemColors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			<CommandItem id="a" onAction={() => {}}>
				기본
			</CommandItem>
			<CommandItem id="b" color="danger" onAction={() => {}}>
				위험
			</CommandItem>
		</Harness>
	),

	play: async () => {
		await openPalette();

		await expect(screen.getByRole("menuitem", { name: "기본" })).toHaveClass("ui:text-fg");
		await expect(screen.getByRole("menuitem", { name: "위험" })).toHaveClass("ui:text-danger-text");
	},
};

/**
 * 단축키 힌트 — 우측에 배치(justify-between)되고 장식이라 접근명에 합류하지 않는다.
 */
export const ShortcutHint: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			<CommandItem id="save" shortcut="⌘S" onAction={() => {}}>
				저장
			</CommandItem>
		</Harness>
	),

	play: async () => {
		await openPalette();

		const item = screen.getByRole("menuitem");
		// 접근명은 단축키 글리프가 섞이지 않은 순수 라벨.
		await expect(item).toHaveAccessibleName("저장");
		await expect(item).not.toHaveAccessibleName(/⌘S/);

		// 단축키 텍스트는 시각적으로 존재하고, 항목 오른쪽 끝에 위치한다.
		const hint = within(item).getByText("⌘S");
		await settleMotion();
		const itemRect = item.getBoundingClientRect();
		const hintRect = hint.getBoundingClientRect();
		// 힌트 오른쪽 끝이 라벨보다 뒤(justify-between 로 우측 정렬).
		const label = within(item).getByText("저장");
		await expect(hintRect.left).toBeGreaterThan(label.getBoundingClientRect().right);
		await expect(itemRect.right - hintRect.right).toBeLessThan(24); // 항목 우측 패딩 안쪽에 붙어 있다
	},
};

/**
 * 단축키 힌트는 `Kbd` 로 그려지되 **접근성 계약은 그대로다**.
 *
 * 5-B 백로그가 남긴 "`Kbd` primitive 도입 시 재검토"의 결론이다. `<kbd>` 는 ARIA role
 * 매핑이 없는 표현 요소라 접근성 트리에 실리는 정보가 **0** 이다 — 원래 판단
 * (`aria-keyshortcuts` 는 팔레트 안에서 동작하지 않는 전역 힌트에 부정확하고, 접근명
 * 합류는 음성 제어의 가시 라벨 일치를 깬다)을 뒤집을 근거가 되지 못한다. 그래서 힌트는
 * 여전히 장식이고, 바뀐 것은 시각 표현뿐이다.
 */
export const ShortcutKbd: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			<CommandItem id="save" shortcut="⌘S" onAction={() => {}}>
				저장
			</CommandItem>
		</Harness>
	),

	play: async () => {
		await openPalette();

		const item = screen.getByRole("menuitem");
		const hint = within(item).getByText("⌘S");

		// 힌트가 <kbd> 로 렌더된다.
		await expect(hint.tagName).toBe("KBD");

		// 그러나 접근성 계약은 그대로 — 래퍼가 여전히 장식이고 접근명에 합류하지 않는다.
		await expect(hint.parentElement?.getAttribute("aria-hidden")).toBe("true");
		await expect(item).toHaveAccessibleName("저장");
	},
};

/**
 * 회귀 가드 — **조건부 슬롯이 빈 껍데기를 남기지 않는다**.
 *
 * 호출자는 `icon={권한 && <Icon/>}` · `shortcut={isMac && "⌘K"}` 처럼 쓰고, 그때 넘어오는
 * `false`/`null` 은 "주지 않은 것"과 같아야 한다(공용 `hasContent` 계약). `!== undefined`
 * 로만 판정하면 두 자리 모두 빈 래퍼를 렌더하는데, 특히 단축키는 `Kbd` 가 키캡(테두리·배경·
 * 패딩)을 그리므로 **아무것도 없는 상자**가 눈에 보인다. 자식 수와 총 폭을 생략 케이스와
 * 절대 대조한다 — 높이만 재면 빈 래퍼가 폭 0 일 때 통과한다.
 */
export const FalsySlotsCollapse: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			{/* 기준 — 슬롯을 아예 주지 않은 것 */}
			<CommandItem id="omitted" onAction={() => {}}>
				생략
			</CommandItem>

			{/* 조건부 렌더가 만든 값 — 위와 같은 결과여야 한다 */}
			<CommandItem id="falsy" icon={false} shortcut={null} onAction={() => {}}>
				falsy
			</CommandItem>
		</Harness>
	),

	play: async () => {
		await openPalette();

		const omitted = screen.getByRole("menuitem", { name: "생략" });
		const falsy = screen.getByRole("menuitem", { name: "falsy" });

		// 라벨 열 하나만 남는다 — 빈 icon/shortcut 래퍼가 형제로 끼면 안 된다.
		await expect(omitted.children).toHaveLength(1);
		await expect(falsy.children, "falsy 슬롯이 빈 래퍼를 렌더했습니다.").toHaveLength(1);

		// 키캡이 그려지지 않았다 — Kbd 는 빈 children 이어도 테두리 상자를 만든다.
		await expect(falsy.querySelector("kbd"), "falsy shortcut 이 빈 키캡을 그렸습니다.").toBeNull();
	},
};

/**
 * 아이콘은 장식 — 글리프 이름이 항목 접근명에 섞이지 않는다.
 */
export const DecorativeIcon: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Harness>
			<CommandItem id="settings" icon={<StoryIcon name="settings" />} onAction={() => {}}>
				설정
			</CommandItem>
		</Harness>
	),

	play: async () => {
		await openPalette();

		const item = screen.getByRole("menuitem");
		await expect(item).toHaveAccessibleName("설정");
		await expect(item).not.toHaveAccessibleName(/settings/);
	},
};

/** 한글 조합을 취소하는 Escape 로는 닫히지 않는다. Safari 는 `keyCode` 229 만 남긴다. */
export const ComposingEscapeKeepsOpen: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Harness />,
	play: async () => {
		openChangeSpy.mockClear();
		await openPalette();
		openChangeSpy.mockClear();
		const input = screen.getByRole("textbox", { name: "명령 검색" });
		const press = (keyCode: number) =>
			input.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true, keyCode } as KeyboardEventInit),
			);
		press(229);
		await new Promise((resolve) => setTimeout(resolve, 100));
		// 화면만 보면 닫히는 움직임이 도는 동안은 아직 보인다.
		await expect(openChangeSpy).not.toHaveBeenCalled();
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
		press(27);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	},
};

/** 골라져 있는 줄의 글. 없으면 `null` */
const pickedRow = () => document.querySelector("[data-key][data-focused]")?.textContent ?? null;
const paletteInput = () => screen.getByRole<HTMLInputElement>("textbox", { name: "명령 검색" });

/** 입력기가 알리는 대로 글을 바꾼다. 진짜 입력기를 부를 수 없는 고침(`insertReplacementText`, 붙여넣기)을 만든다. */
const editTo = async (value: string, inputType: string) => {
	const input = paletteInput();
	input.dispatchEvent(new InputEvent("beforeinput", { inputType, bubbles: true, cancelable: true }));
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
	input.dispatchEvent(new InputEvent("input", { inputType, bubbles: true }));
	await waitFor(() => expect(input).toHaveValue(value));
};

const MEETINGS = ["회의", "회의록 열기", "주간 회의"];
const Meetings = ({ names = MEETINGS }: { names?: readonly string[] }) =>
	names.map((name) => (
		<CommandItem key={name} id={name} onAction={() => actionSpy(name)}>
			{name}
		</CommandItem>
	));

/** 열자마자 첫 줄이 골라져 있어 Enter 로 바로 실행한다. 입력칸은 포커스를 쥔다. */
export const FirstRowIsPicked: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness>
			<CommandItem id="off" isDisabled onAction={() => actionSpy("off")}>
				막힌 것
			</CommandItem>
			<Meetings />
		</Harness>
	),
	play: async () => {
		actionSpy.mockClear();
		await openPalette();
		await waitFor(() => expect(pickedRow()).toBe("회의"));
		await expect(paletteInput()).toHaveFocus();
		const row = screen.getByRole("menuitem", { name: "회의" });
		await waitFor(() => expect(paletteInput()).toHaveAttribute("aria-activedescendant", row.id));
		await userEvent.keyboard("{Enter}");
		await expect(actionSpy.mock.calls).toEqual([["회의"]]);
	},
};

/**
 * 글이 어떻게 바뀌어도 첫 결과가 골라져 있다.
 *
 * macOS 의 WKWebView 는 한글의 마지막 글자를 바꿀 때 조합 이벤트 없이 `insertReplacementText` 를 보낸다. react-aria 는 그것과 지우기,
 * 붙여넣기에서 고른 줄을 비워, 「회의」 를 치고 누른 Enter 가 듣지 않았다.
 */
export const EveryEditKeepsAPick: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness>
			<Meetings />
		</Harness>
	),
	play: async () => {
		actionSpy.mockClear();
		await openPalette();
		for (const [value, inputType, first] of [
			["회", "insertText", "회의"],
			["회의", "insertReplacementText", "회의"],
			["회의록", "insertFromPaste", "회의록 열기"],
			["회의", "deleteContentBackward", "회의"],
			["주간", "insertReplacementText", "주간 회의"],
			["회의록", "historyUndo", "회의록 열기"],
			["", "deleteByCut", "회의"],
			["없는 것", "insertFromPaste", null],
			["주", "deleteContentBackward", "주간 회의"],
		] as const) {
			await editTo(value, inputType);
			await waitFor(() => expect(pickedRow(), `${inputType} ${value}`).toBe(first));
		}
		// 낭독기에는 조금 뒤에 알린다. 바로 알리면 방금 지운 글자를 읽는 것이 끊긴다.
		const row = screen.getByRole("menuitem", { name: "주간 회의" });
		await expect(paletteInput()).not.toHaveAttribute("aria-activedescendant", row.id);
		await waitFor(() => expect(paletteInput()).toHaveAttribute("aria-activedescendant", row.id), { timeout: 3000 });
		await userEvent.keyboard("{Enter}");
		await expect(actionSpy.mock.calls).toEqual([["주간 회의"]]);
	},
};

/** 입력칸 안에서 커서를 옮기거나 다시 눌러도 고른 줄이 남는다. */
export const CaretMovesKeepThePick: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness>
			<Meetings />
		</Harness>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		actionSpy.mockClear();
		await openPalette();
		await waitFor(() => expect(paletteInput()).toHaveFocus());
		await user.keyboard("회의{ArrowDown}");
		await waitFor(() => expect(pickedRow()).toBe("회의록 열기"));
		await user.keyboard("{ArrowLeft}");
		await waitFor(() => expect(pickedRow()).toBe("회의록 열기"));
		await user.keyboard("{ArrowLeft}");
		await expect(paletteInput().selectionStart).toBe(0);
		await user.click(paletteInput());
		await waitFor(() => expect(pickedRow()).toBe("회의록 열기"));
		await user.keyboard("{Enter}");
		await expect(actionSpy.mock.calls).toEqual([["회의록 열기"]]);
	},
};

/** 글자를 확정하는 Enter 는 실행하지 않는다. Safari 는 그 키를 `keyCode` 229 로만 알린다. */
export const ComposingEnterDoesNotRun: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness>
			<Meetings />
		</Harness>
	),
	play: async () => {
		actionSpy.mockClear();
		await openPalette();
		await editTo("회", "insertText");
		await waitFor(() => expect(pickedRow()).toBe("회의"));
		const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
		Object.defineProperty(enter, "keyCode", { value: 229 });
		paletteInput().dispatchEvent(enter);
		paletteInput().dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
		await settleMotion();
		await expect(actionSpy).not.toHaveBeenCalled();
		await expect(screen.getByRole("dialog")).toBeInTheDocument();
		await userEvent.keyboard("{Enter}");
		await expect(actionSpy.mock.calls).toEqual([["회의"]]);
	},
};

const rankSpy = fn();

/** 앱의 순위: 짧은 이름이 먼저고, 이름에 글이 없어도 보인다. */
const Ranked = () => {
	const [isOpen, setOpen] = useState(true);
	const [text, setText] = useState("");
	const names = text === "" ? MEETINGS : ["추천", ...MEETINGS.filter((name) => name.includes(text)).reverse()];
	return (
		<CommandPalette
			shortcut={null}
			isOpen={isOpen}
			onOpenChange={setOpen}
			filter="none"
			inputValue={text}
			onInputChange={(next) => {
				rankSpy(next);
				setText(next);
			}}
			defaultFocusedKey="회의록 열기"
		>
			<Meetings names={names} />
		</CommandPalette>
	);
};

/** 앱이 거르고 순서를 정한다. 부품은 준 대로 보이고 첫 줄을 고른다. 글이 비면 앱이 정한 줄이다. */
export const AppDecidesTheRows: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Ranked />,
	play: async () => {
		rankSpy.mockClear();
		actionSpy.mockClear();
		await screen.findByRole("dialog");
		await waitFor(() => expect(pickedRow()).toBe("회의록 열기"));
		await userEvent.keyboard("{ArrowDown}");
		await waitFor(() => expect(pickedRow()).toBe("주간 회의"));
		await editTo("회", "insertText");
		await expect(rankSpy.mock.calls).toEqual([["회"]]);
		await waitFor(() => expect(pickedRow()).toBe("추천"));
		await expect(screen.getAllByRole("menuitem").map((row) => row.textContent)).toEqual([
			"추천",
			"주간 회의",
			"회의록 열기",
			"회의",
		]);
		await editTo("", "deleteContentBackward");
		await waitFor(() => expect(pickedRow()).toBe("회의록 열기"));
	},
};

const LONG_MESSAGE =
	"다음 주 월요일 오전에 들어오는 책은 모두 마흔두 상자이고 그 가운데 열두 상자는 어린이 서가로 바로 가야 하니 입고할 때 먼저 갈라 주세요. 나머지는 수요일에 정리합니다.";

const WideItems = () => (
	<CommandSection label="메시지">
		<CommandItem id="short" description="이서연 · 공지" end="어제" onAction={() => actionSpy("short")}>
			책 배송이 늦어집니다
		</CommandItem>
		<CommandItem id="long" description="박도윤 · 입고" end="3일 전" onAction={() => actionSpy("long")}>
			{LONG_MESSAGE}
		</CommandItem>
		<CommandItem
			id="crowded"
			icon={<StoryIcon name="folderOpen" />}
			end="도서관 납품 일정 조율과 계약서 검토를 함께 하는 채널"
			onAction={() => actionSpy("crowded")}
		>
			계약서 검토에서 나온 질문과 답을 모아 둔 세션
		</CommandItem>
	</CommandSection>
);

/** 둘째 줄과 줄 끝의 흐린 글. 찾은 글이 길면 두 줄까지 보이고, 줄 끝의 글은 줄의 절반을 넘지 않는다. */
export const WideRows: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness defaultOpen paletteProps={{ filter: "none", className: "max-w-96" }}>
			<WideItems />
		</Harness>
	),
	play: async () => {
		actionSpy.mockClear();
		// 이름은 눈에 보이는 차례로 읽힌다.
		const short = await screen.findByRole("menuitem", { name: "책 배송이 늦어집니다 이서연 · 공지 어제" });
		await settleMotion();
		const description = within(short).getByText("이서연 · 공지");
		const title = within(short).getByText("책 배송이 늦어집니다");
		const end = within(short).getByText("어제");
		for (const quiet of [description, end]) {
			await expect(getComputedStyle(quiet).color).toBe(uiColor("muted"));
			await expect(Number.parseFloat(getComputedStyle(quiet).fontSize)).toBeLessThan(
				Number.parseFloat(getComputedStyle(title).fontSize),
			);
		}
		await expect(description.getBoundingClientRect().top).toBeGreaterThanOrEqual(title.getBoundingClientRect().bottom);

		const rows = screen.getAllByRole("menuitem");
		for (const row of rows) {
			const style = getComputedStyle(row);
			const inner = row.getBoundingClientRect().right - Number.parseFloat(style.paddingRight);
			const last = row.lastElementChild!.getBoundingClientRect();
			await expect(Math.abs(last.right - inner)).toBeLessThan(1);
			await expect(row.firstElementChild!.getBoundingClientRect().right).toBeLessThanOrEqual(last.left);
			await expect(row.scrollWidth).toBe(row.clientWidth);
		}

		const long = screen.getByText(LONG_MESSAGE);
		await expect(Math.round(long.clientHeight / Number.parseFloat(getComputedStyle(long).lineHeight))).toBe(2);
		await expect(long.scrollHeight).toBeGreaterThan(long.clientHeight);

		const crowded = screen.getByText(/^도서관 납품/);
		await expect(crowded.getBoundingClientRect().width).toBeLessThanOrEqual(rows[2]!.getBoundingClientRect().width / 2);

		await userEvent.keyboard("{Enter}");
		await expect(actionSpy).toHaveBeenCalledExactlyOnceWith("short");
	},
};

/** 거르기는 줄의 이름과 별칭으로만 한다. 둘째 줄과 줄 끝의 글까지 보면 「어제」 를 친 사람이 온갖 줄을 본다. */
export const QuietTextIsNotSearched: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness defaultOpen>
			<WideItems />
		</Harness>
	),
	play: async () => {
		const input = await screen.findByRole("textbox", { name: "명령 검색" });
		await userEvent.type(input, "어제");
		await waitFor(() =>
			expect(screen.queryAllByRole("menuitem").map((row) => row.textContent)).toEqual(["검색 결과가 없습니다"]),
		);
		await userEvent.clear(input);
		await userEvent.type(input, "배송");
		await waitFor(() => expect(screen.getAllByRole("menuitem")).toHaveLength(1));
	},
};

/** 입력칸 옆에 둔 메뉴는 찾기 창의 목록이 아니다. 찾는 글로 걸러지지 않고, 방향키를 스스로 받는다. */
export const InputEnd: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Harness
			defaultOpen
			paletteProps={{
				inputEnd: (
					<Menu trigger={<Button size="sm" buttonStyle="plain" label="모든 채널" />}>
						<MenuItem onAction={() => actionSpy("공지만")}>공지만</MenuItem>
						<MenuItem onAction={() => actionSpy("입고만")}>입고만</MenuItem>
					</Menu>
				),
			}}
		/>
	),
	play: async () => {
		actionSpy.mockClear();
		openChangeSpy.mockClear();
		const input = await screen.findByRole("textbox", { name: "명령 검색" });
		await settleMotion();
		const button = screen.getByRole("button", { name: "모든 채널" });
		await expect(input.getBoundingClientRect().right).toBeLessThanOrEqual(button.getBoundingClientRect().left);
		await userEvent.type(input, "문서");
		await waitFor(() => expect(screen.getAllByRole("menuitem")).toHaveLength(1));

		await userEvent.click(button);
		const first = await screen.findByRole("menuitem", { name: "공지만" });
		await expect(screen.getByRole("menuitem", { name: "입고만" })).toBeVisible();
		await waitFor(() => expect(first.closest("[role=menu]")!.contains(document.activeElement)).toBe(true));
		await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
		await waitFor(() => expect(actionSpy).toHaveBeenCalledOnce());
		await expect(actionSpy.mock.lastCall![0]).toMatch(/만$/);
		// 메뉴를 닫아도 찾기 창은 열려 있고 친 글도 그대로다.
		await waitFor(() => expect(screen.queryByRole("menuitem", { name: "공지만" })).toBeNull());
		await expect(openChangeSpy).not.toHaveBeenCalled();
		await expect(input).toHaveValue("문서");
	},
};

/** 불러오는 동안에는 「없다」 고 하지 않는다. 이미 있는 줄은 그대로 두어 깜빡이지 않는다. */
export const Loading: Story = {
	parameters: { controls: { disable: true } },
	render: function Render() {
		const [step, setStep] = useState(0);
		return (
			<CommandPalette
				isOpen
				onOpenChange={() => {}}
				filter="none"
				isLoading={step < 2}
				inputEnd={<Button size="sm" label="다음" onClick={() => setStep((now) => now + 1)} />}
			>
				{step === 1 ? <StandardItems /> : null}
			</CommandPalette>
		);
	},
	play: async () => {
		const dialog = await screen.findByRole("dialog");
		const next = within(dialog).getByRole("button", { name: "다음" });
		const input = within(dialog).getByRole("textbox");
		await settleMotion();
		const left = input.getBoundingClientRect().left;
		await expect(within(dialog).getByText("불러오는 중")).toBeVisible();
		await expect(within(dialog).queryByText("검색 결과가 없습니다")).toBeNull();

		await userEvent.click(next);
		await waitFor(() => expect(within(dialog).getAllByRole("menuitem")).toHaveLength(3));
		await expect(within(dialog).queryByText("불러오는 중")).toBeNull();

		await userEvent.click(next);
		await expect(await within(dialog).findByText("검색 결과가 없습니다")).toBeVisible();
		await expect(input.getBoundingClientRect().left).toBe(left);
	},
};

/** `keepOpen` 인 줄은 골라도 창이 그대로다. 포커스와 친 글이 남아 이어서 고르고 칠 수 있다. 다른 줄은 전처럼 닫는다. */
export const KeepOpen: Story = {
	parameters: { controls: { disable: true } },
	render: () => {
		const Pages = () => {
			const [pages, setPages] = useState(1);
			return (
				<Harness defaultOpen paletteProps={{ filter: "none" }}>
					{Array.from({ length: pages * 2 }, (_, index) => (
						<CommandItem key={index} id={index} onAction={() => actionSpy("open")}>
							결과 {index + 1}
						</CommandItem>
					))}
					<CommandItem id="more" keepOpen onAction={() => setPages((now) => now + 1)}>
						더 보기
					</CommandItem>
				</Harness>
			);
		};
		return <Pages />;
	},
	play: async () => {
		actionSpy.mockClear();
		openChangeSpy.mockClear();
		const input = await screen.findByRole("textbox", { name: "명령 검색" });
		await settleMotion();
		await userEvent.type(input, "문서");
		const rows = () => screen.getAllByRole("menuitem").length;
		await expect(rows()).toBe(3);

		await userEvent.click(screen.getByRole("menuitem", { name: "더 보기" }));
		await waitFor(() => expect(rows()).toBe(5));
		await expect(input).toHaveFocus();
		await expect(input).toHaveValue("문서");

		// 줄이 늘어 아래로 밀려도 고르던 줄 그대로라 Enter 로 이어 누를 수 있다.
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "더 보기" })).toHaveAttribute("data-focused"));
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(rows()).toBe(7));
		await expect(input).toHaveFocus();
		await expect(openChangeSpy).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("menuitem", { name: "결과 1" }));
		await expect(actionSpy).toHaveBeenCalledExactlyOnceWith("open");
		await expect(openChangeSpy).toHaveBeenCalledExactlyOnceWith(false);
	},
};

/** 휴대폰에는 Esc 가 없고, 키보드가 올라오면 누를 바깥도 거의 없다. 마우스 기기에는 보이지 않는다. */
export const TouchClose: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Harness defaultOpen />,
	play: async () => {
		openChangeSpy.mockClear();
		const dialog = await screen.findByRole("dialog");
		await expect(within(dialog).queryByRole("button", { name: "닫기" })).toBeNull();
		const commands = await browserCommands();
		// 터치 흉내는 CDP 라 Chromium 에만 있다.
		if (commands === null || engine() !== "chromium") return;
		await commands.emulateTouchDevice(true);
		try {
			const close = await within(dialog).findByRole("button", { name: "닫기" });
			await settleMotion();
			const box = close.getBoundingClientRect();
			// 보이는 것은 작아도 손가락이 닿는 자리는 40px 이다.
			for (const [x, y] of [
				[-19, 0],
				[19, 0],
				[0, -19],
				[0, 19],
			] as const) {
				const hit = document.elementFromPoint(box.left + box.width / 2 + x, box.top + box.height / 2 + y);
				await expect(close.contains(hit)).toBe(true);
			}
			await userEvent.click(close);
			await expect(openChangeSpy).toHaveBeenCalledExactlyOnceWith(false);
		} finally {
			await commands.emulateTouchDevice(false);
		}
	},
};
