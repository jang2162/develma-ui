import { cva } from "cva";

import { SURFACE_BASE } from "../surface.styles.ts";

/** Card 표면 강도 */
type CARD_VARIANT = "outlined" | "filled";

/**
 * 카드 표면.
 *
 * outlined 의 색·테두리는 `SURFACE_BASE`(surface.styles.ts)에서 소비한다 —
 * `EmptyState`(outlined)·`OVERLAY_SURFACE_BASE` 와 같은 코어다.
 *
 * `OVERLAY_SURFACE_BASE` 를 직접 소비하지는 않는다. 그 상수는 이름 그대로 **오버레이**
 * 패널용이고 outline-none 을 포함한다 — 카드는 인라인 표면이고 안에 인터랙티브
 * 요소가 들어오므로 그 값을 물려받으면 안 된다(상수를 variant 로
 * 확장하지 말 것).
 *
 * relative — 지금 카드는 비인터랙티브지만, 나중에 "카드 전체 링크"(stretched
 * link)로 확장할 때 position: relative 조상이 전제다. 미리 깔아 둔다.
 *
 * overflow-hidden — CardMedia 가 둥근 모서리에서 잘리게 한다. 대가로 자식의
 * 포커스 링이 카드 경계에서 잘릴 수 있으므로 슬롯 패딩이 링 두께보다
 * 충분히 커야 한다.
 *
 * 패딩은 여기 두지 않는다 — 슬롯이 갖는다. 그래야 CardMedia 가 가장자리까지 찬다.
 */
const cardCva = cva({
	base: ["ui:relative ui:flex ui:flex-col ui:overflow-hidden ui:rounded-lg"],

	variants: {
		variant: {
			outlined: SURFACE_BASE,
			filled: "ui:bg-sunken ui:text-fg",
		},
	},

	defaultVariants: { variant: "outlined" },
});

/** 카드 전체가 링크일 때. */
const cardLinkCva = cva({
	base: "ui:cursor-pointer ui:hovered:overlay-hover ui:pressed:overlay-press ui:outline-0 ui:focusvisible:focus-ring",
});

/** 슬롯의 안쪽 여백. 앞 슬롯과 이어지면 위쪽을 겹치지 않는다. 사이에 `Divider` 를 넣으면 제 여백이 돌아온다. */
const SLOT = "ui:px-(--_ui-card-px) ui:py-(--_ui-card-py) ui:[[data-card-slot]+&]:pt-0";

/**
 * 헤더 슬롯.
 *
 * 구분선은 두지 않는다. 필요하면 호출자가 <Divider/> 를 넣는다.
 *
 * 헤딩 태그를 강제하지 않는다 — 문서 계층은 호출자만 안다.
 */
const cardHeaderCva = cva({
	base: [SLOT, "ui:flex ui:items-center ui:gap-2 ui:text-title"],
});

/** 본문 슬롯. grow 가 남는 높이를 먹어 푸터를 바닥에 붙인다. */
const cardBodyCva = cva({
	base: [SLOT, "ui:grow ui:text-base"],
});

/** 액션 슬롯. Dialog 푸터와 같은 배치(우측 정렬). */
const cardFooterCva = cva({
	base: [SLOT, "ui:flex ui:justify-end ui:gap-2"],
});

/** 미디어 슬롯. 패딩이 없어 카드 가장자리까지 찬다. 비율은 인라인 style 로 준다. */
const cardMediaCva = cva({
	base: "ui:block ui:w-full ui:object-cover",
});

export { cardBodyCva, cardCva, cardFooterCva, cardHeaderCva, cardLinkCva, cardMediaCva };

export type { CARD_VARIANT };
