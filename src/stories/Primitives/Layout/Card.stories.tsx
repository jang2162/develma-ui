import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Card, CardBody, CardFooter, CardHeader, CardMedia } from "../../../primitives/card/Card.tsx";
import { boxOf, DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

/** 네트워크를 타지 않는 인라인 이미지 — 로드 실패로 geometry 가 흔들리지 않게 한다. */
const PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#8888aa"/></svg>',
)}`;

const meta: Meta<typeof Card> = {
	component: Card,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["variant"] },
	},

	argTypes: {
		variant: { control: "select", options: ["outlined", "filled"] },
	},
};

export default meta;

type Story = StoryObj<typeof Card>;

export const Playground: Story = {
	args: { variant: "outlined" },

	render: (args) => (
		<Card {...args} className="w-80">
			<CardHeader>카드 제목</CardHeader>
			<CardBody>본문 텍스트</CardBody>
			<CardFooter>푸터</CardFooter>
		</Card>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getByText("카드 제목")).toBeInTheDocument();
		await expect(canvas.getByText("본문 텍스트")).toBeInTheDocument();
		await expect(canvas.getByText("푸터")).toBeInTheDocument();
	},
};

/** 테두리로만 구분한다. 그림자는 떠 있는 창에만 쓴다. */
export const Variants: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4">
			<Card variant="outlined" className="w-40">
				<CardBody>outlined</CardBody>
			</Card>
			<Card variant="filled" className="w-40">
				<CardBody>filled</CardBody>
			</Card>
		</div>
	),

	play: async ({ canvasElement }) => {
		const look = (label: string) => {
			const style = getComputedStyle(within(canvasElement).getByText(label).parentElement as HTMLElement);
			return [style.backgroundColor, style.borderTopWidth, style.boxShadow];
		};
		await expect(look("outlined")).toEqual([uiColor("card"), "1px", "none"]);
		await expect(look("filled")).toEqual([uiColor("sunken"), "0px", "none"]);
	},
};

/** 크기 3단계. 이어지는 슬롯은 위쪽 여백을 겹치지 않는다. */
export const Densities: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<DensityRows>
			<Card className="w-60">
				<CardHeader>제목</CardHeader>
				<CardBody>본문</CardBody>
			</Card>
		</DensityRows>
	),

	play: async ({ canvasElement }) => {
		const read = readDensities(canvasElement, (row) => {
			const header = row.getByText("제목");
			const body = getComputedStyle(row.getByText("본문"));
			const head = getComputedStyle(header);
			return [
				boxOf(header.parentElement!).split("/")[3],
				head.fontSize,
				head.paddingTop,
				head.paddingLeft,
				body.paddingTop,
			];
		});
		await expect(read).toEqual([
			["7px", "14px", "10px", "12px", "0px"],
			["8px", "16px", "12px", "16px", "0px"],
			["10px", "18px", "16px", "20px", "0px"],
		]);
	},
};

/**
 * 회귀 가드 — 미디어는 카드 가장자리까지 차고 본문은 패딩만큼 들어온다.
 *
 * 이게 Card 에 padding prop 을 두지 않고 슬롯이 패딩을 갖게 한 설계의 전부다.
 * 클래스가 아니라 geometry 로 잰다.
 */
export const MediaBleed: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Card className="w-80">
			<CardMedia src={PLACEHOLDER} alt="" data-testid="media" />
			<CardBody>본문</CardBody>
		</Card>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const media = canvas.getByTestId("media");
		const body = canvas.getByText("본문");
		const card = body.parentElement as HTMLElement;

		const cardRect = card.getBoundingClientRect();
		const mediaRect = media.getBoundingClientRect();

		// 미디어는 카드 좌우 끝에 닿는다(테두리 1px 오차 허용).
		await expect(Math.abs(mediaRect.left - cardRect.left)).toBeLessThanOrEqual(1);
		await expect(Math.abs(mediaRect.right - cardRect.right)).toBeLessThanOrEqual(1);

		// 미디어에는 패딩이 없고 본문에는 있다 — 패딩 소유자가 슬롯이라는 증거.
		await expect(getComputedStyle(media).paddingLeft).toBe("0px");
		await expect(getComputedStyle(body).paddingLeft).not.toBe("0px");
	},
};

/** 회귀 가드 — CardBody 의 grow 가 푸터를 바닥에 붙인다(geometry). */
export const FooterAtBottom: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Card className="h-64 w-80">
			<CardHeader>제목</CardHeader>
			<CardBody>짧은 본문</CardBody>
			<CardFooter>푸터</CardFooter>
		</Card>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const footer = canvas.getByText("푸터");
		const card = footer.parentElement as HTMLElement;

		const cardRect = card.getBoundingClientRect();
		const footerRect = footer.getBoundingClientRect();

		// 푸터 아래 여백이 테두리 두께 수준이어야 한다.
		await expect(Math.abs(cardRect.bottom - footerRect.bottom)).toBeLessThanOrEqual(2);
	},
};

/** `href` 를 주면 카드 전체가 링크다. 올리면 위에 겹치고 키보드로 들어가면 링이 선다. */
export const LinkCard: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<Card href="#project" className="w-64">
			<CardHeader>프로젝트</CardHeader>
			<CardBody>어제 고침</CardBody>
		</Card>
	),
	play: async ({ canvasElement }) => {
		const card = within(canvasElement).getByRole("link");
		await expect(card).toHaveAttribute("href", "#project");
		await userEvent.tab();
		await expect(card).toHaveFocus();
		await expect(getComputedStyle(card).outlineWidth).toBe("2px");
	},
};

const plainCard = createRef<HTMLDivElement>();
const linkCard = createRef<HTMLAnchorElement>();

/** `ref` 는 바깥 요소를 준다. 링크 카드면 `<a>` 다. */
export const Refs: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Card ref={plainCard}>보통</Card>
			<Card ref={linkCard} href="#card">
				링크
			</Card>
		</>
	),
	play: async () => {
		await expect(plainCard.current).toHaveTextContent("보통");
		await expect(linkCard.current?.tagName).toBe("A");
	},
};
