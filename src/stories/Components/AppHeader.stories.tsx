import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { AppHeader } from "../../components/app-header/AppHeader.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Tab, TabList, Tabs } from "../../primitives/tabs/Tabs.tsx";
import { Text } from "../../primitives/typography/Text.tsx";

const meta: Meta<typeof AppHeader> = {
	component: AppHeader,
	tags: ["autodocs"],
	parameters: { controls: { disable: true } },
};
export default meta;
type Story = StoryObj<typeof AppHeader>;

const end = (
	<>
		<Text size="sm" color="muted">
			김하늘
		</Text>
		<Button size="sm" color="neutral" label="로그아웃" />
	</>
);

/** 로고, 메뉴, 오른쪽 자리. `data-*` 와 `aria-*` 는 `<header>` 로 간다. */
export const Playground: Story = {
	render: () => (
		<AppHeader brand="회의록" brandHref="#home" end={end} data-app="notes">
			<Tabs selectedKey="a">
				<TabList aria-label="앱 메뉴">
					<Tab id="a" href="#a">
						프로젝트
					</Tab>
					<Tab id="b" href="#b">
						파일
					</Tab>
				</TabList>
			</Tabs>
		</AppHeader>
	),
	play: async ({ canvasElement }) => {
		const header = within(canvasElement).getByRole("banner");
		await expect(header).toHaveAttribute("data-app", "notes");
		const brand = within(header).getByRole("link", { name: "회의록" });
		await expect(getComputedStyle(brand).textDecorationLine).toBe("none");
		await expect(getComputedStyle(brand).color).toBe(getComputedStyle(header).color);
		const button = within(header).getByRole("button", { name: "로그아웃" }).getBoundingClientRect();
		const box = header.getBoundingClientRect();
		await expect(box.right - button.right, "오른쪽 끝에 붙지 않았다").toBeCloseTo(12, 0);
	},
};

/** 좁으면 줄이 바뀌고 넘치지 않는다. 안 준 자리는 그리지 않는다. */
export const Narrow: Story = {
	render: () => (
		<div style={{ width: 240 }}>
			<AppHeader brand="긴 이름을 가진 회의록 앱" end={end} />
			<AppHeader data-testid="only" brand="회의록" end={null}>
				{false}
			</AppHeader>
		</div>
	),
	play: async ({ canvasElement }) => {
		const [header, only] = within(canvasElement).getAllByRole("banner");
		await expect(header!.scrollWidth).toBeLessThanOrEqual(240);
		await expect(header!.getBoundingClientRect().height).toBeGreaterThan(only!.getBoundingClientRect().height);
		await expect(only!.children).toHaveLength(1);
	},
};
