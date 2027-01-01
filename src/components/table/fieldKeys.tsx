import type { ComponentProps, KeyboardEvent, KeyboardEventHandler, SyntheticEvent } from "react";

import { useTableLanded, useTabWatch } from "../../landed-focus.tsx";

const VERTICAL = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];
const HORIZONTAL = ["ArrowLeft", "ArrowRight"];

/** 칸과 머리글이 누름으로 받는 키. 입력에서는 빈칸과 줄바꿈이다. */
const PRESS = [" ", "Enter"];

/** 화살표 없이는 못 쓰는 것. 글과 숫자와 날짜 입력, 콤보 상자, 라디오, 슬라이더, 탭. 메뉴 단추는 Enter 로 열리므로 넣지 않는다. */
const FIELD =
	"input:not([type=checkbox], [type=button], [type=submit], [type=reset], [type=image], [type=file], [type=color], [type=hidden]), textarea, [contenteditable]:not([contenteditable=false]), [role=textbox], [role=searchbox], [role=combobox]:not(select), [role=spinbutton], [role=slider], [role=radio], [role=tab]";

const isField = (target: Element): boolean => target.tagName === "SELECT" || target.matches(FIELD);

/** 입력이 있는 표인가. 그런 표에서는 `Tab` 이 단추와 체크박스를 지나 다음 입력까지 간다. */
const hasField = (target: Element): boolean =>
	target.closest("table")?.querySelector(`tbody :is(select:not([aria-hidden] *), ${FIELD})`) != null;

/** 칸 안의 부품이 스스로 쓰는 키인가. `Escape` 는 표와 바깥의 창이 함께 쓰므로 막지 않는다. */
const isFieldKey = (event: KeyboardEvent): boolean => {
	const target = event.target as Element;
	if (event.key === "Tab" && target !== event.currentTarget && hasField(target)) return true;
	if (!isField(target)) return false;
	if (PRESS.includes(event.key)) return true;
	// 선택 상자는 좌우를 안 써도 된다. 옆 칸으로 가는 길로 남긴다.
	if (HORIZONTAL.includes(event.key)) return target.tagName !== "SELECT";
	return VERTICAL.includes(event.key) || event.key === "Tab" || (event.key === "a" && (event.metaKey || event.ctrlKey));
};

type KeyHandlers = {
	onKeyDown?: KeyboardEventHandler<never>;
	onKeyDownCapture?: KeyboardEventHandler<never>;
};

/**
 * 칸 안의 입력이 제 키를 받게 한다.
 *
 * react-aria 의 칸은 캡처 단계에서 화살표를 가로채 옆 칸으로 옮기고, 표는 `Tab` 을 받으면 표를 통째로 벗어난다. 단추만 든 칸에서는
 * 맞지만 입력은 쓸 수 없다. 화살표를 입력에 내주는 대신 나가는 길은 `Tab` 이 맡는다.
 *
 * 표까지 올라가지 않게 할 때 `stopPropagation()` 을 쓰지 않는다. 네이티브 이벤트까지 멈춰 대화상자가 `Tab` 을 가두지 못한다. React
 * 안에서만 멈춘 것으로 표시한다. 잠금: `Tests/TableFields` 의 `TabMovesOn`.
 */
const withFieldKeys = <P extends KeyHandlers>(props: P): P => {
	const onKeyDown = props.onKeyDown as KeyboardEventHandler | undefined;
	const onKeyDownCapture = props.onKeyDownCapture as KeyboardEventHandler | undefined;
	return {
		...props,
		onKeyDownCapture: (event: KeyboardEvent) => {
			if (!isFieldKey(event)) onKeyDownCapture?.(event);
		},
		onKeyDown: (event: KeyboardEvent) => {
			const isOwn = isFieldKey(event);
			if (!isOwn || !PRESS.includes(event.key)) onKeyDown?.(event);
			if (isOwn) event.isPropagationStopped = () => true;
		},
	};
};

/** react-aria 가 만든 칸의 속성을 그대로 받아 그린다. */
const renderCell = (props: ComponentProps<"td">) => <td {...withFieldKeys(props)} />;

const outsideField =
	<E extends SyntheticEvent>(handler: ((event: E) => void) | undefined) =>
	(event: E) => {
		if (!isField(event.target as Element)) handler?.(event);
	};

/** 정렬하는 머리글은 눌린 자리를 가리지 않는다. 안의 입력을 누른 것은 정렬이 아니다. */
const renderColumn = ({ onPointerDown, onMouseDown, onClick, ...props }: ComponentProps<"th">) => {
	return (
		<th
			{...withFieldKeys(props)}
			onPointerDown={outsideField(onPointerDown)}
			onMouseDown={outsideField(onMouseDown)}
			onClick={outsideField(onClick)}
		/>
	);
};

/** 입력에 치는 글자인가. `Escape` 같은 이름 있는 키는 표가 그대로 받는다. */
const isTyping = (event: KeyboardEvent): boolean =>
	event.key.length === 1 && !event.ctrlKey && !event.metaKey && isField(event.target as Element);

/**
 * 표는 친 글자로 줄을 찾아간다. 입력에 치는 글자는 빼야 한다. 줄 이름의 첫 글자를 치는 순간 포커스가 그 줄로 튄다.
 *
 * 찾기는 `onKeyDown` 이 하고, 찾는 도중의 Space 만 캡처가 먹는다. 그래서 둘 다 거른다. 칸에서 전파를 멈추지 않는 것은 앱이 표
 * 바깥에서 받는 키까지 사라지지 않게 하려는 것이다.
 */
const TableRoot = ({ onKeyDown, onKeyDownCapture, ...props }: ComponentProps<"table">) => {
	useTabWatch();
	return (
		<table
			{...props}
			onFocusCapture={useTableLanded()}
			onKeyDownCapture={(event) => {
				if (!isTyping(event)) onKeyDownCapture?.(event);
			}}
			onKeyDown={(event) => {
				if (!isTyping(event)) onKeyDown?.(event);
			}}
		/>
	);
};
const renderTable = (props: ComponentProps<"table">) => <TableRoot {...props} />;

export { renderCell, renderColumn, renderTable };
