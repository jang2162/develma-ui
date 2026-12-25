import { cva } from "cva";

/**
 * 체크박스, 라디오, 스위치의 상자. 상태는 바깥 `label` 이 들고 있고 상자는 그 자식이다.
 *
 * 같은 클래스를 네이티브 `<input>` 에 바로 붙여도 같은 모양이다. 그래서 표시를 안쪽 요소가 아니라 `::before` 로 그리고
 * 체크 모양은 `clip-path` 로 낸다 — `<input>` 에는 자식을 넣을 수 없고 `data:` 그림은 엄격한 CSP 가 막는다.
 */
const BOX_BASE = [
	"ui:relative ui:m-0 ui:block ui:shrink-0 ui:cursor-[inherit] ui:appearance-none ui:border",
	"ui:transition-focus ui:outline-0 ui:outline-offset-0 ui:outline-transparent ui:boxfocusvisible:focus-ring",
	"ui:before:absolute ui:before:content-['']",
	"ui:boxselected:bg-accent ui:boxselected:border-accent",
	"ui:boxinvalid:border-danger-text",
	"ui:boxdisabled:bg-disabled-bg ui:boxdisabled:border-disabled-bg",
];

/** 고대비 모드는 바탕색을 지우므로 시스템 색으로 다시 칠한다. 상태마다 바탕을 정하는 규칙이 있어 상태마다 적는다. */
const FORCED_MARK = [
	"ui:forced-colors:before:bg-[CanvasText] ui:forced-colors:boxselected:before:bg-[CanvasText]",
	"ui:forced-colors:boxdisabled:before:bg-[GrayText]",
];

/** 표시(체크, 점). 켜졌을 때만 보인다. */
const MARK = [
	"ui:before:bg-on-accent ui:boxdisabled:before:bg-disabled-fg ui:before:opacity-0 ui:boxselected:before:opacity-100",
	...FORCED_MARK,
];

const checkboxBoxCva = cva({
	base: [
		...BOX_BASE,
		...MARK,
		"ui:size-(--_ui-box) ui:rounded-(--_ui-radius-box) ui:border-control ui:bg-card ui:before:inset-0",
		"ui:before:[clip-path:polygon(13%_52%,23%_42%,41%_60%,77%_21%,87%_31%,41%_80%)]",
		"ui:boxindeterminate:bg-accent ui:boxindeterminate:border-accent ui:boxindeterminate:before:opacity-100",
		"ui:boxindeterminate:before:[clip-path:inset(43%_20%)]",
	],
});

const radioBoxCva = cva({
	base: [
		...BOX_BASE,
		...MARK,
		"ui:size-(--_ui-box) ui:rounded-full ui:border-control ui:bg-card",
		"ui:before:inset-0 ui:before:m-auto ui:before:size-(--_ui-dot) ui:before:rounded-full",
	],
});

/** 손잡이는 `::before` 다. 꺼진 손잡이도 카드와 3:1 이 되도록 `control` 로 칠한다. */
const switchBoxCva = cva({
	base: [
		...BOX_BASE,
		"ui:h-(--_ui-switch-h) ui:w-(--_ui-switch-w) ui:rounded-full ui:border-control ui:bg-track",
		"ui:before:top-px ui:before:left-px ui:before:size-[calc(var(--_ui-switch-h)_-_4px)] ui:before:rounded-full ui:before:bg-control",
		"ui:before:transition-[translate] ui:before:duration-(--ui-motion-focus) ui:before:ease-out",
		"ui:boxselected:before:translate-x-[calc(var(--_ui-switch-w)_-_var(--_ui-switch-h))] ui:boxselected:before:bg-on-accent",
		"ui:boxdisabled:before:bg-disabled-fg",
		...FORCED_MARK,
	],
});

/**
 * 누르는 줄. 글자까지 눌린다.
 *
 * react-aria 는 진짜 `<input>` 을 인라인 `style` 로만 숨긴다. 서버가 그린 HTML 에서는 엄격한 CSP 가 그것을 막아 입력이 하나 더
 * 보이므로 여기서도 숨긴다.
 *
 * `relative` 는 숨긴 것의 기준이다. 없으면 `body` 가 기준이 되어, 안쪽만 스크롤하는 화면에서 문서의 높이가 따로 늘어난다. 낭독기용 글을
 * 둔 다른 부품도 같다. 잠금: `Tests/HiddenStaysInside`.
 */
const selectionLabelCva = cva({
	base: "ui:[&>span:not(:nth-child(n+2)):has(>input)]:sr-only ui:relative ui:inline-flex ui:min-h-(--ui-h-sm) ui:cursor-pointer ui:items-center ui:gap-2 ui:align-top ui:text-base ui:text-fg ui:isdisabled:text-disabled-fg ui:isdisabled:cursor-default",
});

/** 묶음. 줄마다 누르는 높이가 있어 세로로는 간격을 더하지 않는다. */
const selectionGroupCva = cva({
	base: "ui:flex",

	variants: {
		orientation: { vertical: "ui:flex-col", horizontal: "ui:flex-row ui:flex-wrap ui:gap-x-(--ui-gap)" },
	},

	defaultVariants: { orientation: "vertical" },
});

export { checkboxBoxCva, radioBoxCva, selectionGroupCva, selectionLabelCva, switchBoxCva };
