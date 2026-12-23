import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { EditableText } from "../../components/editable-text/EditableText.tsx";
import { reorder } from "../../components/reorder-list/reorder.ts";
import { ReorderList, type ReorderListProps } from "../../components/reorder-list/ReorderList.tsx";
import { dragTo } from "../test-utils/dragTo.ts";
import { expectSelectedLook } from "../test-utils/selectedLook.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

type Layer = { id: string; name: string };
type DemoProps = Omit<ReorderListProps<Layer>, "getKey" | "getText" | "children"> & {
	children?: (layer: Layer) => ReactNode;
};

const Demo = ({ items: initial, onReorder, children = (layer) => layer.name, ...props }: DemoProps) => {
	const [items, setItems] = useState(initial);
	return (
		<div style={{ width: 280 }}>
			<ReorderList
				{...props}
				items={items}
				getKey={(layer) => layer.id}
				getText={(layer) => layer.name}
				onReorder={(next) => {
					setItems(next);
					onReorder(next);
				}}
			>
				{children}
			</ReorderList>
		</div>
	);
};

const LAYERS = ["제목", "그림", "배경"].map((name, index) => ({ id: `${index}`, name }));

const meta: Meta<typeof Demo> = {
	component: ReorderList as unknown as typeof Demo,
	tags: ["autodocs"],
	parameters: { controls: { include: ["label", "selectionMode", "isDisabled"] } },
	argTypes: {
		label: { control: "text" },
		selectionMode: { control: "select", options: ["none", "single", "multiple"] },
		isDisabled: { control: "boolean" },
	},
	args: { label: "레이어", items: LAYERS, onReorder: fn() },
	render: (args) => <Demo {...args} />,
};
export default meta;
type Story = StoryObj<typeof Demo>;

const names = () => screen.getAllByRole("row").map((row) => row.textContent);
const row = (name: string) => screen.getByRole("row", { name });
const grip = (name: string) => within(row(name)).getByRole("button");

/** 손잡이를 끌어 옮긴다. */
export const Playground: Story = {
	play: async ({ args }) => {
		await expect(names()).toEqual(["제목", "그림", "배경"]);
		await expect(grip("제목").getAttribute("aria-label")).toContain("제목");
		const user = await trustedUserEvent();
		if (!user) return;
		const { height } = row("배경").getBoundingClientRect();
		await dragTo(grip("제목"), row("배경"), { x: 60, y: height - 3 });
		await waitFor(() => expect(names()).toEqual(["그림", "배경", "제목"]));
		await expect(args.onReorder).toHaveBeenCalledTimes(1);
		// Playwright 의 WebKit 은 끌기 바로 뒤의 첫 `pointerdown` 을 빠뜨린다(맨 HTML 에서도 그렇다). 다음 시험의 클릭이
		// 사라지지 않게 여기서 한 번 쓴다.
		await user.click(screen.getByRole("grid"), { position: { x: 100, y: 10 } });
	},
};

/** 손잡이에서 Enter, 화살표, Enter. Esc 는 취소다. */
export const Keyboard: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		grip("제목").focus();
		await user.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toContain("그림"));
		await user.keyboard("{Escape}");
		await waitFor(() => expect(grip("제목")).toHaveFocus());
		await expect(args.onReorder).not.toHaveBeenCalled();

		await user.keyboard("{Enter}");
		await waitFor(() => expect(document.activeElement?.getAttribute("aria-label")).toContain("그림"));
		await user.keyboard("{ArrowDown}{Enter}");
		await waitFor(() => expect(names()).not.toEqual(["제목", "그림", "배경"]));
		await expect(args.onReorder).toHaveBeenCalledTimes(1);
	},
};

/** 고르기와 함께 쓸 수 있고, 고른 줄의 모양은 다른 목록과 같다. */
export const Selection: Story = {
	args: { selectionMode: "single", onSelectionChange: fn() },
	play: async () => {
		await userEvent.click(screen.getByText("그림"));
		await expect(row("그림")).toHaveAttribute("aria-selected", "true");
		await expectSelectedLook(row("그림"));
	},
};

/** 줄 안의 입력창에서 화살표와 빈칸이 글에 쓰인다. */
export const WithEditableText: Story = {
	parameters: { controls: { disable: true } },
	args: { selectionMode: "single", onSelectionChange: fn() },
	render: (args) => (
		<Demo {...args}>{(layer) => <EditableText value={layer.name} label="레이어 이름" onSave={() => undefined} />}</Demo>
	),
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(within(row("그림")).getByRole("button", { name: "이름 바꾸기" }));
		const input = await screen.findByRole<HTMLInputElement>("textbox");
		await expect(input).toHaveFocus();
		await user.keyboard("a b{ArrowLeft}c");
		await expect(input).toHaveValue("a cb");
		await user.keyboard("{Escape}");
		await expect(within(row("그림")).getByRole("button", { name: "이름 바꾸기" })).toHaveFocus();
		await expect(args.onReorder).not.toHaveBeenCalled();
	},
};

/** 막으면 손잡이가 없다. 비었으면 준 것을 보인다. */
export const DisabledAndEmpty: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<>
			<Demo {...args} isDisabled />
			<Demo {...args} label="빈 목록" items={[]} emptyState="레이어가 없습니다" />
		</>
	),
	play: async () => {
		await expect(screen.queryAllByRole("button")).toHaveLength(0);
		await expect(screen.getByText("레이어가 없습니다")).toBeVisible();
	},
};

const move = (keys: string[], target: string, isAfter: boolean) =>
	reorder([..."abcde"], (item) => item, new Set(keys), target, isAfter)?.join("") ?? null;

/** 순서 계산. 여럿이면 원래 순서를 지키고, 제자리면 바뀐 것이 없다고 한다. */
export const OrderMath: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		await expect(move(["a"], "c", true)).toBe("bcade");
		await expect(move(["e"], "a", false)).toBe("eabcd");
		await expect(move(["d", "a"], "b", true)).toBe("badce");
		await expect(move(["b", "d"], "d", true)).toBe("acbde");
		await expect(move(["b"], "b", false)).toBeNull();
		await expect(move(["b"], "a", true)).toBeNull();
		await expect(move(["b"], "없음", true)).toBeNull();
	},
};
