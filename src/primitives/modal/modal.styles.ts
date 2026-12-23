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
			center: "ui:items-center ui:justify-center ui:p-4",
			start: "ui:items-stretch ui:justify-start",
			end: "ui:items-stretch ui:justify-end",
			top: "ui:items-start ui:justify-center",
			bottom: "ui:items-end ui:justify-center",
		},
	},

	defaultVariants: { placement: "center" },
});

/** Dialog·Drawer 패널의 공통 표면 — 오버레이 공통 코어 + 모달 전용 레이아웃 */
const MODAL_PANEL_BASE = `${OVERLAY_SURFACE_BASE} ui:flex ui:max-h-full ui:flex-col ui:overflow-hidden`;

/** Dialog 패널 — 중앙 배치, max-width 로 크기를 정한다 */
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
		},
	},

	defaultVariants: { size: "md" },
});

/**
 * Drawer 패널 — 가장자리 고정.
 * start/end 는 전체 높이 + width 로, top/bottom 은 전체 너비 + height 로 크기를 정한다.
 */
const drawerPanelCva = cva({
	base: [MODAL_PANEL_BASE],

	variants: {
		placement: {
			start: "ui:data-[entering]:animate-drawer-start-in ui:data-[exiting]:animate-drawer-start-out ui:h-full",
			end: "ui:data-[entering]:animate-drawer-end-in ui:data-[exiting]:animate-drawer-end-out ui:h-full",
			top: "ui:data-[entering]:animate-drawer-top-in ui:data-[exiting]:animate-drawer-top-out ui:w-full",
			bottom: "ui:data-[entering]:animate-drawer-bottom-in ui:data-[exiting]:animate-drawer-bottom-out ui:w-full",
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
const modalHeaderCva = cva({
	base: "ui:flex ui:items-center ui:gap-2 ui:px-(--_ui-dialog-p) ui:pt-(--_ui-dialog-p) ui:pb-1",
});

const MODAL_TITLE = "ui:grow ui:text-title";

const modalBodyCva = cva({
	base: "ui:grow ui:overflow-auto ui:overscroll-contain ui:px-(--_ui-dialog-p) ui:py-1 ui:text-base",
	variants: {
		first: { true: "ui:pt-(--_ui-dialog-p)", false: "" },
		last: { true: "ui:pb-(--_ui-dialog-p)", false: "" },
	},
});

const modalFooterCva = cva({
	base: "ui:flex ui:flex-wrap ui:justify-end ui:gap-2 ui:p-(--_ui-dialog-p) ui:pt-3",
});

export {
	dialogPanelCva,
	drawerPanelCva,
	MODAL_PANEL_BASE,
	MODAL_TITLE,
	modalBodyCva,
	modalFooterCva,
	modalHeaderCva,
	modalOverlayCva,
};
