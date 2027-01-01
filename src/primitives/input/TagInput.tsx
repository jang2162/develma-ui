import {
	type ClipboardEvent,
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	type Ref,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { useObjectRef } from "react-aria";
import { Tag, TagGroup, TagList } from "react-aria-components";

import { isComposingKey } from "../../composing.ts";
import type { CONTROL_SIZE } from "../../constant.ts";
import { ControlSizeContext } from "../../contexts.ts";
import { FieldContext, useFieldGroupControl } from "../../FieldContext.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { afterPointerHold, usePointerHold } from "../../pointer-hold.ts";
import { twMerge } from "../../tw.ts";
import { CHIP_REMOVE, chipCva } from "../badge/chip.styles.ts";
import { InsetIconButton } from "../InsetIconButton.tsx";
import { TAG_FLOW, TAG_TEXT, TAG_WITH_REMOVE, tagInputCva } from "./tag-input.styles.ts";

type TagInputProps = {
	/** 태그(제어) */
	value?: readonly string[];

	/** 처음 태그(비제어) */
	defaultValue?: readonly string[];

	/** 추가하거나 제거할 때마다 새 배열 전체를 준다 */
	onChange?: (value: string[]) => void;

	/** 받지 않을 이유. 돌려주면 추가하지 않고 아래에 보인다. 글은 고칠 수 있게 칸에 남고, 그동안 폼을 막는다 */
	validate?: (value: string) => string | undefined;

	/**
	 * 붙여 넣은 글을 여러 태그로 나누는 기준. 기본은 줄바꿈이다. `"comma"` 는 쉼표에서도 나눈다. 손으로 친 쉼표로는 나누지 않는다.
	 * 쉼표가 든 값도 넣을 수 있어야 한다.
	 */
	splitsOn?: "newline" | "comma";

	placeholder?: string;

	/** 크기. 실제 높이는 크기 3단계를 따른다 */
	size?: CONTROL_SIZE;

	/** 폼에 실을 이름. 태그마다 하나씩 실린다. `FormData` 의 `getAll(name)` 으로 읽는다 */
	name?: string;

	isDisabled?: boolean;

	/** 읽을 수만 있다. 태그를 오가며 읽을 수는 있다 */
	isReadOnly?: boolean;

	/** 태그가 하나는 있어야 한다 */
	isRequired?: boolean;

	isInvalid?: boolean;

	/** 처음 그려질 때 포커스를 받는다. 창 안에 두면 창이 열릴 때다 */
	autoFocus?: boolean;

	id?: string;
	"aria-label"?: string;
	"aria-labelledby"?: string;
	"aria-describedby"?: string;

	/** 안의 `<input>` */
	ref?: Ref<HTMLInputElement>;

	className?: string;
};

const NONE: readonly string[] = [];

const SEPARATORS = { newline: /[\r\n]+/, comma: /[\r\n,]+/ };

/** 태그가 아니라 빈자리를 눌렀는가 */
const isBlank = (target: EventTarget) => (target as Element).closest('[role="row"], input, button') === null;

/**
 * 짧은 글 여럿을 하나씩 추가하고 제거한다. 태그, 라벨, 받는 사람처럼 미리 정한 목록이 없는 값에 쓴다. 정해진 것 가운데 고르면
 * `CheckboxGroup` 이나 `Combobox` 다.
 *
 * - Enter 로 추가하고, 칸을 떠나면 치던 글도 추가한다. 조합을 끝내는 Enter 는 추가하지 않는다. 빈 칸의 Enter 는 폼을 보낸다.
 * - 빈 칸에서 Backspace 나 ← 를 누르면 마지막 태그로 간다. 태그에서는 화살표로 오가고 Delete 나 Backspace 로 제거한다.
 *
 * @example
 * ```tsx
 * <Field label="태그" name="tags" description="Enter로 추가합니다">
 *   <TagInput name="tags" value={tags} onChange={setTags} placeholder="태그 입력" />
 * </Field>
 * ```
 */
const TagInput = (props: TagInputProps) => {
	const {
		value,
		defaultValue = NONE,
		onChange,
		validate,
		splitsOn = "newline",
		placeholder,
		size: sizeProp,
		name,
		autoFocus,
		ref,
		className,
		...rest
	} = props;
	const labels = useLabels();
	const field = useContext(FieldContext);
	const groupSize = useContext(ControlSizeContext);
	const size = sizeProp ?? groupSize ?? "md";
	const { isDisabled = false, isReadOnly = false, isRequired, isInvalid, ...control } = useFieldGroupControl(rest);

	const [own, setOwn] = useState(defaultValue);
	const tags = value ?? own;
	const [text, setText] = useState("");
	const [problem, setProblem] = useState<string>();
	const [said, setSaid] = useState("");

	/**
	 * 단추를 누르며 칸을 떠나면 태그나 이유가 생겨 줄이 늘고, 그 아래의 단추가 밀려 클릭이 빗나간다. 값은 바로 바꾸고(누른 것이
	 * 「저장」 이면 함께 나간다) 화면은 뗄 때까지 그대로 둔다.
	 */
	const [held, setHeld] = useState<{ tags: readonly string[]; text: string; problem?: string } | null>(null);
	usePointerHold();
	const drawn = held ?? { tags, text, problem };
	const problemId = useId();
	const root = useRef<HTMLDivElement>(null);
	const input = useObjectRef(ref);

	// 받지 않은 글이 칸에 남은 채 보내면 그 글이 말없이 빠진다. 브라우저가 폼을 막게 한다.
	useEffect(() => input.current!.setCustomValidity(problem ?? ""), [problem]);

	const initial = useRef(defaultValue);
	useEffect(() => {
		const { form } = input.current!;
		if (form === null) return;
		const onReset = () => {
			setOwn(initial.current);
			setText("");
			setProblem(undefined);
		};
		form.addEventListener("reset", onReset);
		return () => form.removeEventListener("reset", onReset);
	}, []);

	const change = (next: readonly string[], message: string) => {
		setOwn(next);
		setSaid(message);
		onChange?.([...next]);
		field?.onEdited?.();
	};

	const edit = (next: string) => {
		setText(next);
		setProblem(undefined);
	};

	/** 차례로 추가하고, 받지 않은 것과 처음 이유를 돌려준다. */
	const add = (parts: readonly string[]) => {
		const next = [...tags];
		const refused: string[] = [];
		let reason: string | undefined;
		for (const part of parts) {
			const tag = part.trim();
			if (tag === "" || (parts.length > 1 && next.includes(tag))) continue;
			const why = next.includes(tag) ? labels.tagDuplicate : validate?.(tag);
			if (why === undefined) next.push(tag);
			else {
				refused.push(tag);
				reason ??= why;
			}
		}
		if (next.length > tags.length) change(next, labels.tagAdded(next.slice(tags.length).join(", ")));
		setProblem(reason);
		return refused;
	};

	const focusTag = (index: number) =>
		root.current?.querySelector<HTMLElement>(`[role="row"][data-key="${index}"]`)?.focus();

	const remove = (index: number) => {
		const tag = tags[index];
		if (tag === undefined) return;
		change(
			tags.filter((_, at) => at !== index),
			labels.tagRemoved(tag),
		);
		// 태그가 하나도 없으면 react-aria 가 돌려줄 자리도 없다.
		if (tags.length === 1) input.current?.focus();
	};

	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (isComposingKey(event.nativeEvent)) return;
		if (event.key === "Enter") {
			// 빈 칸이면 다른 입력처럼 폼을 보낸다.
			if (text === "") return;
			event.preventDefault();
			setText(add([text])[0] ?? "");
			return;
		}
		// 글을 지우던 키가 이어져 태그까지 가지 않는다.
		if (text !== "" || event.repeat || tags.length === 0) return;
		if (event.key !== "Backspace" && event.key !== "ArrowLeft") return;
		event.preventDefault();
		focusTag(tags.length - 1);
	};

	const onBlur = (event: FocusEvent<HTMLInputElement>) => {
		// 다른 창으로 갔을 때도 온다. 그때는 돌아와서 이어 쓴다.
		if (document.activeElement === event.currentTarget || isReadOnly || text === "") return;
		setHeld({ tags, text, problem });
		afterPointerHold(() => setHeld(null));
		// 이미 있는 값이면 비우기만 한다. 잃는 것이 없다.
		if (tags.includes(text.trim())) edit("");
		else setText(add([text])[0] ?? "");
	};

	const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
		if (isReadOnly) return;
		const parts = event.clipboardData
			.getData("text")
			.split(SEPARATORS[splitsOn])
			.filter((part) => part.trim() !== "");
		if (parts.length < 2) return;
		event.preventDefault();
		const refused = add(parts);
		if (refused.length > 0) setText(refused.join(", "));
	};

	/** 태그에 포커스가 있을 때, react-aria 보다 먼저 받는다. */
	const onTagKeyDown = (event: KeyboardEvent) => {
		const row = (event.target as Element).closest('[role="row"]');
		if (row === null) return;
		const { key, ctrlKey, metaKey, altKey } = event;
		const isLast = row.getAttribute("data-key") === String(tags.length - 1);
		const isTyping = !ctrlKey && !metaKey && !altKey && key !== " " && (key.length === 1 || event.keyCode === 229);
		// 제거할 수 없으면 react-aria 가 이 키를 흘려보낸다. WebKit 은 입력 밖의 Backspace 를 앞 화면으로 가라는 것으로 듣는다.
		if (key === "Backspace" && isReadOnly) event.preventDefault();
		if (isTyping) input.current?.focus();
		else if (key === "ArrowRight" && isLast) {
			event.preventDefault();
			event.stopPropagation();
			input.current?.focus();
		}
	};

	const onMouseDown = (event: MouseEvent) => {
		if (isDisabled || !isBlank(event.target)) return;
		event.preventDefault();
		input.current?.focus();
	};

	// `Field` 가 같은 이유를 이미 보이고 있으면 두 번 적지 않는다.
	const explains = drawn.problem !== undefined && field?.isInvalid !== true;
	const describedBy = [explains ? problemId : undefined, control["aria-describedby"]].filter(Boolean).join(" ");
	const isWrong = isInvalid === true || drawn.problem !== undefined;

	return (
		<div className={twMerge("ui:flex ui:w-full ui:min-w-0 ui:flex-col ui:gap-1", className)}>
			<div
				ref={root}
				data-tag-input=""
				data-disabled={isDisabled || undefined}
				data-readonly={isReadOnly || undefined}
				data-invalid={isWrong || undefined}
				className={tagInputCva({ size, disabled: isDisabled })}
				onMouseDown={onMouseDown}
				onKeyDownCapture={onTagKeyDown}
			>
				{drawn.tags.length === 0 ? null : (
					<TagGroup
						aria-label={control["aria-label"]}
						aria-labelledby={control["aria-labelledby"]}
						className={TAG_FLOW}
						disabledKeys={isDisabled ? drawn.tags.map((_, index) => index) : undefined}
						onRemove={isDisabled || isReadOnly ? undefined : (keys) => remove(Number([...keys][0]))}
					>
						<TagList className={TAG_FLOW}>
							{drawn.tags.map((tag, index) => (
								// 같은 글이 둘일 수 있어 자리로 가린다. 하나를 제거하면 그 자리에 온 태그가 포커스를 잇는다.
								<Tag
									key={index}
									id={index}
									textValue={tag}
									className={twMerge(
										chipCva({ interactive: true }),
										"ui:cursor-default",
										!isReadOnly && TAG_WITH_REMOVE,
									)}
								>
									<span className="ui:truncate">{tag}</span>
									{isReadOnly ? null : (
										<InsetIconButton
											size="mini"
											label={labels.remove(tag)}
											icon={<SystemIcon name="close" />}
											disabled={isDisabled}
											// 키보드로는 태그에서 Delete 를 누른다. Tab 이 태그 수만큼 늘지 않는다.
											tabIndex={-1}
											onPress={() => remove(index)}
											className={CHIP_REMOVE}
										/>
									)}
								</Tag>
							))}
						</TagList>
					</TagGroup>
				)}
				<input
					ref={input}
					type="text"
					id={control.id}
					aria-label={control["aria-label"]}
					aria-labelledby={control["aria-labelledby"]}
					aria-describedby={describedBy || undefined}
					aria-invalid={isWrong || undefined}
					// 태그가 있으면 칸은 비어 있어도 된다.
					required={isRequired === true && tags.length === 0}
					disabled={isDisabled}
					readOnly={isReadOnly}
					autoFocus={autoFocus}
					autoComplete="off"
					enterKeyHint="done"
					placeholder={drawn.tags.length === 0 ? placeholder : undefined}
					value={drawn.text}
					onChange={(event) => edit(event.currentTarget.value)}
					onKeyDown={onKeyDown}
					onBlur={onBlur}
					onPaste={onPaste}
					className={TAG_TEXT}
				/>
				{name === undefined
					? null
					: tags.map((tag, index) => <input key={index} type="hidden" name={name} value={tag} disabled={isDisabled} />)}
				<span role="status" className="ui:sr-only">
					{said}
				</span>
			</div>
			{explains ? (
				<span id={problemId} role="alert" className="ui:text-sub ui:text-danger-text">
					{drawn.problem}
				</span>
			) : null}
		</div>
	);
};

export { TagInput };
export type { TagInputProps };
