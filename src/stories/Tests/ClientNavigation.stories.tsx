import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav } from "../../components/sidebar/SidebarNav.tsx";
import { Chip } from "../../primitives/badge/Chip.tsx";
import { Breadcrumb, BreadcrumbItem } from "../../primitives/breadcrumb/Breadcrumb.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Card, CardBody } from "../../primitives/card/Card.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { Link } from "../../primitives/typography/Link.tsx";
import { UIProvider } from "../../UIProvider.tsx";

/** `UIProvider navigate` 하나로 `href` 를 받는 모든 부품이 새로 고치지 않고 이동하는가. */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const navigate = fn();

export const EveryLinkUsesTheRouter: Story = {
	render: () => (
		<UIProvider navigate={navigate}>
			<Button href="/button">단추</Button>
			<Link href="/link">글</Link>
			<Chip href="/chip">칩</Chip>
			<Card href="/card">
				<CardBody>카드</CardBody>
			</Card>
			<Breadcrumb>
				<BreadcrumbItem href="/breadcrumb">경로</BreadcrumbItem>
				<BreadcrumbItem>지금</BreadcrumbItem>
			</Breadcrumb>
			<List>
				<ListItem href="/list" title="목록" />
			</List>
			<Pagination count={2} page={1} getHref={(page) => `/page/${page}`} />
			<Sidebar>
				<SidebarNav>
					<SidebarItem href="/sidebar">옆 메뉴</SidebarItem>
				</SidebarNav>
			</Sidebar>
		</UIProvider>
	),
	play: async ({ canvasElement }) => {
		navigate.mockClear();
		const links = within(canvasElement).getAllByRole("link");
		const paths = links.filter((link) => link.hasAttribute("href")).map((link) => link.getAttribute("href"));
		await expect(paths).toHaveLength(10);
		for (const link of links.filter((item) => item.hasAttribute("href"))) await userEvent.click(link);
		await expect(navigate.mock.calls.map(([path]) => path as string)).toEqual(paths);
	},
};

const blockUnload = (event: MouseEvent) => event.preventDefault();

/** 새 창, 다른 사이트, 보조 키는 브라우저에 맡긴다. */
export const LeavesTheRestToTheBrowser: Story = {
	render: () => (
		// 막지 않으면 시험 화면이 정말로 이동한다.
		<div ref={(node) => node?.addEventListener("click", blockUnload)}>
			<UIProvider navigate={navigate}>
				<Link href="/new" target="_blank">
					새 창
				</Link>
				<Link href="https://example.com/">다른 사이트</Link>
				<Link href="/file" download>
					내려받기
				</Link>
				<Link href="/meta">보조 키</Link>
			</UIProvider>
		</div>
	),
	play: async ({ canvasElement }) => {
		navigate.mockClear();
		const canvas = within(canvasElement);
		await userEvent.click(canvas.getByText("새 창"));
		await userEvent.click(canvas.getByText("다른 사이트"));
		await userEvent.click(canvas.getByText("내려받기"));
		const user = userEvent.setup();
		await user.keyboard("{Meta>}");
		await user.click(canvas.getByText("보조 키"));
		await user.keyboard("{/Meta}");
		await expect(navigate).not.toHaveBeenCalled();
	},
};
