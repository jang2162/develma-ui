import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { Slider } from "../../../primitives/slider/Slider.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta = {
	component: Slider,
	tags: ["autodocs"],
	parameters: {
		controls: {
			include: ["orientation", "minValue", "maxValue", "step", "isDisabled", "showValue"],
		},
	},
	argTypes: {
		orientation: { control: "select", options: ["horizontal", "vertical"] },
		minValue: { control: "number" },
		maxValue: { control: "number" },
		step: { control: "number" },
		isDisabled: { control: "boolean" },
		showValue: { control: "boolean" },
	},
} satisfies Meta<typeof Slider>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	args: { "aria-label": "볼륨", defaultValue: 30, showValue: true },
};

export const SingleValueKeyboard: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="볼륨" defaultValue={30} minValue={0} maxValue={100} step={1} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const thumb = canvas.getByRole("slider", { name: /볼륨/ }) as HTMLInputElement;

		// RAC 는 aria-valuenow 를 명시적으로 찍지 않고 네이티브 input[type=range] 의
		// min/max/value 속성으로 접근성 트리를 위임한다 — 그 실제 속성을 실측한다.
		await expect(thumb).toHaveValue("30");
		await expect(thumb).toHaveAttribute("min", "0");
		await expect(thumb).toHaveAttribute("max", "100");

		thumb.focus();
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(thumb).toHaveValue("31"));

		await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
		await waitFor(() => expect(thumb).toHaveValue("29"));
	},
};

const onChangeEnd = fn();
export const CommitOnChangeEnd: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="볼륨" defaultValue={30} onChangeEnd={onChangeEnd} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const thumb = canvas.getByRole("slider", { name: /볼륨/ }) as HTMLInputElement;
		onChangeEnd.mockClear();
		thumb.focus();
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(onChangeEnd).toHaveBeenCalledWith(31));
	},
};

export const Range: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="가격" defaultValue={[20, 80]} minValue={0} maxValue={100} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const thumbs = canvas.getAllByRole("slider");
		await expect(thumbs).toHaveLength(2);

		const min = canvas.getByRole("slider", { name: "최솟값 가격" }) as HTMLInputElement;
		const max = canvas.getByRole("slider", { name: "최댓값 가격" }) as HTMLInputElement;
		await expect(min).toHaveValue("20");
		await expect(max).toHaveValue("80");

		min.focus();
		await userEvent.keyboard("{ArrowRight}");
		await waitFor(() => expect(min).toHaveValue("21"));
		// 다른 thumb 는 불변
		await expect(max).toHaveValue("80");
	},
};

export const Vertical: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="세로" defaultValue={30} orientation="vertical" />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");
		const thumb = canvas.getByRole("slider", { name: /세로/ });

		// RAC 가 orientation 을 그대로 aria-orientation 에 반영한다(실측).
		await expect(thumb).toHaveAttribute("aria-orientation", "vertical");
		await expect(group).toHaveAttribute("data-orientation", "vertical");

		const track = group.querySelector("[data-slider-track]") as HTMLElement;
		const rect = track.getBoundingClientRect();
		// vertical: 길이 축이 height 다 — 두께(width)보다 훨씬 길다.
		await expect(rect.height).toBeGreaterThan(rect.width);
	},
};

/** 채운 막대와 손잡이 테두리는 진한 강조색이고, 막히면 회색이다. 오류면 손잡이 테두리가 빨갛다. */
export const Look: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-4">
			<Slider aria-label="보통" defaultValue={50} />
			<Slider aria-label="막힘" defaultValue={50} isDisabled />
			<Slider aria-label="오류" defaultValue={50} isInvalid />
		</div>
	),
	play: async ({ canvasElement }) => {
		const read = (name: string) => {
			const group = within(canvasElement).getByRole("group", { name });
			const fill = group.querySelector<HTMLElement>("[data-slider-fill]")!;
			const thumb = group.querySelector<HTMLElement>("[data-slider-thumb]")!;
			return [getComputedStyle(fill).backgroundColor, getComputedStyle(thumb).borderTopColor];
		};
		await expect(read("보통")).toEqual([uiColor("accent"), uiColor("accent")]);
		await expect(read("막힘")).toEqual([uiColor("disabled-fg"), uiColor("disabled-fg")]);
		await expect(read("오류")).toEqual([uiColor("accent"), uiColor("danger-text")]);
	},
};

export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="볼륨" defaultValue={30} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group");
		const track = group.querySelector("[data-slider-track]") as HTMLElement;
		// 단일 값이므로 트랙의 두 번째 자식(첫 번째=fill)이 유일한 thumb 래퍼 div.
		const thumbEl = track.children[1] as HTMLElement;
		const thumbInput = canvas.getByRole("slider", { name: /볼륨/ });

		await userEvent.tab();
		await waitFor(() => expect(thumbInput).toHaveFocus());
		await expect(thumbEl).toHaveAttribute("data-focus-visible", "true");

		await settleTransitions(thumbEl);
		const style = getComputedStyle(thumbEl);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).not.toBe("0px");
	},
};

export const Disabled: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Slider aria-label="볼륨" defaultValue={30} isDisabled />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const thumb = canvas.getByRole("slider", { name: /볼륨/ });
		await expect(thumb).toBeDisabled();
	},
};

export const NameMapping: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex flex-col gap-4">
			<Slider aria-label="단일" defaultValue={10} name="single-name" />
			<Slider aria-label="범위" defaultValue={[10, 20]} name={["range-min", "range-max"]} />
			<Slider aria-label="문자열미적용" defaultValue={[10, 20]} name="ignored" />
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 단독 사용(aria-label 리터럴, Field 미통합) 단일 thumb 는 react-aria 의
		// "aria-label+aria-labelledby 자기참조 합성" 메커니즘 특성상 자기 자신의
		// aria-label 이 두 번 겹쳐 "단일 단일"이 된다(실측, 회귀 아님) — 값/형제
		// thumb 가 섞이는 오염과는 다른 무해한 중복이라 그대로 둔다.
		await expect(canvas.getByRole("slider", { name: "단일 단일" })).toHaveAttribute("name", "single-name");

		const rangeGroup = within(canvas.getByRole("group", { name: "범위" }));
		await expect(rangeGroup.getByRole("slider", { name: "최솟값 범위" })).toHaveAttribute("name", "range-min");
		await expect(rangeGroup.getByRole("slider", { name: "최댓값 범위" })).toHaveAttribute("name", "range-max");

		const ignoredGroup = within(canvas.getByRole("group", { name: "문자열미적용" }));
		await expect(ignoredGroup.getByRole("slider", { name: "최솟값 문자열미적용" })).not.toHaveAttribute("name");
		await expect(ignoredGroup.getByRole("slider", { name: "최댓값 문자열미적용" })).not.toHaveAttribute("name");
	},
};

/** 크기 3단계의 막대 두께와 손잡이, 그리고 손잡이가 막대의 가운데에 놓이는지. react-aria 는 이 축을 정하지 않는다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<div className="w-40">
				<Slider aria-label="가로" defaultValue={[20, 70]} />
			</div>
			<Slider aria-label="세로" orientation="vertical" defaultValue={40} />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const center = (el: Element) => {
			const rect = el.getBoundingClientRect();
			return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height };
		};
		const read = (name: string, cross: "x" | "y", thick: "width" | "height") =>
			readDensities(canvasElement, (row) => {
				const group = row.getByRole("group", { name });
				const track = center(group.querySelector("[data-slider-track]")!);
				return [...group.querySelectorAll("[data-slider-thumb]")].map((thumb) => {
					const box = center(thumb);
					return [track[thick], box.width, Math.round((box[cross] - track[cross]) * 2) / 2];
				});
			});
		await expect(read("가로", "y", "height")).toEqual([
			[
				[4, 14, 0],
				[4, 14, 0],
			],
			[
				[6, 16, 0],
				[6, 16, 0],
			],
			[
				[8, 20, 0],
				[8, 20, 0],
			],
		]);
		await expect(read("세로", "x", "width")).toEqual([[[4, 14, 0]], [[6, 16, 0]], [[8, 20, 0]]]);
	},
};
