import { cva } from "cva";

import type { CONTROL_SIZE, ICON_SIZE } from "../../constant.ts";
import { SMALL_ROW } from "../../primitives/list-item.styles.ts";
import { LIST_RESET } from "../../primitives/list-reset.styles.ts";

/** 목록 컨테이너. 마커·패딩 리셋의 근거는 `LIST_RESET` 주석에 있다. */
const listCva = cva({
	base: ["ui:flex ui:flex-col", LIST_RESET],

	variants: {
		/**
		 * 항목 **사이**에만 선을 긋는다(`ui.css` 의 `rows`).
		 *
		 * `<li role="separator">` 를 끼워 넣는 방식은 기각했다 — 목록 항목 수를 오염시켜
		 * 스크린리더가 "항목 5개" 대신 "항목 9개" 를 읽는다.
		 */
		divider: {
			true: "",
			false: "",
		},
		flush: { true: "ui:-mx-(--ui-px)", false: "" },
	},

	compoundVariants: [
		{ divider: true, flush: false, className: "ui:rows" },
		{
			// 줄의 바탕은 카드 쪽으로 넓히지만 선은 글에 맞춘다. 함께 넓히면 카드 끝에 닿을 듯 말 듯 하게 끊긴다.
			divider: true,
			flush: true,
			className:
				"ui:[&>li+li]:relative ui:[&>li+li]:before:absolute ui:[&>li+li]:before:inset-x-(--ui-px) ui:[&>li+li]:before:top-0 ui:[&>li+li]:before:border-t ui:[&>li+li]:before:border-border",
		},
	],

	defaultVariants: { divider: false, flush: false },
});

/** 빈 상태를 담는 `<li>` — 행 크롬(패딩·커서)을 두지 않는다. 여백은 `EmptyState` 가 갖는다. */
const listEmptyCva = cva({
	base: "ui:block",
});

/** 크기에 따라 함께 움직이는 것. 글자는 둘 다 본문 크기다. */
const LIST_SIZE_TOKENS: Record<CONTROL_SIZE, { row: string; icon: ICON_SIZE }> = {
	sm: { row: SMALL_ROW, icon: "control-sm" },
	md: { row: "ui:min-h-(--ui-h)", icon: "control" },
};

/** 바깥 `<li>` — 행 컨트롤과 후행 액션을 나란히 놓는 자리. 패딩은 안쪽 컨트롤이 갖는다. */
const listItemCva = cva({
	base: "ui:flex ui:items-center",
	variants: {
		// 위아래 여백을 줄이 아니라 여기 둔다. 액션이 내려가도 구분선과 붙지 않는다.
		wrap: { true: "ui:flex-wrap ui:gap-y-1 ui:py-1", false: "" },
		footer: { true: "ui:flex-wrap", false: "" },
	},
});

/**
 * 행 컨트롤(`<a>`/`<button>`/`<div>`). 올림과 고른 모양은 `ListItem` 이 `selected.styles.ts` 에서 골라 붙인다.
 *
 * `min-w-0` 이 필수다 — flex 자식의 기본 `min-width: auto` 때문에 이게 없으면 긴 제목이
 * 줄지 않고 행을 밀어내 말줄임이 아예 발동하지 않는다.
 */
const listRowCva = cva({
	base: [
		"ui:relative ui:flex ui:min-w-0 ui:flex-1 ui:items-center ui:gap-2 ui:rounded-sm ui:px-(--ui-px) ui:py-1 ui:text-start ui:text-base ui:text-fg",
		// 누를 수 없는 줄도 앱이 `tabIndex={-1}` 로 포커스를 옮길 수 있다. 「이 항목으로 가기」
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	],

	variants: {
		interactive: {
			true: "ui:cursor-pointer",
			false: "",
		},
		disabled: { true: "ui:text-disabled-fg ui:cursor-default", false: "" },
		// 글이 이만큼도 못 차지하면 액션이 다음 줄로 내려간다.
		wrap: { true: "ui:basis-48", false: "" },
	},

	defaultVariants: { interactive: false, disabled: false, wrap: false },
});

/**
 * 텍스트 스택 — 제목/설명.
 *
 * 요소는 `<div>` 가 아니라 `<span>` 이다(`ListItem` 참조): 행 컨트롤이 `<button>` 일 수
 * 있고 `<button>` 의 콘텐츠 모델은 **phrasing content** 뿐이라 `<div>` 는 무효다
 * (`Button.tsx` 가 children 을 `<span>` 으로 감싸는 것과 같은 이유). 그래서 `block` 을
 * 명시적으로 방출한다 — 인라인으로 남으면 폭이 잡히지 않아 말줄임이 발동하지 않는다.
 *
 * `min-w-0` 은 말줄임의 전제다(flex 자식의 기본 `min-width: auto` 무력화).
 */
const listTextCva = cva({
	base: "ui:block ui:min-w-0 ui:flex-1",
});

/** 줄바꿈할 때는 낱말 사이에서, 띄어쓰기 없는 긴 이름은 아무 데서나 나눈다. */
const WRAP = { true: "ui:break-keep ui:wrap-anywhere", false: "ui:truncate" } as const;

const listTitleCva = cva({
	base: "ui:block",
	variants: { wrap: WRAP },
	defaultVariants: { wrap: false },
});

/** 고른 항목에서도 설명은 굵어지지 않는다. */
const listDescriptionCva = cva({
	base: "ui:block ui:text-sub ui:font-normal",

	variants: { disabled: { true: "", false: "ui:text-muted ui:forced-colors:text-inherit" }, wrap: WRAP },

	defaultVariants: { disabled: false, wrap: false },
});

/** 선행 슬롯 — 아이콘/아바타. 크기는 `IconSizeContext` 로 램프에서 주입한다. */
const listIconCva = cva({
	base: "ui:flex ui:shrink-0 ui:items-center",
});

/** 후행 슬롯 — 인터랙티브 요소가 들어온다. 행 컨트롤의 형제라 클릭이 서로 먹지 않는다. */
const listActionCva = cva({
	base: "ui:flex ui:items-center ui:gap-2",
	variants: {
		// 내려간 액션은 줄의 왼쪽 여백에 맞추고, 그래도 넘치면 단추끼리 줄이 바뀐다.
		wrap: { true: "ui:max-w-full ui:flex-wrap ui:px-(--ui-px)", false: "ui:shrink-0 ui:pe-(--ui-px)" },
	},
	defaultVariants: { wrap: false },
});

/** 줄 아래의 자리. 줄 폭을 다 쓴다. */
const LIST_FOOTER = "ui:min-w-0 ui:basis-full ui:px-(--ui-px) ui:pb-2";

export {
	LIST_FOOTER,
	LIST_SIZE_TOKENS,
	listActionCva,
	listCva,
	listEmptyCva,
	listDescriptionCva,
	listIconCva,
	listItemCva,
	listRowCva,
	listTextCva,
	listTitleCva,
};
