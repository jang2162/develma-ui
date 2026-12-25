import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, screen, userEvent, waitFor, within } from "storybook/test";

import { ConfirmDialog } from "../../components/confirm-dialog/ConfirmDialog.tsx";
import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { ResizeHandle } from "../../components/resize-handle/ResizeHandle.tsx";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "../../components/table/Table.tsx";
import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { Segment, SegmentedControl } from "../../primitives/segmented-control/SegmentedControl.tsx";
import { Switch } from "../../primitives/selection/Switch.tsx";
import { ToggleButton } from "../../primitives/toggle-button/ToggleButton.tsx";
import { Tooltip } from "../../primitives/tooltip/Tooltip.tsx";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

/** 여러 앱이 돌아가던 작은 것들. */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const called = fn<(...args: unknown[]) => void>();

/** 패널을 여닫는 링크가 펼침 상태를 말한다. 툴팁이 단 설명도 그대로다. */
export const LinkKeepsAria: Story = {
	render: () => (
		<>
			<IconButton
				label="패널"
				icon={<StoryIcon name="settings" />}
				href="#panel"
				aria-expanded={false}
				aria-controls="p"
			/>
			<Button label="글 링크" href="#text" aria-expanded aria-current="page" />
		</>
	),
	play: async () => {
		const icon = screen.getByRole("link", { name: "패널" });
		await expect(icon).toHaveAttribute("aria-expanded", "false");
		await expect(icon).toHaveAttribute("aria-controls", "p");
		const text = screen.getByRole("link", { name: "글 링크" });
		await expect(text).toHaveAttribute("aria-expanded", "true");
		await expect(text).toHaveAttribute("aria-current", "page");
	},
};

export const ButtonAlign: Story = {
	render: () => (
		<div style={{ width: 300, display: "grid", gap: 8 }}>
			{(["center", "start", "between"] as const).map((align) => (
				<Button
					key={align}
					color="neutral"
					className="ui:w-full"
					align={align}
					label={align}
					startIcon={<StoryIcon name="settings" />}
					endIcon={<StoryIcon name="search" />}
				/>
			))}
		</div>
	),
	play: async () => {
		const insets = (name: string) => {
			const button = screen.getByRole("button", { name });
			const box = button.getBoundingClientRect();
			const [first, last] = [...button.querySelectorAll("svg")].map((icon) => icon.getBoundingClientRect());
			return [first!.left - box.left, box.right - last!.right].map(Math.round) as [number, number];
		};
		const [pad] = insets("start");
		await expect(pad).toBeLessThan(20);
		await expect(insets("start")[1]).toBeGreaterThan(100);
		await expect(insets("between")).toEqual([pad, pad]);
		const [left, right] = insets("center");
		await expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
		await expect(left).toBeGreaterThan(50);
	},
};

const Lockable = () => {
	const [isOn, setOn] = useState(false);
	const [isSaving, setSaving] = useState(false);
	return (
		<>
			<Switch
				isSelected={isOn}
				isDisabled={isSaving}
				disabledMode="aria"
				onChange={(next) => {
					called(next);
					setOn(next);
					setSaving(true);
				}}
			>
				자동 실행
			</Switch>
			<Button label="저장 끝" onClick={() => setSaving(false)} />
		</>
	);
};

export const SwitchKeepsFocus: Story = {
	render: () => <Lockable />,
	play: async () => {
		called.mockClear();
		const control = screen.getByRole("switch");
		control.focus();
		await userEvent.keyboard(" ");
		await expect(control).toHaveFocus();
		await expect(control).toHaveAttribute("aria-disabled", "true");
		await expect(control.closest("label")).toHaveAttribute("data-disabled");
		await userEvent.keyboard(" ");
		await userEvent.click(screen.getByText("자동 실행"));
		await expect(called.mock.calls).toEqual([[true]]);
		await expect(control).toBeChecked();
		await userEvent.click(screen.getByRole("button", { name: "저장 끝" }));
		await expect(control).not.toHaveAttribute("aria-disabled");
		await userEvent.click(screen.getByText("자동 실행"));
		await expect(called.mock.calls).toEqual([[true], [false]]);
	},
};

export const NumberWhileTyping: Story = {
	render: () => (
		<NumberInput
			aria-label="개수"
			defaultValue={3}
			maxValue={16}
			onInputChange={(value) => called("치는 중", value)}
			onChange={(value) => called("굳힘", value)}
		/>
	),
	play: async () => {
		const user = await trustedUserEvent();
		if (!user) return;
		called.mockClear();
		const input = screen.getByRole("textbox", { name: "개수" });
		await user.click(input);
		(input as HTMLInputElement).select();
		await user.keyboard("{Backspace}");
		await waitFor(() => expect(called.mock.lastCall).toEqual(["치는 중", Number.NaN]));
		await user.keyboard("2");
		await user.keyboard("5");
		await waitFor(() => expect(called.mock.lastCall).toEqual(["치는 중", 25]));
		await expect(input).toHaveValue("25");
		await expect(called.mock.calls.some(([what]) => what === "굳힘")).toBe(false);
		await user.keyboard("{Enter}");
		await waitFor(() => expect(called.mock.lastCall).toEqual(["굳힘", 16]));
	},
};

let setCount: (value: number) => void;
const Controlled = () => {
	const [value, setValue] = useState(3);
	setCount = setValue;
	return <NumberInput aria-label="개수" value={value} onInputChange={(typed) => called("치는 중", typed)} />;
};

/** 받지 않은 글(숫자 칸에 친 한글) 뒤에 앱이 값을 바꿔도, 사람이 친 것으로 알리지 않는다. */
export const AppChangeIsNotTyping: Story = {
	render: () => <Controlled />,
	play: async () => {
		called.mockClear();
		const input = screen.getByRole("textbox", { name: "개수" });
		input.dispatchEvent(new Event("input", { bubbles: true }));
		await new Promise((resolve) => setTimeout(resolve, 50));
		setCount(9);
		await waitFor(() => expect(input).toHaveValue("9"));
		await new Promise((resolve) => setTimeout(resolve, 50));
		await expect(called).not.toHaveBeenCalled();
	},
};

const Panel = ({ unmounts = false }: { unmounts?: boolean }) => {
	const [size, setSize] = useState(240);
	const [isCollapsed, setCollapsed] = useState(false);
	return (
		<div style={{ display: "flex", height: 100, width: 700 }}>
			<div data-testid="panel" style={{ width: isCollapsed ? 0 : size }} />
			{isCollapsed && unmounts ? null : (
				<ResizeHandle
					label="목록 폭"
					value={size}
					minValue={160}
					maxValue={400}
					onChange={setSize}
					onChangeEnd={(value) => called("저장", value)}
					onCollapsedChange={(next) => {
						called("접기", next);
						setCollapsed(next);
					}}
				/>
			)}
			<div style={{ flex: 1 }} />
		</div>
	);
};

const drag = (type: string, target: Element, clientX: number) =>
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			pointerId: 1,
			button: 0,
			isPrimary: true,
			clientX,
			clientY: 20,
		}),
	);
const settled = () => new Promise((resolve) => requestAnimationFrame(resolve));

export const CollapseByDrag: Story = {
	render: () => <Panel />,
	play: async () => {
		called.mockClear();
		const handle = screen.getByRole("separator");
		drag("pointerdown", handle, 240);
		for (const x of [200, 160, 90]) {
			drag("pointermove", handle, x);
			await settled();
		}
		await expect(called, "최소의 절반까지는 접지 않는다").not.toHaveBeenCalled();
		await expect(handle).toHaveAttribute("aria-valuenow", "160");
		drag("pointermove", handle, 70);
		await settled();
		await expect(called.mock.calls).toEqual([["접기", true]]);
		await expect(handle, "다시 펴면 쓰던 크기다").toHaveAttribute("aria-valuenow", "240");
		drag("pointermove", handle, 200);
		await settled();
		await expect(called.mock.lastCall).toEqual(["접기", false]);
		await expect(handle).toHaveAttribute("aria-valuenow", "200");
		drag("pointermove", handle, 10);
		await settled();
		drag("pointerup", handle, 10);
		await expect(called.mock.calls.slice(2)).toEqual([
			["접기", true],
			["저장", 240],
		]);
	},
};

/** 접으면 손잡이까지 사라지는 앱. 페이지의 커서가 풀리고 쓰던 크기가 저장된다. */
export const CollapseRemovesHandle: Story = {
	render: () => <Panel unmounts />,
	play: async () => {
		called.mockClear();
		const handle = screen.getByRole("separator");
		drag("pointerdown", handle, 240);
		drag("pointermove", handle, 10);
		await waitFor(() => expect(screen.queryByRole("separator")).toBeNull());
		await expect(called.mock.calls).toEqual([
			["접기", true],
			["저장", 240],
		]);
		await expect(document.documentElement.style.cursor).toBe("");
	},
};

export const CollapseByKey: Story = {
	render: () => <Panel />,
	play: async () => {
		called.mockClear();
		const handle = screen.getByRole("separator");
		handle.focus();
		await userEvent.keyboard("{Home}");
		await userEvent.keyboard("{Home}");
		await expect(called.mock.calls).toEqual([["저장", 160]]);
		fireEvent.keyDown(handle, { key: "ArrowLeft", repeat: true });
		await expect(called.mock.calls, "누르고 있다가 접혔다").toHaveLength(1);
		await userEvent.keyboard("{ArrowLeft}");
		await expect(called.mock.lastCall).toEqual(["접기", true]);
	},
};

/** 성공했을 때만 앱이 닫고, 진행과 실패를 앱이 쥔 화면. */
const Mutation = () => {
	const [isOpen, setOpen] = useState(true);
	const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
	return (
		<>
			<ConfirmDialog
				isOpen={isOpen}
				onOpenChange={(next) => {
					called("닫기", next);
					setOpen(next);
				}}
				title="삭제할까요?"
				closesOnConfirm={false}
				isPending={state === "pending"}
				error={state === "failed" ? "이미 쓰이고 있습니다." : undefined}
				onConfirm={() => {
					called("요청");
					setState("pending");
				}}
			/>
			<button type="button" hidden data-testid="fail" onClick={() => setState("failed")} />
			<button type="button" hidden data-testid="done" onClick={() => setOpen(false)} />
		</>
	);
};

export const ConfirmOwnedByApp: Story = {
	render: () => <Mutation />,
	play: async () => {
		called.mockClear();
		const dialog = await screen.findByRole("dialog");
		const confirm = within(dialog).getByRole("button", { name: "확인" });
		await userEvent.click(confirm);
		await expect(confirm).toHaveAttribute("aria-busy", "true");
		confirm.click();
		await userEvent.keyboard("{Escape}");
		await expect(called.mock.calls, "도는 동안 다시 누르거나 닫을 수 없다").toEqual([["요청"]]);
		screen.getByTestId("fail").click();
		await expect(await within(dialog).findByRole("alert")).toHaveTextContent("이미 쓰이고 있습니다.");
		await waitFor(() => expect(dialog).toBeVisible());
		confirm.click();
		await waitFor(() => expect(within(dialog).queryByRole("alert"), "다시 하는 동안 앞의 오류가 남았다").toBeNull());
		await expect(called.mock.calls).toEqual([["요청"], ["요청"]]);
		screen.getByTestId("done").click();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		await expect(called.mock.calls).toHaveLength(2);
	},
};

/** 줄, 전환 단추, 조각이 준 속성을 요소에 단다. 말없이 버리면 앱이 감싸거나 그린 뒤 직접 고친다. */
export const AttributesReachTheElement: Story = {
	render: () => (
		<>
			<Table aria-label="코드">
				<TableHeader>
					<Column isRowHeader>이름</Column>
				</TableHeader>
				<TableBody>
					<Row
						id="a"
						ref={(element) => void element?.setAttribute("data-by-ref", "")}
						data-code="a"
						aria-current="true"
					>
						<Cell>가</Cell>
					</Row>
					<Row id="b">
						<Cell>나</Cell>
					</Row>
				</TableBody>
			</Table>
			<ToggleButton id="bold" title="굵게" data-mark="b" aria-describedby="why">
				굵게
			</ToggleButton>
			<SegmentedControl aria-label="보기" defaultValue="list" aria-describedby="why">
				<Tooltip content="목록으로">
					<Segment value="list" label="목록" data-mark="s" icon={<StoryIcon name="copy" />} />
				</Tooltip>
			</SegmentedControl>
			<p id="why">설명</p>
			<List>
				<ListItem title="녹화 시작" isCurrent="step" />
				<ListItem title="화면" isCurrent />
				<ListItem title="그 밖" />
			</List>
		</>
	),
	play: async () => {
		const row = screen.getByRole("row", { name: "가" });
		await expect(row).toHaveAttribute("data-code", "a");
		await expect(row).toHaveAttribute("aria-current", "true");
		await expect(row).toHaveAttribute("data-by-ref");
		await expect(screen.getByRole("row", { name: "나" })).not.toHaveAttribute("aria-current");
		const bold = screen.getByRole("button", { name: "굵게" });
		await expect(bold).toHaveAttribute("id", "bold");
		await expect(bold).toHaveAttribute("title", "굵게");
		await expect(bold).toHaveAttribute("data-mark", "b");
		await expect(bold).toHaveAccessibleDescription(/설명/);
		await expect(screen.getByRole("radio", { name: "목록" })).toHaveAttribute("data-mark", "s");
		await expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription("설명");
		const currents = [...document.querySelectorAll("[data-list-row]")].map((each) => each.getAttribute("aria-current"));
		await expect(currents).toEqual(["step", "page", null]);
	},
};
