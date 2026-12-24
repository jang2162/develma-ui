import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Field } from "../../../form/Field.tsx";
import { Checkbox, CheckboxGroup } from "../../../primitives/selection/Checkbox.tsx";
import { checkboxBoxCva } from "../../../primitives/selection/selection.styles.ts";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectFocusRingAtRest, expectFocusRingVisible, readDsFocusRingColor } from "../../test-utils/focusRing.ts";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta: Meta<typeof Checkbox> = {
	component: Checkbox,

	tags: ["autodocs"],

	argTypes: {
		isDisabled: { control: "boolean" },
		isIndeterminate: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
};

export default meta;

type Story = StoryObj<typeof Checkbox>;

export const Playground: Story = {
	args: { children: "동의합니다" },

	render: (args) => <Checkbox {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cb = canvas.getByRole("checkbox", { name: "동의합니다" });
		await expect(cb).not.toBeChecked();
		await userEvent.click(cb);
		await expect(cb).toBeChecked();
	},
};

export const Indeterminate: Story = {
	render: () => <Checkbox isIndeterminate>일부 선택</Checkbox>,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cb = canvas.getByRole("checkbox", { name: "일부 선택" });
		await expect(cb).toBePartiallyChecked();
	},
};

export const Group: Story = {
	render: () => (
		<CheckboxGroup aria-label="관심사" defaultValue={["a"]}>
			<Checkbox value="a">디자인</Checkbox>
			<Checkbox value="b">개발</Checkbox>
			<Checkbox value="c">기획</Checkbox>
		</CheckboxGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("group", { name: "관심사" })).toBeInTheDocument();
		const boxes = canvas.getAllByRole("checkbox");
		await expect(boxes).toHaveLength(3);
		await expect(boxes[0]).toBeChecked();
	},
};

/** 상태를 한눈에. */
export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Checkbox>꺼짐</Checkbox>
			<Checkbox defaultSelected>켜짐</Checkbox>
			<Checkbox isIndeterminate>일부</Checkbox>
			<Checkbox isInvalid>오류</Checkbox>
			<Checkbox isDisabled>막힘</Checkbox>
			<Checkbox isDisabled defaultSelected>
				켜진 채 막힘
			</Checkbox>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const look = (name: string) => {
			const label = canvas.getByRole("checkbox", { name }).closest("label");
			const target = label?.querySelector('[class*="appearance-none"]') as HTMLElement;
			const { backgroundColor, borderTopColor, opacity } = getComputedStyle(target);
			const mark = getComputedStyle(target, "::before");
			return {
				background: backgroundColor,
				border: borderTopColor,
				opacity,
				mark: mark.opacity,
				markColor: mark.backgroundColor,
			};
		};

		await expect(look("꺼짐")).toMatchObject({ background: uiColor("card"), border: uiColor("control"), mark: "0" });
		// 켜진 것과 일부만 켜진 것은 진한 강조색이다.
		for (const name of ["켜짐", "일부"]) {
			await expect(look(name), name).toMatchObject({
				background: uiColor("accent"),
				border: uiColor("accent"),
				mark: "1",
				markColor: uiColor("on-accent"),
			});
		}
		await expect(look("오류")).toMatchObject({ border: uiColor("danger-text") });
		// 막힌 것은 흐리게 하지 않고 색을 바꾼다. 켜져 있어도 강조색이 남지 않는다.
		await expect(look("막힘")).toMatchObject({ background: uiColor("disabled-bg"), opacity: "1", mark: "0" });
		await expect(look("켜진 채 막힘")).toMatchObject({
			background: uiColor("disabled-bg"),
			mark: "1",
			markColor: uiColor("disabled-fg"),
		});
	},
};

/** 크기 3단계: 상자 14·16·20, 모서리 3·4·4, 누르는 줄 24·32·40. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<Checkbox defaultSelected>동의합니다</Checkbox>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const sizes = readDensities(canvasElement, (row) => {
			const label = row.getByRole("checkbox").closest("label") as HTMLElement;
			const box = label.querySelector<HTMLElement>('[class*="appearance-none"]') as HTMLElement;
			return [
				label.getBoundingClientRect().height,
				box.getBoundingClientRect().width,
				getComputedStyle(box).borderTopLeftRadius,
				getComputedStyle(label).fontSize,
			];
		});
		await expect(sizes).toEqual([
			[24, 14, "3px", "13px"],
			[32, 16, "4px", "14px"],
			[40, 20, "4px", "16px"],
		]);
	},
};

/** 같은 클래스를 네이티브 `<input>` 에 바로 붙여도 모양이 같다. */
export const NativeInputLooksTheSame: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Checkbox defaultSelected>React</Checkbox>
			<label>
				<input type="checkbox" defaultChecked className={checkboxBoxCva()} /> HTML
			</label>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const native = canvas.getByRole("checkbox", { name: "HTML" });
		const react = canvas
			.getByRole("checkbox", { name: "React" })
			.closest("label")
			?.querySelector('[class*="appearance-none"]') as HTMLElement;
		const props = ["width", "height", "background-color", "border-top-color", "border-top-width", "border-radius"];
		const markProps = ["background-color", "opacity", "clip-path", "width", "height"];
		const read = (el: Element, names: string[], pseudo?: string) =>
			names.map((name) => `${name}: ${getComputedStyle(el, pseudo).getPropertyValue(name)}`);

		await expect(read(native, props)).toEqual(read(react, props));
		await expect(read(native, markProps, "::before")).toEqual(read(react, markProps, "::before"));
	},
};

/**
 * 회귀 가드 — **포커스 링 색이 rest 에서 이미 확정돼 있다.**
 *
 * 박스 base 에 `transition` 이 걸려 있는데 링 색을 포커스 때 처음 주면, Tailwind v4 의
 * `transition` 이 `outline-color` 를 전이 대상에 포함하므로 `currentcolor`(≈검정)에서
 * DS 링 색으로 보간된다 — 링이 검게 떴다가 파래진다. 헬퍼 주석에 근거가 있다.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Checkbox>동의합니다</Checkbox>,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const cb = canvas.getByRole("checkbox", { name: "동의합니다" });

		// RAC Checkbox 는 label > (VisuallyHidden span > input) + 인디케이터 박스 순으로 그린다.
		const box = cb.parentElement?.nextElementSibling as HTMLElement;
		await expect(box, "인디케이터 박스를 찾지 못했습니다.").toBeTruthy();
		await expect(getComputedStyle(box).borderWidth, "박스가 아닌 요소를 잡았습니다.").toBe("1px");

		const ringColor = readDsFocusRingColor();
		await expectFocusRingAtRest(box, ringColor);

		// RAC useFocusRing 은 키보드 모달리티에서만 data-focus-visible 을 세운다.
		await userEvent.tab();
		await expect(cb).toHaveFocus();
		// 링 굵기는 0 → 2px 로 **자란다**(base 의 `transition-focus`). 전이가 끝나기 전에
		// 읽으면 보간 중간값이 잡힌다 — `settleTransitions` 의 docblock 이 그 함정이다.
		await settleTransitions(box);
		await expectFocusRingVisible(box, ringColor);
	},
};

/** `Field` 안의 묶음에서 항목은 제 글로 불린다. 묶음이 받은 라벨과 id 가 항목까지 내려가면 안 된다. */
export const GroupInsideField: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			<Field label="관심사" description="여러 개 고를 수 있습니다">
				<CheckboxGroup>
					<Checkbox value="a">디자인</Checkbox>
					<Checkbox value="b">개발</Checkbox>
				</CheckboxGroup>
			</Field>
			<Field label="약관" isInvalid errorMessage="동의해야 합니다">
				<Checkbox>이용 약관에 동의합니다</Checkbox>
			</Field>
		</>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("group", { name: "관심사" })).toHaveAccessibleDescription("여러 개 고를 수 있습니다");
		await expect(canvas.getByRole("checkbox", { name: "디자인" })).toBeInTheDocument();
		await expect(canvas.getByRole("checkbox", { name: "개발" })).toBeInTheDocument();

		const agree = canvas.getByRole("checkbox", { name: "이용 약관에 동의합니다" });
		await expect(agree).toHaveAccessibleDescription("동의해야 합니다");
		await expect(agree).toHaveAttribute("aria-invalid", "true");

		const ids = [...canvasElement.querySelectorAll("[id]")].map((el) => el.id);
		await expect(new Set(ids).size, "같은 id 가 둘 있다").toBe(ids.length);
	},
};

/** `id` 는 안의 `<input>` 에 붙는다. 밖에 둔 라벨을 눌러도 켜진다. */
export const LabelOutside: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-2">
			<label htmlFor="snap">격자에 맞추기</label>
			<Checkbox id="snap" />
		</div>
	),
	play: async ({ canvas }) => {
		const box = canvas.getByRole("checkbox", { name: "격자에 맞추기" });
		await userEvent.click(canvas.getByText("격자에 맞추기"));
		await expect(box).toBeChecked();
	},
};
