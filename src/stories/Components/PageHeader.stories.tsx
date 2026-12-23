import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { expect, userEvent, within } from "storybook/test";

import { PageHeader } from "../../components/page-header/PageHeader.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Breadcrumb, BreadcrumbItem } from "../../primitives/breadcrumb/Breadcrumb.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Text } from "../../primitives/typography/Text.tsx";

const meta: Meta<typeof PageHeader> = {
	component: PageHeader,
	tags: ["autodocs"],
	parameters: { controls: { include: ["title", "level"] } },
	argTypes: { title: { control: "text" }, level: { control: "select", options: [1, 2, 3] } },
	args: { title: "프로젝트 설정" },
};
export default meta;
type Story = StoryObj<typeof PageHeader>;

const Demo = ({ title }: { title: string }) => {
	const heading = useRef<HTMLHeadingElement>(null);
	return (
		<PageHeader
			title={title}
			titleRef={heading}
			breadcrumb={
				<Breadcrumb aria-label="경로">
					<BreadcrumbItem href="#home">프로젝트</BreadcrumbItem>
					<BreadcrumbItem>회의록</BreadcrumbItem>
				</Breadcrumb>
			}
			badge={<Badge>초안</Badge>}
			end={
				<>
					<Button color="neutral" label="취소" />
					<Button label="저장" onClick={() => heading.current?.focus()} />
				</>
			}
		>
			<Text color="muted">이름과 공개 범위를 정한다.</Text>
		</PageHeader>
	);
};

/** 경로, 제목, 상태, 설명, 오른쪽 단추. 배지는 제목의 이름에 섞이지 않고, 제목은 포커스를 받을 수 있다. */
export const Playground: Story = {
	render: ({ title }) => <Demo title={title as string} />,
	play: async ({ canvasElement }) => {
		const heading = within(canvasElement).getByRole("heading", { level: 1, name: "프로젝트 설정" });
		await userEvent.click(within(canvasElement).getByRole("button", { name: "저장" }));
		await expect(heading).toHaveFocus();
		await expect(getComputedStyle(heading).outlineStyle).toBe("none");
	},
};

/** 넓으면 단추가 오른쪽 끝에, 좁으면 아래에 놓인다. 긴 제목도 넘치지 않는다. */
export const Widths: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<div style={{ width: 900 }}>
				<Demo title="넓은 화면" />
			</div>
			<div style={{ width: 340 }}>
				<Demo title="띄어쓰기없이아주길게적어서한줄에다들어가지않는제목입니다" />
			</div>
			<div style={{ width: 340 }} data-testid="only">
				<PageHeader title="제목만" end={false} />
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		const [wide, narrow] = within(canvasElement)
			.getAllByRole("button", { name: "저장" })
			.map((button) => {
				const header = button.closest("header")!;
				const heading = header.querySelector("h1")!.getBoundingClientRect();
				return { header, heading, button: button.getBoundingClientRect() };
			});
		await expect(wide!.button.right).toBeCloseTo(wide!.header.getBoundingClientRect().right, 0);
		await expect(wide!.button.top).toBeLessThan(wide!.heading.bottom + 40);
		await expect(narrow!.button.top).toBeGreaterThan(narrow!.heading.bottom);
		await expect(narrow!.header.scrollWidth).toBeLessThanOrEqual(340);
		await expect(within(canvasElement).getByTestId("only").querySelector("header")!.children).toHaveLength(1);
	},
};
