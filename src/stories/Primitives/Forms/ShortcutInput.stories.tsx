import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, fireEvent, fn, screen, userEvent, within, waitFor } from "storybook/test";

import { SettingsGroup } from "../../../components/settings/SettingsGroup.tsx";
import { SettingsRow } from "../../../components/settings/SettingsRow.tsx";
import { Field } from "../../../form/Field.tsx";
import {
	acceleratorFromPress,
	acceleratorKeys,
	ShortcutInput,
	type ShortcutInputProps,
	type ShortcutPress,
} from "../../../primitives/input/ShortcutInput.tsx";
import { Dialog } from "../../../primitives/modal/Dialog.tsx";
import { DENSITIES } from "../../../theme/density.ts";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { eventually } from "../../test-utils/eventually.ts";
import { settleMotion } from "../../test-utils/motion.ts";
import { uiColor } from "../../test-utils/uiColor.ts";
import { trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

const Demo = (props: ShortcutInputProps) => {
	const [value, setValue] = useState(props.value);
	return (
		<ShortcutInput
			{...props}
			value={value}
			onChange={(next) => {
				setValue(next);
				props.onChange(next);
			}}
		/>
	);
};

const meta: Meta<typeof ShortcutInput> = {
	component: ShortcutInput,
	tags: ["autodocs"],
	parameters: {
		controls: {
			include: ["isMac", "isClearable", "emptyLabel", "recordingLabel", "size", "isDisabled", "isInvalid"],
		},
	},
	argTypes: {
		isMac: { control: "boolean" },
		isClearable: { control: "boolean" },
		emptyLabel: { control: "text" },
		recordingLabel: { control: "text" },
		size: { control: "select", options: ["sm", "md"] },
		isDisabled: { control: "boolean" },
		isInvalid: { control: "boolean" },
	},
	args: { value: "CmdOrCtrl+K", onChange: fn(), onRecordingChange: fn(), isMac: true, "aria-label": "새 노트" },
	render: (args) => (
		<div>
			<Demo {...args} />
			<button type="button">다음</button>
		</div>
	),
};
export default meta;
type Story = StoryObj<typeof ShortcutInput>;

const PROMPT = "키를 누르세요 (Esc 취소)";

const keysButton = (name = /^새 노트(?!.*지우기)/) => screen.getByRole("button", { name });
const caps = (root: Element = keysButton()) =>
	[...root.querySelectorAll("kbd")].filter((kbd) => kbd.querySelector("kbd") === null).map((kbd) => kbd.textContent);
const keyDown = (code: string, init: KeyboardEventInit = {}) =>
	fireEvent.keyDown(document.activeElement ?? document.body, { code, ...init });
const keyUp = (code: string, init: KeyboardEventInit = {}) =>
	fireEvent.keyUp(document.activeElement ?? document.body, { code, ...init });

/** 누르면 기다리고, 조합키만 누른 동안에는 그것을 보이고, 글자까지 누르면 끝난다. */
export const Playground: Story = {
	play: async ({ args }) => {
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(caps()).toEqual(["⌘", "K"]);
		const user = await trustedUserEvent();
		if (!user) return;

		await user.click(keysButton());
		await expect(keysButton()).toHaveFocus();
		await expect(keysButton()).toHaveAccessibleName(`새 노트 ${PROMPT}`);
		await expect(screen.getByRole("status")).toHaveTextContent(PROMPT);
		await expect(args.onRecordingChange).toHaveBeenLastCalledWith(true);

		await user.keyboard("{Shift>}");
		await expect(caps()).toEqual(["⇧"]);
		await user.keyboard("{Alt>}");
		await expect(caps()).toEqual(["⌥", "⇧"]);
		await user.keyboard("{/Alt}{/Shift}");
		await expect(caps()).toEqual([]);
		await expect(args.onChange).not.toHaveBeenCalled();

		await user.keyboard("{Alt>}{Shift>}n{/Shift}{/Alt}");
		await expect(args.onChange).toHaveBeenCalledTimes(1);
		await expect(args.onChange).toHaveBeenCalledWith("Alt+Shift+N");
		await expect(args.onRecordingChange).toHaveBeenLastCalledWith(false);
		await expect(caps()).toEqual(["⌥", "⇧", "N"]);
		await expect(keysButton()).toHaveFocus();
		await expect(screen.getByRole("status")).toHaveTextContent("Option Shift N");
	},
};

/** 키보드만으로 시작하고 끝낸다. 시작할 때의 Enter 와 끝낼 때의 스페이스가 다시 누른 것이 되지 않는다. */
export const KeyboardOnly: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.tab();
		await expect(keysButton()).toHaveFocus();
		for (const start of ["{Enter}", " "]) {
			await user.keyboard(start);
			await expect(keysButton()).toHaveAccessibleName(`새 노트 ${PROMPT}`);
			await user.keyboard("{Alt>} {/Alt}");
			await expect(args.onChange).toHaveBeenLastCalledWith("Alt+Space");
			await expect(keysButton()).toHaveAccessibleName("새 노트 Option Space");
			await user.keyboard("{Enter}{Alt>}{Enter}{/Alt}");
			await expect(args.onChange).toHaveBeenLastCalledWith("Alt+Enter");
			await expect(keysButton()).toHaveAccessibleName("새 노트 Option Enter");
		}
	},
};

/** Tab 은 붙잡지 않는다. 그만두고 다음으로 간다. */
export const TabLeaves: Story = {
	parameters: { controls: { disable: true } },
	args: { isClearable: false },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(keysButton());
		await user.tab();
		await expect(screen.getByRole("button", { name: "다음" })).toHaveFocus();
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(args.onRecordingChange).toHaveBeenLastCalledWith(false);
		await expect(args.onChange).not.toHaveBeenCalled();
		await user.tab({ shift: true });
		await user.keyboard("{Enter}");
		await expect(keysButton()).toHaveAccessibleName(`새 노트 ${PROMPT}`);
	},
};

/** Esc 는 키를 받는 것만 그만둔다. 감싼 대화상자는 그대로다. */
export const EscapeInsideDialog: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<Dialog title="설정" defaultOpen>
			<Demo {...args} />
		</Dialog>
	),
	play: async ({ args }) => {
		await screen.findByRole("dialog");
		await settleMotion();
		await userEvent.click(keysButton());
		await userEvent.keyboard("{Escape}");
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(keysButton()).toHaveFocus();
		await settleMotion();
		await waitFor(() => expect(screen.getByRole("dialog")).toBeVisible());
		await expect(args.onChange).not.toHaveBeenCalled();
	},
};

/** 대화상자처럼 포커스를 받는 상자 안에서 다시 눌러도 그만두기만 한다. */
export const ClickAgainInsideDialog: Story = {
	...EscapeInsideDialog,
	play: async ({ args }) => {
		await screen.findByRole("dialog");
		await settleMotion();
		const user = await trustedUserEvent();
		if (!user) return;
		await user.click(keysButton());
		await expect(keysButton()).toHaveFocus();
		await user.click(keysButton());
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(args.onRecordingChange).toHaveBeenCalledTimes(2);
	},
};

/** 지우는 길은 둘이다. 단추로 지우면 그 단추가 사라지므로 포커스가 남는 단추로 간다. */
export const Clear: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await userEvent.click(screen.getByRole("button", { name: "새 노트 단축키 지우기" }));
		await expect(args.onChange).toHaveBeenLastCalledWith(null);
		await expect(keysButton()).toHaveAccessibleName("새 노트 없음");
		await expect(keysButton()).toHaveFocus();
		await expect(screen.getByRole("status")).toHaveTextContent("없음");
		await expect(screen.queryByRole("button", { name: /지우기/ })).toBeNull();

		await userEvent.click(keysButton());
		await keyDown("KeyJ", { metaKey: true });
		await keyUp("KeyJ");
		await expect(caps()).toEqual(["⌘", "J"]);
		await userEvent.click(keysButton());
		await userEvent.keyboard("{Backspace}");
		await expect(args.onChange).toHaveBeenLastCalledWith(null);
		await expect(args.onChange).toHaveBeenCalledTimes(3);
	},
};

/** 비울 수 없으면 단추도 없고 Backspace 도 듣지 않는다. */
export const NotClearable: Story = {
	parameters: { controls: { disable: true } },
	args: { isClearable: false },
	play: async ({ args }) => {
		await expect(screen.queryByRole("button", { name: /지우기/ })).toBeNull();
		await userEvent.click(keysButton());
		await userEvent.keyboard("{Backspace}");
		await expect(keysButton()).toHaveAccessibleName(`새 노트 ${PROMPT}`);
		await expect(args.onChange).not.toHaveBeenCalled();
	},
};

/** 한글 입력 상태와 ⌥ 가 바꾼 글자에 흔들리지 않는다. 글자만 누른 것은 받지 않고 기다린다. */
export const PhysicalKey: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		await userEvent.click(keysButton());
		await keyDown("KeyN", { key: "ㅜ" });
		await keyDown("KeyN", { key: "ㅞ", shiftKey: true });
		await expect(args.onChange).not.toHaveBeenCalled();
		await keyDown("KeyN", { key: "ㅜ", metaKey: true });
		await expect(args.onChange).toHaveBeenLastCalledWith("CmdOrCtrl+N");

		await userEvent.click(keysButton());
		await keyDown("KeyM", { key: "Process", keyCode: 229, isComposing: true, ctrlKey: true });
		await expect(args.onChange).toHaveBeenLastCalledWith("Ctrl+M");

		await userEvent.click(keysButton());
		await keyDown("KeyN", { key: "˜", altKey: true });
		await expect(args.onChange).toHaveBeenLastCalledWith("Alt+N");
	},
};

const onAppShortcut = fn();

/** 창에 건 단축키가 있는 앱. */
const AppWithShortcuts = (props: ShortcutInputProps) => {
	useEffect(() => {
		const listen = (event: KeyboardEvent) => onAppShortcut(event.code);
		window.addEventListener("keydown", listen);
		return () => window.removeEventListener("keydown", listen);
	}, []);
	return <Demo {...props} />;
};

/** 받는 동안 누른 키와, 받은 뒤 아직 누르고 있어 되풀이되는 키는 앱의 단축키로 가지 않는다. */
export const KeepsKeysFromTheApp: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => <AppWithShortcuts {...args} />,
	play: async () => {
		onAppShortcut.mockClear();
		await userEvent.click(keysButton());
		await keyDown("MetaLeft", { metaKey: true });
		await keyDown("KeyJ", { metaKey: true });
		await keyDown("KeyJ", { metaKey: true, repeat: true });
		await expect(caps()).toEqual(["⌘", "J"]);
		await expect(onAppShortcut).not.toHaveBeenCalled();
		// WebKit 은 ⌘ 를 누른 채 뗀 J 를 알리지 않는다. 다시 누른 것은 새로 누른 것이다.
		await keyDown("KeyJ", { metaKey: true });
		await expect(onAppShortcut).toHaveBeenCalledTimes(1);
	},
};

const Clash = (props: ShortcutInputProps) => {
	const [error, setError] = useState<string>();
	return (
		<SettingsGroup title="단축키">
			<SettingsRow label="새 노트" description="어디서나" error={error}>
				<ShortcutInput
					{...props}
					aria-label={undefined}
					onRecordingChange={(isRecording) => {
						if (isRecording) setError(undefined);
					}}
					onChange={(next) => setError(next === "CmdOrCtrl+P" ? "인쇄에 이미 쓰고 있습니다" : undefined)}
				/>
			</SettingsRow>
			<SettingsRow label="인쇄" isDisabled>
				<ShortcutInput {...props} aria-label={undefined} value="CmdOrCtrl+P" />
			</SettingsRow>
		</SettingsGroup>
	);
};

/** 줄의 라벨, 설명, 오류, 막힘을 받는다. 겹치면 앱이 값을 두고 오류만 준다. */
export const InSettingsRow: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => <Clash {...args} />,
	play: async () => {
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(keysButton()).toHaveAccessibleDescription("어디서나");
		await expect(screen.getByRole("button", { name: "새 노트 단축키 지우기" })).toBeVisible();

		await userEvent.click(keysButton());
		await keyDown("KeyP", { metaKey: true });
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(keysButton()).toHaveAccessibleDescription(/인쇄에 이미 쓰고 있습니다/);
		await expect(keysButton()).toHaveAttribute("aria-invalid", "true");
		await settleMotion();
		const danger = uiColor("danger-text");
		await expect(getComputedStyle(keysButton().parentElement as Element).borderTopColor).toBe(danger);
		await userEvent.click(keysButton());
		await expect(keysButton()).not.toHaveAttribute("aria-invalid");

		const locked = keysButton(/^인쇄/);
		await expect(locked).toBeDisabled();
		await expect(screen.queryByRole("button", { name: "인쇄 단축키 지우기" })).toBeNull();
		await expect(getComputedStyle(locked.parentElement as Element).backgroundColor).toBe(uiColor("disabled-bg"));
		const [cap] = locked.querySelectorAll("kbd kbd");
		await expect(getComputedStyle(cap as Element).color).toBe(uiColor("disabled-fg"));
	},
};

/** `Field` 도 같다. 읽기 전용이면 포커스는 받지만 시작하지 않는다. */
export const InField: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<Field label="새 노트" errorMessage="쓸 수 없습니다" isInvalid isReadOnly>
			<Demo {...args} aria-label={undefined} />
		</Field>
	),
	play: async ({ args }) => {
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(keysButton()).toHaveAccessibleDescription("쓸 수 없습니다");
		await userEvent.click(keysButton());
		await expect(keysButton()).toHaveFocus();
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(args.onRecordingChange).not.toHaveBeenCalled();
	},
};

const NAMES: Record<string, string> = { ctrl: "Ctrl", alt: "Alt" };

/** 저장하는 형식이 다른 앱. `ctrl-alt-x` 로 적고 읽는다. */
export const OwnFormat: Story = {
	parameters: { controls: { disable: true } },
	args: {
		value: "ctrl-x",
		read: ({ code, ctrlKey, altKey }) =>
			code.startsWith("Key") && ctrlKey
				? ["ctrl", altKey && "alt", code.slice(3).toLowerCase()].filter(Boolean).join("-")
				: undefined,
		keysOf: (value) => value.split("-").map((key) => NAMES[key] ?? key.toUpperCase()),
		isMac: false,
	},
	play: async ({ args }) => {
		await expect(keysButton()).toHaveAccessibleName("새 노트 Ctrl X");
		await expect(keysButton().querySelector("kbd")).toHaveTextContent("Ctrl+X");
		await userEvent.click(keysButton());
		await keyDown("KeyY", { ctrlKey: true, altKey: true });
		await expect(args.onChange).toHaveBeenCalledWith("ctrl-alt-y");
		await expect(caps()).toEqual(["Ctrl", "Alt", "Y"]);
	},
};

const NativeRecorder = (props: ShortcutInputProps) => {
	const [value, setValue] = useState(props.value);
	const [isRecording, setRecording] = useState(false);
	return (
		<>
			<ShortcutInput
				{...props}
				value={value}
				read={() => undefined}
				isRecording={isRecording}
				onRecordingChange={(next) => {
					setRecording(next);
					props.onRecordingChange?.(next);
				}}
			/>
			<button
				type="button"
				onMouseDown={(event) => event.preventDefault()}
				onClick={() => {
					setValue("Alt+F5");
					setRecording(false);
				}}
			>
				운영체제가 받음
			</button>
		</>
	);
};

/** 앱이 운영체제에서 키를 받는 꼴. 화면의 키로는 끝나지 않고, 앱이 값을 주고 끈다. Esc 로 그만두는 것은 그대로다. */
export const RecordedByTheApp: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => <NativeRecorder {...args} />,
	play: async ({ args }) => {
		await userEvent.click(keysButton());
		await keyDown("KeyN", { metaKey: true });
		await expect(keysButton()).toHaveAccessibleName(`새 노트 ${PROMPT}`);
		await userEvent.click(screen.getByRole("button", { name: "운영체제가 받음" }));
		await expect(caps()).toEqual(["⌥", "F5"]);
		await expect(screen.getByRole("status")).toHaveTextContent("Option F5");
		await userEvent.click(keysButton());
		await userEvent.keyboard("{Escape}");
		await expect(args.onRecordingChange).toHaveBeenLastCalledWith(false);
	},
};

const Leaving = (props: ShortcutInputProps) => {
	const [state, setState] = useState<"open" | "locked" | "gone">("open");
	return (
		<>
			{state === "gone" ? null : <Demo {...props} isDisabled={state === "locked"} />}
			{(["open", "locked", "gone"] as const).map((next) => (
				<button key={next} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setState(next)}>
					{next}
				</button>
			))}
		</>
	);
};

/** 다른 곳을 누르거나, 받는 중에 막히거나 사라져도 끝났다고 알린다. 앱이 끈 전역 단축키가 꺼진 채로 남지 않는다. */
export const AlwaysReportsTheEnd: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => <Leaving {...args} />,
	play: async ({ args }) => {
		await userEvent.click(keysButton());
		await userEvent.click(document.body);
		await expect(args.onRecordingChange).toHaveBeenLastCalledWith(false);
		for (const end of ["locked", "gone"]) {
			await userEvent.click(screen.getByRole("button", { name: "open" }));
			await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
			await userEvent.click(keysButton());
			await expect(args.onRecordingChange).toHaveBeenLastCalledWith(true);
			await userEvent.click(screen.getByRole("button", { name: end }));
			await eventually(() => expect(args.onRecordingChange).toHaveBeenLastCalledWith(false));
		}
		await expect(args.onRecordingChange).toHaveBeenCalledTimes(6);
	},
};

const press = (code: string, held: string, isMac: boolean): ShortcutPress => ({
	code,
	ctrlKey: held.includes("c"),
	altKey: held.includes("a"),
	shiftKey: held.includes("s"),
	metaKey: held.includes("m"),
	isMac,
});

/** 기본 형식. macOS 의 ⌘ 와 그 밖의 Ctrl 이 같은 글자로 저장되고 저마다의 표기로 보인다. */
export const Notation: Story = {
	parameters: { controls: { disable: true } },
	args: { value: "CmdOrCtrl+Shift+N", isMac: false },
	play: async () => {
		await expect(keysButton().querySelector("kbd")).toHaveTextContent("Ctrl+Shift+N");
		const written: [string, string, boolean, string | null | undefined][] = [
			["KeyN", "ms", true, "CmdOrCtrl+Shift+N"],
			["KeyN", "cs", false, "CmdOrCtrl+Shift+N"],
			["KeyN", "cm", true, "CmdOrCtrl+Ctrl+N"],
			["KeyN", "cm", false, "CmdOrCtrl+Super+N"],
			["Digit1", "a", true, "Alt+1"],
			["Numpad1", "a", true, "Alt+num1"],
			["Comma", "m", true, "CmdOrCtrl+,"],
			["ArrowLeft", "a", false, "Alt+Left"],
			["F5", "", true, "F5"],
			["F5", "s", true, "Shift+F5"],
			["Backspace", "", true, null],
			["Delete", "", false, null],
			["Backspace", "m", true, "CmdOrCtrl+Backspace"],
			["KeyN", "", true, undefined],
			["KeyN", "s", true, undefined],
			["Enter", "", true, undefined],
			["Lang1", "m", true, undefined],
			["", "m", true, undefined],
		];
		for (const [code, held, isMac, expected] of written) {
			await expect(acceleratorFromPress(press(code, held, isMac)), `${held} ${code}`).toBe(expected);
		}
		const read: [string, boolean, string[]][] = [
			["CmdOrCtrl+Shift+N", true, ["⇧", "⌘", "N"]],
			["CmdOrCtrl+Shift+N", false, ["Ctrl", "Shift", "N"]],
			["Ctrl+Alt+Shift+Cmd+left", true, ["⌃", "⌥", "⇧", "⌘", "←"]],
			["Super+Alt+Return", false, ["Alt", "Win", "Enter"]],
			["shift+control+KeyX", true, ["⌃", "⇧", "X"]],
			["Command+Digit5", true, ["⌘", "5"]],
			["Alt+num1", true, ["⌥", "Num 1"]],
			["CmdOrCtrl+,", true, ["⌘", ","]],
			["f12", true, ["F12"]],
			["hyper+x", true, ["hyper+x"]],
			["", true, [""]],
		];
		for (const [value, isMac, expected] of read) {
			await expect(acceleratorKeys(value, isMac), value).toEqual(expected);
		}
	},
};

/** 받기 전, 받는 동안, 비었을 때의 상자가 같은 크기다. */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },
	render: (args) => (
		<DensityRows>
			<ShortcutInput {...args} aria-label="보통" />
			<ShortcutInput {...args} aria-label="작은" size="sm" />
			<ShortcutInput {...args} aria-label="빈" value={null} />
			<ShortcutInput {...args} aria-label="잘못된" isInvalid />
			<ShortcutInput {...args} aria-label="막힌" isDisabled />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const box = (name: string) =>
			readDensities(canvasElement, (row) => {
				const shell = row.getByRole("button", { name: new RegExp(`^${name}(?!.*지우기)`) }).parentElement as Element;
				const { width, height } = shell.getBoundingClientRect();
				return [Math.round(width), Math.round(height)];
			});
		await expect(box("보통").map(([, height]) => height)).toEqual([28, 36, 44]);
		await expect(box("작은").map(([, height]) => height)).toEqual([24, 32, 40]);
		await expect(box("빈")).toEqual(box("보통"));

		const before = box("보통");
		for (const [index, density] of DENSITIES.entries()) {
			const row = within(within(canvasElement).getByTestId(`density-${density}`));
			await userEvent.click(row.getByRole("button", { name: "보통 Command K" }));
			await expect(box("보통")[index]).toEqual(before[index]);
			await userEvent.keyboard("{Escape}");
		}
	},
};

/** 받는 동안은 마우스로 시작했어도 링을 그린다. 다시 누르면 그만둔다. */
export const ClickToStartAndStop: Story = {
	parameters: { controls: { disable: true } },
	play: async ({ args }) => {
		const user = await trustedUserEvent();
		if (!user) return;
		const shell = keysButton().parentElement as Element;
		await expect(getComputedStyle(shell).outlineWidth).toBe("0px");
		await user.click(keysButton());
		await expect(keysButton()).toHaveFocus();
		await settleMotion();
		const focus = uiColor("focus");
		const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(shell);
		await expect([outlineStyle, outlineWidth, outlineColor]).toEqual(["solid", "2px", focus]);

		await user.click(keysButton());
		await expect(keysButton()).toHaveAccessibleName("새 노트 Command K");
		await expect(args.onRecordingChange).toHaveBeenCalledTimes(2);
	},
};

/** 시작할 때 누른 Enter 를 떼지 않아 되풀이되는 것은 새 단축키가 아니다. */
export const HeldStartKey: Story = {
	parameters: { controls: { disable: true } },
	args: { read: ({ code }) => code, keysOf: (value) => [value] },
	play: async ({ args }) => {
		await userEvent.click(keysButton());
		await keyDown("Enter", { repeat: true });
		await expect(args.onChange).not.toHaveBeenCalled();
		await keyDown("Enter");
		await expect(args.onChange).toHaveBeenCalledWith("Enter");
	},
};

/** 긴 조합은 좁은 자리에서 줄을 바꾸고 상자가 함께 큰다. */
export const LongKeysWrap: Story = {
	parameters: { controls: { disable: true } },
	args: { value: "CmdOrCtrl+Alt+Shift+Super+PageDown", isMac: false },
	decorators: [
		(Story) => (
			<div style={{ width: 230 }}>
				<Story />
			</div>
		),
	],
	play: async () => {
		const shell = keysButton().parentElement as Element;
		await expect(caps()).toEqual(["Ctrl", "Alt", "Shift", "Win", "PageDown"]);
		const { right, bottom } = shell.getBoundingClientRect();
		await expect(right).toBeLessThanOrEqual((shell.parentElement as Element).getBoundingClientRect().right);
		for (const kbd of shell.querySelectorAll("kbd kbd")) {
			await expect(kbd.getBoundingClientRect().right).toBeLessThanOrEqual(right);
			await expect(kbd.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom);
		}
	},
};
