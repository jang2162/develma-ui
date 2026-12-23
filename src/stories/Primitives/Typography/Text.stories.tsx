import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Text } from "../../../primitives/typography/Text.tsx";
import { plainValue } from "../../test-utils/engine.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Text> = {
	component: Text,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["as", "size", "color", "weight", "align", "truncate", "children"] },
	},

	argTypes: {
		as: { control: "select", options: ["span", "p", "div", "strong", "em", "small"] },
		size: { control: "select", options: ["xs", "sm", "md", "lg"] },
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

type Story = StoryObj<typeof Text>;

export const Playground: Story = {
	args: {
		children: "본문 텍스트입니다. 크기·색·굵기·정렬을 prop 으로 고릅니다.",
		size: "md",
		color: "default",
	},
};

/** size 축은 12/14/16/18 단조 증가 램프다(caption·body-sm·body-md·body-lg). */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			<Text as="p" size="xs" data-testid="size-xs">
				xs — caption 12
			</Text>
			<Text as="p" size="sm" data-testid="size-sm">
				sm — body-sm 14
			</Text>
			<Text as="p" size="md" data-testid="size-md">
				md — body-md 16 (기본)
			</Text>
			<Text as="p" size="lg" data-testid="size-lg">
				lg — body-lg 18
			</Text>
			<Text as="p" data-testid="size-default">
				size 생략 = md
			</Text>
		</div>
	),

	// 절대값 고정 — 상대 비교(sm < lg)는 매핑 스왑을 못 잡는다.
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "size-xs", fontSize: "12px", lineHeight: "18px" },
			{ id: "size-sm", fontSize: "12px", lineHeight: "18px" },
			{ id: "size-md", fontSize: "14px", lineHeight: "21px" },
			{ id: "size-lg", fontSize: "16px", lineHeight: "20.8px" },
			{ id: "size-default", fontSize: "14px", lineHeight: "21px" },
		];

		for (const { id, fontSize, lineHeight } of expected) {
			const style = getComputedStyle(canvas.getByTestId(id));
			await expect(style.fontSize).toBe(fontSize);
			await expect(plainValue(style.lineHeight)).toBe(lineHeight);
			// 역할 토큰이 번들한 weight — body 계열은 전부 400 이다.
			await expect(style.fontWeight).toBe("400");
		}
	},
};

/** 무채색 3톤(default·muted·strong) + semantic 6색 + 상속(inherit). */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Text as="p" data-testid="color-default">
				default — on-surface-body
			</Text>
			<Text as="p" color="muted" data-testid="color-muted">
				muted — on-surface-caption
			</Text>
			<Text as="p" color="strong" data-testid="color-strong">
				strong — on-surface-accent
			</Text>
			<Text as="p" color="primary" data-testid="color-primary">
				primary
			</Text>
			<Text as="p" color="danger" data-testid="color-danger">
				danger
			</Text>
			<Text as="p" color="warn" data-testid="color-warn">
				warn
			</Text>
			<Text as="p" color="success" data-testid="color-success">
				success
			</Text>
			<Text as="p" color="info" data-testid="color-info">
				info
			</Text>

			{/* inherit 은 색 클래스를 방출하지 않는다 → 부모 색을 그대로 받는다.
			    색 표면(Alert·Toast·Badge) 안에 놓일 때 대비가 깨지지 않게 하는 opt-out 이다. */}
			<div className="text-warn-text" data-testid="inherit-parent">
				<Text as="p" color="inherit" data-testid="color-inherit">
					inherit — 부모(warn) 색을 따른다
				</Text>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 라이트 모드 시맨틱 토큰 실값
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

		// inherit: 절대값 + 참조(부모) 대조 양쪽. "클래스가 없다"로 재면 아무것도 지키지 못한다.
		const parentColor = getComputedStyle(canvas.getByTestId("inherit-parent")).color;
		await expect(parentColor).toBe(uiColor("warn-text"));
		await expect(getComputedStyle(canvas.getByTestId("color-inherit")).color).toBe(parentColor);
	},
};

/** align 은 기존 `TEXT_ALIGN` 타입을 그대로 소비한다. */
export const Alignment: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-80">
			<Text as="p" align="left" data-testid="align-left">
				왼쪽 정렬
			</Text>
			<Text as="p" align="center" data-testid="align-center">
				가운데 정렬
			</Text>
			<Text as="p" align="right" data-testid="align-right">
				오른쪽 정렬
			</Text>
			<Text as="p" align="start" data-testid="align-start">
				시작 정렬(논리)
			</Text>
			<Text as="p" align="end" data-testid="align-end">
				끝 정렬(논리)
			</Text>
			<Text as="p" align="justify" data-testid="align-justify">
				양쪽 정렬은 긴 문단에서만 의미가 있다. 이 문장은 두 줄 이상이 되도록 충분히 길게 적어 둔 것이다.
			</Text>
			<Text as="p" data-testid="align-none">
				align 생략 — 상속(start)
			</Text>
		</div>
	),

	// 6값 전수 — 일부만 재면 매핑 오타(end: "text-start")가 통과한다.
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected: Record<string, string> = {
			"align-left": "left",
			"align-center": "center",
			"align-right": "right",
			"align-start": "start",
			"align-end": "end",
			"align-justify": "justify",
			// 생략 시 클래스를 방출하지 않으므로 초기값 start 가 남는다.
			"align-none": "start",
		};

		for (const [id, textAlign] of Object.entries(expected)) {
			await expect(getComputedStyle(canvas.getByTestId(id)).textAlign).toBe(textAlign);
		}
	},
};

/**
 * weight 는 primitive 램프(400/500/600/700)를 노출한다.
 * 생략하면 클래스를 방출하지 않아 **역할 토큰이 번들한 weight** 가 그대로 산다.
 */
export const Weights: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Text as="p" weight="regular" data-testid="weight-regular">
				regular 400
			</Text>
			<Text as="p" weight="medium" data-testid="weight-medium">
				medium 500
			</Text>
			<Text as="p" weight="semibold" data-testid="weight-semibold">
				semibold 600
			</Text>
			<Text as="p" weight="bold" data-testid="weight-bold">
				bold 700
			</Text>
			<Text as="p" data-testid="weight-none">
				생략 — 역할 토큰의 400
			</Text>
		</div>
	),

	// 유틸리티(font-*)와 역할 토큰의 번들 weight 는 특이도가 같다 → 소스 순서가 승패를 정한다.
	// 추정하지 않고 절대값으로 고정한다.
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(getComputedStyle(canvas.getByTestId("weight-regular")).fontWeight).toBe("400");
		await expect(getComputedStyle(canvas.getByTestId("weight-medium")).fontWeight).toBe("500");
		await expect(getComputedStyle(canvas.getByTestId("weight-semibold")).fontWeight).toBe("600");
		await expect(getComputedStyle(canvas.getByTestId("weight-bold")).fontWeight).toBe("700");
		await expect(getComputedStyle(canvas.getByTestId("weight-none")).fontWeight).toBe("400");
	},
};

/** `as` 는 렌더 태그만 바꾼다 — 스타일은 축이 정한다. */
export const Elements: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Text data-testid="el-default">as 생략 — span</Text>
			<Text as="p" data-testid="el-p">
				p — 단락
			</Text>
			<Text as="div" data-testid="el-div">
				div — 블록
			</Text>
			<Text as="strong" data-testid="el-strong">
				strong — 중요도 시맨틱
			</Text>
			<Text as="strong" weight="bold" data-testid="el-strong-bold">
				strong + weight=bold
			</Text>
			<Text as="em" data-testid="el-em">
				em — 강조 시맨틱
			</Text>
			<Text as="small" data-testid="el-small">
				small
			</Text>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected: Record<string, string> = {
			"el-default": "SPAN",
			"el-p": "P",
			"el-div": "DIV",
			"el-strong": "STRONG",
			"el-em": "EM",
			"el-small": "SMALL",
		};

		for (const [id, tagName] of Object.entries(expected)) {
			await expect(canvas.getByTestId(id).tagName).toBe(tagName);
		}

		// <strong> 은 그대로 굵다. 역할 토큰은 굵기를 정하지 않는다.
		await expect(getComputedStyle(canvas.getByTestId("el-strong")).fontWeight).toBe("700");
		await expect(getComputedStyle(canvas.getByTestId("el-strong-bold")).fontWeight).toBe("700");

		// em 은 기울임(UA)이 유지된다 — 역할 토큰은 font-style 을 건드리지 않는다.
		await expect(getComputedStyle(canvas.getByTestId("el-em")).fontStyle).toBe("italic");
		// small 의 UA font-size(smaller)는 size 축이 이긴다.
		await expect(getComputedStyle(canvas.getByTestId("el-small")).fontSize).toBe("14px");
	},
};

/** `truncate` — `true` 는 1줄 말줄임, 숫자는 그 줄 수의 line-clamp. */
export const Truncate: Story = {
	parameters: { controls: { disable: true } },

	// 컨테이너는 일부러 flex 가 아니다 — flex 자식은 blockify 되어 인라인 span 도 말줄임이
	// 동작하므로, flex 안에서 재면 `block` 방출 가드가 장식이 된다.
	render: () => (
		<div className="w-44 [&>*]:mb-4">
			<Text truncate data-testid="truncate-one">
				한 줄로 잘리는 아주 긴 텍스트입니다. 넘치는 부분은 말줄임표로 표시됩니다.
			</Text>
			<Text as="p" truncate={3} data-testid="truncate-three">
				세 줄에서 잘리는 긴 텍스트입니다. 줄 수를 넘어가는 내용은 말줄임표와 함께 감춰집니다. 이 문단은 좁은 폭에서 최소
				네 줄 이상이 되도록 충분히 길게 작성되어 있습니다. 그래야 클램프가 실제로 동작하는지 잴 수 있습니다.
			</Text>
			{/* 줄 수 매핑 전수 — 하나만 재면 `5: "line-clamp-4"` 같은 오타가 통과한다 */}
			{([2, 4, 5, 6] as const).map((lines) => (
				<Text as="p" key={lines} truncate={lines} data-testid={`truncate-map-${lines}`}>
					{lines}줄 클램프 매핑 확인용 텍스트입니다. 좁은 폭에서 여섯 줄을 넘기도록 충분히 길게 적어 둔 문장이며, 각
					값이 제 줄 수로 잘리는지 절대값으로 잽니다. 문장을 더 이어 붙여 길이를 확보합니다.
				</Text>
			))}

			<Text as="p" truncate={false} data-testid="truncate-false">
				truncate=false — 잘리지 않는다
			</Text>
			<Text as="p" data-testid="truncate-none">
				truncate 생략 — 잘리지 않는다
			</Text>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 1줄: span 기본이라 block 을 함께 방출하지 않으면 overflow 가 무효가 된다(비치환 인라인 박스).
		const one = canvas.getByTestId("truncate-one");
		const oneStyle = getComputedStyle(one);
		await expect(oneStyle.display).toBe("block");
		await expect(oneStyle.whiteSpace).toBe("nowrap");
		await expect(oneStyle.textOverflow).toBe("ellipsis");
		await expect(oneStyle.overflowX).toBe("hidden");
		await expect(one.scrollWidth).toBeGreaterThan(one.clientWidth);

		// 3줄: 높이가 정확히 3줄(line-height 21 × 3 = 63)로 고정된다.
		// 3줄: display 는 단언하지 않는다 — Chromium 이 표준 line-clamp 구현 위에서
		// `-webkit-box` 를 `flow-root` 로 계산해(실측) 브라우저 구현 세부에 묶이기 때문이다.
		// 대신 클램프 값과 **기하**(line-height 21 × 3줄)를 절대값으로 고정한다.
		const three = canvas.getByTestId("truncate-three");
		const threeStyle = getComputedStyle(three);
		await expect(threeStyle.webkitLineClamp).toBe("3");
		await expect(threeStyle.webkitBoxOrient).toBe("vertical");
		await expect(threeStyle.overflow).toBe("hidden");
		await expect(three.getBoundingClientRect().height).toBeCloseTo(63, 1);
		await expect(three.scrollHeight).toBeGreaterThan(three.clientHeight);

		// 나머지 줄 수도 전수 — 클램프 값과 높이(21 × n)를 함께 잰다.
		for (const lines of [2, 4, 5, 6] as const) {
			const element = canvas.getByTestId(`truncate-map-${lines}`);
			await expect(getComputedStyle(element).webkitLineClamp).toBe(String(lines));
			await expect(element.getBoundingClientRect().height).toBeCloseTo(21 * lines, 1);
		}

		const falsy = canvas.getByTestId("truncate-false");
		await expect(getComputedStyle(falsy).webkitLineClamp).toBe("none");
		await expect(getComputedStyle(falsy).whiteSpace).toBe("normal");

		const none = canvas.getByTestId("truncate-none");
		await expect(getComputedStyle(none).webkitLineClamp).toBe("none");
		await expect(getComputedStyle(none).textOverflow).toBe("clip");
	},
};

/**
 * `className` 이 기본 클래스를 **덮되 유실시키지 않는지** 양방향으로 잰다.
 * (`tests/TypeApplication` 의 twMerge 유실 가드와 같은 결 — 이쪽은 컴포넌트 단이다.)
 */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			{/* 호출자가 이긴다: size·color 둘 다 교체 */}
			<Text as="p" size="md" className="text-title text-danger-text font-normal" data-testid="merge-override">
				className 이 size·color 를 덮는다
			</Text>
			{/* 겹치지 않는 클래스를 주면 기본 클래스가 살아남는다 */}
			<Text as="p" size="md" align="center" className="underline" data-testid="merge-keep">
				겹치지 않는 className 은 기본값을 유실시키지 않는다
			</Text>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const override = getComputedStyle(canvas.getByTestId("merge-override"));
		await expect(override.fontSize).toBe("16px");
		await expect(override.color).toBe(uiColor("danger-text"));

		const keep = getComputedStyle(canvas.getByTestId("merge-keep"));
		await expect(keep.fontSize).toBe("14px");
		await expect(keep.color).toBe(uiColor("fg"));
		await expect(keep.textAlign).toBe("center");
		await expect(keep.textDecorationLine).toBe("underline");
	},
};

/** 나머지 prop 은 DOM 으로 그대로 흐른다(3-A 가 남긴 rest 누락 결함 계열 방지). */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Text as="p" id="text-rest" data-testid="rest-target" data-role="passthrough" aria-describedby="text-desc">
				rest passthrough
			</Text>
			<Text as="p" id="text-desc" size="xs" color="muted">
				설명 텍스트
			</Text>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const target = canvas.getByTestId("rest-target");
		await expect(target.id).toBe("text-rest");
		await expect(target.getAttribute("data-role")).toBe("passthrough");
		await expect(target.getAttribute("aria-describedby")).toBe("text-desc");
	},
};
