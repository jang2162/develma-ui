import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { paginationRange } from "../../primitives/pagination/Pagination.tsx";

/**
 * paginationRange 순수 함수 회귀 가드. 경계·말줄임 위치를 절대값으로 고정한다
 * (distinctness 금지). MUI usePagination 계열 알고리즘: 양 끝 boundaryCount,
 * 현재 좌우 siblingCount, 간격 2 이상이면 "ellipsis", 정확히 1이면 그 페이지를 채운다.
 */
const meta: Meta = {};
export default meta;
type Story = StoryObj;

const CASES: Array<{
	name: string;
	in: { count: number; page: number; siblingCount: number; boundaryCount: number };
	out: Array<number | "ellipsis">;
}> = [
	{
		name: "중앙 말줄임 양쪽",
		in: { count: 10, page: 5, siblingCount: 1, boundaryCount: 1 },
		out: [1, "ellipsis", 4, 5, 6, "ellipsis", 10],
	},
	{ name: "작은 count 는 전체", in: { count: 5, page: 3, siblingCount: 1, boundaryCount: 1 }, out: [1, 2, 3, 4, 5] },
	// 아래 두 케이스는 MUI usePagination 원본 알고리즘으로 검산한 값이다(구현 검증 완료).
	// 폭 고정 항(count - boundaryCount - siblingCount*2 - 1 / boundaryCount + siblingCount*2 + 2)이
	// 경계 근처에서도 중앙 케이스와 동일하게 7개 항목을 유지시켜, 페이지 이동 시 폭이 흔들리지 않게 한다.
	{
		name: "시작 근처",
		in: { count: 10, page: 1, siblingCount: 1, boundaryCount: 1 },
		out: [1, 2, 3, 4, 5, "ellipsis", 10],
	},
	{
		name: "끝 근처",
		in: { count: 10, page: 10, siblingCount: 1, boundaryCount: 1 },
		out: [1, "ellipsis", 6, 7, 8, 9, 10],
	},
	{
		name: "siblingCount 2",
		in: { count: 11, page: 6, siblingCount: 2, boundaryCount: 1 },
		out: [1, "ellipsis", 4, 5, 6, 7, 8, "ellipsis", 11],
	},
	{ name: "단일 페이지", in: { count: 1, page: 1, siblingCount: 1, boundaryCount: 1 }, out: [1] },
];

export const Cases: Story = {
	parameters: { controls: { disable: true } },
	render: () => <div />,
	play: async () => {
		for (const c of CASES) {
			await expect(paginationRange(c.in), `${c.name}: ${JSON.stringify(c.in)}`).toEqual(c.out);
		}
	},
};
