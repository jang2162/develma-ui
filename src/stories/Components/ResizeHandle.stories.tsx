import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, screen, userEvent, waitFor } from "storybook/test";

import { ResizeHandle, type ResizeHandleProps } from "../../components/resize-handle/ResizeHandle.tsx";
import { uiColor } from "../test-utils/uiColor.ts";
import { trustedUserEvent } from "../test-utils/vitestBrowser.ts";

const Panels = ({
	dir,
	canClose = false,
	hasIframe = false,
	...props
}: Omit<ResizeHandleProps, "value"> & { dir?: "rtl"; canClose?: boolean; hasIframe?: boolean }) => {
	const [size, setSize] = useState(200);
	const [isOpen, setOpen] = useState(true);
	const isVertical = props.orientation !== "horizontal";
	const panel = (
		<div
			key="panel"
			data-testid="panel"
			style={{ flex: "none", [isVertical ? "width" : "height"]: size, background: "var(--ui-sunken)" }}
		/>
	);
	const rest = (
		<div key="rest" data-testid="rest" style={{ flex: 1, minWidth: 0 }}>
			{canClose ? (
				<button type="button" onClick={() => setOpen(false)}>
					접기
				</button>
			) : null}
			{hasIframe ? (
				<iframe title="미리보기" srcDoc="<p>미리보기" style={{ width: "100%", height: "100%", border: 0 }} />
			) : null}
		</div>
	);
	const handle = isOpen ? (
		<ResizeHandle
			key="handle"
			{...props}
			value={size}
			onChange={(next) => {
				setSize(next);
				props.onChange(next);
			}}
		/>
	) : null;
	return (
		<div dir={dir} style={{ display: "flex", flexDirection: isVertical ? "row" : "column", width: 600, height: 400 }}>
			{props.panel === "end" ? [rest, handle, panel] : [panel, handle, rest]}
		</div>
	);
};

const meta: Meta<typeof Panels> = {
	component: ResizeHandle as unknown as typeof Panels,
	tags: ["autodocs"],
	parameters: { controls: { include: ["minValue", "maxValue", "defaultValue", "step", "isDisabled"] } },
	argTypes: {
		minValue: { control: "number" },
		maxValue: { control: "number" },
		defaultValue: { control: "number" },
		step: { control: "number" },
		isDisabled: { control: "boolean" },
	},
	args: { label: "목록 폭", minValue: 120, maxValue: 360, defaultValue: 200, onChange: fn(), onChangeEnd: fn() },
	render: (args) => <Panels {...args} />,
};
export default meta;
type Story = StoryObj<typeof Panels>;

const handleOf = () => screen.getByRole("separator", { name: "목록 폭" });
const panelBox = () => screen.getByTestId("panel").getBoundingClientRect();

const pointerOn =
	(element: HTMLElement) =>
	(type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel", x: number, y = 0, button = 0) =>
		fireEvent[type](element, { pointerId: 1, clientX: x, clientY: y, button });

/** 끌면 폭이 따라오고, 저장은 놓을 때 한 번이다. 움직이지 않은 누르기는 아무것도 바꾸지 않는다. */
export const Playground: Story = {
	play: async ({ args }) => {
		const handle = handleOf();
		const point = pointerOn(handle);

		await point("pointerDown", 200);
		await expect(document.documentElement.style.cursor).toBe("col-resize");
		await point("pointerUp", 200);
		await expect(args.onChange).not.toHaveBeenCalled();
		await expect(args.onChangeEnd).not.toHaveBeenCalled();
		await expect(document.documentElement.style.cursor).toBe("");

		await point("pointerDown", 200);
		await point("pointerMove", 230);
		await point("pointerMove", 250);
		await expect(panelBox().width).toBe(250);
		await expect(args.onChangeEnd).not.toHaveBeenCalled();
		await point("pointerUp", 250);
		await expect(args.onChangeEnd).toHaveBeenCalledTimes(1);
		await expect(args.onChangeEnd).toHaveBeenCalledWith(250);

		// 최대에서 멈춘 뒤 되돌아올 때는 손의 자리를 따른다.
		await point("pointerDown", 250);
		await point("pointerMove", 900);
		await expect(panelBox().width).toBe(360);
		await point("pointerMove", 300);
		await expect(panelBox().width).toBe(300);
		await point("pointerCancel", 300);
		await expect(args.onChangeEnd).toHaveBeenLastCalledWith(300);

		await point("pointerDown", 300, 0, 2);
		await point("pointerMove", 330);
		await expect(panelBox().width).toBe(300);
	},
};

/** 화살표, Home 과 End, Enter 와 두 번 누르기. 낭독기에는 값과 단위를 읽어 준다. */
export const Keyboard: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const handle = handleOf();
		await userEvent.tab();
		await expect(handle).toHaveFocus();
		await expect(handle).toHaveAttribute("aria-valuetext", "200픽셀");
		await userEvent.keyboard("{ArrowRight}");
		await expect(handle).toHaveAttribute("aria-valuenow", "216");
		await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
		await expect(panelBox().width).toBe(184);
		await userEvent.keyboard("{End}");
		await expect(panelBox().width).toBe(360);
		const calls = (args.onChange as ReturnType<typeof fn>).mock.calls.length;
		await userEvent.keyboard("{ArrowRight}");
		await expect(args.onChange).toHaveBeenCalledTimes(calls);
		await userEvent.keyboard("{Home}");
		await expect(panelBox().width).toBe(120);
		await userEvent.keyboard("{Enter}");
		await expect(panelBox().width).toBe(200);
		await userEvent.keyboard("{End}");
		await userEvent.dblClick(handle);
		await expect(panelBox().width).toBe(200);
	},
};

/** 패널이 뒤에 있으면 왼쪽으로 갈 때 커진다. 화살표는 늘 손잡이가 움직이는 쪽이다. */
export const PanelAtEnd: Story = {
	parameters: { controls: { disable: true } },
	args: { panel: "end" },
	play: async () => {
		const point = pointerOn(handleOf());
		await point("pointerDown", 400);
		await point("pointerMove", 370);
		await point("pointerUp", 370);
		await expect(panelBox().width).toBe(230);
		handleOf().focus();
		await userEvent.keyboard("{ArrowLeft}");
		await expect(panelBox().width).toBe(246);
	},
};

/** 오른쪽에서 쓰는 글에서는 앞의 패널이 오른쪽에 있다. */
export const RightToLeft: Story = {
	parameters: { controls: { disable: true } },
	args: { dir: "rtl" },
	play: async () => {
		handleOf().focus();
		await userEvent.keyboard("{ArrowLeft}");
		await expect(panelBox().width).toBe(216);
	},
};

/** 위아래를 나눌 때 */
export const Horizontal: Story = {
	parameters: { controls: { disable: true } },
	args: { orientation: "horizontal" },
	play: async () => {
		const point = pointerOn(handleOf());
		await point("pointerDown", 0, 200);
		await point("pointerMove", 0, 240);
		await point("pointerUp", 0, 240);
		await expect(panelBox().height).toBe(240);
		handleOf().focus();
		await userEvent.keyboard("{ArrowUp}");
		await expect(panelBox().height).toBe(224);
	},
};

/** 잡는 자리는 9px 이지만 두 칸 사이에서는 1px 만 차지한다. */
export const TakesOnePixel: Story = {
	parameters: { controls: { disable: true } },
	play: async () => {
		await expect(handleOf().getBoundingClientRect().width).toBe(9);
		await expect(screen.getByTestId("rest").getBoundingClientRect().left - panelBox().right).toBe(1);
		const line = getComputedStyle(handleOf(), "::before");
		await expect([line.width, line.backgroundColor]).toEqual(["1px", uiColor("border")]);
	},
};

/** 끄는 중에 사라져도 커서가 잠긴 채 남지 않고, 그때까지의 폭을 저장한다. */
export const RemovedWhileDragging: Story = {
	parameters: { controls: { disable: true } },
	args: { canClose: true },
	play: async ({ args }) => {
		const point = pointerOn(handleOf());
		await point("pointerDown", 200);
		await point("pointerMove", 260);
		await fireEvent.click(screen.getByRole("button", { name: "접기" }));
		await expect(document.documentElement.style.cursor).toBe("");
		await expect(document.documentElement.style.userSelect).toBe("");
		await expect(args.onChangeEnd).toHaveBeenCalledWith(260);
	},
};

/** 진짜 마우스로 iframe 위까지 끌어도 끊기지 않는다. */
export const OverIframe: Story = {
	parameters: { controls: { disable: true } },
	args: { hasIframe: true },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.dragAndDrop(handleOf(), screen.getByTitle("미리보기"), {
			sourcePosition: { x: 4, y: 100 },
			targetPosition: { x: 80, y: 100 },
		});
		await waitFor(() => expect(args.onChangeEnd).toHaveBeenCalledTimes(1));
		await expect(panelBox().width).toBeGreaterThan(260);
		await expect(document.documentElement.style.cursor).toBe("");
	},
};

/** 막으면 탭 순서에서 빠지고 움직이지 않는다. */
export const Disabled: Story = {
	args: { isDisabled: true },
	play: async ({ args }) => {
		const point = pointerOn(handleOf());
		await point("pointerDown", 200);
		await point("pointerMove", 260);
		await userEvent.dblClick(handleOf());
		await expect(handleOf()).not.toHaveAttribute("tabindex");
		await expect(args.onChange).not.toHaveBeenCalled();
	},
};

/** 저장된 크기가 지금의 최대보다 크면 화면의 크기는 되돌리기 전후가 같다. 그래도 알려야 저장된 값이 고쳐진다. */
export const ResetAlwaysReports: Story = {
	parameters: { controls: { disable: true } },
	args: { maxValue: 200, defaultValue: 300 },
	play: async ({ args }) => {
		for (const reset of [
			() => fireEvent.doubleClick(handleOf()),
			() => fireEvent.keyDown(handleOf(), { key: "Enter" }),
		]) {
			(args.onChange as ReturnType<typeof fn>).mockClear();
			(args.onChangeEnd as ReturnType<typeof fn>).mockClear();
			await reset();
			await expect(args.onChange).toHaveBeenCalledExactlyOnceWith(200);
			await expect(args.onChangeEnd).toHaveBeenCalledExactlyOnceWith(200);
		}
	},
};
