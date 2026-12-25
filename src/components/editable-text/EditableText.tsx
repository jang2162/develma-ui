import { type FocusEvent, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

import type { CONTROL_SIZE } from "../../constant.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { TextInput } from "../../primitives/input/TextInput.tsx";
import { InsetIconButton } from "../../primitives/InsetIconButton.tsx";
import { twMerge } from "../../tw.ts";

type EditableTextProps = {
	value: string;

	/** 바뀐 글로 부른다. 앞뒤 빈칸은 뗀다. 그대로거나 비었으면 부르지 않는다. */
	onSave: (value: string) => void;

	/** 입력창의 접근명: `문서 이름` */
	label: string;

	/** 고치기 단추의 접근명 */
	editLabel?: string;

	/** 저장하면 안 되는 까닭. 돌려주면 입력창을 닫지 않고 아래에 보인다. */
	validate?: (value: string) => string | undefined;

	/** 고치는 중인지 앱이 정한다. 메뉴나 F2 로 열 때 `onEditingChange` 와 함께 쓴다. */
	isEditing?: boolean;
	onEditingChange?: (isEditing: boolean) => void;

	/** 고치기 단추를 숨긴다. 그때는 다른 길(메뉴, F2)이 꼭 있어야 한다. */
	hidesButton?: boolean;

	/** 고치지 않을 때 보일 것. 기본은 `value` 다. */
	children?: ReactNode;

	size?: CONTROL_SIZE;
	isDisabled?: boolean;
	className?: string;
};

/**
 * 그 자리에서 고치는 한 줄 글. 이름 바꾸기에 쓴다.
 *
 * 연필 단추나 두 번 누르기로 열고, Enter 나 다른 곳을 누르면 저장, Esc 는 취소다.
 */
const EditableText = ({
	value,
	onSave,
	label,
	editLabel: editLabelProp,
	validate,
	isEditing: isEditingProp,
	onEditingChange,
	hidesButton = false,
	children,
	size = "sm",
	isDisabled = false,
	className,
}: EditableTextProps) => {
	const labels = useLabels();
	const editLabel = editLabelProp ?? labels.rename;
	const [isEditingState, setEditingState] = useState(false);
	const isEditing = (isEditingProp ?? isEditingState) && !isDisabled;
	const [draft, setDraft] = useState(value);
	const [error, setError] = useState<string>();
	const errorId = useId();
	const root = useRef<HTMLSpanElement>(null);
	/** 키보드로 끝냈으면 포커스가 사라지지 않게 되돌린다. 다른 곳을 눌러 끝냈으면 그대로 둔다. */
	const restoresFocus = useRef(false);

	const [wasEditing, setWasEditing] = useState(false);
	if (wasEditing !== isEditing) {
		setWasEditing(isEditing);
		setDraft(value);
		setError(undefined);
	}

	useEffect(() => {
		if (isEditing) {
			const input = root.current?.querySelector("input");
			input?.focus();
			input?.select();
		} else if (restoresFocus.current) {
			restoresFocus.current = false;
			const target = root.current?.querySelector("button") ?? root.current?.querySelector<HTMLElement>("[tabindex]");
			target?.focus();
		}
	}, [isEditing]);

	const setEditing = (next: boolean) => {
		setEditingState(next);
		onEditingChange?.(next);
	};

	const finish = (byKeyboard: boolean) => {
		restoresFocus.current = byKeyboard;
		setEditing(false);
	};

	const save = (byKeyboard: boolean) => {
		const next = draft.trim();
		if (next !== "" && next !== value) {
			const reason = validate?.(next);
			if (reason !== undefined) {
				setError(reason);
				return;
			}
			onSave(next);
		}
		finish(byKeyboard);
	};

	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		// 한글을 조합하는 중의 Enter 는 글자를 확정하는 것이다. Safari 는 그 키를 229 로만 알린다.
		if (event.nativeEvent.isComposing || event.keyCode === 229) return;
		if (event.key !== "Enter" && event.key !== "Escape") return;
		event.preventDefault();
		// 바깥의 대화상자가 Esc 로 함께 닫히거나 폼이 보내지지 않게 한다.
		event.stopPropagation();
		if (event.key === "Enter") save(true);
		else finish(true);
	};

	const onBlur = (event: FocusEvent<HTMLInputElement>) => {
		// 다른 창으로 갔을 때도 온다. 그때는 돌아와서 이어 쓴다.
		if (document.activeElement !== event.currentTarget) save(false);
	};

	return (
		<span ref={root} className={twMerge("ui:inline-flex ui:max-w-full ui:min-w-0 ui:flex-col ui:gap-1", className)}>
			{isEditing ? (
				<>
					<TextInput
						size={size}
						value={draft}
						aria-label={label}
						aria-invalid={error === undefined ? undefined : true}
						aria-describedby={error === undefined ? undefined : errorId}
						onChange={(event) => {
							setDraft(event.currentTarget.value);
							setError(undefined);
						}}
						onKeyDown={onKeyDown}
						onBlur={onBlur}
					/>
					{error === undefined ? null : (
						<span id={errorId} role="alert" className="ui:text-sub ui:text-danger-text">
							{error}
						</span>
					)}
				</>
			) : (
				<span className="ui:inline-flex ui:min-h-(--ui-h-sm) ui:max-w-full ui:min-w-0 ui:items-center ui:gap-1">
					<span
						data-editable-text=""
						tabIndex={hidesButton ? -1 : undefined}
						className="ui:min-w-0 ui:truncate ui:outline-0 ui:focusvisible:focus-ring"
						onDoubleClick={isDisabled ? undefined : () => setEditing(true)}
					>
						{children ?? value}
					</span>
					{hidesButton ? null : (
						<InsetIconButton
							size={size}
							label={editLabel}
							icon={<SystemIcon name="pencil" />}
							disabled={isDisabled}
							onClick={() => setEditing(true)}
						/>
					)}
				</span>
			)}
		</span>
	);
};

export { EditableText };
export type { EditableTextProps };
