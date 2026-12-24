import type { Meta, StoryObj } from "@storybook/react-vite";
import { createRef, type RefObject, useContext, useEffect, useRef, useState } from "react";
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

/** 받은 ref 가 쥔 요소의 이름을 적는 앱의 부품. 처음 그릴 때는 둘 다 비어 있다. */
const Points = ({ target }: { target: RefObject<HTMLElement | null> }) => {
	const [name, setName] = useState("");
	useEffect(() => setName(target.current?.id ?? ""), [target]);
	return <span data-testid="가리킴">{name}</span>;
};
let point: (next: { icon: boolean; button: boolean }) => void;
const Refs = () => {
	const [isSecond, setSecond] = useState({ icon: false, button: false });
	point = (next) => flushSync(() => setSecond(next));
	const [one, two] = [useRef<HTMLElement>(null), useRef<HTMLElement>(null)];
	return (
		<>
			<Button
				label="단추"
				ref={isSecond.button ? secondButton : firstButton}
				startIcon={<Points target={isSecond.icon ? two : one} />}
			/>
			<b ref={one} id="첫째" />
			<b ref={two} id="둘째" />
		</>
	);
};
const firstButton = createRef<HTMLButtonElement>();
const secondButton = createRef<HTMLButtonElement>();

/** 바뀐 ref 를 놓치지 않는다. 단추에 직접 준 것도, 안에 둔 앱의 부품에 준 것도. 비어 있을 때 같아 보이는 것까지. */
export const RefsAreLatest: Story = {
	render: () => <Refs />,
	play: async () => {
		await waitFor(() => expect(screen.getByTestId("가리킴")).toHaveTextContent("첫째"));
		await expect(firstButton.current).toBe(screen.getByRole("button"));
		// 하나씩 바꾼다. 함께 바꾸면 하나만 알아채도 둘 다 새것이 된다.
		point({ icon: false, button: true });
		await expect(firstButton.current).toBeNull();
		await expect(secondButton.current).toBe(screen.getByRole("button"));
		point({ icon: true, button: true });
		await waitFor(() => expect(screen.getByTestId("가리킴")).toHaveTextContent("둘째"));
	},
};

const Passes = ({ target }: { target: RefObject<string | null> }) => {
	targets.push(target);
	return null;
};
let targets: RefObject<string | null>[] = [];
let swap: () => void;
const EmptyRefs = () => {
	const [refs, setRefs] = useState(() => [createRef<string>(), createRef<string>()] as const);
	swap = () => flushSync(() => setRefs(([one, two]) => [two, one] as const));
	return (
		<Menu trigger={<IconButton label="메뉴" icon={<Passes target={refs[0]} />} />}>
			<MenuItem>하나</MenuItem>
		</Menu>
	);
};

/** 둘 다 비어 있는 ref 도 서로 다른 것이다. */
export const EmptyRefsDiffer: Story = {
	render: () => <EmptyRefs />,
	play: async () => {
		const before = targets.at(-1);
		targets = [];
		swap();
		await expect(targets.length).toBeGreaterThan(0);
		await expect(targets.at(-1)).not.toBe(before);
	},
};
