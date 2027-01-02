import type { Meta, StoryObj } from "@storybook/react-vite";
import { type CSSProperties, type ReactNode, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Avatar } from "../../primitives/avatar/Avatar.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { Checkbox, CheckboxGroup } from "../../primitives/selection/Checkbox.tsx";
import { Radio, RadioGroup } from "../../primitives/selection/RadioGroup.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { Kbd } from "../../primitives/typography/Kbd.tsx";
import { Text } from "../../primitives/typography/Text.tsx";
import { DENSITIES, type Density, densityValue } from "../../theme/density.ts";
import { UIScope } from "../../UIScope.tsx";
import { engine } from "../test-utils/engine.ts";
import { nextFrame } from "../test-utils/settleTransitions.ts";

/**
 * 체크박스, 라디오, 스위치의 글이 여러 줄이면 상자가 첫 줄의 가운데에 선다. 한 줄이면 줄의 가운데 그대로다.
 *
 * 한 줄에는 배지나 아이콘처럼 글줄보다 조금 큰 것도 들고, 줄 자체가 옆의 입력에 맞춰 늘어나기도 한다. 그때 상자가 위로 붙거나 줄이
 * 높아지면 멀쩡하던 화면이 틀어진다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

type Part = (props: { children?: ReactNode; className?: string }) => ReactNode;

const PARTS: Record<string, Part> = {
	체크박스: (props) => <Checkbox {...(props.children ? {} : { "aria-label": "이름" })} {...props} />,
	스위치: (props) => <Switch {...props} />,
	라디오: (props) => (
		<RadioGroup aria-label="묶음">
			<Radio value="a" {...props} />
		</RadioGroup>
	),
};

type Case = { children?: ReactNode; className?: string; around?: (part: ReactNode) => ReactNode };

/**
 * 글꼴마다 글자의 위와 아래로 차지하는 몫이 다르다. 그것이 다르면 배지나 아이콘이 든 줄이 커지는 만큼도 다르다. 한 글꼴로만 재면 그
 * 글꼴이 있는 기계에서만 맞는다. WebKit 은 `ascent-override` 를 몰라 뒤의 둘만 다르다.
 */
const LOCAL = ["Arial", "Liberation Sans", "DejaVu Sans", "Noto Sans"].map((name) => `local("${name}")`).join(", ");
const FACES = `
	@font-face { font-family: "first-line-high"; src: ${LOCAL}; ascent-override: 120%; descent-override: 15%; }
	@font-face { font-family: "first-line-low"; src: ${LOCAL}; ascent-override: 75%; descent-override: 55%; }
	@font-face { font-family: "first-line-tall"; src: ${LOCAL}; ascent-override: 130%; descent-override: 60%; }
`;
const FONTS: Record<string, string | undefined> = {
	"앱의 글꼴": undefined,
	"위가 큰 글꼴": "first-line-high",
	"아래가 큰 글꼴": "first-line-low",
	"다 큰 글꼴": "first-line-tall",
	serif: "serif",
	monospace: "monospace",
};

/** 글꼴과 크기 셋과 부품 셋마다 모든 경우를 그린다. */
const Everywhere = ({ cases }: { cases: Record<string, Case> }) => (
	<>
		<style>{FACES}</style>
		{Object.entries(FONTS).map(([font, family]) => (
			<div key={font} style={family === undefined ? undefined : ({ "--ui-font": family } as CSSProperties)}>
				<span data-metrics={font} style={{ font: "100px/1 var(--ui-font)" }}>
					글<i style={{ display: "inline-block" }} />
				</span>
				{DENSITIES.map((density) => (
					<UIScope key={density} density={density} lock>
						{Object.entries(PARTS).map(([part, Each]) =>
							Object.entries(cases).map(([name, { around = (node: ReactNode) => node, ...props }]) => (
								<div key={part + name} data-case={`${density} ${part} ${name}, ${font}`} style={{ padding: 2 }}>
									{around(<Each {...props} />)}
								</div>
							)),
						)}
					</UIScope>
				))}
			</div>
		))}
	</>
);

const rect = (element: Element) => element.getBoundingClientRect();
const middle = (element: Element) => (rect(element).top + rect(element).bottom) / 2;
const labelOf = (root: Element) =>
	root.querySelector<HTMLElement>("label:has(input[type='checkbox'], input[type='radio'])")!;
const boxOf = (label: Element) => label.querySelector<HTMLElement>('[class*="appearance-none"]')!;
/** 글을 담은 마지막 자식 */
const textOf = (label: Element) => label.lastElementChild as HTMLElement;
/** 첫 줄의 가운데. 첫 줄의 글꼴은 줄의 것과 같아야 한다. */
const firstLine = (label: Element) =>
	rect(textOf(label)).top + Number.parseFloat(getComputedStyle(textOf(label)).lineHeight) / 2;

const eachCase = async (
	root: HTMLElement,
	check: (label: HTMLElement, name: string, density: Density) => Promise<void>,
) => {
	await document.fonts.ready;
	// 글꼴을 못 찾아 모두 같은 글꼴로 그려졌으면 여러 번 재는 뜻이 없다.
	const baselines = [...root.querySelectorAll("[data-metrics]")].map((each) =>
		Math.round(rect(each.querySelector("i")!).bottom - rect(each).top),
	);
	await expect(new Set(baselines).size, baselines.join()).toBeGreaterThanOrEqual(engine() === "webkit" ? 2 : 4);

	const cases = [...root.querySelectorAll<HTMLElement>("[data-case]")];
	await expect(cases.length).toBeGreaterThanOrEqual(baselines.length * DENSITIES.length * Object.keys(PARTS).length);
	for (const each of cases) {
		const name = each.dataset["case"]!;
		await check(labelOf(each), name, name.split(" ")[0] as Density);
	}
};

const near = async (actual: number, expected: number, what: string, tolerance = 0.1) =>
	expect(Math.abs(actual - expected), `${what}: ${actual} 와 ${expected}`).toBeLessThanOrEqual(tolerance);

const Mark = () => <span style={{ display: "inline-block", width: 16, height: 16, background: "currentColor" }} />;

/** 누르는 높이. 글이 그보다 크면 딱 글만큼이다. */
const plainHeight = (label: Element, density: Density) =>
	Math.max(densityValue("h-sm", density), rect(textOf(label)).height);

/** 한 줄이면 상자와 글이 줄의 가운데이고, 줄에 더해지는 높이가 없다. 글줄보다 조금 큰 것이 들어도, 어느 글꼴이어도 그렇다. */
export const OneLineStaysCentered: Story = {
	render: () => (
		<Everywhere
			cases={{
				글: { children: "이름" },
				배지: {
					children: (
						<>
							이름 <Badge>새</Badge>
						</>
					),
				},
				코드: {
					children: (
						<>
							경로 <code style={{ fontFamily: "monospace" }}>a/b.ts</code>
						</>
					),
				},
				단축키: {
					children: (
						<>
							열기 <Kbd>K</Kbd>
						</>
					),
				},
				아이콘: {
					children: (
						<span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
							<Mark />
							이름
						</span>
					),
				},
				아바타: {
					children: (
						<span style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<Avatar name="이름" size="xs" />
							이름
						</span>
					),
				},
				"큰 그림": {
					children: (
						<span style={{ display: "flex", alignItems: "center", gap: 8 }}>
							<span style={{ width: 48, height: 48, background: "currentColor" }} />
							이름 <Badge>새</Badge>
							<span className="sr-only">낭독기만 읽는 글</span>
						</span>
					),
				},
				"큰 글": { children: <span style={{ display: "block", fontSize: 24, lineHeight: "36px" }}>큰 글</span> },
				"작은 글": { children: <span style={{ display: "block", fontSize: 12, lineHeight: "16px" }}>작은 글</span> },
				"앱이 flex 로": { children: "이름", className: "flex w-full" },
			}}
		/>
	),

	play: async ({ canvasElement }) => {
		await eachCase(canvasElement, async (label, name, density) => {
			await near(rect(label).height, plainHeight(label, density), `${name} 높이`, 0.02);
			await near(middle(boxOf(label)), middle(label), `${name} 상자`);
			await near(middle(textOf(label)), middle(label), `${name} 글`);
		});
	},
};

/** 옆의 것에 맞춰 늘어나거나 앱이 높이를 키운 줄에서도 한 줄은 그 가운데다. */
export const OneLineInTallerRow: Story = {
	render: () => (
		<Everywhere
			cases={{
				"늘어난 줄": {
					children: "이름",
					around: (part) => (
						<div style={{ display: "flex", gap: 8 }}>
							{part}
							<TextInput aria-label="옆의 칸" />
						</div>
					),
				},
				"앱이 키운 줄": { children: "이름", className: "min-h-14" },
				"앱이 flex 로 키운 줄": { children: "이름", className: "flex min-h-14" },
			}}
		/>
	),

	play: async ({ canvasElement }) => {
		await eachCase(canvasElement, async (label, name) => {
			await near(middle(boxOf(label)), middle(label), `${name} 상자`);
			await near(middle(textOf(label)), middle(label), `${name} 글`);
		});
	},
};

const DESCRIPTION = (
	<Text size="sm" color="muted" className="block">
		설명입니다.
	</Text>
);

const MANY: Record<string, Case> = {
	설명: {
		children: (
			<>
				이름
				{DESCRIPTION}
			</>
		),
	},
	"배지와 설명": {
		children: (
			<>
				이름 <Badge>새</Badge>
				{DESCRIPTION}
			</>
		),
	},
	"넘어간 이름": { children: "자리가 모자라 여러 줄로 넘어가는 아주 긴 이름", className: "w-32" },
	"넘어간 이름과 설명": {
		children: (
			<>
				자리가 모자라 여러 줄로 넘어가는 아주 긴 이름
				{DESCRIPTION}
			</>
		),
		className: "w-32",
	},
	"앱이 flex 로": {
		children: (
			<>
				이름
				{DESCRIPTION}
			</>
		),
		className: "flex w-full",
	},
};

/** 여러 줄이면 상자가 첫 줄에 서고, 위아래에 한 줄짜리 항목과 같은 여백이 있다. */
export const ManyLinesUseTheFirst: Story = {
	render: () => <Everywhere cases={MANY} />,

	play: async ({ canvasElement }) => {
		await eachCase(canvasElement, async (label, name, density) => {
			await expect(rect(textOf(label)).height, `${name}: 여러 줄이어야 재는 뜻이 있다`).toBeGreaterThan(
				Number.parseFloat(getComputedStyle(label).lineHeight) * 1.5,
			);
			await near(middle(boxOf(label)), firstLine(label), name, 0.1);
			const spare = densityValue("h-sm", density) - Number.parseFloat(getComputedStyle(label).lineHeight);
			await near(rect(label).height, rect(textOf(label)).height + spare, `${name} 높이`, 0.02);
			// 그래서 첫 줄이 한 줄짜리 항목의 글과 같은 자리다.
			await near(firstLine(label) - rect(label).top, densityValue("h-sm", density) / 2, `${name} 첫 줄`, 0.02);
		});
	},
};

/** 글자만 두 배로 키워도 한 줄은 가운데, 여러 줄은 첫 줄이다. 한 줄의 높이는 글줄만큼이다. */
export const BigText: Story = {
	render: () => (
		<div style={{ ["--ui-text" as never]: "28px", ["--ui-text-sub" as never]: "24px" }}>
			{Object.entries(PARTS).map(([part, Each]) => (
				<div key={part}>
					<div data-one={part}>
						<Each>이름</Each>
					</div>
					<div data-many={part}>
						<Each>
							이름
							{DESCRIPTION}
						</Each>
					</div>
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		for (const part of Object.keys(PARTS)) {
			const one = labelOf(canvasElement.querySelector(`[data-one="${part}"]`)!);
			await expect(rect(one).height, part).toBe(42);
			await near(middle(boxOf(one)), middle(one), `${part} 한 줄`);
			const many = labelOf(canvasElement.querySelector(`[data-many="${part}"]`)!);
			await near(middle(boxOf(many)), firstLine(many), `${part} 여러 줄`, 1);
		}
	},
};

/**
 * 앱이 이미 상자를 첫 줄에 맞춰 두었어도 두 번 옮겨지지 않는다. `label` 의 여백은 앱 것이 우리 것을 갈아 끼우고, 상자에 준
 * `margin` 과 `align-self` 는 받지 않는다.
 */
export const AlreadyMovedByTheApp: Story = {
	render: () => (
		<Everywhere
			cases={{
				"위로 올린 앱": {
					children: (
						<span className="grid gap-0.5">
							이름
							<Text color="muted">설명입니다.</Text>
						</span>
					),
					className: "items-start py-1 [&>span:has(+span)]:mt-0.5",
				},
				"상자만 옮긴 앱": { ...MANY["설명"], className: "[&>span:has(+span)]:mt-0.5 [&>span:has(+span)]:self-start" },
				"위로만 붙인 앱": { ...MANY["설명"], className: "items-start" },
				"가운데를 적은 앱": { ...MANY["설명"], className: "items-center" },
			}}
		/>
	),

	play: async ({ canvasElement }) => {
		await eachCase(canvasElement, async (label, name) => {
			await near(middle(boxOf(label)), firstLine(label), name, 1);
		});
	},
};

/** 가로로 늘어놓은 묶음에서 여러 줄인 것과 한 줄인 것의 상자가 나란하다. */
export const SideBySide: Story = {
	render: () => (
		<>
			{DENSITIES.map((density) => (
				<UIScope key={density} density={density} lock>
					<div data-testid={density}>
						<CheckboxGroup aria-label="알림" orientation="horizontal">
							<Checkbox value="a">
								메일
								{DESCRIPTION}
							</Checkbox>
							<Checkbox value="b">문자</Checkbox>
						</CheckboxGroup>
						<RadioGroup aria-label="한 줄뿐" orientation="horizontal">
							<Radio value="a">하나</Radio>
							<Radio value="b">둘</Radio>
						</RadioGroup>
					</div>
				</UIScope>
			))}
		</>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		for (const density of DENSITIES) {
			const [many, one, ...plain] = [...canvas.getByTestId(density).querySelectorAll("label")];
			await near(middle(boxOf(many!)), middle(boxOf(one!)), density);
			for (const each of plain) await expect(rect(each).height, density).toBe(densityValue("h-sm", density));
		}
	},
};

/** 폭이 바뀌어 글이 넘어가거나 돌아오면 여백과 상자가 따라간다. 그러면서 크기를 지켜보는 앱에 오류를 내지 않는다. */
export const FollowsTheWidth: Story = {
	render: () => (
		<div data-testid="box" style={{ width: 400 }}>
			<Checkbox>자리가 모자라면 여러 줄로 넘어가는 이름</Checkbox>
		</div>
	),

	play: async ({ canvasElement }) => {
		const box = within(canvasElement).getByTestId("box");
		const label = labelOf(canvasElement);
		const errors: string[] = [];
		const onError = (event: ErrorEvent) => errors.push(event.message);
		window.addEventListener("error", onError);
		const sizes = new ResizeObserver(() => {});
		sizes.observe(box);

		for (const width of [400, 120, 400, 120]) {
			box.style.width = `${width}px`;
			const isMany = width === 120;
			await waitFor(() => expect(label.getAttribute("data-ui-lines")).toBe(isMany ? "many" : "one"));
			await near(rect(label).height, rect(textOf(label)).height + 11, `${width}`, 0.02);
			await near(middle(boxOf(label)), isMany ? firstLine(label) : middle(label), `${width}`);
		}
		await nextFrame();
		sizes.disconnect();
		window.removeEventListener("error", onError);
		await expect(errors).toEqual([]);
	},
};

/** 그려지는 그 순간부터 여백이 있다. 한 번 그리고 나서 벌어지면 화면이 흔들린다. */
export const ReadyBeforePaint: Story = {
	render: () => {
		const Later = () => {
			const [isShown, setShown] = useState(false);
			return (
				<>
					<button type="button" onClick={() => setShown(true)}>
						보이기
					</button>
					{isShown ? (
						<Checkbox>
							이름
							{DESCRIPTION}
						</Checkbox>
					) : null}
				</>
			);
		};
		return <Later />;
	},

	play: async ({ canvasElement }) => {
		const heights: number[] = [];
		const seen = new Promise<void>((resolve) => {
			const look = () => {
				const label = labelOf(canvasElement);
				if (label !== null) heights.push(rect(label).height);
				if (heights.length < 3) requestAnimationFrame(look);
				else resolve();
			};
			requestAnimationFrame(look);
		});
		within(canvasElement).getByRole("button").click();
		await seen;
		await expect(new Set(heights).size, heights.join()).toBe(1);
		await near(heights[0]!, rect(textOf(labelOf(canvasElement))).height + 11, "처음 그린 높이", 0.02);
	},
};

/** 설명을 눌러도 켜진다. 이름과 설명 사이, 아래 여백도 누르는 자리다. */
export const DescriptionIsPressable: Story = {
	render: () => (
		<Checkbox>
			이름
			{DESCRIPTION}
		</Checkbox>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const checkbox = canvas.getByRole("checkbox");
		await userEvent.click(canvas.getByText("설명입니다."));
		await expect(checkbox).toBeChecked();
		const { left, bottom } = rect(labelOf(canvasElement));
		await expect(document.elementFromPoint(left + 2, bottom - 2)?.closest("label")).toBe(labelOf(canvasElement));
	},
};
