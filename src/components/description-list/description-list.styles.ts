import { cva } from "cva";

import type { CONTROL_SIZE } from "../../constant.ts";

type DESCRIPTION_LIST_SIZE = CONTROL_SIZE;

type DESCRIPTION_LIST_LAYOUT = "horizontal" | "vertical";

type DescriptionListSizeToken = { row: string; term: string; description: string };

const DESCRIPTION_LIST_SIZE_TOKENS: Record<DESCRIPTION_LIST_SIZE, DescriptionListSizeToken> = {
	sm: { row: "ui:gap-x-(--ui-gap) ui:py-1", term: "ui:text-sub", description: "ui:text-sub" },
	md: { row: "ui:gap-x-(--ui-gap) ui:py-(--_ui-cell-py)", term: "ui:text-base", description: "ui:text-base" },
};

const descriptionListCva = cva({
	base: "ui:text-fg ui:m-0 ui:grid ui:p-0",

	variants: {
		layout: {
			horizontal: "ui:grid-cols-[max-content_1fr]",
			vertical: "ui:grid-cols-1",
		},

		/**
		 * 항목 **사이**에만 선을 긋는다. Tailwind v4 의 `divide-y` 는 `& > :not(:last-child)` 에
		 * **아래쪽** 테두리를 준다(v3 의 border-top 이 아니다 — `List.stories` 가 실측).
		 */
		divider: {
			true: "ui:divide-border ui:divide-y",
			false: "",
		},
	},

	defaultVariants: { layout: "horizontal", divider: false },
});

/**
 * 행 래퍼(`<div>`).
 *
 * `<dl>` 의 콘텐츠 모델은 `<dt>`/`<dd>` 의 직속 배치 또는 **`<div>` 한 겹** 래핑만 허용한다.
 * Fragment(직속)를 택하면 열 정렬은 되지만 행 요소가 없어 구분선·행 단위 `className` 이 불가능해
 * 진다. 그래서 `<div>` + `subgrid` 다 — 둘 다 얻는다.
 */
const descriptionItemCva = cva({
	base: "ui:grid",

	variants: {
		layout: {
			horizontal: "ui:col-span-2 ui:grid-cols-subgrid",
			vertical: "ui:grid-cols-1",
		},
	},

	defaultVariants: { layout: "horizontal" },
});

/**
 * 용어(`<dt>`).
 *
 * 값과의 위계는 굵기가 아니라 **색**으로 만든다 — 역할 토큰이 이미 굵기를 싣고 있어 손으로
 * 얹으면 토큰 밖 결정이 하나 늘어난다(`LIST_SIZE_TOKENS` 와 같은 규율).
 */
const descriptionTermCva = cva({ base: "ui:text-muted" });

/** 설명(`<dd>`). `<dd>` 의 브라우저 기본 들여쓰기(`margin-inline-start: 40px`)를 지운다. */
const descriptionDetailsCva = cva({ base: "ui:text-fg ui:m-0 ui:min-w-0" });

export {
	DESCRIPTION_LIST_SIZE_TOKENS,
	descriptionDetailsCva,
	descriptionItemCva,
	descriptionListCva,
	descriptionTermCva,
};

export type { DESCRIPTION_LIST_LAYOUT, DESCRIPTION_LIST_SIZE, DescriptionListSizeToken };
