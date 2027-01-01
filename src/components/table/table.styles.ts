import { cva } from "cva";

/** 셀 정렬 */
type TableAlign = "start" | "center" | "end";

/**
 * RAC Table 은 진짜 `<table>` 을 낸다 — `th`/`td` 의 computed display 가 `table-cell` 이므로
 * 정렬은 flex 가 아니라 `text-align` 이 맞는 메커니즘이다. `end` 는 숫자 열이라 자릿수까지 맞춘다.
 */
const ALIGN_CLASS: Record<TableAlign, string> = {
	start: "ui:text-start",
	center: "ui:text-center",
	end: "ui:text-end ui:tabular-nums",
};

/**
 * 링은 `<tr>` 과 `<th>`/`<td>` 양쪽에 필요하다 — RAC 는 Tab 시 `<tr>` 에, 방향키 이동 시 셀에
 * 포커스를 준다(실측). 셀 경계 밖으로 나가지 않도록 안쪽에 그린다.
 */
const TABLE_FOCUS_RING = "ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2";

/** 스크롤 컨테이너 — sticky 헤더가 붙는 기준이다(`<table>` 의 부모). 넘치면 가로로 민다. */
const TABLE_CONTAINER_BASE = "ui:isolate ui:overflow-auto ui:rounded-lg ui:border ui:border-border ui:bg-card";

/**
 * `border-separate border-spacing-0` 이 필수다. `border-collapse: collapse` 면 sticky 헤더가
 * 스크롤될 때 셀 테두리가 따라오지 않는다.
 */
const TABLE_BASE = "ui:w-full ui:border-separate ui:border-spacing-0 ui:text-base ui:text-fg";

/**
 * `narrow="stack"` 인 표를 640px 보다 좁은 자리에 놓으면 줄마다 접힌다. 줄의 이름이 제목이 되고 나머지 칸은 「열 이름, 값」으로
 * 쌓인다. react-aria 가 역할을 속성으로 다 적으므로 `display` 를 바꿔도 낭독기에는 표로 남는다.
 */
const TABLE_STACK_CONTAINER = "ui:@container/table";

const TABLE_STACK = "ui:@max-[640px]/table:block ui:@max-[640px]/table:[&>:is(thead,tbody)]:block";

/** 머리에는 정렬할 수 있는 열과 전체 고르기만 남는다. 나머지 열 이름은 낭독기에만 있고 값 앞에 적힌다. */
const HEADER_STACK =
	"ui:@max-[640px]/table:[&>tr]:flex ui:@max-[640px]/table:[&>tr]:flex-wrap ui:@max-[640px]/table:[&>tr]:relative";

const HEADER_CELL_STACK =
	"ui:@max-[640px]/table:not-data-[allows-sorting]:not-data-[selection-cell]:sr-only ui:@max-[640px]/table:flex ui:@max-[640px]/table:grow ui:@max-[640px]/table:items-center ui:@max-[640px]/table:data-[selection-cell]:w-auto ui:@max-[640px]/table:data-[selection-cell]:grow-0 ui:@max-[640px]/table:data-[selection-cell]:pe-0";

const ROW_STACK = [
	"ui:@max-[640px]/table:relative ui:@max-[640px]/table:block ui:@max-[640px]/table:border-b ui:@max-[640px]/table:border-border ui:@max-[640px]/table:py-2",
	"ui:@max-[640px]/table:last:border-b-0",
	// 고르는 칸은 왼쪽 위에 놓고 나머지가 그만큼 비킨다.
	"ui:@max-[640px]/table:has-[[data-selection-cell]]:ps-[calc(var(--ui-px)_+_var(--_ui-box))]",
].join(" ");

const CELL_STACK = [
	"ui:@max-[640px]/table:relative ui:@max-[640px]/table:block ui:@max-[640px]/table:h-auto ui:@max-[640px]/table:min-h-[calc(1.5em_+_4px)] ui:@max-[640px]/table:w-auto ui:@max-[640px]/table:min-w-0",
	"ui:@max-[640px]/table:border-b-0 ui:@max-[640px]/table:py-0.5 ui:@max-[640px]/table:text-start ui:@max-[640px]/table:wrap-anywhere",
	// 열 이름. 낭독기는 열 머리로 이미 읽으므로 읽지 않게 한다.
	"ui:@max-[640px]/table:data-[label]:not-data-[label='']:ps-[calc(var(--ui-px)_+_7em)]",
	"ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:absolute ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:start-(--ui-px)",
	"ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:w-[6.5em] ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:truncate",
	"ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:text-muted ui:@max-[640px]/table:data-[label]:not-data-[label='']:before:content-[attr(data-label)/'']",
].join(" ");

/** 제목의 첫 줄과 가운데를 맞춘다: 줄의 위 여백 8px + 칸의 2px + 글자 반 줄. */
const SELECTION_CELL_STACK =
	"ui:@max-[640px]/table:absolute ui:@max-[640px]/table:start-(--ui-px) ui:@max-[640px]/table:top-[calc(10px_+_0.75em_-_var(--ui-h-sm)/2)] ui:@max-[640px]/table:p-0";

/**
 * 고른 줄은 바탕만 칠한다. 글자까지 강조색이면 강조색이 빨강인 앱에서 숫자가 오류처럼 보인다.
 * 굵게도 하지 않는다 — 열 폭이 글자에 맞춰져 있어 고를 때마다 표 전체가 흔들린다.
 */
const rowCva = cva({
	base: TABLE_FOCUS_RING,

	variants: {
		selected: { true: "ui:bg-accent-soft ui:forced-colors:bg-[Highlight]", false: "ui:hovered:overlay-hover" },
		striped: { true: "", false: "" },
	},

	compoundVariants: [{ selected: false, striped: true, className: "ui:even:bg-bg" }],
});

/** `td` 의 `height` 는 최소 높이로 동작한다. 촘촘에서는 한 줄이 그 높이를 넘지 않을 만큼만 여백을 준다. */
const CELL_BOX =
	"ui:h-(--ui-h) ui:border-b ui:border-border ui:px-(--ui-px) ui:py-[min(var(--_ui-cell-py),calc((var(--ui-h)_-_1px_-_1.5em)/2))] ui:align-middle";

/**
 * `break-keep`: 한글은 글자마다 줄이 바뀔 수 있어, 좁은 화면에서 칸이 한 글자 폭까지 눌린다. 낱말 사이에서만 바꾸고
 * 넘치면 표가 옆으로 밀린다.
 */
const bodyCellCva = cva({
	base: [TABLE_FOCUS_RING, CELL_BOX, "ui:break-keep ui:[tr:last-child>&]:border-b-0"],

	variants: {
		/** 여러 줄인 칸이 있는 표는 첫 줄끼리 맞아야 읽힌다. */
		top: { true: "ui:align-top", false: "" },
		/** 날짜, 번호처럼 꺾이면 안 되는 칸 */
		nowrap: { true: "ui:whitespace-nowrap", false: "" },
		/** 긴 글이 든 칸. 다른 칸에 밀려 좁아지지 않는다. */
		wide: { true: "ui:min-w-[16em]", false: "" },
	},
});

/** 체크박스 칸. 누르는 줄이 이미 `h-sm` 이라 위아래 여백을 더하지 않는다. */
const SELECTION_CELL = "ui:w-px ui:py-0";

/**
 * 헤더 셀이 sticky 의 주체다(`<thead>` 가 아니라 `<th>`). `z-10` 이 없으면 스크롤된 본문 행이
 * 헤더 위로 올라온다. 배경은 반드시 불투명해야 아래 행이 비치지 않는다.
 */
const headerCellCva = cva({
	base: [
		TABLE_FOCUS_RING,
		CELL_BOX,
		"ui:sticky ui:top-0 ui:z-10 ui:bg-sunken ui:text-sub ui:font-semibold ui:whitespace-nowrap ui:text-muted ui:hovered:overlay-hover ui:data-[allows-sorting]:cursor-pointer",
	],
});

/**
 * 열의 이름과 정렬 표시. 숫자 열은 표시를 앞에 두어 이름의 끝이 아래 숫자의 끝과 맞는다. 접힌 표의 머리에는 맞출 숫자가 없어 모두 같은
 * 순서다.
 */
const columnLabelCva = cva({
	base: "ui:inline-flex ui:items-center ui:gap-1 ui:align-top",
	variants: {
		iconFirst: { true: "ui:flex-row-reverse", false: "" },
		stack: { true: "ui:@max-[640px]/table:flex-row", false: "" },
	},
});

/** 빈 표의 칸은 react-aria 가 클래스 없이 그려 부분 reset 이 안 닿는다. 앱의 옛 `td` 규칙을 여기서 지운다. */
const EMPTY_BODY =
	"ui:data-[empty]:[&>tr>td]:border-0 ui:data-[empty]:[&>tr>td]:bg-transparent ui:data-[empty]:[&>tr>td]:p-0";

/** 접힌 표의 몸통은 블록이라, 표의 줄로 남은 빈 칸이 제 글의 폭으로 줄어든다. */
const EMPTY_BODY_STACK =
	"ui:@max-[640px]/table:data-[empty]:[&>tr]:block ui:@max-[640px]/table:data-[empty]:[&>tr>td]:block";

const emptyStateCva = cva({
	base: "ui:block ui:py-6 ui:text-center ui:break-keep ui:text-muted",
});

export {
	ALIGN_CLASS,
	bodyCellCva,
	columnLabelCva,
	CELL_STACK,
	EMPTY_BODY,
	EMPTY_BODY_STACK,
	emptyStateCva,
	HEADER_CELL_STACK,
	HEADER_STACK,
	headerCellCva,
	ROW_STACK,
	rowCva,
	SELECTION_CELL,
	SELECTION_CELL_STACK,
	TABLE_BASE,
	TABLE_CONTAINER_BASE,
	TABLE_FOCUS_RING,
	TABLE_STACK,
	TABLE_STACK_CONTAINER,
};

export type { TableAlign };
