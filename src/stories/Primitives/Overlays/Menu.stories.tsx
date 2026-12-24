import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { Menu, MenuItem, MenuSection, MenuSeparator } from "../../../primitives/menu/Menu.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Menu> = {
	component: Menu,

	tags: ["autodocs"],

	// 배치 prop 만 컨트롤로 노출(trigger·children·className 은 제외).
	parameters: {
		controls: {
			include: ["placement", "offset"],
		},
	},

	argTypes: {
		placement: {
			control: "select",
			options: ["top", "top start", "top end", "bottom", "bottom start", "bottom end", "start", "end"],
		},
		offset: { control: "number" },
	},
};

export default meta;

type Story = StoryObj<typeof Menu>;

// onAction 스파이는 모듈 스코프에 둔다 — render 안에서 만들면 play 가 참조할 수 없어
// "호출됐는지"를 단언하지 못한다. 각 play 시작 시 mockClear() 로 초기화한다.
const actionSpy = fn();

export const Playground: Story = {
	render: (args) => (
		<Menu {...args} trigger={<Button label="더보기" />}>
			<MenuItem>편집</MenuItem>
			<MenuItem>복제</MenuItem>
		</Menu>
	),

	play: async () => {
		// 초기: 닫힘
		await expect(screen.queryByRole("menu")).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "더보기" }));

		const menu = await screen.findByRole("menu");
		await expect(menu).toBeInTheDocument();
		await expect(screen.getAllByRole("menuitem")).toHaveLength(2);

		// 항목 클릭 → 메뉴가 닫힌다
		await userEvent.click(screen.getByRole("menuitem", { name: "편집" }));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

export const ItemAction: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem onAction={actionSpy}>실행</MenuItem>
		</Menu>
	),

	play: async () => {
		actionSpy.mockClear();

		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		await userEvent.click(screen.getByRole("menuitem", { name: "실행" }));

		// onAction 이 정확히 1회 호출되고 메뉴가 닫힌다
		await waitFor(() => expect(actionSpy).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

export const DisabledItem: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem isDisabled onAction={actionSpy}>
				비활성
			</MenuItem>
			<MenuItem>활성</MenuItem>
		</Menu>
	),

	play: async () => {
		actionSpy.mockClear();

		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		const disabled = screen.getByRole("menuitem", { name: "비활성" });
		await expect(disabled).toHaveAttribute("data-disabled");

		await userEvent.click(disabled);

		// 클릭 직후 한 틱 settle 시켜 "아직 안 일어남"이 아니라 "일어나지 않음"을 확인한다
		await screen.findByRole("menuitem", { name: "비활성" });

		// 비활성 항목은 onAction 이 호출되지 않고 메뉴도 닫히지 않는다
		await expect(actionSpy).not.toHaveBeenCalled();
		await expect(screen.getByRole("menu")).toBeInTheDocument();
	},
};

export const WithIcon: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem icon={<StoryIcon name="pencil" />}>편집</MenuItem>
			<MenuItem icon={<StoryIcon name="trash" />} color="danger">
				삭제
			</MenuItem>
		</Menu>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		// 아이콘 글리프 이름("edit"/"delete")이 접근명에 섞이지 않는다.
		// 주의: 이 단언은 `Icon` 이 스스로 aria-hidden 을 다는 것만으로도 통과한다 —
		// MenuItem 의 aria-hidden 래퍼를 지켜주지는 못한다. 그건 DecorativeIconSlot 담당.
		await expect(screen.getByRole("menuitem", { name: "편집" })).toBeInTheDocument();
		await expect(screen.getByRole("menuitem", { name: "삭제" })).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — `icon` 슬롯의 "무조건 장식" 계약.
 *
 * `MenuItem` 은 아이콘을 `aria-hidden` 래퍼로 감싼다. `Icon` 이 T2 이후 스스로
 * `aria-hidden` 을 달게 되면서 `WithIcon` 스토리는 **래퍼를 지워도 통과**하게 됐다
 * (실증 완료) — 즉 그 스토리는 더 이상 래퍼의 가드가 아니다.
 *
 * 여기서는 `Icon` 의 자체 보호를 받지 못하는 노드(`alt` 를 가진 `<img>`)를 슬롯에
 * 넣는다. 래퍼가 없으면 접근명이 "회사 로고 설정" 이 되므로 이 스토리는 실패한다.
 */
export const DecorativeIconSlot: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			{/* 1x1 투명 GIF — 네트워크 없이 alt 를 가진 진짜 img 를 만든다 */}
			<MenuItem
				icon={
					<img alt="회사 로고" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" />
				}
			>
				설정
			</MenuItem>
		</Menu>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		const item = screen.getByRole("menuitem");

		// 슬롯이 장식을 강제하므로 img 의 alt 는 접근명에 합류하지 않는다.
		await expect(item).toHaveAccessibleName("설정");
		await expect(item).not.toHaveAccessibleName(/회사 로고/);
	},
};

export const WithSectionsAndSeparator: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuSection label="문서">
				<MenuItem>편집</MenuItem>
				<MenuItem>복제</MenuItem>
			</MenuSection>
			<MenuSeparator />
			<MenuItem color="danger">삭제</MenuItem>
		</Menu>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		await expect(screen.getByText("문서")).toBeInTheDocument();
		await expect(screen.getByRole("separator")).toBeInTheDocument();
		await expect(screen.getAllByRole("menuitem")).toHaveLength(3);
	},
};

export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem>기본</MenuItem>
			<MenuItem color="danger">위험</MenuItem>
			<MenuItem color="success">성공</MenuItem>
		</Menu>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		// color 가 실제로 클래스에 반영되는지 단언한다.
		// (title/텍스트만 확인하면 color 를 cva 에 안 넘겨도 통과한다)
		await expect(screen.getByRole("menuitem", { name: "기본" })).toHaveClass("ui:text-fg");
		await expect(screen.getByRole("menuitem", { name: "위험" })).toHaveClass("ui:text-danger-text");
		await expect(screen.getByRole("menuitem", { name: "성공" })).toHaveClass("ui:text-success-text");
	},
};

export const KeyboardNavigation: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem>첫째</MenuItem>
			<MenuItem onAction={actionSpy}>둘째</MenuItem>
		</Menu>
	),

	play: async () => {
		actionSpy.mockClear();

		// 키보드로 연다 — 포커스 전략이 여는 수단에 따라 갈리기 때문이다.
		// useMenuTrigger 는 Enter·Space·ArrowDown 이면 `toggle('first')`, 마우스(pointerType "mouse")면
		// `open(null)` 이라 `autoFocus: state.focusStrategy || true` 가 `true` 가 된다. react-aria 3.50
		// 에서는 `true` 도 첫 항목에 포커스가 갔지만 3.54 에서는 **메뉴 컨테이너**에 머문다(실측). 그래서 "열리자마자 첫 항목" 계약은 그것을 약속하는 경로(키보드)로만 잰다.
		screen.getByRole("button", { name: "열기" }).focus();
		await userEvent.keyboard("{Enter}");
		await screen.findByRole("menu");

		await waitFor(() => expect(screen.getByRole("menuitem", { name: "첫째" })).toHaveFocus());

		// ArrowDown 으로 다음 항목으로 이동
		await userEvent.keyboard("{ArrowDown}");
		await waitFor(() => expect(screen.getByRole("menuitem", { name: "둘째" })).toHaveFocus());

		// Enter 로 포커스된 항목이 실행되고 메뉴가 닫힌다
		await userEvent.keyboard("{Enter}");
		await waitFor(() => expect(actionSpy).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

export const EscapeCloses: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Menu trigger={<Button label="열기" />}>
			<MenuItem>첫째</MenuItem>
			<MenuItem>둘째</MenuItem>
		</Menu>
	),

	play: async () => {
		await userEvent.click(screen.getByRole("button", { name: "열기" }));
		await screen.findByRole("menu");

		// Esc 로 닫힘 (Enter 활성화 검증은 KeyboardNavigation 에서 커버)
		await userEvent.keyboard("{Escape}");
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	},
};

const viewSpy = fn();

/** 단축키는 오른쪽, 켠 항목은 체크, 막힌 까닭은 글 아래다. 셋 다 낭독기에 이름과 따로 전해진다. */
export const ShortcutsAndChecks: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Menu trigger={<Button label="보기" />}>
			<MenuItem shortcut="⌘S">저장</MenuItem>
			<MenuItem isDisabled disabledReason="권한이 없습니다">
				삭제
			</MenuItem>
			<MenuSection label="표시" selectionMode="multiple" defaultSelectedKeys={["ruler"]} onSelectionChange={viewSpy}>
				<MenuItem id="ruler">눈금자</MenuItem>
				<MenuItem id="grid">격자</MenuItem>
			</MenuSection>
		</Menu>
	),
	play: async () => {
		viewSpy.mockClear();
		await userEvent.click(screen.getByRole("button", { name: "보기" }));
		const save = await screen.findByRole("menuitem", { name: "저장" });
		await expect(save).toHaveAccessibleDescription("⌘S");
		const key = within(save).getByText("⌘S");
		await expect(getComputedStyle(key).color).toBe(uiColor("muted"));
		await expect(save.getBoundingClientRect().right - key.getBoundingClientRect().right).toBeLessThan(16);

		const blocked = screen.getByRole("menuitem", { name: "삭제" });
		await expect(blocked).toHaveAccessibleDescription("권한이 없습니다");

		const ruler = screen.getByRole("menuitemcheckbox", { name: "눈금자" });
		const grid = screen.getByRole("menuitemcheckbox", { name: "격자" });
		await expect(ruler).toHaveAttribute("aria-checked", "true");
		await expect(ruler.querySelector('[data-icon="check"]')).not.toBeNull();
		await expect(grid.querySelector('[data-icon="check"]')).toBeNull();
		// 꺼진 항목도 체크 자리를 비워 두 글이 나란히 선다.
		const left = (el: HTMLElement, text: string) => within(el).getByText(text).getBoundingClientRect().left;
		await expect(left(grid, "격자")).toBe(left(ruler, "눈금자"));

		await userEvent.click(grid);
		await expect(viewSpy).toHaveBeenCalledTimes(1);
		await expect([...(viewSpy.mock.calls[0]![0] as Set<string>)]).toEqual(["ruler", "grid"]);
	},
};

/** `start` 와 `end` 를 붙이면 단추의 그쪽 끝에 맞춘다. 안 붙이면 가운데다. */
export const Alignment: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex justify-center gap-60 px-60">
			{(["bottom start", "bottom", "bottom end"] as const).map((placement) => (
				<Menu key={placement} placement={placement} trigger={<Button label={placement} />}>
					<MenuItem>이름이 꽤 긴 항목이라 단추보다 넓다</MenuItem>
				</Menu>
			))}
		</div>
	),
	play: async () => {
		const open = async (name: string) => {
			const trigger = screen.getByRole("button", { name });
			const button = trigger.getBoundingClientRect();
			await userEvent.click(trigger);
			const panel = (await screen.findByRole("menu")).parentElement!;
			await waitFor(() => expect(panel).toHaveAttribute("data-placement", "bottom"));
			const box = panel.getBoundingClientRect();
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			return { button, box };
		};

		const start = await open("bottom start");
		await expect(Math.abs(start.box.left - start.button.left)).toBeLessThan(1);
		const end = await open("bottom end");
		await expect(Math.abs(end.box.right - end.button.right)).toBeLessThan(1);
		const middle = await open("bottom");
		await expect(
			Math.abs((middle.box.left + middle.box.right - middle.button.left - middle.button.right) / 2),
		).toBeLessThan(1);
	},
};

/** Tab 은 메뉴를 닫고 단추로 돌아간다. 거기서 다음 Tab 이 이어진다. */
export const TabLeaves: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Menu trigger={<Button label="열기" />}>
				<MenuItem>첫째</MenuItem>
				<MenuItem>둘째</MenuItem>
			</Menu>
			<Button label="다음" />
		</>
	),
	play: async () => {
		const opener = screen.getByRole("button", { name: "열기" });
		for (const key of ["{Tab}", "{Shift>}{Tab}{/Shift}"]) {
			opener.focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(screen.getByRole("menuitem", { name: "첫째" })).toHaveFocus());
			await userEvent.keyboard(key);
			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			await waitFor(() => expect(opener).toHaveFocus());
		}
		await userEvent.tab();
		await expect(screen.getByRole("button", { name: "다음" })).toHaveFocus();
	},
};
