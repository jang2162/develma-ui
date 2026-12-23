import { cva } from "cva";

import { LIST_ITEM_BASE } from "../list-item.styles.ts";
import { OVERLAY_SURFACE_BASE } from "../overlay.styles.ts";

/** 메뉴 패널 — 목록형이라 Popover(p-3)보다 조밀하다(Select 패널과 같은 밀도) */
const menuPanelCva = cva({
	base: [OVERLAY_SURFACE_BASE, "ui:min-w-40 ui:p-1"],
});

/**
 * 메뉴 항목.
 * 포커스 배경은 색과 무관하게 중립이다 — 색은 텍스트·아이콘에만 적용한다.
 * (색마다 배경 틴트를 만들면 조합이 불어나고, 기존 Select 항목도 같은 방식이다)
 */
const menuItemCva = cva({
	base: [LIST_ITEM_BASE],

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

/** 섹션 라벨 */
const menuSectionLabelCva = cva({
	base: "ui:text-muted ui:text-sub ui:px-(--ui-px) ui:py-1",
});

/** 항목 사이 구분선 */
const menuSeparatorCva = cva({
	base: "ui:bg-border ui:my-1 ui:h-px",
});

const menuCheckCva = cva({ base: "ui:flex ui:w-(--ui-icon) ui:shrink-0 ui:items-center" });

const menuShortcutCva = cva({
	base: "ui:ms-auto ui:shrink-0 ui:ps-4 ui:text-sub",
	variants: { disabled: { true: "", false: "ui:text-muted" } },
});

export { menuCheckCva, menuItemCva, menuPanelCva, menuSectionLabelCva, menuSeparatorCva, menuShortcutCva };
