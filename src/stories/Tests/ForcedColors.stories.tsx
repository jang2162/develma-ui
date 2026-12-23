import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav } from "../../components/sidebar/SidebarNav.tsx";
import { Timeline } from "../../components/timeline/Timeline.tsx";
import { TimelineItem } from "../../components/timeline/TimelineItem.tsx";
import { Chip } from "../../primitives/badge/Chip.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { Choice, ChoiceGroup } from "../../primitives/selection/ChoiceGroup.tsx";
import { Step, Steps } from "../../primitives/steps/Steps.tsx";
import { ToggleButton } from "../../primitives/toggle-button/ToggleButton.tsx";
import { CssSample } from "../test-utils/CssSamples.tsx";
import { engine } from "../test-utils/engine.ts";
import { settleTransitions } from "../test-utils/settleTransitions.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * 고대비 모드에서도 보이는가.
 *
 * 브라우저는 이 모드에서 바탕색을 지우고 글자 뒤에 `Canvas` 색 판을 댄다. 바탕만 `Highlight` 로 바꾸고 글자를
 * `HighlightText` 로 두면 판과 글자가 같은 색이 되어 사라진다. `forced-color-adjust: none` 이 있어야 판이 없다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const inForcedColors = async (root: HTMLElement, run: (system: (name: string) => string) => Promise<void>) => {
	const commands = await browserCommands();
	if (commands === null) return;
	await commands.emulateForcedColors("active");
	try {
		await settleTransitions(root, { subtree: true });
		const probe = document.createElement("span");
		probe.style.forcedColorAdjust = "none";
		root.append(probe);
		const system = (name: string) => {
			probe.style.color = name;
			return getComputedStyle(probe).color;
		};
		await run(system);
		probe.remove();
	} finally {
		await commands.emulateForcedColors(null);
	}
};

export const SelectedTextStaysVisible: Story = {
	render: () => (
		<div className="grid w-80 gap-3">
			<List aria-label="목록">
				<ListItem href="#a" title="고른 줄" isCurrent>
					설명
				</ListItem>
			</List>
			<Sidebar>
				<SidebarNav aria-label="메뉴">
					<SidebarItem href="#a" isActive>
						메뉴
					</SidebarItem>
				</SidebarNav>
			</Sidebar>
			<SegmentedControl aria-label="보기" defaultValue="a">
				<Segment value="a">전체</Segment>
			</SegmentedControl>
			<ChoiceGroup aria-label="요금제" defaultValue="a">
				<Choice value="a">개인</Choice>
			</ChoiceGroup>
			<ToggleButton defaultSelected>켬</ToggleButton>
			<Chip isSelected onPress={() => {}}>
				칩
			</Chip>
			<Pagination page={1} count={3} onChange={() => {}} />
			<Steps current={0}>
				<Step>주문</Step>
			</Steps>
			{["list", "nav", "segmented", "pagination", "chip"].map((name) => (
				<CssSample key={name} name={name} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		// WebKit 에는 고대비 모드도 `forced-color-adjust` 도 없다.
		if (engine() === "webkit") return;
		await inForcedColors(canvasElement, async (system) => {
			const highlight = system("Highlight");
			const selected = [...canvasElement.querySelectorAll<HTMLElement>("*")].filter(
				(element) => getComputedStyle(element).backgroundColor === highlight && element.textContent!.trim() !== "",
			);
			// React 여덟, CSS 다섯.
			await expect(selected.length).toBeGreaterThanOrEqual(13);
			const hidden = selected
				.flatMap((element) => [element, ...element.querySelectorAll<HTMLElement>("*")])
				.filter((element) => {
					const { color, forcedColorAdjust } = getComputedStyle(element);
					return forcedColorAdjust !== "none" || color !== system("HighlightText");
				});
			await expect(hidden.map((element) => element.outerHTML.slice(0, 120))).toEqual([]);
		});
	},
};

/** 색으로만 그린 선과 점이 남는다. `<progress>` 의 막대는 스크립트로 못 읽어 스모크 `K:plain` 이 그림으로 잰다. */
export const DrawnPartsStayVisible: Story = {
	render: () => (
		<div className="grid w-80 gap-3">
			<Steps current={1}>
				<Step>주문</Step>
				<Step>결제</Step>
			</Steps>
			<Timeline>
				<TimelineItem title="하나">가</TimelineItem>
				<TimelineItem title="둘">나</TimelineItem>
			</Timeline>
			{["spinner", "details"].map((name) => (
				<CssSample key={name} name={name} />
			))}
		</div>
	),
	play: async ({ canvasElement }) => {
		// WebKit 에는 고대비 모드도 `forced-color-adjust` 도 없다.
		if (engine() === "webkit") return;
		await inForcedColors(canvasElement, async (system) => {
			const text = system("CanvasText");
			const style = (selector: string) => {
				const element = canvasElement.querySelector(selector);
				if (element === null) throw new Error(`${selector} 이 없다`);
				return getComputedStyle(element);
			};
			await expect(style("[data-step-connector]").backgroundColor).toBe(text);
			await expect(style("[data-timeline-connector]").backgroundColor).toBe(text);
			await expect(style("[data-timeline-marker]").backgroundColor).toBe(text);

			const spinner = style(".ui-spinner");
			await expect([spinner.borderTopColor, spinner.borderRightColor]).toEqual([text, "rgba(0, 0, 0, 0)"]);
			await expect(style("summary").forcedColorAdjust).toBe("none");
			await expect(style("summary").color).toBe(text);
		});
	},
};
