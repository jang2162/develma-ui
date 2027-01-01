import { type Ref, useContext, useEffect, useId, useRef, useState } from "react";
import { useObjectRef } from "react-aria";

import type { CONTROL_SIZE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { useFieldGroupControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { useIsMac } from "../../platform.ts";
import { twMerge } from "../../tw.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { Kbd } from "../typography/Kbd.tsx";
import { acceleratorFromPress, acceleratorKeys, modifierKeys, type ShortcutPress, spokenKeys } from "./accelerator.ts";
import {
	SHORTCUT_CAPS_DISABLED,
	SHORTCUT_CLEAR,
	SHORTCUT_KEYS,
	SHORTCUT_KEYS_CLEARABLE,
	shortcutShellCva,
} from "./shortcut-input.styles.ts";

type ShortcutInputProps = {
	/** 저장한 단축키. 형식은 앱의 것이다. 기본 `read` 와 `keysOf` 는 `CmdOrCtrl+Shift+N` 을 쓴다. 없으면 `null` */
	value: string | null;

	/** 새 조합을 받거나 지웠을 때(`null`). 겹치는 단축키면 `value` 를 두고 `Field` 나 `SettingsRow` 의 오류로 알린다. */
	onChange: (value: string | null) => void;

	/**
	 * 누른 조합을 저장할 값으로 바꾼다. `null` 은 지우기, `undefined` 는 못 쓰는 조합이라 계속 기다린다.
	 *
	 * Esc 와 Tab, 조합키만 누른 것은 오지 않는다. 앱이 운영체제에서 직접 키를 받으면 늘 `undefined` 를 돌려주고, 받은 뒤
	 * `isRecording` 을 끈다.
	 */
	read?: (press: ShortcutPress) => string | null | undefined;

	/** 저장한 값을 키마다 하나씩 나눈다. */
	keysOf?: (value: string, isMac: boolean) => readonly string[];

	/** ⌘ 로 적을지. 기본은 브라우저를 보고 정한다. */
	isMac?: boolean;

	/** 키를 받는 중인지 앱이 정한다. */
	isRecording?: boolean;

	/** 받기 시작하거나 끝날 때. 앱의 전역 단축키를 잠시 끄고, 앞의 오류를 지우는 자리다. */
	onRecordingChange?: (isRecording: boolean) => void;

	/** 비울 수 있는가 */
	isClearable?: boolean;

	/** 단축키가 없을 때의 글 */
	emptyLabel?: string;

	/** 키를 받는 동안의 글 */
	recordingLabel?: string;

	clearLabel?: string;

	/** 낭독기가 지금 값으로 읽을 글. 기본은 키의 이름이다: `Shift Command N` */
	valueLabel?: string;

	size?: CONTROL_SIZE;
	isDisabled?: boolean;
	isInvalid?: boolean;

	/** 키를 받는 단추 */
	ref?: Ref<HTMLButtonElement>;

	id?: string;
	className?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	"aria-describedby"?: string;
};

const NOTHING_HELD = { ctrl: false, alt: false, shift: false, meta: false };

const isModifierCode = (code: string): boolean => /^(Control|Alt|Shift|Meta|OS)(Left|Right)$/.test(code);

/**
 * 받기를 끝낸 키는 아직 눌려 있다. 되풀이해 오는 것과 떼는 것까지 삼킨다. 놓아두면 방금 정한 단축키가 앱에서 바로 돌거나, 스페이스를
 * 떼면서 단추가 다시 눌린다.
 *
 * WebKit 은 ⌘ 를 누른 채 뗀 키를 알리지 않으므로, 새로 누른 키가 오면 그만둔다.
 */
const swallowHeldKey = (code: string) => {
	const stop = () => {
		window.removeEventListener("keydown", onKey, true);
		window.removeEventListener("keyup", onKey, true);
		window.removeEventListener("blur", stop);
	};
	const onKey = (event: KeyboardEvent) => {
		const isHeld = event.code === code && (event.type === "keyup" || event.repeat);
		if (isHeld) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
		if (event.type === "keyup" ? isHeld : !event.repeat) stop();
	};
	window.addEventListener("keydown", onKey, true);
	window.addEventListener("keyup", onKey, true);
	window.addEventListener("blur", stop);
};

/**
 * 단축키 입력. 누르면 키를 받기 시작하고, 받은 조합을 키캡으로 보인다.
 *
 * - 받는 동안 Esc 는 그만두기, Tab 은 그만두고 다음으로 가기다. 다른 곳을 누르거나 창을 떠나도 그만둔다. Backspace 는 지운다.
 * - 글자가 아니라 물리 키로 읽어, 한글 입력 상태에서도 같은 값이 나온다.
 * - 받는 동안 누른 키는 앱의 다른 단축키로 가지 않는다. 운영체제나 앱 메뉴가 먼저 받는 것은 `onRecordingChange` 에서 앱이 끈다.
 *
 * @example
 * ```tsx
 * <SettingsRow label="새 노트" error={clash}>
 *   <ShortcutInput value={keys} onChange={save} />
 * </SettingsRow>
 * ```
 */
const ShortcutInput = ({
	value,
	onChange,
	read = acceleratorFromPress,
	keysOf = acceleratorKeys,
	isMac: isMacProp,
	isRecording: isRecordingProp,
	onRecordingChange,
	isClearable = true,
	emptyLabel: emptyLabelProp,
	recordingLabel: recordingLabelProp,
	clearLabel: clearLabelProp,
	valueLabel,
	size: sizeProp,
	ref: refProp,
	className,
	...rest
}: ShortcutInputProps) => {
	const labels = useLabels();
	const emptyLabel = emptyLabelProp ?? labels.shortcutEmpty;
	const recordingLabel = recordingLabelProp ?? labels.shortcutRecording;
	const clearLabel = clearLabelProp ?? labels.clearShortcut;
	const groupSize = useContext(ControlSizeContext);
	const size = sizeProp ?? groupSize ?? "md";
	const control = useFieldGroupControl(rest);
	const label = control["aria-label"];
	const labelledBy = control["aria-labelledby"];
	const isLocked = Boolean(control.isDisabled || control.isReadOnly);

	const detectedMac = useIsMac();
	const isMac = isMacProp ?? detectedMac;

	const [isRecordingState, setRecordingState] = useState(false);
	const wantsRecording = isRecordingProp ?? isRecordingState;
	const isRecording = wantsRecording && !isLocked;
	const [held, setHeld] = useState(NOTHING_HELD);
	/** 받기 전의 값. 받은 뒤 달라졌을 때만 새 값을 읽어 준다 — 앱이 여럿을 한꺼번에 되돌릴 때는 조용하다. */
	const [before, setBefore] = useState<{ value: string | null }>();

	const button = useObjectRef(refProp);
	const spokenId = useId();
	const clearId = useId();

	const [wasRecording, setWasRecording] = useState(isRecording);
	if (wasRecording !== isRecording) {
		setWasRecording(isRecording);
		setHeld(NOTHING_HELD);
		if (isRecording) setBefore({ value });
	}

	const setRecording = (next: boolean) => {
		setRecordingState(next);
		onRecordingChange?.(next);
	};

	// 앱이 전역 단축키를 끈 채로 남지 않게, 받는 중에 막히거나 사라져도 끝났다고 알린다.
	useEffect(() => {
		if (wantsRecording && isLocked) setRecording(false);
	});
	const latest = useRef({ isRecording, onRecordingChange });
	useEffect(() => {
		latest.current = { isRecording, onRecordingChange };
	});
	useEffect(
		() => () => {
			if (latest.current.isRecording) latest.current.onRecordingChange?.(false);
		},
		[],
	);

	useEffect(() => {
		// Safari 는 눌러도 단추에 포커스를 주지 않는다.
		if (isRecording) button.current?.focus();
	}, [isRecording, button]);

	useEffect(() => {
		if (!isRecording) return;

		// 앱이 창에 건 단축키보다 먼저 받는다.
		const onKey = (event: KeyboardEvent) => {
			const { code, ctrlKey, altKey, shiftKey, metaKey } = event;
			const hasCommand = ctrlKey || altKey || metaKey;
			if (code === "Tab" && !hasCommand) {
				if (event.type === "keydown") setRecording(false);
				return;
			}
			event.preventDefault();
			event.stopImmediatePropagation();

			if (event.type === "keyup" || isModifierCode(code)) {
				setHeld({ ctrl: ctrlKey, alt: altKey, shift: shiftKey, meta: metaKey });
				return;
			}
			// 시작할 때 누른 Enter 가 아직 눌려 있다.
			if (event.repeat) return;

			const next = code === "Escape" ? undefined : read({ code, ctrlKey, altKey, shiftKey, metaKey, isMac });
			if (code !== "Escape" && (next === undefined || (next === null && !isClearable))) return;
			swallowHeldKey(code);
			setRecording(false);
			if (next !== undefined && next !== value) onChange(next);
		};
		window.addEventListener("keydown", onKey, true);
		window.addEventListener("keyup", onKey, true);
		return () => {
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("keyup", onKey, true);
		};
	});

	const keys = value === null ? [] : keysOf(value, isMac);
	const heldKeys = modifierKeys(held, isMac);
	const spoken = value === null ? emptyLabel : (valueLabel ?? spokenKeys(keys, labels.keyNames));
	const canClear = isClearable && value !== null && !isRecording && !isLocked;
	const shown = isRecording ? heldKeys : keys;

	return (
		<div
			className={twMerge(shortcutShellCva({ size }), className)}
			data-recording={isRecording || undefined}
			data-invalid={control.isInvalid || undefined}
			data-disabled={control.isDisabled || undefined}
			data-readonly={control.isReadOnly || undefined}
		>
			<button
				type="button"
				ref={button}
				id={control.id}
				data-shortcut-keys=""
				disabled={control.isDisabled}
				aria-disabled={control.isReadOnly || undefined}
				// 이름에 지금 값까지 넣는다. 라벨만 이으면 안의 키는 읽히지 않는다.
				aria-labelledby={labelledBy === undefined ? undefined : `${labelledBy} ${spokenId}`}
				aria-label={label === undefined ? undefined : `${label} ${isRecording ? recordingLabel : spoken}`}
				aria-describedby={control["aria-describedby"]}
				aria-invalid={control.isInvalid || undefined}
				className={twMerge(SHORTCUT_KEYS, canClear && SHORTCUT_KEYS_CLEARABLE)}
				onClick={() => {
					if (!isLocked) setRecording(!isRecording);
				}}
				onBlur={() => {
					if (isRecording) setRecording(false);
				}}
			>
				{shown.length > 0 ? (
					<Kbd
						aria-hidden
						size="sm"
						keys={shown}
						separator={isMac ? "" : "+"}
						className={twMerge("ui:flex-wrap", control.isDisabled && SHORTCUT_CAPS_DISABLED)}
					/>
				) : (
					<span aria-hidden className={control.isDisabled ? undefined : "ui:text-muted"}>
						{isRecording ? recordingLabel : emptyLabel}
					</span>
				)}
				<span id={spokenId} className="ui:sr-only">
					{isRecording ? recordingLabel : spoken}
				</span>
			</button>
			{canClear ? (
				<span className={SHORTCUT_CLEAR}>
					<InsetIconButton
						id={clearId}
						size={size}
						icon={<SystemIcon name="close" />}
						label={label === undefined ? clearLabel : `${label} ${clearLabel}`}
						aria-labelledby={labelledBy === undefined ? undefined : `${labelledBy} ${clearId}`}
						onClick={() => {
							// 지우면 이 단추가 사라진다. 포커스를 남는 단추로 먼저 옮긴다.
							button.current?.focus();
							setBefore({ value });
							onChange(null);
						}}
					/>
				</span>
			) : null}
			{/* 포커스가 있는 단추의 이름이 바뀌는 것은 읽지 않는 낭독기가 있다. */}
			<span role="status" className="ui:sr-only">
				{isRecording ? recordingLabel : before !== undefined && before.value !== value ? spoken : null}
			</span>
		</div>
	);
};

export { acceleratorFromPress, acceleratorKeys, ShortcutInput };
export type { ShortcutInputProps, ShortcutPress };
