import type { ReactNode } from "react";

/** 백틱으로 감싼 부분만 `code` 로 바꾼다. */
const withCode = (text: string): ReactNode =>
	text.split("`").map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part));

/** 문서의 표. Storybook 의 MDX 는 마크다운 표를 그리지 못한다. */
const DocTable = ({ head, rows }: { head: string[]; rows: string[][] }) => (
	<table>
		<thead>
			<tr>
				{head.map((cell) => (
					<th key={cell} style={{ textAlign: "start" }}>
						{withCode(cell)}
					</th>
				))}
			</tr>
		</thead>
		<tbody>
			{rows.map((row) => (
				<tr key={row.join()}>
					{row.map((cell, index) => (
						<td key={index}>{withCode(cell)}</td>
					))}
				</tr>
			))}
		</tbody>
	</table>
);

export { DocTable };
