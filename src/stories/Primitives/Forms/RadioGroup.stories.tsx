import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Radio, RadioGroup } from "../../../primitives/selection/RadioGroup.tsx";
import { Text } from "../../../primitives/typography/Text.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectFocusRingAtRest, expectFocusRingVisible, readDsFocusRingColor } from "../../test-utils/focusRing.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof RadioGroup> = {
	component: RadioGroup,

	tags: ["autodocs"],

	argTypes: {
		orientation: { control: "inline-radio", options: ["vertical", "horizontal"] },
		isDisabled: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof RadioGroup>;

export const Playground: Story = {
	args: { orientation: "horizontal" },

	render: (args) => (
		<RadioGroup aria-label="테마" {...args}>
			<Radio value="light">라이트</Radio>
			<Radio value="dark">다크</Radio>
		</RadioGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const light = canvas.getByRole("radio", { name: "라이트" });
		await expect(light).not.toBeChecked();
		await userEvent.click(light);
		await expect(light).toBeChecked();
	},
};

export const Group: Story = {
	render: () => (
		<RadioGroup aria-label="선호 동물">
			<Radio value="dog">강아지</Radio>
			<Radio value="cat">고양이</Radio>
			<Radio value="bird">새</Radio>
		</RadioGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("radiogroup", { name: "선호 동물" })).toBeInTheDocument();
		const dog = canvas.getByRole("radio", { name: "강아지" });
		const cat = canvas.getByRole("radio", { name: "고양이" });
		await expect(dog).not.toBeChecked();
		await userEvent.click(dog);
		await expect(dog).toBeChecked();
		await expect(cat).not.toBeChecked();
		await userEvent.click(cat);
		await expect(cat).toBeChecked();
		await expect(dog).not.toBeChecked();
	},
};

/** 상태를 한눈에. */
export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-6">
			<RadioGroup aria-label="보통" defaultValue="a">
				<Radio value="a">켜짐</Radio>
				<Radio value="b">꺼짐</Radio>
			</RadioGroup>
			<RadioGroup aria-label="오류" isInvalid>
				<Radio value="a">오류</Radio>
			</RadioGroup>
			<RadioGroup aria-label="막힘" defaultValue="a" isDisabled>
				<Radio value="a">켜진 채 막힘</Radio>
				<Radio value="b">막힘</Radio>
			</RadioGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const look = (name: string) => {
			const label = canvas.getByRole("radio", { name }).closest("label");
			const box = label?.querySelector('[class*="appearance-none"]') as HTMLElement;
			const mark = getComputedStyle(box, "::before");
			const { backgroundColor, borderTopColor } = getComputedStyle(box);
			return {
				background: backgroundColor,
				border: borderTopColor,
				mark: mark.opacity,
				markColor: mark.backgroundColor,
			};
		};

		await expect(look("켜짐")).toEqual({
			background: uiColor("accent"),
			border: uiColor("accent"),
			mark: "1",
			markColor: uiColor("on-accent"),
		});
		await expect(look("꺼짐")).toMatchObject({ background: uiColor("card"), border: uiColor("control"), mark: "0" });
		await expect(look("오류")).toMatchObject({ border: uiColor("danger-text") });
		await expect(look("켜진 채 막힘")).toMatchObject({
			background: uiColor("disabled-bg"),
			mark: "1",
			markColor: uiColor("disabled-fg"),
		});
	},
};

/** 설명은 이름 아래에 `Text` 로 둔다. 상자가 이름의 줄에 서고, 설명을 눌러도 골라진다. 체크박스와 스위치도 같다. */
export const Descriptions: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<RadioGroup aria-label="저장할 곳" defaultValue="local">
			<Radio value="local">
				이 컴퓨터에 저장
				<Text size="sm" color="muted" className="block">
					인터넷 없이도 열 수 있습니다. 다른 기기에서는 보이지 않습니다.
				</Text>
			</Radio>
			<Radio value="server">
				서버에 저장
				<Text size="sm" color="muted" className="block">
					여러 기기에서 함께 씁니다. 서버 주소와 계정이 필요합니다.
				</Text>
			</Radio>
			<Radio value="later">나중에 정하기</Radio>
		</RadioGroup>
	),
};

/** 크기 3단계: 상자 14·16·20, 누르는 줄 24·32·40. 점은 상자 한가운데 있다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<RadioGroup aria-label="테마" defaultValue="light">
				<Radio value="light">라이트</Radio>
			</RadioGroup>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const sizes = readDensities(canvasElement, (row) => {
			const label = row.getByRole("radio").closest("label") as HTMLElement;
			const box = label.querySelector('[class*="appearance-none"]') as HTMLElement;
			const mark = getComputedStyle(box, "::before");
			return {
				row: label.getBoundingClientRect().height,
				box: box.getBoundingClientRect().width,
				centered: mark.left === mark.right && mark.marginLeft === mark.marginRight,
			};
		});
		await expect(sizes).toEqual([
			{ row: 24, box: 14, centered: true },
			{ row: 32, box: 16, centered: true },
			{ row: 40, box: 20, centered: true },
		]);
	},
};

/**
 * 회귀 가드 — **포커스 링 색이 rest 에서 이미 확정돼 있다.**
 *
 * 근거는 `Checkbox` 의 같은 이름 스토리와 `test-utils/focusRing.ts` 주석에 있다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<RadioGroup aria-label="테마">
			<Radio value="light">라이트</Radio>
		</RadioGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const radio = canvas.getByRole("radio", { name: "라이트" });

		const ring = radio.closest("label")?.querySelector('[class*="appearance-none"]') as HTMLElement;
		await expect(ring, "인디케이터 링을 찾지 못했습니다.").toBeTruthy();
		await expect(getComputedStyle(ring).borderWidth, "링이 아닌 요소를 잡았습니다.").toBe("1px");

		const ringColor = readDsFocusRingColor();
		await expectFocusRingAtRest(ring, ringColor);

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세운다.
		await userEvent.tab();
		await expect(radio).toHaveFocus();
		// 링 굵기는 0 → 2px 로 **자란다**(base 의 `transition-focus`). 전이가 끝나기 전에
		// 읽으면 보간 중간값이 잡힌다 — `settleTransitions` 의 docblock 이 그 함정이다.
		await settleTransitions(ring);
		await expectFocusRingVisible(ring, ringColor);
	},
};
