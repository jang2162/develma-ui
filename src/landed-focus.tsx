import { type ComponentProps, type Context, type FocusEvent, useContext, useEffect } from "react";
import { type Key, ListStateContext, TableStateContext, TreeStateContext } from "react-aria-components";

type CollectionState = {
	collection: { getItem: (key: Key) => unknown };
	selectionManager: { isFocused: boolean; setFocusedKey: (key: Key) => void };
};

let isTabbing = false;
let users = 0;

const onKeyDown = ({ key }: KeyboardEvent) => {
	isTabbing = key === "Tab";
};
const onKeyUp = () => {
	isTabbing = false;
};

/** 목록의 뿌리에서 부른다. 포커스가 Tab 으로 온 것인지 안다. */
const useTabWatch = () =>
	useEffect(() => {
		users += 1;
		if (users === 1) {
			document.addEventListener("keydown", onKeyDown, true);
			document.addEventListener("keyup", onKeyUp, true);
		}
		return () => {
			users -= 1;
			if (users > 0) return;
			document.removeEventListener("keydown", onKeyDown, true);
			document.removeEventListener("keyup", onKeyUp, true);
		};
	}, []);

/**
 * 밖에서 줄 안의 단추나 입력에 바로 온 포커스를 거기 남긴다. 잠금: `Tests/LandedFocus`.
 *
 * react-aria 는 목록에 포커스가 처음 들어오면 기억하는 줄로, 없으면 첫 줄로 옮긴다. 목록이 한 자리여야 하는 Tab 에는 맞지만, 낭독기가
 * 단추로 바로 가거나 앱이 새 줄의 입력에 줄 때도 첫 줄로 튄다. 먼저 그 줄을 기억하는 줄로 적어 두면 옮기지 않는다.
 */
const keepLanded = ({ target, currentTarget }: FocusEvent<HTMLElement>, state: CollectionState | null) => {
	if (state === null || state.selectionManager.isFocused || isTabbing) return;
	// 칸 안에 다른 목록이 들어 있을 수 있다. 이 목록의 줄과 칸만 찾는다.
	const own = `[data-key][data-collection="${CSS.escape(currentTarget.dataset["collection"] ?? "")}"]`;
	const item = target.closest<HTMLElement>(own);
	const name = item?.dataset["key"];
	if (name === undefined || item === target) return;
	// 화면에는 숫자 이름도 글자로 적힌다.
	const key = state.collection.getItem(name) === null ? Number(name) : name;
	if (state.collection.getItem(key) !== null) state.selectionManager.setFocusedKey(key);
};

const landedRow = <S extends CollectionState>(StateContext: Context<S | null>) => {
	const LandedRow = (props: ComponentProps<"div">) => {
		const state = useContext(StateContext);
		return <div {...props} onFocusCapture={(event) => keepLanded(event, state)} />;
	};
	return (props: ComponentProps<"div">) => <LandedRow {...props} />;
};

/** react-aria 가 만든 줄의 속성을 그대로 받아 그린다. 목록의 뿌리는 상태를 안에만 내주어 줄마다 듣는다. */
const renderListRow = landedRow(ListStateContext);
const renderTreeRow = landedRow(TreeStateContext);

/** 표는 뿌리에서 한 번만 듣는다. */
const useTableLanded = () => {
	const state = useContext(TableStateContext);
	return (event: FocusEvent<HTMLElement>) => keepLanded(event, state);
};

export { renderListRow, renderTreeRow, useTableLanded, useTabWatch };
