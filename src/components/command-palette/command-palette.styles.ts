import { cva } from "cva";

import { LIST_ITEM_BASE } from "../../primitives/list-item.styles.ts";
import { MODAL_PANEL_BASE, modalOverlayCva } from "../../primitives/modal/modal.styles.ts";

/**
 * 커맨드 팔레트 오버레이(스크림).
 * 모달 스크림·상단정렬(`items-start`)·오버레이 애니메이션을 `modalOverlayCva` 에서 재사용하고,
 * 팔레트 특유의 상단 오프셋(`pt-[12vh]`)과 좌우 여백만 덧붙인다. Dialog 는 중앙 정렬이라
 * 이 컴포넌트는 top placement + 오프셋으로 "상단 정렬 넓게"를 만든다.
 */
const commandPaletteOverlayCva = cva({
	base: [modalOverlayCva({ placement: "top" }), "ui:px-4 ui:pt-[max(12vh,calc(var(--ui-inset-top)_+_8px))]"],
});

/**
 * 팔레트 패널.
 * 모달 패널 공통 표면(`MODAL_PANEL_BASE` = 오버레이 표면 + flex-col + overflow-hidden + shadow)을
 * 재사용하고, 넓은 max-width 와 Dialog 진입/이탈 애니메이션을 덧붙인다.
 */
const commandPalettePanelCva = cva({
	base: [
		MODAL_PANEL_BASE,
		"ui:w-full ui:max-w-2xl ui:rounded-lg",
		"ui:data-[entering]:animate-dialog-in ui:data-[exiting]:animate-dialog-out",
	],
});

/** 검색 입력 행 — 아이콘 + 입력. 목록과의 경계를 하단 보더로 나눈다. */
const commandPaletteInputRowCva = cva({
	base: "ui:border-border ui:flex ui:items-center ui:gap-2 ui:border-b ui:px-(--ui-px)",
});

/** 명령 목록(Menu) 컨테이너 — 조밀한 패딩 + 스크롤. 링을 쓰지 않는 컨테이너라 outline-none 유지. */
const commandPaletteListCva = cva({
	base: "ui:min-h-0 ui:max-h-80 ui:overflow-auto ui:overscroll-contain ui:p-1 ui:outline-none",
});

/**
 * 명령 항목 — `LIST_ITEM_BASE` 의 4번째 소비자(2번째 실행형, Menu 결).
 * 공유 base 를 재사용하고 `justify-between` 으로 우측에 단축키 슬롯을 밀어낸다.
 * 색은 텍스트·아이콘에만(포커스 배경은 base 가 색과 무관하게 중립으로 처리) — Menu 항목과 동일 정책.
 */
const commandItemCva = cva({
	base: [LIST_ITEM_BASE, "ui:justify-between"],

	variants: {
		color: {
			default: "ui:text-fg",
			primary: "ui:text-accent-text",
			danger: "ui:text-danger-text",
			warn: "ui:text-warn-text",
			success: "ui:text-success-text",
			info: "ui:text-info-text",
		},
	},

	defaultVariants: { color: "default" },
});

export {
	commandItemCva,
	commandPaletteInputRowCva,
	commandPaletteListCva,
	commandPaletteOverlayCva,
	commandPalettePanelCva,
};
