import { cva } from "cva";

/**
 * 아바타 원판.
 *
 * overflow-hidden 으로 이미지를 모양에 맞춰 자른다.
 *
 * 글자 크기는 `--ui-text` 가 아니라 **지름에 맞춘 고정값**이다. 지름이 크기 3단계를 따르지 않으므로 글자만 커지면
 * 두 글자 이름이 원 밖으로 나가거나 겹친 이웃에 가린다. 이 값을 키우면 `avatarOverlapCva` 의 겹침도 줄여야 한다.
 */
const avatarCva = cva({
	base: [
		"ui:relative ui:inline-flex ui:shrink-0 ui:items-center ui:justify-center ui:overflow-hidden",
		"ui:bg-track ui:text-fg",
		"ui:leading-none ui:whitespace-nowrap ui:select-none",
	],

	variants: {
		size: {
			xs: "ui:size-6 ui:text-[10px]",
			sm: "ui:size-8 ui:text-[12px]",
			md: "ui:size-10 ui:text-[14px] ui:font-semibold",
			lg: "ui:size-12 ui:text-[16px] ui:font-semibold",
			xl: "ui:size-16 ui:text-[20px] ui:font-semibold",
		},

		shape: {
			circle: "ui:rounded-full",
			rounded: "ui:rounded",
		},
	},

	defaultVariants: { size: "md", shape: "circle" },
});

/** 그룹 컨테이너 — 자식을 가로로 세우고 세로 중앙에 맞춘다. 겹침은 avatarOverlapCva 가 건다. */
const avatarGroupCva = cva({
	base: "ui:inline-flex ui:items-center",
});

/**
 * 겹침 간격.
 * 첫 자식은 밀지 않는다([&>*:not(:first-child)]).
 * 링을 둘러 뒤 아바타와 경계를 만든다 — 카드 바탕색(`ring-card`)을 흉내 낸다.
 *
 * 겹침은 두 글자 이름을 가리지 않는 가장 큰 값이다: 지름/2 − 글자 크기 − 링 2px. xs 는 남는 폭이 없어 겹치지 않는다.
 */
const avatarOverlapCva = cva({
	base: "ui:[&>*]:ring-card ui:[&>*]:ring-2",

	variants: {
		size: {
			xs: "",
			sm: "ui:[&>*:not(:first-child)]:-ms-0.5",
			md: "ui:[&>*:not(:first-child)]:-ms-1",
			lg: "ui:[&>*:not(:first-child)]:-ms-1.5",
			xl: "ui:[&>*:not(:first-child)]:-ms-2.5",
		},
	},

	defaultVariants: { size: "md" },
});

export { avatarCva, avatarGroupCva, avatarOverlapCva };
