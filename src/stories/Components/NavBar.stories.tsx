import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

import { AppHeader } from "../../components/app-header/AppHeader.tsx";
import { NavBar, NavBarItem } from "../../components/nav-bar/NavBar.tsx";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { boxOf, DensityRows, readDensities } from "../test-utils/densityRows.tsx";
import { expectSelectedLook } from "../test-utils/selectedLook.ts";

const meta: Meta<typeof NavBar> = {
	component: NavBar,
	tags: ["autodocs"],
	parameters: { controls: { include: ["size"] } },
	argTypes: { size: { control: "select", options: ["sm", "md"] } },
	args: { "aria-label": "주 메뉴" },
};
export default meta;
type Story = StoryObj<typeof NavBar>;

const PAGES = ["프로젝트", "파일", "설정"];

const navigate = fn<(path: string) => void>();

const Demo = (props: { size?: "sm" | "md" }) => {
	const [path, setPath] = useState("#0");
	return (
		<UIProvider
			navigate={(next) => {
				navigate(next);
				setPath(next);
			}}
		>
			<NavBar aria-label="주 메뉴" {...props}>
				{PAGES.map((page, index) => (
					<NavBarItem key={page} href={`#${index}`} isCurrent={path === `#${index}`}>
						{page}
					</NavBarItem>
				))}
			</NavBar>
		</UIProvider>
	);
};

/** 링크로 읽히고, 지금 화면은 `aria-current` 와 고른 항목의 모양이다. 옮겨도 칸 폭이 흔들리지 않는다. */
export const Playground: Story = {
	render: ({ size }) => <Demo size={size} />,
	play: async ({ canvasElement }) => {
		navigate.mockReset();
		const nav = within(canvasElement).getByRole("navigation", { name: "주 메뉴" });
		await expect(within(nav).getAllByRole("listitem")).toHaveLength(3);
		const links = within(nav).getAllByRole("link");
		await expect(links.map((link) => link.getAttribute("aria-current"))).toEqual(["page", null, null]);
		await expectSelectedLook(links[0]!);
		await expect(getComputedStyle(links[1]!).textDecorationLine).toBe("none");

		const widths = links.map((link) => link.getBoundingClientRect().width);
		await userEvent.click(links[1]!);
		await expect(navigate).toHaveBeenCalledWith("#1");
		await expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null]);
		await expect(links.map((link) => link.getBoundingClientRect().width)).toEqual(widths);

		// 새 탭으로 여는 누르기는 브라우저의 것이다.
		navigate.mockReset();
		links[2]!.addEventListener("click", (event) => event.preventDefault(), { once: true });
		await fireEvent.click(links[2]!, { metaKey: true, ctrlKey: true });
		await expect(navigate).not.toHaveBeenCalled();
	},
};

/** 좁으면 항목이 다음 줄로 내려가고, 한 항목이 자리보다 길 때만 그 글이 줄바꿈된다. */
export const Narrow: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 220 }}>
			<AppHeader brand="회의록">
				<NavBar aria-label="좁은 메뉴">
					<NavBarItem href="#a" isCurrent icon={<SystemIcon name="file" />}>
						프로젝트
					</NavBarItem>
					<NavBarItem href="#b">
						받은 제안 <Badge>3</Badge>
					</NavBarItem>
					<NavBarItem href="#c">자리보다 훨씬 더 긴 이름을 가진 메뉴 항목 하나</NavBarItem>
				</NavBar>
			</AppHeader>
		</div>
	),
	play: async ({ canvasElement }) => {
		const header = within(canvasElement).getByRole("banner");
		await expect(header.scrollWidth).toBeLessThanOrEqual(220);
		const boxes = within(header)
			.getAllByRole("link")
			.map((link) => link.getBoundingClientRect());
		await expect(boxes[0]!.height).toBe(36);
		await expect(boxes[1]!.height).toBe(36);
		await expect(boxes[1]!.top).toBeGreaterThan(boxes[0]!.top);
		await expect(boxes[2]!.height, "긴 글이 줄바꿈되지 않았다").toBeGreaterThan(36);
		const icon = header.querySelector("[data-icon]")!.getBoundingClientRect();
		await expect(icon.height).toBe(16);
	},
};

const RefDemo = () => {
	const link = useRef<HTMLAnchorElement>(null);
	return (
		<>
			<button type="button" onClick={() => link.current?.focus()}>
				메뉴로
			</button>
			<NavBar aria-label="메뉴">
				<NavBarItem ref={link} href="#a" target="_blank" className="opacity-90">
					밖으로
				</NavBarItem>
			</NavBar>
		</>
	);
};

/** 링크의 속성과 `ref` 는 `<a>` 로 간다. */
export const PassesProps: Story = {
	parameters: { controls: { disable: true } },
	render: () => <RefDemo />,
	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByRole("link", { name: "밖으로" });
		await expect(link).toHaveAttribute("target", "_blank");
		await userEvent.click(within(canvasElement).getByRole("button", { name: "메뉴로" }));
		await expect(link).toHaveFocus();
	},
};

/** 크기 3단계: `md` 28·36·44, `sm` 24·32·40. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<NavBar aria-label="보통">
				<NavBarItem href="#a">보통</NavBarItem>
			</NavBar>
			<NavBar aria-label="작은" size="sm">
				<NavBarItem href="#a">작은</NavBarItem>
			</NavBar>
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		await expect(readDensities(canvasElement, (row) => row.getAllByRole("link").map(boxOf))).toEqual([
			["28px/13px/8px/5px", "24px/12px/8px/5px"],
			["36px/14px/12px/6px", "32px/12px/12px/6px"],
			["44px/16px/16px/8px", "40px/14px/16px/8px"],
		]);
	},
};

const MANY = ["프로젝트", "그룹", "공통 지침", "스택 지침", "스킬", "제안", "사용자", "토큰", "설정"];

const Many = ({ width, current }: { width: number; current: string }) => (
	<div style={{ width }}>
		<AppHeader brand="회의록" end={<button type="button">로그아웃</button>}>
			<NavBar aria-label="많은 메뉴">
				{MANY.map((page) => (
					<NavBarItem key={page} href={`#${page}`} isCurrent={page === current}>
						{page}
					</NavBarItem>
				))}
			</NavBar>
		</AppHeader>
	</div>
);

const ManyDemo = () => {
	const [current, setCurrent] = useState("제안");
	return (
		<>
			<Many width={358} current={current} />
			<button type="button" onClick={() => setCurrent("프로젝트")}>
				처음으로
			</button>
			<Many width={900} current="토큰" />
		</>
	);
};

/**
 * 좁은 `AppHeader` 에서 항목이 넷 이상이면 메뉴가 한 줄로 밀린다. 로고와 오른쪽 자리는 윗줄에 함께 남고, 지금 화면의 항목이
 * 보이게 놓인다. 넓으면 밀리지 않는다.
 */
export const ManyItems: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ManyDemo />,
	play: async ({ canvasElement }) => {
		const [narrow, wide] = within(canvasElement).getAllByRole("banner");
		const list = within(narrow!).getByRole("list");
		const box = () => list.getBoundingClientRect();
		const link = (name: string) => within(narrow!).getByRole("link", { name }).getBoundingClientRect();

		await expect(narrow!.scrollWidth).toBeLessThanOrEqual(358);
		await expect(narrow!.getBoundingClientRect().height, "두 줄을 넘었다").toBeLessThan(110);
		await expect(new Set(MANY.map((name) => link(name).top)).size, "메뉴가 줄바꿈됐다").toBe(1);
		const brand = within(narrow!).getByText("회의록").getBoundingClientRect();
		const end = within(narrow!).getByRole("button").getBoundingClientRect();
		await expect(end.top).toBeLessThan(brand.bottom);
		await expect(box().top).toBeGreaterThan(end.bottom - 3);

		await expect(link("제안").left).toBeGreaterThanOrEqual(box().left);
		await expect(link("제안").right).toBeLessThanOrEqual(box().right);
		await waitFor(() => expect(list).toHaveAttribute("data-more", "both"));
		await userEvent.click(within(canvasElement).getByRole("button", { name: "처음으로" }));
		await expect(link("프로젝트").left).toBeGreaterThanOrEqual(box().left);
		await waitFor(() => expect(list).toHaveAttribute("data-more", "end"));

		await expect(within(wide!).getByRole("list")).not.toHaveAttribute("data-more");
	},
};

const ResizeDemo = ({ start, current }: { start: number; current: string }) => {
	const [width, setWidth] = useState(start);
	const [count, setCount] = useState(MANY.length);
	return (
		<>
			<div style={{ width }}>
				<AppHeader brand="회의록">
					<NavBar aria-label="주 메뉴">
						{MANY.slice(0, count).map((page) => (
							<NavBarItem key={page} href={`#${page}`} isCurrent={page === current}>
								{page}
							</NavBarItem>
						))}
					</NavBar>
				</AppHeader>
			</div>
			<button type="button" onClick={() => setWidth(360)}>
				좁게
			</button>
			<button type="button" onClick={() => setCount(4)}>
				넷만
			</button>
			<button type="button" onClick={() => setCount(MANY.length)}>
				모두
			</button>
		</>
	);
};

/** 창을 좁히거나 항목이 늘어도 지금 화면의 항목이 보이고, 더 있는 쪽이 흐려진다. */
export const FollowsResize: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ResizeDemo start={1100} current="토큰" />,
	play: async ({ canvas }) => {
		const press = (name: string) => userEvent.click(canvas.getByRole("button", { name }));
		const bar = canvas.getByRole("list");
		const isShown = () => {
			const [box, item] = [bar, canvas.getByRole("link", { name: "토큰" })].map((each) => each.getBoundingClientRect());
			return item!.left >= box!.left - 1 && item!.right <= box!.right + 1;
		};
		await expect(bar).not.toHaveAttribute("data-more");
		await press("좁게");
		await waitFor(() => expect(isShown()).toBe(true));
		await expect(bar).toHaveAttribute("data-more");

		// 사람이 밀어 둔 자리는 다시 그려도 빼앗지 않는다.
		bar.scrollLeft = 0;
		await waitFor(() => expect(bar).toHaveAttribute("data-more", "end"));
		await expect(bar.scrollLeft).toBe(0);

		await press("넷만");
		await press("모두");
		await waitFor(() => expect(bar).toHaveAttribute("data-more"));
		await waitFor(() => expect(isShown()).toBe(true));
	},
};

/** 지금 항목이 그대로여도, 항목이 늘어 넘치면 더 있는 쪽이 흐려진다. */
export const FadesWhenItemsGrow: Story = {
	parameters: { controls: { disable: true } },
	render: () => <ResizeDemo start={360} current="프로젝트" />,
	play: async ({ canvas }) => {
		const press = (name: string) => userEvent.click(canvas.getByRole("button", { name }));
		const bar = canvas.getByRole("list");
		await press("넷만");
		await waitFor(() => expect(bar).not.toHaveAttribute("data-more"));
		await press("모두");
		await waitFor(() => expect(bar).toHaveAttribute("data-more", "end"));
	},
};
