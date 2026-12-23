import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Progress } from "../../primitives/progress/Progress.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { NativeSelect } from "../../primitives/select/NativeSelect.tsx";
import { HOVER_ITEM } from "../../primitives/selected.styles.ts";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";
import { checkboxBoxCva, radioBoxCva, switchBoxCva } from "../../primitives/selection/selection.styles.ts";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Tab, TabList, TabPanel, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { uiColor } from "../test-utils/uiColor.ts";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 상태 변형(`ui.css` 의 `@custom-variant`) — 같은 클래스가 react-aria 요소와 네이티브 요소에서 같은 모양을 낸다.
 *
 * 부품을 거치지 않고 속성을 직접 달아 변형만 잰다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

const STATES = [
	{ name: "보통", react: {}, native: {} },
	{ name: "켜짐", react: { "data-selected": true }, native: { defaultChecked: true } },
	{ name: "막힘", react: { "data-disabled": true }, native: { disabled: true } },
	{
		name: "켜진 채 막힘",
		react: { "data-selected": true, "data-disabled": true },
		native: { defaultChecked: true, disabled: true },
	},
	{ name: "오류", react: { "data-invalid": true }, native: { "aria-invalid": true } },
	{
		name: "켜진 오류",
		react: { "data-selected": true, "data-invalid": true },
		native: { defaultChecked: true, "aria-invalid": true },
	},
] as const;

const BOXES = [
	{ box: "checkbox", type: "checkbox", className: checkboxBoxCva() },
	{ box: "radio", type: "radio", className: radioBoxCva() },
	{ box: "switch", type: "checkbox", className: switchBoxCva() },
] as const;

const BOX_PROPS = [
	"width",
	"height",
	"background-color",
	"border-top-color",
	"border-top-width",
	"border-top-left-radius",
];
const MARK_PROPS = ["background-color", "opacity", "translate", "clip-path", "width", "left"];

const readLook = (element: Element) => [
	...BOX_PROPS.map((name) => `${name}: ${getComputedStyle(element).getPropertyValue(name)}`),
	...MARK_PROPS.map((name) => `::before ${name}: ${getComputedStyle(element, "::before").getPropertyValue(name)}`),
];

export const NativeMatchesReactAria: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-2">
			{BOXES.map(({ box, type, className }) => (
				<div key={box} className="flex gap-2">
					{STATES.map(({ name, react, native }) => (
						<div key={name} className="flex gap-1" data-case={`${box} ${name}`}>
							<span data-rac="" {...react}>
								<span data-kind="react" className={className} />
							</span>
							<input data-kind="native" type={type} aria-label={`${box} ${name}`} className={className} {...native} />
						</div>
					))}
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const cases = [...canvasElement.querySelectorAll("[data-case]")];
		await expect(cases).toHaveLength(BOXES.length * STATES.length);

		const looks = new Map<string, string[]>();
		for (const element of cases) {
			const [react, native] = ["react", "native"].map((kind) =>
				readLook(element.querySelector(`[data-kind="${kind}"]`) as Element),
			);
			const name = element.getAttribute("data-case") as string;
			await expect(native, name).toEqual(react);
			looks.set(name, react as string[]);
		}

		// 상태마다 모양이 달라야 위 비교가 뜻을 갖는다.
		for (const { box } of BOXES) {
			const distinct = new Set(STATES.map(({ name }) => looks.get(`${box} ${name}`)?.join()));
			await expect(distinct.size, `${box} 의 서로 다른 모양`).toBe(STATES.length);
		}
	},
};

/** 상자의 상태는 바로 위 `label` 것만 본다. 고른 표 줄 안의 꺼진 체크박스는 꺼진 모양이다. */
export const IgnoresOuterSelection: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div data-rac="" data-selected data-disabled data-invalid>
			<span data-rac="">
				<span data-testid="inner" className={checkboxBoxCva()} />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const { backgroundColor, borderTopColor } = getComputedStyle(within(canvasElement).getByTestId("inner"));
		await expect([backgroundColor, borderTopColor]).toEqual([uiColor("card"), uiColor("control")]);
	},
};

/**
 * 네이티브 요소는 진짜 `:hover` 로, react-aria 요소는 `data-hovered` 로만 켜진다.
 *
 * react-aria 요소가 `:hover` 까지 받으면 터치 뒤에 올림이 남는다. 합성 이벤트로는 `:hover` 가 안 서므로 러너 밖에서는 건너뛴다.
 */
export const HoverSources: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<button type="button" className={HOVER_ITEM}>
				네이티브
			</button>
			<button type="button" aria-disabled="true" className={HOVER_ITEM}>
				막힌 네이티브
			</button>
			<button type="button" data-rac="" className={HOVER_ITEM}>
				react-aria
			</button>
			<button type="button" data-rac="" data-hovered className={HOVER_ITEM}>
				react-aria 올림
			</button>
		</div>
	),

	play: async ({ canvasElement }) => {
		const button = (name: string) => within(canvasElement).getByRole("button", { name });
		const overlay = (name: string) => getComputedStyle(button(name)).backgroundImage;

		await expect(overlay("react-aria 올림")).toContain("linear-gradient");
		await expect(overlay("네이티브")).toBe("none");

		const user = await trustedUserEvent();
		if (user === null) return;

		const expected = { 네이티브: true, "막힌 네이티브": false, "react-aria": false };
		for (const [name, lit] of Object.entries(expected)) {
			// Firefox 는 다른 시험과 함께 돌 때 드물게 마우스를 페이지 밖으로 빼 간다. 스스로 돌아오지 않으므로 다시 올린다.
			// 되풀이하는 것은 「마우스가 위에 있다」는 전제뿐이다. 모양은 그 전제가 선 순간의 값 하나로 판정한다.
			let look: string | undefined;
			for (let attempt = 0; look === undefined && attempt < 5; attempt += 1) {
				await user.hover(button(name));
				await settleTransitions(button(name));
				if (button(name).matches(":hover")) look = overlay(name);
			}
			await expect(look, `${name} 위에 마우스가 없다`).toBeDefined();
			await expect(look !== "none", name).toBe(lit);
		}
		await user.unhover(button("react-aria"));
	},
};

/** 고대비 모드는 바탕색을 지운다. 켜짐과 진행이 그래도 보여야 한다. */
export const ForcedColorsKeepsMarks: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-60 flex-col gap-2">
			<Switch defaultSelected>켜짐</Switch>
			<Switch>꺼짐</Switch>
			<Checkbox defaultSelected>체크</Checkbox>
			<Progress value={50} aria-label="진행" />
			<NativeSelect aria-label="선택">
				<option>가</option>
			</NativeSelect>
			<SegmentedControl defaultValue="a" aria-label="보기">
				<Segment value="a">고름</Segment>
				<Segment value="b">안 고름</Segment>
			</SegmentedControl>
			<Tabs>
				<TabList aria-label="탭">
					<Tab id="a">고른 탭</Tab>
					<Tab id="b">다른 탭</Tab>
				</TabList>
				<TabPanel id="a">내용</TabPanel>
			</Tabs>
		</div>
	),

	play: async ({ canvasElement }) => {
		const commands = await browserCommands();
		if (commands === null) return;
		const canvas = within(canvasElement);
		await commands.emulateForcedColors("active");
		try {
			for (const [role, name] of [
				["switch", "켜짐"],
				["switch", "꺼짐"],
				["checkbox", "체크"],
			] as const) {
				const box = canvas.getByRole(role, { name }).closest("label")?.querySelector('[class*="appearance-none"]');
				await settleTransitions(box as HTMLElement);
				const mark = getComputedStyle(box as Element, "::before").backgroundColor;
				await expect(mark, `${name} 표시가 바탕과 같은 색이다`).not.toBe(
					getComputedStyle(box as Element).backgroundColor,
				);
			}
			const track = canvas.getByRole("progressbar").querySelector("div") as HTMLElement;
			const colors = [track, track.firstElementChild as HTMLElement].map((el) => getComputedStyle(el).backgroundColor);
			await expect(colors[0], "막대가 빈 부분과 같은 색이다").not.toBe(colors[1]);
			const cells = canvas.getAllByRole("radio").map((el) => getComputedStyle(el).backgroundColor);
			await expect(cells[0], "고른 칸이 구별되지 않는다").not.toBe(cells[1]);
			const lines = canvas.getAllByRole("tab").map((el) => getComputedStyle(el).borderBottomColor);
			await expect(lines[0], "고른 탭이 구별되지 않는다").not.toBe(lines[1]);
			await expect(getComputedStyle(canvas.getByRole("combobox")).appearance, "화살표를 브라우저가 그린다").toBe(
				"auto",
			);
		} finally {
			await commands.emulateForcedColors(null);
		}
	},
};
