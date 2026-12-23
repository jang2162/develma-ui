import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { hoverCardPanelCva } from "../../../primitives/hover-card/hover-card.styles.ts";
import { HoverCard } from "../../../primitives/hover-card/HoverCard.tsx";
import { hoverTrigger } from "../../test-utils/pointerModality.ts";

const meta: Meta<typeof HoverCard> = {
	component: HoverCard,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["placement", "offset", "delay", "closeDelay", "isDisabled"] },
	},

	argTypes: {
		placement: { control: "select", options: ["top", "bottom", "start", "end"] },
		offset: { control: "number" },
		delay: { control: "number" },
		closeDelay: { control: "number" },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof HoverCard>;

/** 카드 내용 — 상호작용 요소(링크)를 담는다. 이게 `Tooltip` 과 갈리는 지점이다. */
const cardContent = (
	<div data-testid="card-body">
		<p>디자인 시스템 담당</p>
		<a href="#profile">프로필 보기</a>
	</div>
);

const trigger = () => screen.getByRole("link", { name: "@user" });

/** 지연을 0 으로 둬 테스트가 타이머를 기다리지 않게 한다(계약 검증에는 무관한 축이다). */
const Rig = ({ closeDelay = 0, ...rest }: Partial<React.ComponentProps<typeof HoverCard>>) => (
	<div className="p-8">
		<HoverCard content={cardContent} delay={0} closeDelay={closeDelay} {...rest}>
			<a href="#user">@user</a>
		</HoverCard>
		<a href="#next" data-testid="next-link">
			다음 링크
		</a>
	</div>
);

export const Playground: Story = {
	render: (args) => (
		<div className="p-8">
			<HoverCard {...args} content={cardContent}>
				<a href="#user">@user</a>
			</HoverCard>
		</div>
	),

	args: { delay: 0, closeDelay: 300 },

	play: async () => {
		await expect(screen.queryByTestId("card-body")).toBeNull();

		await hoverTrigger(trigger());

		await expect(await screen.findByTestId("card-body")).toBeInTheDocument();
	},
};

/**
 * hover 로 열린다.
 *
 * `hoverTrigger()` 를 쓴다 — `userEvent.hover` 단독은 document 레벨 `pointermove` 를 내지
 * 않아 react-aria 의 pointer modality 게이트를 통과하지 못하고, 그러면 가드가 **실패하는
 * 대신 조용히 약해진다**.
 */
export const HoverOpens: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await expect(screen.queryByTestId("card-body")).toBeNull();

		await hoverTrigger(trigger());

		await expect(await screen.findByTestId("card-body")).toBeInTheDocument();
	},
};

/** 포커스로도 열린다 — 키보드·터치 사용자의 유일한 경로다. */
export const FocusOpens: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await expect(screen.queryByTestId("card-body")).toBeNull();

		trigger().focus();

		await expect(await screen.findByTestId("card-body")).toBeInTheDocument();
	},
};

/**
 * `isNonModal` 계약 (1/3) — 포커스를 훔치지 않는다.
 *
 * modal Popover 는 열릴 때 **패널 자신에게 `focusSafely`** 를 건다. hover 만 했는데
 * 포커스가 카드로 튀면 사용자가 하던 일이 끊긴다.
 *
 * **카드 본문이 아니라 패널을 기준으로 재야 한다.** 처음엔 `card.contains(activeElement)` 로
 * 짰는데 변이 테스트(`isNonModal` 제거)에서 **무증상 통과**했다 — RAC 가 포커스를 주는 대상은
 * 본문을 감싼 **패널**이고, 패널은 본문의 조상이라 `card.contains(패널)` 은 언제나 false 다.
 * 가드가 장식이었던 실제 사례다.
 */
export const DoesNotStealFocus: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		(document.activeElement as HTMLElement | null)?.blur?.();

		await hoverTrigger(trigger());
		const card = await screen.findByTestId("card-body");

		const panel = card.closest("[data-placement]");
		if (panel === null) throw new Error("패널을 찾지 못했다");

		await expect(panel.contains(document.activeElement)).toBe(false);

		// 절대 단언 — hover 만 했으므로 포커스는 문서 기본 위치에 남아 있어야 한다.
		await expect(document.body).toHaveFocus();
	},
};

/**
 * `isNonModal` 계약 (2/3) — 페이지 스크롤을 잠그지 않는다.
 *
 * modal Popover 는 `usePreventScroll` 로 `document.documentElement` 에 `overflow: hidden` 을
 * 넣는다(실측). 마우스를 올린 것만으로 페이지가 얼면 안 된다.
 */
export const DoesNotLockScroll: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await hoverTrigger(trigger());
		await screen.findByTestId("card-body");

		// 절대값으로 단언한다 — 잠금이 걸리면 "hidden" 이 된다.
		await expect(getComputedStyle(document.documentElement).overflow).toBe("visible");
	},
};

/**
 * `isNonModal` 계약 (3/3) — `role="dialog"` 가 붙지 않는다.
 *
 * hover 로 뜨는 정보 카드는 다이얼로그가 아니다. modal 이면 RAC 가 자동으로 붙인다.
 */
export const NoDialogRole: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await hoverTrigger(trigger());
		await screen.findByTestId("card-body");

		await expect(screen.queryByRole("dialog")).toBeNull();
	},
};

/** 패널이 공유 오버레이 표면(`OVERLAY_SURFACE_BASE`)을 소비한다. */
export const ReusesOverlaySurface: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await hoverTrigger(trigger());
		const card = await screen.findByTestId("card-body");

		// 패널은 `data-placement` 를 방출하는 조상이다(RAC Popover). 부모 몇 단계인지에
		// 의존하면 내부 래퍼가 하나 늘 때 가드가 조용히 엉뚱한 요소를 재게 된다.
		const panel = card.closest("[data-placement]");
		if (panel === null) throw new Error("패널을 찾지 못했다");

		// (a) 우리가 방출한 클래스 — 공유 cva 를 실제로 호출했는가
		await expect(panel).toHaveClass(...hoverCardPanelCva().split(" "));

		// (b) 계산 결과 절대값 — 같은 값을 인라인 복제하다 갈리면 잡힌다
		const style = getComputedStyle(panel);
		await expect(style.borderRadius).toBe("8px");
		await expect(style.padding).toBe("12px");
		await expect(style.borderTopWidth).toBe("1px");
	},
};

/** `isDisabled` — 카드만 비활성, 트리거는 정상 동작. */
export const DisabledDoesNotOpen: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig isDisabled />,

	play: async () => {
		await hoverTrigger(trigger());
		await screen.findByRole("link", { name: "@user" });
		await expect(screen.queryByTestId("card-body")).toBeNull();

		trigger().focus();
		await screen.findByRole("link", { name: "@user" });
		await expect(screen.queryByTestId("card-body")).toBeNull();

		// 트리거 자체는 살아 있다
		await expect(trigger()).toHaveFocus();
	},
};

/**
 * WCAG 1.4.13 **Dismissible** (1/2) — 포커스가 `body` 인 상태(순수 마우스 사용자)에서 Esc.
 *
 * RAC 의 Esc 처리는 `useOverlay` 의 `overlayProps.onKeyDown` 이라 **패널 안에서 발생한** 키만
 * 잡는다. hover 로만 연 사용자는 포커스가 패널 밖이므로 그 경로에 걸리지 않는다 — 실측으로
 * "닫히지 않음"을 확인했다. 이 스토리가 정확히 그 상태를 재현한다.
 */
export const EscapeDismissesFromBody: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		await hoverTrigger(trigger());
		await screen.findByTestId("card-body");

		(document.activeElement as HTMLElement | null)?.blur?.();
		await expect(document.body).toHaveFocus();

		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(screen.queryByTestId("card-body")).toBeNull());
	},
};

/** WCAG 1.4.13 **Dismissible** (2/2) — 포커스가 트리거인 상태에서 Esc. */
export const EscapeDismissesFromTrigger: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		trigger().focus();
		await screen.findByTestId("card-body");
		await expect(trigger()).toHaveFocus();

		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(screen.queryByTestId("card-body")).toBeNull());
	},
};

/**
 * WCAG 1.4.13 **Hoverable** — 트리거를 떠나 카드로 포인터를 옮기는 동안 닫히지 않는다.
 *
 * 카드에 링크가 있으니 포인터가 카드에 도달할 수 있어야 한다. `closeDelay` 만으로는 부족하고
 * 카드 자신이 포인터 진입을 붙잡아야 지연이 끝난 뒤에도 열려 있다.
 */
export const HoverableContent: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig closeDelay={100} />,

	play: async () => {
		await hoverTrigger(trigger());
		const card = await screen.findByTestId("card-body");

		// 트리거를 떠나 카드로 이동
		await userEvent.unhover(trigger());
		await hoverTrigger(card);

		// closeDelay(100ms) 를 넉넉히 넘겨 대기 — 붙잡지 못하면 여기서 닫힌다
		await new Promise((resolve) => setTimeout(resolve, 350));

		await expect(screen.getByTestId("card-body")).toBeInTheDocument();

		// 카드 안 링크도 살아 있다
		await expect(screen.getByRole("link", { name: "프로필 보기" })).toBeInTheDocument();
	},
};

/** WCAG 1.4.13 **Persistent** — 저절로 사라지지 않는다(자동 타임아웃 없음). */
export const PersistsWithoutTimeout: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig closeDelay={100} />,

	play: async () => {
		await hoverTrigger(trigger());
		const card = await screen.findByTestId("card-body");
		await hoverTrigger(card);

		// closeDelay 의 여러 배를 기다린다 — 타이머로 자동 닫는 구현이면 사라진다
		await new Promise((resolve) => setTimeout(resolve, 800));

		await expect(screen.getByTestId("card-body")).toBeInTheDocument();
	},
};

/**
 * Tab 진입 — 카드 콘텐츠가 키보드로 도달 가능하다.
 *
 * 카드는 `document.body` 로 포털되므로 탭 순서상 트리거 다음이 아니다. 실측에서
 * Tab 이 카드를 건너뛰고 페이지의 다음 링크로 갔다 — 상호작용 콘텐츠를 담는 컴포넌트에서
 * 이건 "키보드 사용자에게 콘텐츠가 도달 불가"라는 뜻이다.
 */
export const TabEntersCard: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		trigger().focus();
		await screen.findByTestId("card-body");

		await userEvent.tab();

		await waitFor(() => expect(screen.getByRole("link", { name: "프로필 보기" })).toHaveFocus());
	},
};

/**
 * 카드에서 Tab 으로 나가면 닫힌다.
 *
 * 진입만 배선하고 이탈을 빼면 카드가 **열린 채 남는다** — 포커스는 이미 페이지 다른 곳인데
 * 카드가 화면을 가린다.
 */
export const TabOutOfCardCloses: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		trigger().focus();
		await screen.findByTestId("card-body");

		// 트리거 → 카드 안 링크
		await userEvent.tab();
		await waitFor(() => expect(screen.getByRole("link", { name: "프로필 보기" })).toHaveFocus());

		// 카드 안 링크 → 그 다음(카드 밖)
		await userEvent.tab();

		await waitFor(() => expect(screen.queryByTestId("card-body")).toBeNull());
	},
};

/**
 * Esc 로 닫을 때 포커스가 카드 안이면 트리거로 되돌린다.
 *
 * 복귀가 없으면 포커스가 **사라진 요소**에 남아 `body` 로 떨어진다 — 키보드 사용자가 위치를
 * 잃는다(WCAG 2.4.3 결).
 */
export const EscapeRestoresFocusToTrigger: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Rig />,

	play: async () => {
		trigger().focus();
		await screen.findByTestId("card-body");

		await userEvent.tab();
		await waitFor(() => expect(screen.getByRole("link", { name: "프로필 보기" })).toHaveFocus());

		await userEvent.keyboard("{Escape}");

		await waitFor(() => expect(screen.queryByTestId("card-body")).toBeNull());
		await waitFor(() => expect(trigger()).toHaveFocus());
	},
};
