import { cva } from "cva";

import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";

/**
 * 배경 스크림 + 패널 배치 컨테이너.
 * placement 가 center 면 Dialog, 나머지는 Drawer 가 쓴다.
 */
const modalOverlayCva = cva({
	base: [
		"ui:fixed ui:inset-0 ui:z-50 ui:flex ui:bg-scrim",
		"ui:data-[entering]:animate-overlay-in ui:data-[exiting]:animate-overlay-out",
	],

	variants: {
		placement: {
			// 위만 비우면 화면이 넉넉할 때도 창이 가운데에서 내려간다. 아래도 같은 만큼 비운다.
			center: "ui:items-center ui:justify-center ui:px-4 ui:py-[max(16px,var(--ui-inset-top))]",
			start: "ui:items-stretch ui:justify-start",
			end: "ui:items-stretch ui:justify-end",
			top: "ui:items-start ui:justify-center",
			bottom: "ui:items-end ui:justify-center",
		},

		/** 창이 화면을 채우는가. `narrow` 는 640px 아래에서만 */
		fill: { always: "ui:p-0", narrow: "ui:max-[640px]:p-0", never: "" },
	},

	defaultVariants: { placement: "center" },
});

/** Dialog·Drawer 패널의 공통 표면 — 오버레이 공통 코어 + 모달 전용 레이아웃 */
const MODAL_PANEL_BASE = `${OVERLAY_SURFACE_BASE} ui:flex ui:max-h-full ui:flex-col ui:overflow-hidden`;

/** Dialog 패널 — 중앙 배치, max-width 로 크기를 정한다 */
/** 화면을 채운 창. 앱이 `className` 으로 정한 폭도 이긴다. */
const FILL_ALWAYS =
	"ui:h-full ui:w-full ui:*:grow ui:max-w-none ui:max-h-none ui:rounded-none ui:border-0 ui:pt-(--ui-inset-top) ui:pb-[env(safe-area-inset-bottom)]";

const FILL_NARROW =
	"ui:max-[640px]:max-w-none ui:max-[640px]:max-h-none ui:max-[640px]:rounded-none ui:max-[640px]:border-0 ui:max-[640px]:pt-(--ui-inset-top) ui:max-[640px]:pb-[env(safe-area-inset-bottom)]";

const dialogPanelCva = cva({
	base: [
		MODAL_PANEL_BASE,
		"ui:w-full ui:rounded-lg",
		"ui:data-[entering]:animate-dialog-in ui:data-[exiting]:animate-dialog-out",
	],

	variants: {
		size: {
			sm: "ui:max-w-sm",
			md: "ui:max-w-md",
			lg: "ui:max-w-lg",
			xl: "ui:max-w-2xl",
			"2xl": "ui:max-w-[896px]",
			// 안을 오가도 창이 커졌다 작아졌다 하지 않게 높이를 내용이 아니라 화면에서 정한다. `*:grow` 는 안의 dialog 를 그 높이로 편다.
			window: "ui:h-full ui:max-h-[860px] ui:max-w-[1200px] ui:*:grow",
		},

		/** 좁은 화면에서 화면을 채우는가. 언제나 채우는 것은 `FILL_ALWAYS` 다 */
		fill: { narrow: FILL_NARROW, never: "" },
	},

	defaultVariants: { size: "md", fill: "never" },
});

/**
 * Drawer 패널 — 가장자리 고정.
 * start/end 는 전체 높이 + width 로, top/bottom 은 전체 너비 + height 로 크기를 정한다.
 *
 * 붙은 쪽은 모서리와 테두리를 없앤다. 둥글면 화면의 끝에 틈이 보인다. 반대쪽은 바깥을 눌러 닫을 자리를 48px 남긴다. 화면의 끝에 닿는
 * 쪽마다 안전 영역을 비운다.
 */
const drawerPanelCva = cva({
	base: [MODAL_PANEL_BASE],

	variants: {
		placement: {
			start: [
				"ui:data-[entering]:animate-drawer-start-in ui:data-[exiting]:animate-drawer-start-out ui:h-full ui:max-w-[calc(100%_-_48px)] ui:rounded-s-none ui:border-s-0",
				"ui:pt-(--ui-inset-top) ui:pb-[env(safe-area-inset-bottom)] ui:pl-[env(safe-area-inset-left)]",
			],
			end: [
				"ui:data-[entering]:animate-drawer-end-in ui:data-[exiting]:animate-drawer-end-out ui:h-full ui:max-w-[calc(100%_-_48px)] ui:rounded-e-none ui:border-e-0",
				"ui:pt-(--ui-inset-top) ui:pr-[env(safe-area-inset-right)] ui:pb-[env(safe-area-inset-bottom)]",
			],
			top: [
				"ui:data-[entering]:animate-drawer-top-in ui:data-[exiting]:animate-drawer-top-out ui:max-h-[calc(100%_-_48px)] ui:w-full ui:rounded-t-none ui:border-t-0",
				"ui:pt-(--ui-inset-top) ui:pr-[env(safe-area-inset-right)] ui:pl-[env(safe-area-inset-left)]",
			],
			bottom: [
				"ui:data-[entering]:animate-drawer-bottom-in ui:data-[exiting]:animate-drawer-bottom-out ui:max-h-[calc(100%_-_48px)] ui:w-full ui:rounded-b-none ui:border-b-0",
				"ui:pr-[env(safe-area-inset-right)] ui:pb-[env(safe-area-inset-bottom)] ui:pl-[env(safe-area-inset-left)]",
			],
		},

		// size 축은 placement 와 조합될 때만 실제 값을 가진다(가로 드로어는 width, 세로는
		// height). 여기서는 compoundVariants 가 참조할 수 있도록 값 축만 선언하고, 실제
		// 클래스는 아래 compoundVariants 에 있다. 빈 문자열이라고 여기 인라인하면 top/bottom
		// 은 width 클래스를, start/end 는 height 클래스를 못 받는다 — 반드시 compoundVariants 를 고쳐라.
		size: {
			sm: "",
			md: "",
			lg: "",
		},
	},

	compoundVariants: [
		// 가로 드로어 — width
		{ placement: ["start", "end"], size: "sm", className: "ui:w-72" },
		{ placement: ["start", "end"], size: "md", className: "ui:w-96" },
		{ placement: ["start", "end"], size: "lg", className: "ui:w-[512px]" },

		// 세로 드로어 — height
		{ placement: ["top", "bottom"], size: "sm", className: "ui:h-48" },
		{ placement: ["top", "bottom"], size: "md", className: "ui:h-72" },
		{ placement: ["top", "bottom"], size: "lg", className: "ui:h-96" },
	],

	defaultVariants: { placement: "end", size: "md" },
});

/**
 * 머리글, 본문, 하단이 여백을 나눠 갖는다. 본문만 스크롤된다.
 *
 * 본문의 끝에서 뒤 화면이 따라 스크롤되지 않게 한다. react-aria 도 iOS 에서 `<style>` 로 넣지만 엄격한 CSP 에서는 막힌다.
 */
/** 폭을 재는 상자는 제 내용의 폭을 바깥에 알리지 않는다. 폭을 내용에 맞춘 창이 찌그러지므로 도구가 있을 때만 잰다. */
const modalHeaderBoxCva = cva({
	base: "ui:shrink-0",
	variants: { measured: { true: "ui:@container/modal-header", false: "" } },
});

const modalHeaderCva = cva({
	base: "ui:flex ui:items-center ui:gap-2 ui:px-(--_ui-dialog-p) ui:@max-[512px]/modal-header:flex-wrap",
	variants: {
		divided: { true: "ui:border-b ui:border-border ui:py-2", false: "ui:pt-(--_ui-dialog-p) ui:pb-1" },
	},
});

/** 도구가 많아도 제목의 자리는 남긴다. */
const MODAL_TITLE = "ui:min-w-32 ui:flex-1 ui:text-title ui:wrap-anywhere";

/** 머리의 도구. 좁으면 줄 하나를 따로 쓴다. 창의 단추는 언제나 제목 줄의 끝에 남는다. */
const MODAL_HEADER_END =
	"ui:flex ui:min-w-0 ui:flex-wrap ui:items-center ui:gap-2 ui:@max-[512px]/modal-header:order-1 ui:@max-[512px]/modal-header:w-full";

const MODAL_HEADER_CONTROLS = "ui:-me-1 ui:flex ui:shrink-0 ui:items-center ui:gap-1";

const MODAL_MAIN_BOX = "ui:@container/modal-main ui:flex ui:min-h-0 ui:grow ui:flex-col";

const MODAL_MAIN = "ui:flex ui:min-h-0 ui:grow ui:@max-[560px]/modal-main:flex-col";

/** 쌓이면 화면 높이의 40% 까지다. 내용을 따르는 창에서는 창 높이의 비율(`max-h-2/5`)이 듣지 않아 본문이 창 밖으로 밀린다. */
const MODAL_NAV =
	"ui:w-56 ui:shrink-0 ui:overflow-auto ui:overscroll-contain ui:border-e ui:border-border ui:p-2 ui:@max-[560px]/modal-main:max-h-[40dvh] ui:@max-[560px]/modal-main:w-full ui:@max-[560px]/modal-main:border-e-0 ui:@max-[560px]/modal-main:border-b";

/** 여백은 겹치는 클래스를 두지 않고 갈래마다 따로 준다. 같은 자리에 둘이 붙으면 뒤에 적힌 CSS 가 이긴다. */
const modalBodyCva = cva({
	base: "ui:min-w-0 ui:grow ui:overflow-auto ui:overscroll-contain ui:text-base",
	variants: {
		flush: { true: "ui:flex ui:flex-col", false: "ui:px-(--_ui-dialog-p)" },
		first: { true: "", false: "" },
		last: { true: "", false: "" },
	},
	compoundVariants: [
		{ flush: false, first: true, className: "ui:pt-(--_ui-dialog-p)" },
		{ flush: false, first: false, className: "ui:pt-1" },
		{ flush: false, last: true, className: "ui:pb-(--_ui-dialog-p)" },
		{ flush: false, last: false, className: "ui:pb-1" },
	],
});

const modalFooterCva = cva({
	base: "ui:flex ui:flex-wrap ui:justify-end ui:gap-2 ui:px-(--_ui-dialog-p)",
	variants: {
		divided: { true: "ui:border-t ui:border-border ui:py-3", false: "ui:pt-3 ui:pb-(--_ui-dialog-p)" },
	},
});

export {
	dialogPanelCva,
	drawerPanelCva,
	FILL_ALWAYS,
	MODAL_HEADER_CONTROLS,
	MODAL_HEADER_END,
	MODAL_MAIN,
	MODAL_MAIN_BOX,
	MODAL_NAV,
	MODAL_PANEL_BASE,
	MODAL_TITLE,
	modalBodyCva,
	modalFooterCva,
	modalHeaderBoxCva,
	modalHeaderCva,
	modalOverlayCva,
};
