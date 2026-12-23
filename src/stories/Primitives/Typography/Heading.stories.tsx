import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Heading } from "../../../primitives/typography/Heading.tsx";
import { plainValue } from "../../test-utils/engine.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Heading> = {
	component: Heading,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["level", "size", "color", "weight", "align", "truncate", "children"] },
	},

	argTypes: {
		level: { control: "select", options: [1, 2, 3, 4, 5, 6] },
		size: { control: "select", options: ["display", "lg", "md", "sm", "title"] },
		color: {
			control: "select",
			options: ["default", "muted", "strong", "inherit", "primary", "danger", "warn", "success", "info"],
		},
		weight: { control: "select", options: ["regular", "medium", "semibold", "bold"] },
		align: { control: "select", options: ["left", "center", "right", "start", "end", "justify"] },
		truncate: { control: "select", options: [false, true, 2, 3, 4, 5, 6] },
		children: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Heading>;

export const Playground: Story = {
	args: {
		level: 2,
		children: "섹션 제목",
	},
};

/**
 * `level` 은 **시맨틱 태그**만 정한다. `size` 를 생략하면 레벨에 맞는 시각 크기가 따라온다.
 * h4~h6 이 전부 `title` 인 것은 16/600 아래의 제목 토큰이 없기 때문이다(새 토큰 0).
 */
export const Levels: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Heading level={1} data-testid="level-1">
				h1 — heading-lg 28
			</Heading>
			<Heading level={2} data-testid="level-2">
				h2 — heading-md 24
			</Heading>
			<Heading level={3} data-testid="level-3">
				h3 — heading-sm 20
			</Heading>
			<Heading level={4} data-testid="level-4">
				h4 — title 16
			</Heading>
			<Heading level={5} data-testid="level-5">
				h5 — title 16
			</Heading>
			<Heading level={6} data-testid="level-6">
				h6 — title 16
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "level-1", tagName: "H1", fontSize: "28px", fontWeight: "600" },
			{ id: "level-2", tagName: "H2", fontSize: "20px", fontWeight: "600" },
			{ id: "level-3", tagName: "H3", fontSize: "20px", fontWeight: "600" },
			{ id: "level-4", tagName: "H4", fontSize: "16px", fontWeight: "600" },
			{ id: "level-5", tagName: "H5", fontSize: "16px", fontWeight: "600" },
			{ id: "level-6", tagName: "H6", fontSize: "16px", fontWeight: "600" },
		];

		for (const { id, tagName, fontSize, fontWeight } of expected) {
			const element = canvas.getByTestId(id);
			await expect(element.tagName).toBe(tagName);

			const style = getComputedStyle(element);
			await expect(style.fontSize).toBe(fontSize);
			await expect(style.fontWeight).toBe(fontWeight);
			// 제목 기본색 — on-surface-title(neutral-10). Text 의 기본색(body)과 다르다.
			await expect(style.color).toBe(uiColor("fg"));
		}
	},
};

/** `size` 는 **시각 스케일**만 정한다 — 36/28/24/20/16 램프. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Heading level={2} size="display" data-testid="size-display">
				display 36
			</Heading>
			<Heading level={2} size="lg" data-testid="size-lg">
				heading-lg 28
			</Heading>
			<Heading level={2} size="md" data-testid="size-md">
				heading-md 24
			</Heading>
			<Heading level={2} size="sm" data-testid="size-sm">
				heading-sm 20
			</Heading>
			<Heading level={2} size="title" data-testid="size-title">
				title 16
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "size-display", fontSize: "28px", fontWeight: "600", lineHeight: "36.4px" },
			{ id: "size-lg", fontSize: "28px", fontWeight: "600", lineHeight: "36.4px" },
			{ id: "size-md", fontSize: "20px", fontWeight: "600", lineHeight: "26px" },
			{ id: "size-sm", fontSize: "20px", fontWeight: "600", lineHeight: "26px" },
			{ id: "size-title", fontSize: "16px", fontWeight: "600", lineHeight: "20.8px" },
		];

		for (const { id, fontSize, fontWeight, lineHeight } of expected) {
			const style = getComputedStyle(canvas.getByTestId(id));
			await expect(style.fontSize).toBe(fontSize);
			await expect(style.fontWeight).toBe(fontWeight);
			await expect(plainValue(style.lineHeight)).toBe(lineHeight);
			// 모든 시각 크기가 같은 태그(h2)에서 나온다 — 시각이 시맨틱을 끌고 다니지 않는다.
			await expect(canvas.getByTestId(id).tagName).toBe("H2");
		}
	},
};

/**
 * 이 컴포넌트의 핵심 계약: **시맨틱(level)과 시각(size)이 서로를 끌고 다니지 않는다.**
 * 카드 안의 `h1`(작게)·랜딩의 `h4`(크게) 같은 정당한 조합이 전부 가능해야 한다.
 */
export const LevelSizeSplit: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Heading level={1} size="title" data-testid="split-small-h1">
				h1 인데 title 크기 (카드 안 페이지 제목)
			</Heading>
			<Heading level={4} size="display" data-testid="split-large-h4">
				h4 인데 display 크기 (랜딩 히어로)
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const smallH1 = canvas.getByTestId("split-small-h1");
		await expect(smallH1.tagName).toBe("H1");
		await expect(getComputedStyle(smallH1).fontSize).toBe("16px");
		await expect(getComputedStyle(smallH1).fontWeight).toBe("600");

		const largeH4 = canvas.getByTestId("split-large-h4");
		await expect(largeH4.tagName).toBe("H4");
		await expect(getComputedStyle(largeH4).fontSize).toBe("28px");
		await expect(getComputedStyle(largeH4).fontWeight).toBe("600");
	},
};

/** 색 축은 `Text` 와 같다 — 기본값만 `on-surface-title` 로 다르다. */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Heading level={3} size="title" data-testid="color-default">
				default — on-surface-title
			</Heading>
			<Heading level={3} size="title" color="muted" data-testid="color-muted">
				muted
			</Heading>
			<Heading level={3} size="title" color="strong" data-testid="color-strong">
				strong
			</Heading>
			<Heading level={3} size="title" color="primary" data-testid="color-primary">
				primary
			</Heading>
			<Heading level={3} size="title" color="danger" data-testid="color-danger">
				danger
			</Heading>
			<Heading level={3} size="title" color="warn" data-testid="color-warn">
				warn
			</Heading>
			<Heading level={3} size="title" color="success" data-testid="color-success">
				success
			</Heading>
			<Heading level={3} size="title" color="info" data-testid="color-info">
				info
			</Heading>

			<div className="text-success-text" data-testid="inherit-parent">
				<Heading level={3} size="title" color="inherit" data-testid="color-inherit">
					inherit — 부모(success) 색
				</Heading>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected: Record<string, string> = {
			"color-default": uiColor("fg"),
			"color-muted": uiColor("muted"),
			"color-strong": uiColor("fg"),
			"color-primary": uiColor("accent-text"),
			"color-danger": uiColor("danger-text"),
			"color-warn": uiColor("warn-text"),
			"color-success": uiColor("success-text"),
			"color-info": uiColor("info-text"),
		};

		for (const [id, color] of Object.entries(expected)) {
			await expect(getComputedStyle(canvas.getByTestId(id)).color).toBe(color);
		}

		const parentColor = getComputedStyle(canvas.getByTestId("inherit-parent")).color;
		await expect(parentColor).toBe(uiColor("success-text"));
		await expect(getComputedStyle(canvas.getByTestId("color-inherit")).color).toBe(parentColor);
	},
};

/**
 * weight·align 은 `Text` 와 같은 매핑을 공유한다.
 * 여기서 다시 재는 이유는 매핑이 아니라 **`Heading` 이 그 축을 실제로 전달하는지**다.
 */
export const WeightAndAlign: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-80">
			<Heading level={3} size="title" weight="regular" data-testid="weight-regular">
				weight=regular 400 (토큰 기본 600 을 덮는다)
			</Heading>
			<Heading level={3} size="title" weight="bold" data-testid="weight-bold">
				weight=bold 700
			</Heading>
			<Heading level={3} size="title" align="center" data-testid="align-center">
				가운데 정렬
			</Heading>
			<Heading level={3} size="title" align="end" data-testid="align-end">
				끝 정렬
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(getComputedStyle(canvas.getByTestId("weight-regular")).fontWeight).toBe("400");
		await expect(getComputedStyle(canvas.getByTestId("weight-bold")).fontWeight).toBe("700");
		await expect(getComputedStyle(canvas.getByTestId("align-center")).textAlign).toBe("center");
		await expect(getComputedStyle(canvas.getByTestId("align-end")).textAlign).toBe("end");
	},
};

/** 제목도 카드·사이드바에서 잘린다. 1줄·2줄 모두 기하로 잰다. */
export const Truncate: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-60 flex-col gap-4">
			<Heading level={3} size="title" truncate data-testid="truncate-one">
				한 줄로 잘리는 아주 긴 제목입니다 넘치면 말줄임표
			</Heading>
			<Heading level={3} size="title" truncate={2} data-testid="truncate-two">
				두 줄에서 잘리는 긴 제목입니다. 좁은 폭에서 세 줄 이상이 되도록 충분히 길게 적어 둔 문장입니다.
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const one = canvas.getByTestId("truncate-one");
		const oneStyle = getComputedStyle(one);
		await expect(oneStyle.whiteSpace).toBe("nowrap");
		await expect(oneStyle.textOverflow).toBe("ellipsis");
		await expect(one.scrollWidth).toBeGreaterThan(one.clientWidth);

		// title 의 line-height 는 20.8px → 2줄 = 41.6px
		const two = canvas.getByTestId("truncate-two");
		await expect(getComputedStyle(two).webkitLineClamp).toBe("2");
		await expect(two.getBoundingClientRect().height).toBeCloseTo(41.6, 1);
		await expect(two.scrollHeight).toBeGreaterThan(two.clientHeight);
	},
};

/** `className` 이 기본 클래스를 덮되 유실시키지 않는지 양방향으로 잰다. */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Heading level={2} className="text-title text-accent-text" data-testid="merge-override">
				className 이 size·color 를 덮는다
			</Heading>
			<Heading level={2} align="center" className="underline" data-testid="merge-keep">
				겹치지 않는 className
			</Heading>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const override = getComputedStyle(canvas.getByTestId("merge-override"));
		await expect(override.fontSize).toBe("16px");
		await expect(override.color).toBe(uiColor("accent-text"));

		const keep = getComputedStyle(canvas.getByTestId("merge-keep"));
		await expect(keep.fontSize).toBe("20px");
		await expect(keep.color).toBe(uiColor("fg"));
		await expect(keep.textAlign).toBe("center");
		await expect(keep.textDecorationLine).toBe("underline");
	},
};

/** 나머지 prop 은 DOM 으로 그대로 흐른다 — `aria-labelledby` 배선에 `id` 가 필요하다. */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<section aria-labelledby="section-title">
			<Heading level={2} id="section-title" data-testid="rest-target" data-role="passthrough">
				섹션 제목
			</Heading>
		</section>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const target = canvas.getByTestId("rest-target");
		await expect(target.id).toBe("section-title");
		await expect(target.getAttribute("data-role")).toBe("passthrough");
		// id 가 실제로 랜드마크 접근명이 되는지까지 확인한다(전달만으로는 부족).
		await expect(canvas.getByRole("region", { name: "섹션 제목" })).toBeInTheDocument();
	},
};

/** 화면을 바꾼 뒤 포커스를 옮기는 제목. 키보드로 옮겨도 링이 없고, 누를 수 있게 만든 제목에는 남는다. */
export const FocusTarget: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Heading level={1} tabIndex={-1}>
				화면 제목
			</Heading>
			<Heading level={2} tabIndex={0}>
				누르는 제목
			</Heading>
		</>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 마지막 입력이 키보드여야 `focus()` 가 `:focus-visible` 이 된다.
		await userEvent.tab();
		await expect(getComputedStyle(canvas.getByRole("heading", { level: 2 })).outlineStyle).not.toBe("none");

		const title = canvas.getByRole("heading", { level: 1 });
		title.focus();
		await expect(title).toHaveFocus();
		await expect(getComputedStyle(title).outlineStyle).toBe("none");
	},
};
