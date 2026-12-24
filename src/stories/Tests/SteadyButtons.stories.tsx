import type { Meta, StoryObj } from "@storybook/react-vite";
import { useContext, useState } from "react";
import { OverlayTriggerStateContext } from "react-aria-components";
import { flushSync } from "react-dom";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";

import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { Menu, MenuItem } from "../../primitives/menu/Menu.tsx";

/**
 * 부모가 다시 그려져도 내용이 그대로인 단추는 안쪽을 다시 그리지 않는다. 그러면서도 처리기, 아이콘, 열린 메뉴의 항목은 언제나 최신이다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const drawn = fn<(name: string) => void>();
const called = fn<(what: string) => void>();

/** 그려질 때마다 적는다. 내용이 같으면 부품이 앞의 요소를 그대로 쓰므로 다시 그려지지 않는다. */
const Glyph = ({ name, shape = "a" }: { name: string; shape?: string }) => {
	drawn(name);
	return (
		<svg data-testid={name} data-shape={shape} viewBox="0 0 24 24" width={16} height={16}>
			<path d="M4 12h16" />
		</svg>
	);
};

/**
 * 단추의 몸통이 그려질 때마다 적는 값. 클래스를 고르면서 글자로 바뀐다. 아이콘만 세면 몸통을 다시 그려도 모른다. 아이콘은 같은
 * 요소라 React 가 건너뛴다.
 */
const countedShape = (name: string) =>
	({
		toString: () => {
			drawn(`${name} 몸통`);
			return "rounded";
		},
	}) as unknown as "rounded";
const BUTTON_SHAPE = countedShape("단추");
const ICON_SHAPE = countedShape("아이콘");

/** 메뉴의 틀이 다시 그려지면 상태가 새로 내려와 함께 그려진다. */
const MenuFrameProbe = () => {
	useContext(OverlayTriggerStateContext);
	drawn("메뉴 틀");
	return null;
};

let update: (change: Partial<State>) => void;
type State = { tick: number; shape: string; isOff: boolean; items: string[]; hasHandler: boolean };

const Screen = () => {
	const [state, setState] = useState<State>({ tick: 0, shape: "a", isOff: false, items: ["하나"], hasHandler: true });
	update = (change) => flushSync(() => setState((before) => ({ ...before, ...change })));
	const { tick, shape, isOff, items, hasHandler } = state;
	return (
		<div>
			<Button
				label="단추"
				shape={BUTTON_SHAPE}
				startIcon={<Glyph name="단추" shape={shape} />}
				style={{ marginLeft: 4 }}
				disabled={isOff}
				{...(hasHandler ? { onClick: () => called(`단추 ${tick}`) } : null)}
			/>
			<IconButton
				label="아이콘"
				shape={ICON_SHAPE}
				icon={<Glyph name="아이콘" shape={shape} />}
				onClick={() => called(`아이콘 ${tick}`)}
			/>
			<Menu
				trigger={
					<>
						<IconButton label="메뉴" icon={<Glyph name="메뉴" shape={shape} />} />
						<MenuFrameProbe />
					</>
				}
				onOpenChange={(isOpen) => called(`메뉴 ${isOpen} ${tick}`)}
			>
				{items.map((item) => (
					<MenuItem key={item} onAction={() => called(`${item} ${tick}`)}>
						{item}
					</MenuItem>
				))}
			</Menu>
		</div>
	);
};

export const StaysStill: Story = {
	render: () => <Screen />,
	play: async () => {
		await waitFor(() => expect(screen.getByTestId("메뉴")).toBeInTheDocument());
		await expect(drawn.mock.calls.flat()).toEqual(expect.arrayContaining(["단추 몸통", "아이콘 몸통", "메뉴 틀"]));
		drawn.mockClear();
		for (let tick = 1; tick <= 5; tick += 1) update({ tick });
		await expect(drawn.mock.calls, "내용이 그대로인데 다시 그렸다").toEqual([]);

		update({ shape: "b" });
		await expect(new Set(drawn.mock.calls.flat())).toEqual(
			new Set(["단추", "단추 몸통", "아이콘", "아이콘 몸통", "메뉴", "메뉴 틀"]),
		);
		for (const name of ["단추", "아이콘", "메뉴"]) {
			await expect(screen.getByTestId(name)).toHaveAttribute("data-shape", "b");
		}
	},
};

export const HandlersAreLatest: Story = {
	render: () => <Screen />,
	play: async () => {
		called.mockClear();
		update({ tick: 7 });
		await userEvent.click(screen.getByRole("button", { name: "단추" }));
		await userEvent.click(screen.getByRole("button", { name: "아이콘" }));
		await userEvent.click(screen.getByRole("button", { name: "메뉴" }));
		await expect(called.mock.calls.flat()).toEqual(["단추 7", "아이콘 7", "메뉴 true 7"]);

		// 열린 메뉴는 항목이 늘고 처리기가 바뀌는 것을 바로 따른다.
		update({ tick: 8, items: ["하나", "둘"] });
		await userEvent.click(await screen.findByRole("menuitem", { name: "둘" }));
		await expect(called.mock.calls.flat().slice(3)).toEqual(expect.arrayContaining(["둘 8", "메뉴 false 8"]));
		await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

		// 처리기를 뗐다 붙이고, 막았다 푼다.
		called.mockClear();
		update({ hasHandler: false });
		await userEvent.click(screen.getByRole("button", { name: "단추" }));
		await expect(called).not.toHaveBeenCalled();
		update({ hasHandler: true, isOff: true });
		await expect(screen.getByRole("button", { name: "단추" })).toBeDisabled();
		update({ isOff: false, tick: 9 });
		await userEvent.click(screen.getByRole("button", { name: "단추" }));
		await expect(called.mock.calls.flat()).toEqual(["단추 9"]);
	},
};
