import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";

import { SystemIcon } from "../../../icons/SystemIcon.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { Menu, MenuItem } from "../../../primitives/menu/Menu.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";
import { TRANSPARENT, uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof IconButton> = {
	component: IconButton,

	tags: ["autodocs"],

	// 스타일·상태 prop 만 컨트롤로 노출(아이콘 소스 icon·핸들러·className 은 제외).
	parameters: {
		controls: {
			include: ["label", "size", "color", "shape", "buttonStyle", "loading", "disabled", "disabledMode", "shortcut"],
		},
	},

	argTypes: {
		label: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		color: { control: "select", options: ["primary", "neutral", "danger"] },
		shape: { control: "select", options: ["rounded", "pill", "sharp-corner"] },
		buttonStyle: { control: "select", options: ["solid", "outline", "plain"] },
		loading: { control: "boolean" },
		disabled: { control: "boolean" },
		shortcut: { control: "text" },
		disabledMode: { control: "select", options: ["native", "aria"] },
	},
};

export default meta;

type Story = StoryObj<typeof IconButton>;

export const Playground: Story = {
	args: { icon: <StoryIcon name="home" />, label: "홈" },

	render: (args) => <IconButton {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const btn = canvas.getByRole("button", { name: "홈" });
		await expect(btn).toBeInTheDocument();
		await expect(btn.querySelector('[data-icon="home"]')).not.toBeNull();
	},
};

export const Loading: Story = {
	parameters: { controls: { disable: true } },

	render: () => <IconButton icon={<StoryIcon name="home" />} label="홈" loading />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const btn = canvas.getByRole("button", { name: "홈" });

		await expect(btn).toBeDisabled();
		await expect(btn).toHaveAttribute("aria-busy", "true");
		await expect(btn).toHaveAttribute("data-loading", "true");

		// 아이콘은 사라지지 않고 invisible 로 자리를 지킨다
		await expect(btn.querySelector("span")).toHaveClass("ui:invisible");
	},
};

/** 회귀 가드 — Button.stories 의 LoadingSpinnerSource 와 같은 이유. */
export const LoadingSpinnerSource: Story = {
	parameters: { controls: { disable: true } },

	render: () => <IconButton icon={<StoryIcon name="home" />} label="홈" loading />,

	play: async ({ canvasElement }) => {
		const glyph = canvasElement.querySelector<HTMLElement>('button [data-icon="loader"]');
		await expect(glyph).not.toBeNull();

		await expect(
			getComputedStyle(glyph as HTMLElement).animationName,
			"IconButton 스피너가 Tailwind 기본 animate-spin 을 쓰고 있습니다.",
		).toBe("ui-rotate");
	},
};

export const Disabled: Story = {
	parameters: { controls: { disable: true } },

	render: () => <IconButton icon={<StoryIcon name="home" />} label="홈" disabled />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "홈" })).toBeDisabled();
	},
};

// IconButton label 우선순위 회귀 가드.
//
// rest 스프레드로 함께 넘어오는 aria-label(예: RAC 슬롯이 채워 넣는 영문
// 기본값)이 필수 prop label(접근성 계약)을 덮어써서는 안 된다.
export const LabelOverridesSpreadAriaLabel: Story = {
	parameters: { controls: { disable: true } },

	render: () => {
		// aria-label 은 IconButtonProps 타입에서 Omit 되어 있으므로(런타임 스프레드
		// 회귀를 검증하는 것이 목적) 타입 우회용 spread 로 전달한다.
		const spreadProps = { "aria-label": "Increase" } as Record<string, string>;
		return <IconButton icon={<StoryIcon name="home" />} label="증가" {...spreadProps} />;
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("button", { name: "증가" })).toBeInTheDocument();
		await expect(canvas.queryByRole("button", { name: "Increase" })).not.toBeInTheDocument();
	},
};

/** 정사각이고 높이가 단추와 같다. 색을 안 주면 테두리 없는 회색이다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<IconButton icon={<SystemIcon name="close" />} label="보통" />
			<IconButton icon={<SystemIcon name="close" />} label="작은" size="sm" color="neutral" />
			<IconButton icon={<SystemIcon name="check" />} label="주요" color="primary" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const read = (name: string) =>
			readDensities(canvasElement, (row) => {
				const button = row.getByRole("button", { name });
				return [button.offsetWidth, button.offsetHeight, button.querySelector("[data-icon]")!.clientHeight];
			});
		await expect(read("보통")).toEqual([
			[28, 28, 16],
			[36, 36, 16],
			[44, 44, 20],
		]);
		await expect(read("작은")).toEqual([
			[24, 24, 14],
			[32, 32, 14],
			[40, 40, 18],
		]);
		const look = (name: string) => {
			const style = getComputedStyle(canvasElement.querySelector(`button[aria-label="${name}"]`)!);
			return [style.backgroundColor, style.borderTopColor, style.color];
		};
		await expect(look("보통")).toEqual([TRANSPARENT, TRANSPARENT, uiColor("fg")]);
		await expect(look("작은")).toEqual([uiColor("card"), uiColor("control"), uiColor("fg")]);
		await expect(look("주요")).toEqual([uiColor("accent"), uiColor("accent"), uiColor("on-accent")]);
	},
};

/** 아이콘만으로는 뜻을 모르므로 올리면 이름이 뜬다. 단축키를 함께 보일 수 있고 끌 수도 있다. */
export const TooltipByDefault: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<IconButton icon={<SystemIcon name="undo" />} label="되돌리기" shortcut="⌘Z" />
			<IconButton icon={<SystemIcon name="close" />} label="닫기" tooltip={false} />
			<IconButton icon={<SystemIcon name="info" />} label="정보" tooltip="자세한 설명" />
		</div>
	),
	play: async ({ canvas }) => {
		await userEvent.tab();
		await expect(await screen.findByRole("tooltip")).toHaveTextContent("되돌리기 ⌘Z");
		await userEvent.tab();
		await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
		await expect(canvas.getByRole("button", { name: "닫기" })).toHaveFocus();
		await userEvent.tab();
		await expect(await screen.findByRole("tooltip")).toHaveTextContent("자세한 설명");
		await expect(canvas.getByRole("button", { name: "정보" })).toHaveAccessibleName("정보");
	},
};

/** 툴팁이 감싸고 있어도 메뉴를 연다. */
export const AsMenuTrigger: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Menu trigger={<IconButton icon={<SystemIcon name="chevronDown" />} label="더 보기" />}>
			<MenuItem>항목</MenuItem>
		</Menu>
	),
	play: async ({ canvas }) => {
		const trigger = canvas.getByRole("button", { name: "더 보기" });
		await expect(trigger).toHaveAttribute("aria-haspopup");
		await userEvent.click(trigger);
		await expect(await screen.findByRole("menuitem", { name: "항목" })).toBeInTheDocument();
		await userEvent.keyboard("{Escape}");
	},
};

/**
 * `disabledMode` 는 `IconButton` 이 선언한 prop 이 아니라 `HeadlessButtonProps` 를 통해
 * `{...rest}` 로 흘러간다 — **그 통로가 끊기면 조용히 죽는다**(타입은 `Omit` 에 키가 추가돼도
 * 그 자리에서만 깨지고, 런타임 스프레드가 빠지면 아무 신호가 없다).
 *
 * 계약의 본문은 `Button/AriaDisabled*` 네 가드가 잰다. 여기서는 **통로만** 잠근다 —
 * 같은 스토리의 네이티브 비활성 버튼을 참조로 두어 정반대 값을 단언한다.
 */
export const AriaDisabledModePassesThrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<IconButton icon={<StoryIcon name="close" />} label="네이티브" disabled />
			<IconButton icon={<StoryIcon name="close" />} label="에이리어" disabled disabledMode="aria" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const native = canvas.getByRole("button", { name: "네이티브" });
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-disabled");

		const aria = canvas.getByRole("button", { name: "에이리어" });
		await expect(aria).not.toBeDisabled();
		await expect(aria).toHaveAttribute("aria-disabled", "true");
		await expect(aria).toHaveAttribute("tabindex", "0");
		await expect(aria).toHaveAttribute("data-disabled", "true");
	},
};
