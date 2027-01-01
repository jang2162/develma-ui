import { cva } from "cva";

/**
 * 팔레트(RAC `ColorSwatchPicker`, role="listbox"). 포커스 링은 항목이 그린다. 모두 막혀 있으면 상자가 포커스를 받으므로 그때는
 * 상자가 그린다.
 */
const paletteCva = cva({
	// 항목마다 고른 테두리의 자리 4px 이 있다. 그만큼 당겨 색 칸이 위의 미리보기와 나란히 선다.
	base: "ui:-ms-1 ui:flex ui:flex-wrap ui:gap-2 ui:rounded ui:outline-0 ui:focusvisible:focus-ring",

	variants: {
		// `stack` 은 `items-start` 를 함께 준다 — 없으면 flex 기본값 `stretch` 가 항목을 팔레트
		// 폭으로 늘려 선택 테두리가 가로줄 전체를 감싼다(`StackItemsKeepSwatchWidth` 가 잠근다).
		layout: { grid: "ui:flex-row", stack: "ui:flex-col ui:items-start" },
	},
});

/**
 * 스와치 항목(RAC `ColorSwatchPickerItem`, role="option").
 *
 * 선택 표시가 **테두리 링**인 이유: 스와치 색면은 호출자가 주는 임의 색이라 선택을 배경색으로
 * 그릴 수 없다(대비를 보장할 수 없다). 링을 끄는 것은 `outline-none` 이 아니라 `outline-0` 이어야
 * 한다 — Tailwind v4 의 `outline-none` 은 `--tw-outline-style` 을 `none` 으로 고정해
 * `data-[focus-visible]:focus-ring` 이 굵기·offset 만 주고 링이 화면에 안 보인다.
 *
 * **이월** — 쉼 상태 `outline-offset-1` 은 이 가족에서 혼자 `1` 이다(나머지는 `outline-offset-0`).
 * 지금 지우지 않은 것은 계산값이 `1px → 0px` 로 바뀌어 `focus-ring` 이관의 무손실 성질이 깨지기
 * 때문이다. 화면은 안 바뀐다 — 쉼 폭이 `0px` 이고 이 요소엔 `transition-focus` 가 없어 offset 이
 * 보간되지도 않는다(실측). 별도 커밋에서 `outline-offset-0` 으로 통일할 것.
 */
const swatchItemCva = cva({
	base: [
		"ui:relative ui:flex ui:cursor-pointer ui:items-center ui:justify-center ui:border-2 ui:border-transparent ui:p-0.5",
		"ui:focusvisible:focus-ring ui:outline-0 ui:outline-offset-1",
		"ui:isselected:border-accent-text ui:forced-colors:isselected:border-[Highlight]",
		"ui:isdisabled:cursor-default ui:isdisabled:opacity-40",
	],

	variants: {
		shape: { rounded: "ui:rounded", pill: "ui:rounded-full", "sharp-corner": "" },
	},
});

/** 스와치의 크기와 모서리. 미리보기를 감싸는 상자도 쓴다. 색면의 색은 RAC 이 인라인 `background-color` 로 넣는다. */
const swatchCva = cva({
	base: "ui:block",

	variants: {
		size: { sm: "ui:size-(--_ui-swatch-sm)", md: "ui:size-(--_ui-swatch)" },
		shape: { rounded: "ui:rounded-sm", pill: "ui:rounded-full", "sharp-corner": "" },
	},
});

/** 앱이 주는 색은 무엇이든 될 수 있어 바탕과 같을 수도 있다. 테두리가 칸을 보인다. */
const SWATCH_BORDER = "ui:border ui:border-control";

/** 안의 색 입력은 투명하다. 포커스는 미리보기가 그린다. */
const PREVIEW_RING = "ui:outline-0 ui:has-[input:focus-visible]:focus-ring";

export { paletteCva, PREVIEW_RING, SWATCH_BORDER, swatchCva, swatchItemCva };
