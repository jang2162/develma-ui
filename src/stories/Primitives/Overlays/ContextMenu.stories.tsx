import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { ContextMenu } from "../../../primitives/context-menu/ContextMenu.tsx";
import { menuPanelCva } from "../../../primitives/menu/menu.styles.ts";
import { MenuItem, MenuSection, MenuSeparator } from "../../../primitives/menu/Menu.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const meta: Meta<typeof ContextMenu> = {
	component: ContextMenu,

	tags: ["autodocs"],

	// 조작 가능한 prop 만 노출(children·items·className·onOpenChange 제외).
	parameters: {
		controls: { include: ["label", "placement", "offset", "isDisabled"] },
	},

	argTypes: {
		label: { control: "text" },
		placement: { control: "select", options: ["bottom start", "bottom end", "top start", "top end"] },
		offset: { control: "number" },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof ContextMenu>;

// 스파이는 모듈 스코프에 둔다 — render 안에서 만들면 play 가 참조할 수 없다.
const actionSpy = fn();

/** 우클릭 대상 영역. 크기를 고정해 좌표 단언이 뷰포트에 흔들리지 않게 한다. */
const Area = ({ children = "우클릭 영역" }: { children?: string }) => (
	<div className="bg-track grid h-24 w-60 place-items-center">{children}</div>
);

const items = (
	<>
		<MenuItem onAction={actionSpy}>편집</MenuItem>
		<MenuSeparator />
		<MenuItem color="danger">삭제</MenuItem>
	</>
);

/**
 * 실제 우클릭. 실측으로 `userEvent.pointer` 의 `[MouseRight]` 가 `contextmenu`
 * 이벤트(`button=2`)를 발생시키는 것을 확인했다 — 속성만 보는 tautology 가 아니라
 * 브라우저가 내는 진짜 이벤트로 검증한다.
 */
const rightClickAt = async (el: Element, clientX: number, clientY: number) => {
	await userEvent.pointer([{ target: el, coords: { clientX, clientY } }, { keys: "[MouseRight]" }]);
};

/** 트리거 래퍼(우리가 렌더하는 요소) — 영역 텍스트의 부모의 부모. */
const triggerOf = (areaText = "우클릭 영역") => {
	const wrapper = screen.getByText(areaText).parentElement;
	if (wrapper === null) throw new Error("트리거 래퍼를 찾지 못했다");

	return wrapper;
};

export const Playground: Story = {
	render: (args) => (
		<ContextMenu {...args} items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await expect(screen.queryByRole("menu")).toBeNull();

		await rightClickAt(screen.getByText("우클릭 영역"), 120, 90);

		await expect(await screen.findByRole("menu")).toBeInTheDocument();
		await expect(screen.getAllByRole("menuitem")).toHaveLength(2);
		await expect(screen.getByRole("separator")).toBeInTheDocument();

		// 항목 실행 → 닫힘
		await userEvent.click(screen.getByRole("menuitem", { name: "편집" }));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** 계약 1 — 우클릭으로 열리고 브라우저 native 메뉴는 억제된다. */
export const RightClickOpens: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		// native 컨텍스트 메뉴 억제를 실측한다 — preventDefault 를 빼면 브라우저 메뉴가
		// 우리 메뉴 위에 뜬다(실사용 결함). 이벤트를 직접 디스패치해 defaultPrevented 를 읽는다.
		const contextMenuEvent = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
		trigger.dispatchEvent(contextMenuEvent);
		await expect(contextMenuEvent.defaultPrevented).toBe(true);

		await expect(await screen.findByRole("menu")).toBeInTheDocument();
	},
};

/**
 * 계약 9 — 커서 좌표에 배치된다.
 *
 * `left`/`top` 을 **절대값**으로 단언한다. 상대 비교(예: "0 보다 크다")는 좌표 배선이
 * 통째로 끊겨도 통과한다.
 */
export const PositionedAtCursor: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 140, 100);

		const menu = await screen.findByRole("menu");
		const panel = menu.parentElement;
		if (panel === null) throw new Error("패널을 찾지 못했다");

		// offset=0 · placement="bottom start" · 앵커 높이 1px → left = x, top = y + 1
		await waitFor(() => expect(panel.style.left).toBe("140px"));
		await expect(panel.style.top).toBe("101px");
	},
};

/**
 * 재사용 가드 — 패널이 `menuPanelCva()`(즉 `OVERLAY_SURFACE_BASE`)를 소비한다.
 *
 * 클래스 대조만 두면 같은 값을 인라인으로 복제해도 통과하므로, 기존 `Menu` 패널의
 * 계산 스타일과 **절대값으로** 함께 대조한다(참조 스와치 방식). 두 표면이 갈리는 순간
 * 이 가드가 실패한다.
 */
export const ReusesMenuPanelSurface: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 100, 80);

		const menu = await screen.findByRole("menu");
		const panel = menu.parentElement;
		if (panel === null) throw new Error("패널을 찾지 못했다");

		// (a) 우리가 방출한 클래스 — 공유 cva 를 실제로 호출했는가
		await expect(panel).toHaveClass(...menuPanelCva().split(" "));

		// (b) 계산 결과 절대값 — 인라인 복제로 값이 갈리면 잡힌다
		const style = getComputedStyle(panel);
		await expect(style.borderRadius).toBe("8px");
		await expect(style.padding).toBe("4px");
		await expect(style.borderTopWidth).toBe("1px");
	},
};

/**
 * 계약 2 — **키보드로 열린다(필수 경로).** `Shift+F10`
 *
 * 우클릭만 지원하면 키보드 사용자는 이 메뉴에 **원리적으로 도달할 수 없다**.
 * 실측: `Shift+F10` 은 `keydown key="F10" shiftKey=true` 로 도달하고
 * **`code` 는 `"Unknown"`** 이다 — 구현이 `e.code` 로 판정하면 이 가드가 통과하지 않는다.
 */
export const ShiftF10Opens: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		// 래퍼가 포커스 가능해야 키 이벤트가 여기로 온다 — tabIndex 가 없으면
		// focus() 가 먹지 않아 이 단언에서 먼저 깨진다(키보드 경로의 전제).
		trigger.focus();
		await expect(trigger).toHaveFocus();

		await expect(screen.queryByRole("menu")).toBeNull();

		await userEvent.keyboard("{Shift>}{F10}{/Shift}");

		await expect(await screen.findByRole("menu")).toBeInTheDocument();
		// 열리면 첫 항목에 포커스 — 키보드만으로 항목까지 도달한다
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "편집" })).toHaveFocus());
	},
};

/** 계약 2 — 컨텍스트 메뉴 키(`ContextMenu`)로도 열린다. */
export const ContextMenuKeyOpens: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();
		trigger.focus();
		await expect(trigger).toHaveFocus();

		await userEvent.keyboard("{ContextMenu}");

		await expect(await screen.findByRole("menu")).toBeInTheDocument();
	},
};

/**
 * 계약 5 — 닫히면 트리거로 포커스가 돌아온다.
 *
 * 복귀가 없으면 메뉴를 닫은 키보드 사용자는 포커스를 잃고 문서 처음으로 떨어진다.
 *
 * **이 동작은 RAC `Menu` 내부의 `FocusScope` 가 제공한다** — 우리 코드에는 복귀 로직이 없다.
 * 처음엔 "standalone 이니 RAC 가 안 해 줄 것"이라 보고 effect 를 넣었으나, 변이 테스트에서
 * 그것을 지워도 이 가드가 통과해 죽은 코드임이 드러났다(실측 후 제거). 그래서 이 가드의 역할은
 * **업스트림 의존을 잠그는 것**이다 — RAC 가 이 동작을 바꾸면 여기서 깨진다.
 */
export const FocusReturnsToTrigger: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		// (a) Esc 로 닫을 때
		trigger.focus();
		await userEvent.keyboard("{ContextMenu}");
		await screen.findByRole("menu");
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await waitFor(() => expect(trigger).toHaveFocus());

		// (b) 항목을 실행해 닫을 때
		actionSpy.mockClear();
		trigger.focus();
		await userEvent.keyboard("{ContextMenu}");
		await screen.findByRole("menu");
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(actionSpy).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
		await waitFor(() => expect(trigger).toHaveFocus());
	},
};

/**
 * 계약 6 — 패널에 접근명이 있다.
 *
 * RAC 는 패널에 `role="dialog"` 를 자동으로 붙인다. 기존 `Menu` 는 트리거
 * 버튼의 라벨이 접근명이 되지만 컨텍스트 메뉴의 트리거는 "영역"이라 이름이 없다 —
 * `label` 배선이 없으면 **무명 dialog** 가 된다.
 */
export const PanelAccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu label="파일 메뉴" items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 110, 85);
		await screen.findByRole("menu");

		await expect(screen.getByRole("dialog")).toHaveAccessibleName("파일 메뉴");
		await expect(screen.getByRole("menu")).toHaveAccessibleName("파일 메뉴");
	},
};

/** 계약 6 — `label` 을 주지 않아도 기본 접근명이 붙는다(무명 dialog 방지). */
export const DefaultAccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 110, 85);
		await screen.findByRole("menu");

		await expect(screen.getByRole("dialog")).toHaveAccessibleName("컨텍스트 메뉴");
	},
};

/** 계약 7 — Esc 로 닫힌다. */
export const EscapeCloses: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 100, 80);
		await screen.findByRole("menu");

		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** 계약 7 — 바깥을 클릭하면 닫힌다. */
export const OutsideClickCloses: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 100, 80);
		await screen.findByRole("menu");

		await userEvent.click(document.body);
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

/** `isDisabled` — 포인터·키보드 **양쪽** 경로가 함께 막힌다(한쪽만 막으면 무증상으로 남는다). */
export const DisabledDoesNotOpen: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu isDisabled items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		await rightClickAt(screen.getByText("우클릭 영역"), 100, 80);
		// 한 틱 settle 시켜 "아직 안 열림"이 아니라 "열리지 않음"을 확인한다
		await screen.findByText("우클릭 영역");
		await expect(screen.queryByRole("menu")).toBeNull();

		trigger.focus();
		await userEvent.keyboard("{ContextMenu}");
		await userEvent.keyboard("{Shift>}{F10}{/Shift}");
		await screen.findByText("우클릭 영역");
		await expect(screen.queryByRole("menu")).toBeNull();
	},
};

/**
 * 계약 3 — 트리거가 **키보드로 도달 가능**하고 포커스 링이 실제로 보인다.
 *
 * `--tw-outline-style` 을 **직접** 읽는다. `outlineStyle` 은 포커스되지 않은 요소에서 항상
 * `"none"` 이라 `outline-none` 회귀를 구분하지 못하고, 커스텀 프로퍼티는 `@property … inherits:false`
 * 라 조상에서 전파되지도 않는다 — 세 상태(`outline-none`→`none` · 유틸리티 없음→`solid` ·
 * `outline-0`→`solid`)를 이 값으로만 구분할 수 있다.
 */
export const TriggerFocusRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		// 프로그래매틱 focus() 는 focus-visible 을 켜지 않는다 — 실제 Tab 으로 도달해야 한다.
		(document.activeElement as HTMLElement | null)?.blur?.();
		await userEvent.tab();
		await expect(trigger).toHaveFocus();

		await expect(getComputedStyle(trigger).getPropertyValue("--tw-outline-style").trim()).toBe("solid");
		await waitFor(() => expect(getComputedStyle(trigger).outlineWidth).toBe("2px"));
	},
};

/**
 * 트리거가 "메뉴가 딸려 있다"는 사실을 보조기술에 알린다.
 *
 * 키보드로 도달할 수 있어도(`tabIndex=0`) 힌트가 없으면 스크린리더 사용자는 그 정지점에서
 * **무엇을 할 수 있는지 알 수 없다** — `Shift+F10` 을 눌러 볼 이유가 없다. 도달 가능성과
 * 발견 가능성은 다른 문제다.
 *
 * `aria-expanded` 는 쓰지 않는다: 이 트리거는 "펼침 상태를 가진 버튼"이 아니고, 활성화(Enter)로
 * 열리지도 않는다. `aria-haspopup` 만으로 "컨텍스트 메뉴가 있음"을 알린다.
 */
export const TriggerAnnouncesMenu: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu items={items}>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		const trigger = triggerOf();

		await expect(trigger).toHaveAttribute("aria-haspopup", "menu");

		// 열림 상태를 버튼처럼 표현하지 않는다
		await expect(trigger).not.toHaveAttribute("aria-expanded");
	},
};

/** 항목·섹션·아이콘이 기존 `Menu` 것 그대로 동작한다. */
export const WithSectionsAndIcons: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<ContextMenu
			items={
				<>
					<MenuSection label="문서">
						<MenuItem icon={<StoryIcon name="pencil" />}>편집</MenuItem>
						<MenuItem icon={<StoryIcon name="copy" />}>복제</MenuItem>
					</MenuSection>
					<MenuSeparator />
					<MenuItem color="danger" icon={<StoryIcon name="trash" />}>
						삭제
					</MenuItem>
				</>
			}
		>
			<Area />
		</ContextMenu>
	),

	play: async () => {
		await rightClickAt(screen.getByText("우클릭 영역"), 90, 70);
		await screen.findByRole("menu");

		await expect(screen.getByText("문서")).toBeInTheDocument();
		await expect(screen.getAllByRole("menuitem")).toHaveLength(3);

		// 아이콘 글리프가 접근명을 오염시키지 않는다(MenuItem 의 장식 슬롯 계약)
		await expect(screen.getByRole("menuitem", { name: "편집" })).toBeInTheDocument();

		// color 가 cva 에 실제로 닿는다
		await expect(screen.getByRole("menuitem", { name: "삭제" })).toHaveClass("ui:text-danger-text");
	},
};
