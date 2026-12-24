import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, screen, waitFor, within } from "storybook/test";

import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { ReorderList } from "../../components/reorder-list/ReorderList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { MenuItem } from "../../primitives/menu/Menu.tsx";
import { SplitButton } from "../../primitives/split-button/SplitButton.tsx";
import { Tabs } from "../../primitives/tabs/Tabs.tsx";
import { UIProvider } from "../../UIProvider.tsx";
import { dragTo } from "../test-utils/dragTo.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { browserCommands, trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/**
 * react-aria 는 뗀 뒤 80ms 안에 `document` 에서 `click` 을 못 보면 스스로 `click()` 을 부른다. 부품이 `click` 을 삼키면 버린 누름이
 * 잠시 뒤에 듣거나 두 번 듣는다. 그래서 누른 뒤 300ms 를 기다려 센다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const LATE_MS = 300;
const late = () => new Promise((resolve) => setTimeout(resolve, LATE_MS));

const pressed = fn<(name: string) => void>();
const DOCS = ["가", "나", "다"];

const Everything = () => {
	const [order, setOrder] = useState(DOCS);
	return (
		<UIProvider toastRegion={false}>
			<div className="flex w-96 flex-col items-start gap-4">
				<Button label="보통" onClick={() => pressed("보통")} />
				<Button label="포커스 안 뺏음" preventFocusOnPress onClick={() => pressed("포커스 안 뺏음")} />
				<IconButton label="아이콘" icon={<StoryIcon name="copy" />} onClick={() => pressed("아이콘")} />
				<SplitButton label="나눔" onAction={() => pressed("나눔")} items={<MenuItem>다른 것</MenuItem>} />
				<Tabs selectedKey="가">
					<DocTabList
						label="문서"
						items={DOCS}
						getKey={(item) => item}
						getText={(item) => item}
						onClose={(item) => pressed(`${item} 닫기`)}
					/>
				</Tabs>
				<ReorderList label="차례" items={order} getKey={(item) => item} getText={(item) => item} onReorder={setOrder}>
					{(item) => <Button size="sm" label={`${item} 열기`} onClick={() => pressed(`${item} 열기`)} />}
				</ReorderList>
				<p data-testid="outside">바깥</p>
			</div>
		</UIProvider>
	);
};

const buttonsIn = (canvasElement: HTMLElement) =>
	["보통", "포커스 안 뺏음", "아이콘", "나눔", "나 닫기", "나 열기"].map((name) => ({
		name,
		button: within(canvasElement).getByRole("button", { name }),
	}));

export const OnceEach: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		pressed.mockClear();
		for (const { name, button } of buttonsIn(canvasElement)) {
			await user.click(button);
			await late();
			await expect(pressed.mock.calls, name).toEqual([[name]]);
			pressed.mockClear();
		}
	},
};

/** 누른 채 밖으로 나가 떼면 그만둔 것이다. 나중에도 안 듣는다. */
export const LeavingIsCancel: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		const commands = await browserCommands();
		if (!user || !commands) return;
		pressed.mockClear();
		const outside = screen.getByTestId("outside");
		for (const { name, button } of buttonsIn(canvasElement)) {
			await user.hover(button);
			await commands.setRealPointerDown(true);
			await user.hover(outside);
			await commands.setRealPointerDown(false);
			await late();
			await expect(pressed.mock.calls, name).toEqual([]);
		}
	},
};

/** 끌어 놓은 것은 누름이 아니고, 그 뒤의 첫 누름은 한 번만 듣는다. */
export const AfterDrag: Story = {
	render: () => <Everything />,
	play: async ({ canvasElement }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		pressed.mockClear();
		const rows = () => within(screen.getByRole("grid", { name: "차례" })).getAllByRole("row");
		const handle = within(rows()[0]!).getAllByRole("button")[0]!;
		const last = rows()[2]!;
		await dragTo(handle, last, { x: 40, y: last.getBoundingClientRect().height - 2 });
		await waitFor(() => expect(rows()[2]).toHaveTextContent("가"));
		await late();
		await expect(pressed.mock.calls).toEqual([]);
		await user.click(within(canvasElement).getByRole("button", { name: "나 열기" }));
		await late();
		await expect(pressed.mock.calls).toEqual([["나 열기"]]);
	},
};
