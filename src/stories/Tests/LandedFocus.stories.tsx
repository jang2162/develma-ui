import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, screen, within } from "storybook/test";

import { ReorderList } from "../../components/reorder-list/ReorderList.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Tree } from "../../components/tree/Tree.tsx";
import { TreeItem } from "../../components/tree/TreeItem.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * 줄 안의 단추나 입력에 바로 온 포커스는 거기 남는다. 낭독기가 단추로 바로 가거나, 앱이 줄을 더하고 그 입력에 줄 때다. 첫 줄로 튀면
 * 사람은 어디 있는지 잃는다.
 *
 * Tab 으로 들어올 때는 목록이 한 자리다. 기억하는 줄에 선다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const NAMES = ["가", "나", "다"];
const noop = () => {};

const Ends = ({ children }: { children: ReactNode }) => (
	<>
		<button type="button">앞</button>
		{children}
		<button type="button">뒤</button>
	</>
);

const rows = () => screen.getAllByRole("row").filter((row) => within(row).queryAllByRole("columnheader").length === 0);
const button = (name: string) => screen.getByRole("button", { name });

/** `targets` 에 차례로 바로 주고, 남는지와 그 줄에서 이어 움직이는지 본다. */
const expectLanding = async (targets: () => HTMLElement[]) => {
	const user = await trustedUserEvent();
	if (!user) return;
	for (const target of targets()) {
		const row = target.closest('[role="row"]');
		const at = rows().indexOf(row as HTMLElement);
		await user.click(button("앞"));
		// 마우스 뒤에는 react-aria 도 그대로 둔다. 키보드를 쓰던 중이어야 한다.
		await user.keyboard("{ArrowLeft}");
		target.focus();
		await new Promise((resolve) => requestAnimationFrame(resolve));
		await expect(target).toHaveFocus();
		// 목록을 나갔다가 Tab 으로 들어오면 그 줄에 선다. 첫 줄이 아니다.
		button("뒤").focus();
		await user.keyboard("{Shift>}{Tab}{/Shift}");
		await expect(rows().findIndex((each) => each.contains(document.activeElement))).toBe(at);
		button("앞").focus();
		await user.keyboard("{Tab}");
		await expect(rows().findIndex((each) => each.contains(document.activeElement))).toBe(at);
	}
};

/** 끌어 옮기는 목록. 손잡이와 줄 안의 단추 */
export const InReorderList: Story = {
	render: () => (
		<Ends>
			<ReorderList label="목록" items={NAMES} getKey={(name) => name} getText={(name) => name} onReorder={noop}>
				{(name) => (
					<>
						{name}
						<button type="button">{`${name} 지우기`}</button>
					</>
				)}
			</ReorderList>
		</Ends>
	),
	play: () =>
		expectLanding(() => [button("다 지우기"), within(rows()[1]!).getAllByRole("button")[0]!, button("나 지우기")]),
};

/** 이름이 숫자인 줄도 찾는다. */
export const NumberKeys: Story = {
	render: () => (
		<Ends>
			<ReorderList label="목록" items={[7, 8, 9]} getKey={(id) => id} getText={String} onReorder={noop}>
				{(id) => <button type="button">{`${id}번 지우기`}</button>}
			</ReorderList>
		</Ends>
	),
	play: () => expectLanding(() => [button("9번 지우기"), button("8번 지우기")]),
};

/** 표의 칸에 든 입력과 단추 */
export const InTable: Story = {
	render: () => (
		<Ends>
			<Table aria-label="표">
				<TableHeader>
					<Column isRowHeader>이름</Column>
					<Column>값</Column>
				</TableHeader>
				<TableBody>
					{NAMES.map((name) => (
						<Row key={name} id={name}>
							<Cell>{name}</Cell>
							<Cell>
								<input aria-label={`${name} 값`} />
								<button type="button">{`${name} 지우기`}</button>
							</Cell>
						</Row>
					))}
				</TableBody>
			</Table>
		</Ends>
	),
	play: () => expectLanding(() => [screen.getByRole("textbox", { name: "다 값" }), button("나 지우기")]),
};

/** 트리의 체크박스와 펼치는 단추 */
export const InTree: Story = {
	render: () => (
		<Ends>
			<Tree aria-label="트리" selectionMode="multiple" showCheckbox defaultExpandedKeys={["나"]}>
				<TreeItem id="가" title="가" />
				<TreeItem id="나" title="나">
					<TreeItem id="다" title="다" />
				</TreeItem>
			</Tree>
		</Ends>
	),
	play: () => expectLanding(() => [within(rows()[2]!).getByRole("checkbox"), within(rows()[1]!).getByRole("button")]),
};
