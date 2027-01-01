import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { Pagination, type PaginationProps } from "../../../primitives/pagination/Pagination.tsx";
import { UIProvider } from "../../../UIProvider.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { expectSelectedLook } from "../../test-utils/selectedLook.ts";
import { uiColor } from "../../test-utils/uiColor.ts";

const meta = {
	component: Pagination,
	tags: ["autodocs"],
	parameters: {
		controls: { include: ["count", "page", "siblingCount", "boundaryCount", "showFirstLast", "disabled"] },
	},
	argTypes: {
		count: { control: "number" },
		page: { control: "number" },
		siblingCount: { control: "number" },
		boundaryCount: { control: "number" },
		showFirstLast: { control: "boolean" },
		disabled: { control: "boolean" },
	},
} satisfies Meta<typeof Pagination>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { count: 10, page: 5, onChange: fn() } };

const onChange = fn();
export const Behavior: Story = {
	// render 가 고정 마크업을 그리므로 args 는 쓰이지 않는다 — 하지만 PaginationProps 의
	// count/page/onChange 는 옵셔널이 아니라서 StoryObj<typeof meta> 가
	// args 를 요구한다. render 와 동일한 값을 넣어 타입만 만족시킨다.
	args: { count: 10, page: 5, onChange },
	parameters: { controls: { disable: true } },
	render: () => <Pagination count={10} page={5} showFirstLast onChange={onChange} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 현재 페이지 버튼에 aria-current="page"
		const current = canvas.getByRole("button", { name: "5" });
		await expect(current).toHaveAttribute("aria-current", "page");
		// 다른 페이지 클릭 → onChange(n)
		onChange.mockClear();
		await userEvent.click(canvas.getByRole("button", { name: "6" }));
		await expect(onChange).toHaveBeenCalledWith(6);
	},
};

export const Boundaries: Story = {
	// 위 Behavior 와 동일한 이유로 args 를 채운다(render 는 무시함).
	args: { count: 10, page: 1, onChange: fn() },
	parameters: { controls: { disable: true } },
	render: () => <Pagination count={10} page={1} showFirstLast onChange={fn()} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// page=1 → 처음·이전 비활성, 다음·마지막 활성
		await expect(canvas.getByRole("button", { name: "이전 페이지" })).toHaveAttribute("aria-disabled", "true");
		await expect(canvas.getByRole("button", { name: "처음 페이지" })).toHaveAttribute("aria-disabled", "true");
		await expect(canvas.getByRole("button", { name: "다음 페이지" })).toBeEnabled();
	},
};

/** 고른 쪽은 고른 항목과 같은 모양이고, 단추는 크기 3단계의 작은 높이다. 세 자리 쪽도 안 잘린다. */
export const Look: Story = {
	args: { count: 10, page: 5, onChange: fn() },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<Pagination count={1200} page={1000} onChange={fn()} />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const heights = readDensities(canvasElement, (row) => {
			const current = row.getByRole("button", { name: "1000" });
			return [current.getBoundingClientRect().height, current.scrollWidth <= current.clientWidth];
		});
		await expect(heights).toEqual([
			[24, true],
			[32, true],
			[40, true],
		]);
		await expectSelectedLook(within(canvasElement).getAllByRole("button", { name: "1000" })[1]!);
	},
};

/** 한 줄 꼴. 전체 쪽수를 모르면 `hasNext` 만으로 이전과 다음만 보인다. */
export const Simple: Story = {
	args: { count: 3, page: 1, onChange },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex w-80 flex-col gap-4">
			<Pagination variant="simple" aria-label="아는 것" total={1042} count={3} page={1} onChange={onChange} />
			<Pagination variant="simple" aria-label="모르는 것" page={4} hasNext onChange={onChange} />
		</div>
	),
	play: async ({ canvasElement }) => {
		onChange.mockClear();
		const nav = (name: string) => within(within(canvasElement).getByRole("navigation", { name }));
		await expect(nav("아는 것").getByText("전체 1,042건")).toBeInTheDocument();
		await expect(nav("아는 것").getByText("1/3")).toHaveAttribute("aria-current", "page");
		await expect(nav("아는 것").getByRole("button", { name: "이전" })).toHaveAttribute("aria-disabled", "true");
		await userEvent.click(nav("아는 것").getByRole("button", { name: "다음" }));
		await expect(onChange).toHaveBeenLastCalledWith(2);
		await expect(getComputedStyle(nav("모르는 것").getByRole("button", { name: "다음" })).borderTopColor).toBe(
			uiColor("control"),
		);
		await expect(nav("모르는 것").getByText("4")).toBeInTheDocument();
		await userEvent.click(nav("모르는 것").getByRole("button", { name: "이전" }));
		await expect(onChange).toHaveBeenLastCalledWith(3);
		await expect(nav("모르는 것").getByRole("button", { name: "다음" })).toBeEnabled();
	},
};

const FOLD_CASES = {
	"두 자리": { count: 10, page: 5 },
	"처음과 끝": { count: 98, page: 50, showFirstLast: true },
	"네 자리": { count: 1200, page: 1000, siblingCount: 2 },
} as const;

/** 번호가 다 들어가는 자리에서는 번호를, 하나라도 밀리면 「5/10」 을 보인다. 크기 3단계마다 그 폭이 다르고, 어느 쪽이든 한 줄이다. */
export const FoldsWhenNarrow: Story = {
	args: { count: 10, page: 5, onChange: fn() },
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			{Object.entries(FOLD_CASES).map(([name, props]) => (
				<DensityRows key={name}>
					<div data-case={name} style={{ flex: "none", width: 900 }}>
						<Pagination {...props} aria-label={name} onChange={fn()} />
					</div>
				</DensityRows>
			))}
		</>
	),
	play: async ({ canvasElement }) => {
		const sides = (box: Element) => {
			// WebKit 은 배치를 다시 셈한 뒤에야 `@container` 의 답이 바뀐다.
			box.getBoundingClientRect();
			return [...box.querySelectorAll("li")]
				.filter((item) => item.checkVisibility())
				.map((item) => item.getBoundingClientRect());
		};
		for (const box of canvasElement.querySelectorAll<HTMLElement>("[data-case]")) {
			const { count, page } = FOLD_CASES[box.dataset.case as keyof typeof FOLD_CASES];
			const isFolded = () => within(box).queryByRole("button", { name: String(page) }) === null;
			const what = `${box.dataset.case} ${box.closest("[data-testid]")!.getAttribute("data-testid")}`;
			await expect(isFolded(), `${what}: 넓은 자리`).toBe(false);
			const wide = sides(box);
			const width = wide.at(-1)!.right - wide[0]!.left;

			// 내용에 맞춰 줄어드는 자리에서 오른쪽 끝에 남는 것은 몇 px 안쪽이다.
			const { fontSize } = getComputedStyle(box.querySelector("ul")!);
			await expect(Number.parseFloat(fontSize) * 10 - width, `${what}: 어림한 폭`).toBeLessThan(8);
			for (let slack = 16; slack >= -24; slack -= 2) {
				box.style.width = `${width + slack}px`;
				const tops = new Set(sides(box).map(({ top, height }) => Math.round(top + height / 2)));
				await expect(tops.size, `${what}: ${slack}px 에서 한 줄`).toBe(1);
				if (slack === 16) await expect(isFolded(), `${what}: 다 들어간다`).toBe(false);
				if (slack === -2) {
					await expect(isFolded(), `${what}: 안 들어간다`).toBe(true);
					await expect(within(box).getByText(`${page}/${count}`)).toBeVisible();
				}
			}
			box.style.width = "";
		}
	},
};

/** 내용에 맞춰 줄어드는 자리에서도 제 폭을 지키고, 바깥 상자를 넓히지 않는다. */
export const FoldKeepsPlace: Story = {
	args: { count: 10, page: 5, onChange: fn() },
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 600 }}>
			<div className="flex justify-between">
				<span>전체 98건</span>
				<Pagination count={10} page={5} aria-label="줄의 끝" onChange={fn()} />
			</div>
			<Pagination count={10} page={5} aria-label="가운데" className="justify-center" onChange={fn()} />
			<Pagination count={10} page={5} aria-label="flex 가운데" className="flex justify-center" onChange={fn()} />
			<div data-testid="narrow" className="flex" style={{ width: 200 }}>
				<div data-testid="main" className="grow">
					<Pagination count={10} page={5} aria-label="좁은 칸" onChange={fn()} />
				</div>
			</div>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const box = canvasElement.querySelector("div")!.getBoundingClientRect();
		const ends = (name: string) => {
			const items = [...canvas.getByRole("navigation", { name }).querySelectorAll("li")]
				.filter((item) => item.checkVisibility())
				.map((item) => item.getBoundingClientRect());
			return [items[0]!.left - box.left, box.right - items.at(-1)!.right] as const;
		};
		await expect(canvas.getAllByRole("button", { name: "5" })).toHaveLength(3);
		await expect(Math.abs(ends("줄의 끝")[1])).toBeLessThanOrEqual(1);
		for (const name of ["가운데", "flex 가운데"]) {
			const [left, right] = ends(name);
			await expect(Math.abs(left - right), name).toBeLessThanOrEqual(1);
		}
		await expect(canvas.getByTestId("main").getBoundingClientRect().width).toBe(200);
		await expect(within(canvas.getByTestId("main")).getByText("5/10")).toBeVisible();
	},
};

const FoldedDemo = () => {
	const [page, setPage] = useState(5);
	return <Pagination count={10} page={page} onChange={setPage} />;
};

/** 접혀도 지금 쪽과 전체를 안다. 낭독기에는 「5/10」 대신 글로 읽고, 키보드로 오는 두 화살표에도 그 설명이 붙는다. */
export const FoldedIsReadable: Story = {
	args: { count: 10, page: 5, onChange: fn() },
	parameters: { controls: { disable: true } },
	render: () => (
		<div style={{ width: 200 }}>
			<FoldedDemo />
		</div>
	),
	play: async () => {
		const current = screen.getByText("10페이지 중 5페이지").closest("li")!;
		await expect(current).toHaveAttribute("aria-current", "page");
		await expect(screen.getByText("5/10")).toHaveAttribute("aria-hidden", "true");

		await userEvent.tab();
		await expect(screen.getByRole("button", { name: "이전 페이지" })).toHaveFocus();
		await userEvent.tab();
		const next = screen.getByRole("button", { name: "다음 페이지" });
		await expect(next).toHaveFocus();
		// 키보드로 오면 툴팁이 뜨고, 툴팁도 설명을 단다.
		await expect(await screen.findByRole("tooltip")).toBeVisible();
		await expect(next).toHaveAccessibleDescription(/10페이지 중 5페이지/);

		await userEvent.keyboard("{Enter}");
		await expect(screen.getByText("6/10")).toBeVisible();
		await expect(next).toHaveFocus();
		await expect(next).toHaveAccessibleDescription(/10페이지 중 6페이지/);
	},
};

/** `getHref` 를 주면 링크다. 갈 수 없는 쪽은 주소가 없다. */
export const Links: Story = {
	args: { count: 3, page: 1, getHref: (page: number) => `?page=${page}` },
	parameters: { controls: { disable: true } },
	render: () => <Pagination count={3} page={1} getHref={(page) => `?page=${page}`} />,
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("link", { name: "2" })).toHaveAttribute("href", "?page=2");
		await expect(canvas.getByRole("link", { name: "다음 페이지" })).toHaveAttribute("href", "?page=2");
		await expect(canvas.getByRole("link", { name: "이전 페이지" })).toHaveAttribute("aria-disabled", "true");
	},
};

const EdgeDemo = ({ simple, links }: { simple: boolean; links: boolean }) => {
	const [page, setPage] = useState(2);
	const props = {
		"aria-label": `${simple} ${links}`,
		count: 3,
		page,
		onChange: setPage,
		...(simple ? { variant: "simple" } : {}),
		...(links ? { getHref: (target: number) => `#page-${target}` } : {}),
	} as PaginationProps;
	return <Pagination {...props} />;
};

/** 「다음」을 눌러 끝 쪽에 닿으면 그 단추가 막히지만 포커스는 거기 남는다. */
export const FocusStaysAtTheEdge: Story = {
	parameters: { controls: { disable: true } },
	args: { count: 3, page: 1, onChange: fn() },
	render: () => (
		<UIProvider navigate={() => {}}>
			{[false, true].flatMap((simple) =>
				[false, true].map((links) => <EdgeDemo key={`${simple} ${links}`} {...{ simple, links }} />),
			)}
		</UIProvider>
	),
	play: async ({ canvas }) => {
		for (const nav of canvas.getAllByRole("navigation")) {
			const next = within(nav).getByRole(nav.getAttribute("aria-label")!.endsWith("true") ? "link" : "button", {
				name: /다음/,
			});
			next.focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "true"));
			await expect(next).toBeInTheDocument();
			await expect(next).toHaveFocus();
			await expect(next).not.toHaveAttribute("href");
		}
	},
};
