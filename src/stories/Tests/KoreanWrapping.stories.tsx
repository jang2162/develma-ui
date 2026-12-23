import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Checkbox } from "../../primitives/selection/Checkbox.tsx";

/** `.ui-root` 안의 글은 낱말 사이에서만 나뉘고, 띄어쓰기 없는 긴 글은 넘치지 않는다. */
const meta = {} satisfies Meta;
export default meta;

export const RootWraps: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="ui-root" style={{ width: 88 }}>
			<p data-testid="words" style={{ margin: 0 }}>
				연결하지 못했습니다
			</p>
			<p data-testid="long" style={{ margin: 0 }}>
				https://example.com/0123456789abcdef0123456789abcdef
			</p>
			<p data-testid="glued" style={{ margin: 0 }}>
				띄어쓰기없이이어쓴아주긴한글이름입니다
			</p>
			<div data-testid="flex" style={{ display: "flex" }}>
				<span>띄어쓰기없이이어쓴아주긴한글이름입니다</span>
			</div>
			<div data-testid="grid" style={{ display: "grid", gridTemplateColumns: "1fr" }}>
				<span>띄어쓰기없이이어쓴아주긴한글이름입니다</span>
			</div>
			<div data-testid="checkbox">
				<Checkbox>띄어쓰기없이이어쓴아주긴한글이름입니다</Checkbox>
			</div>
			<table data-testid="raw">
				<tbody>
					<tr>
						<td>띄어쓰기없이이어쓴아주긴한글이름입니다</td>
					</tr>
				</tbody>
			</table>
			<Table aria-label="표">
				<TableHeader>
					<Column isRowHeader>이름</Column>
				</TableHeader>
				<TableBody>
					<Row>
						<Cell>
							<span data-testid="cell">관리자 이름</span>
						</Cell>
					</Row>
				</TableBody>
			</Table>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		/** 화면에 그려진 줄마다의 글 */
		const linesOf = (id: string) => {
			const node = canvas.getByTestId(id).firstChild!;
			const lines = new Map<number, string>();
			for (let index = 0; index < node.textContent!.length; index += 1) {
				const range = new Range();
				range.setStart(node, index);
				range.setEnd(node, index + 1);
				const top = Math.round(range.getBoundingClientRect().top);
				lines.set(top, (lines.get(top) ?? "") + node.textContent![index]);
			}
			return [...lines.values()].map((line) => line.trim());
		};
		await expect(linesOf("words")).toEqual(["연결하지", "못했습니다"]);
		for (const id of ["long", "glued"]) {
			await expect(canvas.getByTestId(id).scrollWidth, id).toBeLessThanOrEqual(88);
			await expect(linesOf(id).length, id).toBeGreaterThan(1);
		}
		for (const id of ["flex", "grid", "checkbox", "raw"]) {
			const box = canvas.getByTestId(id);
			await expect(box.scrollWidth, `${id}: 넘쳤다`).toBeLessThanOrEqual(88);
		}
		// 표 칸은 한 글자 폭으로 눌리지 않는다. 표가 옆으로 밀린다.
		await expect(linesOf("cell").every((line) => ["관리자 이름", "관리자", "이름"].includes(line))).toBe(true);
	},
};
