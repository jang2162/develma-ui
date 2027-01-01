import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { expect, userEvent, within } from "storybook/test";

import { PageHeader } from "../../components/page-header/PageHeader.tsx";
import { Badge } from "../../primitives/badge/Badge.tsx";
import { Breadcrumb, BreadcrumbItem } from "../../primitives/breadcrumb/Breadcrumb.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Text } from "../../primitives/typography/Text.tsx";
import { DENSITIES, densityValue } from "../../theme/density.ts";
import { DensityRows, readDensities } from "../test-utils/densityRows.tsx";

const meta: Meta<typeof PageHeader> = {
	component: PageHeader,
	tags: ["autodocs"],
	parameters: { controls: { include: ["title", "level"] } },
	argTypes: { title: { control: "text" }, level: { control: "select", options: [1, 2, 3] } },
	args: { title: "프로젝트 설정" },
};
export default meta;
type Story = StoryObj<typeof PageHeader>;

const Demo = ({ title, buttons = 2, size }: { title: string; buttons?: number; size?: "sm" }) => {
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
					{Array.from({ length: buttons - 2 }, (_, index) => (
						<Button key={index} size={size} color="neutral" label={`내보내기 ${index + 1}`} />
					))}
					<Button size={size} color="neutral" label="취소" />
					<Button size={size} label="저장" onClick={() => heading.current?.focus()} />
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

const LONG = "띄어쓰기없이아주길게적어서한줄에다들어가지않는제목입니다";
const SPACED = "다음 분기 제품 로드맵과 팀별 목표를 함께 정리하는 화면";

const CASES = {
	"900 짧은 제목": { width: 900, title: "프로젝트 설정", buttons: 2, isSameLine: true },
	"900 긴 제목": { width: 900, title: SPACED, buttons: 3, isSameLine: true },
	"358 짧은 제목": { width: 358, title: "프로젝트 설정", buttons: 2, isSameLine: true },
	"작은 단추": { width: 358, title: "프로젝트 설정", buttons: 2, isSameLine: true, size: "sm" },
	"358 단추 셋": { width: 358, title: "프로젝트 설정", buttons: 3, isSameLine: false },
	"358 긴 제목": { width: 358, title: SPACED, buttons: 2, isSameLine: true },
	"358 안 나뉘는 제목": { width: 358, title: LONG, buttons: 2, isSameLine: true },
	"280 긴 제목": { width: 280, title: SPACED, buttons: 2, isSameLine: false },
	"280 단추 다섯": { width: 280, title: "설정", buttons: 5, isSameLine: false },
} as const;

/** 단추는 제목과 한 줄에 선다. 제목이 192px 도 못 차지하면 제목 아래로 내려간다. 서로 겹치거나 화면을 넘지 않는다. */
export const Widths: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			{Object.entries(CASES).map(([name, { width, title, buttons, ...rest }]) => (
				<div key={name} data-case={name} style={{ width, marginBottom: 24 }}>
					<Demo title={title} buttons={buttons} {...rest} />
				</div>
			))}
			<div data-testid="only">
				<PageHeader title="제목만" end={false} />
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		for (const [name, { width, title: words, isSameLine, buttons }] of Object.entries(CASES)) {
			const isLong = words.length > 10;
			const header = canvasElement.querySelector(`[data-case="${name}"] header`)!;
			const box = header.getBoundingClientRect();
			const title = header.querySelector("h1")!.getBoundingClientRect();
			const ends = [...header.querySelectorAll("button")].map((button) => button.getBoundingClientRect());
			const text = within(header as HTMLElement)
				.getByText("이름과 공개 범위를 정한다.")
				.getBoundingClientRect();
			await expect(ends).toHaveLength(buttons);
			await expect(header.scrollWidth, `${name}: 넘침`).toBeLessThanOrEqual(width);
			// 짧은 제목은 한 줄이고, 긴 제목은 한두 글자씩 쌓이지 않는다.
			if (isLong) await expect(title.width, `${name}: 제목의 폭`).toBeGreaterThan(120);
			else await expect(title.height, `${name}: 제목의 줄 수`).toBeLessThan(30);
			for (const end of ends) {
				const isApart = end.left >= title.right || end.top >= title.bottom;
				await expect(isApart, `${name}: 제목과 겹침`).toBe(true);
				await expect(end.bottom, `${name}: 설명의 위`).toBeLessThanOrEqual(text.top);
			}
			const first = ends[0]!;
			if (!isSameLine) {
				await expect(first.top, `${name}: 아래`).toBeGreaterThanOrEqual(title.bottom);
				await expect(first.left, `${name}: 왼쪽 끝`).toBeCloseTo(box.left, 0);
				continue;
			}
			// 제목의 첫 줄(20px × 1.3)과 가운데가 맞는다.
			await expect((first.top + first.bottom) / 2, `${name}: 제목의 첫 줄`).toBeCloseTo(title.top + 13, 0);
			await expect(ends.at(-1)!.right, `${name}: 오른쪽 끝`).toBeCloseTo(box.right, 0);
		}
		await expect(within(canvasElement).getByTestId("only").querySelector("header")!.children).toHaveLength(1);
	},
};

/** 화면 제목은 크기 3단계의 `--ui-text-heading` 이다. 28px(`--ui-text-display`)은 큰 숫자의 것이다. 앱이 준 `size` 가 먼저다. */
export const TitleSize: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<PageHeader title="기본" />
			<PageHeader title="둘째 단계" level={2} />
			<PageHeader title="크게" size="display" />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const sizes = (name: string, level: number) =>
			readDensities(canvasElement, (row) =>
				Number.parseFloat(getComputedStyle(row.getByRole("heading", { level, name })).fontSize),
			);
		const token = (name: "text-heading" | "text-display") => DENSITIES.map((each) => densityValue(name, each));
		await expect(sizes("기본", 1)).toEqual(token("text-heading"));
		await expect(sizes("둘째 단계", 2)).toEqual(token("text-heading"));
		await expect(sizes("크게", 1)).toEqual(token("text-display"));
	},
};

/** 보이는 자리와 달리 문서의 순서는 경로, 제목, 상태, 설명, 단추다. 낭독기와 Tab 이 그 순서로 간다. */
export const ReadingOrder: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Demo title="회의록" />,
	play: async ({ canvas }) => {
		const parts = [
			canvas.getByRole("link", { name: "프로젝트" }),
			canvas.getByRole("heading", { level: 1, name: "회의록" }),
			canvas.getByText("초안"),
			canvas.getByText("이름과 공개 범위를 정한다."),
			canvas.getByRole("button", { name: "취소" }),
			canvas.getByRole("button", { name: "저장" }),
		];
		for (const [index, part] of parts.slice(1).entries())
			await expect(
				parts[index]!.compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING,
				part.textContent,
			).toBeTruthy();
	},
};
