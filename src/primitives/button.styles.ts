import { cva } from "cva";

/** 단추 계열의 색. 채운 빨강은 `ConfirmDialog` 안에서만 나온다. */
type BUTTON_COLOR = "primary" | "neutral" | "danger";

/**
 * 단추의 크기. `inset` 둘은 입력창과 머리글 안에 들어가는 작은 아이콘 단추로, 공개 값이 아니다.
 *
 * `inset` 은 감싸는 것의 높이에서 위아래 4px 를 뺀 값이라 크기 3단계를 그대로 따라간다.
 */
type BUTTON_CORE_SIZE = "sm" | "md" | "inset" | "inset-sm";

/** 올림과 누름은 바탕을 갈지 않고 위에 겹친다. */
const OVERLAY = "ui:hovered:overlay-hover ui:pressed:overlay-press";

/**
 * 다른 것 안에 든 작은 아이콘 단추가 손가락에는 사방 4px 더 넓게 받는다. 보이는 크기는 그대로다. 테두리 1px 안에서 재므로 5px 이다.
 *
 * 위아래로 맞붙은 단추(숫자 입력의 올림과 내림)에는 쓰지 않는다. 겹치면 엉뚱한 것이 눌린다.
 */
const TOUCH_REACH =
	"ui:pointer-coarse:overflow-visible ui:pointer-coarse:before:absolute ui:pointer-coarse:before:-inset-[5px] ui:pointer-coarse:before:content-['']";

const buttonCva = cva({
	base: [
		"ui:relative ui:inline-flex ui:max-w-full ui:shrink-0 ui:cursor-pointer ui:items-center ui:justify-center ui:gap-1.5",
		"ui:overflow-hidden ui:border ui:border-transparent ui:font-semibold ui:whitespace-nowrap ui:select-none",
		"ui:transition-focus ui:focusvisible:focus-ring ui:outline-0 ui:outline-offset-0 ui:outline-transparent",
		"ui:isdisabled:cursor-default",
	],

	variants: {
		shape: {
			rounded: "ui:rounded",
			pill: "ui:rounded-full",
			"sharp-corner": "ui:rounded-none",
		},

		color: { primary: "", neutral: "", danger: "" },

		buttonStyle: { solid: "", outline: "ui:bg-card", plain: "" },

		/**
		 * 진행 중인가. 눌리지 않지만 막힌 회색이 아니라 제 색이다. 회색이면 방금 무엇을 눌렀는지 안 남는다. 누를 수 있는 것으로 보이지 않게
		 * 올림과 누름은 없다.
		 */
		busy: { true: "", false: "ui:isdisabled:text-disabled-fg" },

		size: {
			sm: "ui:h-(--ui-h-sm) ui:px-(--ui-px-sm) ui:text-sub",
			md: "ui:h-(--ui-h) ui:px-(--ui-px-button) ui:text-base",
			inset: "ui:h-[calc(var(--ui-h)_-_8px)] ui:text-sub",
			"inset-sm": "ui:h-[calc(var(--ui-h-sm)_-_8px)] ui:text-sub",
		},

		/** normal: 크기의 좌우 여백 / square: 정사각 / compact: 좁은 여백 */
		sizing: { normal: "", square: "ui:px-0", compact: "ui:px-2" },
	},

	compoundVariants: [
		{ busy: false, buttonStyle: ["outline", "plain"], className: OVERLAY },
		{
			busy: false,
			buttonStyle: ["solid", "outline"],
			className: "ui:isdisabled:border-disabled-bg ui:isdisabled:bg-disabled-bg",
		},

		{ sizing: "square", size: "sm", className: "ui:w-(--ui-h-sm)" },
		{ sizing: "square", size: "md", className: "ui:w-(--ui-h)" },
		{ sizing: "square", size: "inset", className: "ui:w-[calc(var(--ui-h)_-_8px)]" },
		{ sizing: "square", size: "inset-sm", className: "ui:w-[calc(var(--ui-h-sm)_-_8px)]" },

		{
			color: "primary",
			buttonStyle: "solid",
			className: "ui:bg-accent ui:border-accent ui:text-on-accent",
		},
		{
			busy: false,
			color: "primary",
			buttonStyle: "solid",
			className: [
				"ui:hovered:bg-accent-hover ui:hovered:border-accent-hover",
				"ui:pressed:bg-accent-press ui:pressed:border-accent-press",
			],
		},
		// 타입이 막지만 자바스크립트 앱이 넘기면 강조색으로 보이지 않게 회색 테두리로 떨어진다.
		{ color: ["neutral", "danger"], buttonStyle: "solid", className: "ui:bg-card" },
		{ busy: false, color: ["neutral", "danger"], buttonStyle: "solid", className: OVERLAY },
		{ color: "neutral", buttonStyle: ["solid", "outline"], className: "ui:border-control" },
		{ color: "primary", buttonStyle: "outline", className: "ui:border-control" },
		{ color: "danger", buttonStyle: ["solid", "outline"], className: "ui:border-danger-text" },

		{ color: "primary", buttonStyle: ["outline", "plain"], className: "ui:text-accent-text" },
		{ color: "neutral", className: "ui:text-fg" },
		{ color: "danger", className: "ui:text-danger-text" },
	],

	defaultVariants: {
		shape: "rounded",
		color: "neutral",
		buttonStyle: "outline",
		size: "md",
		sizing: "normal",
		busy: false,
	},
});

/**
 * 되돌릴 수 없는 일의 마지막 단추. 채운 빨강은 여기뿐이다.
 *
 * `ConfirmDialog` 안에서만 쓴다.
 */
const DANGER_CONFIRM =
	"ui:border-danger-fill ui:bg-danger-fill ui:text-on-danger-fill ui:hovered:border-danger-fill-hover ui:hovered:bg-danger-fill-hover ui:hovered:overlay-none ui:pressed:border-danger-fill-press ui:pressed:bg-danger-fill-press ui:pressed:overlay-none";

/** `buttonStyle` 을 안 줬을 때. 주요 단추만 채우고 나머지는 테두리다. */
const defaultButtonStyle = (color: BUTTON_COLOR): "solid" | "outline" => (color === "primary" ? "solid" : "outline");

export { buttonCva, TOUCH_REACH, DANGER_CONFIRM, defaultButtonStyle };

export type { BUTTON_COLOR, BUTTON_CORE_SIZE };
