import { cva } from "cva";
import { type AriaAttributes, type HTMLAttributes, type ReactNode, useContext } from "react";

import type { ICON_SIZE } from "../constant.ts";
import { IconSizeContext } from "../contexts.ts";
import { twMerge } from "../tw.ts";

/** 두 유형이 공유하는 축. 유형별 축은 아래 두 타입에 나눠 둔다. */
type IconCommonStyleProps = {
	/** 아이콘 크기. `IconSizeContext` 가 있으면 그것이 이긴다 — 버튼·메뉴가 안쪽 아이콘을 자기 크기에 맞춘다. */
	size?: ICON_SIZE;
};

/** SVG 하나를 감싸는 꼴: `<Icon><MenuSvg /></Icon>`. 크기와 낭독 규칙만 맡는다. */
type IconSvgStyleProps = IconCommonStyleProps & {
	/** `<svg>` 하나. 색은 `currentColor` 로 둔다 */
	children: ReactNode;

	type?: never;

	src?: never;
};

type IconImageStyleProps = IconCommonStyleProps & {
	type: "image";

	/** 이미지 주소 */
	src: string;

	children?: never;
};

/** 두 꼴은 서로의 prop 을 받지 않는다. 잠금: `Icon.stories.tsx` 의 `StylePropCrossBranch`. */
type IconStyleProps = IconSvgStyleProps | IconImageStyleProps;

/** SVG 하나를 감싸는 꼴의 prop */
type IconSvgProps = IconDomProps & IconSvgStyleProps;

type IconProps = IconSvgProps | (IconDomProps & IconImageStyleProps);

const icon = cva({
	base: "ui:shrink-0",

	variants: {
		size: {
			xs: "ui:h-4 ui:min-w-4",
			sm: "ui:h-5 ui:min-w-5",
			md: "ui:h-6 ui:min-w-6",
			lg: "ui:h-8 ui:min-w-8",
			xl: "ui:h-10 ui:min-w-10",
			control: "ui:h-(--ui-icon) ui:min-w-(--ui-icon)",
			"control-sm": "ui:h-(--ui-icon-sm) ui:min-w-(--ui-icon-sm)",
		},

		type: {
			image: "ui:w-auto ui:object-contain ui:object-center",
			svg: "ui:inline-flex ui:align-middle ui:[&>svg]:h-full ui:[&>svg]:w-auto",
		},
	},
});

/**
 * 이름으로 통과시키는 DOM 속성(접두사 계열은 아래 `pickDomAttributes` 참조).
 *
 * `satisfies` 가 **allowlist 오타를 컴파일 에러로 잡는다** — `"titel"` 처럼
 * `HTMLAttributes` 에 없는 키를 적으면 여기서 멈춘다(실측: TS2820). 문자열 비교로만 두면
 * 오타가 "아무것도 통과시키지 않는 조건"이 되어 조용히 아무 일도 안 한다 — 같은 유형의
 * 결함이 `button.styles.ts:98` 의 죽은 Tailwind 클래스였다.
 */
const NAMED_DOM_KEYS = ["title", "role", "id"] as const satisfies readonly (keyof HTMLAttributes<Element>)[];

type NamedDomKey = (typeof NAMED_DOM_KEYS)[number];

/**
 * `pickDomAttributes` 가 통과시키는 것 전부. 반환 타입을 `Record<string, unknown>` 대신
 * 이걸로 두면 **DOM 에 없는 키를 allowlist 에 더하는 순간** 여기서도 컴파일 에러가 난다.
 */
type PickedDomAttributes = AriaAttributes &
	Partial<Pick<HTMLAttributes<Element>, NamedDomKey>> &
	Record<`data-${string}`, unknown>;

/**
 * **`IconProps` 의 DOM 표면 = 런타임이 실제로 처리하는 것.**
 *
 * 예전에는 `HTMLAttributes<object>` 를 교차해 `style`·`tabIndex`·`onClick`·`children` 이
 * **타입은 통과하는데 런타임에서 조용히 버려졌다.** 지금은 `pickDomAttributes` 통과분
 * (`aria-*`·`data-*`·`title`·`role`·`id`)과 `className` 만 받는다.
 *
 * `PickedDomAttributes` 와 **같은 `NAMED_DOM_KEYS` 를 참조**하므로 allowlist 를 넓히면 공개
 * 표면도 자동으로 함께 넓어진다 — 두 곳이 갈라질 수 없다.
 *
 * 축소의 이빨은 `Icon.stories.tsx` 의 `DomAttributeAllowlist` 가 타입(`@ts-expect-error`)·
 * 런타임 두 위치로 잠근다.
 */
type IconDomProps = AriaAttributes &
	Partial<Pick<HTMLAttributes<Element>, NamedDomKey | "className">> &
	Record<`data-${string}`, unknown>;

const isPickedDomKey = (key: string) =>
	key.startsWith("aria-") || key.startsWith("data-") || (NAMED_DOM_KEYS as readonly string[]).includes(key);

/**
 * DOM 으로 흘려보낼 속성만 추린다 — `aria-*` · `data-*` · `title` · `role` · `id`.
 *
 * prop 전체를 spread 하면 `size` 같은 스타일 prop 이 DOM 속성으로 샌다. 접근성·테스트에 필요한
 * 키만 통과시킨다.
 *
 * **`IconProps` 는 이 범위와 `className` 만으로 이루어진다**(`IconDomProps`) — 예전처럼
 * `style`·`tabIndex`·`onClick` 을 타입으로 받아 놓고 버리지 않는다. 그래서 이 함수의 반환 타입
 * (`PickedDomAttributes`)과 공개 표면이 같은 allowlist 를 원천으로 삼는다.
 */
const pickDomAttributes = (prop: object): PickedDomAttributes =>
	Object.fromEntries(Object.entries(prop).filter(([key]) => isPickedDomKey(key))) as PickedDomAttributes;

/**
 * `type="image"` 의 `alt` 규칙 — **`<img>` 에서 `alt` 는 그냥 대체 텍스트가 아니라
 * 네이티브 접근명 소스**라, 무조건 `alt=""` 를 내면 다른 이름 소스를 밀어낸다.
 *
 * chromium `Accessibility.getFullAXTree` 실측:
 *
 * | DOM                        | AX name  | AX description | 판정                            |
 * | -------------------------- | -------- | -------------- | ------------------------------- |
 * | `alt="" title="X"`         | **`""`** | `X`            | **무명 이미지가 트리에 남는다** |
 * | `title="X"` (alt 없음)     | `X`      | –              | 정상                            |
 * | `alt="X" title="X"`        | `X`      | **`X`**        | 이름·설명이 같은 문자열(중복)   |
 * | `alt="" aria-labelledby=…` | 참조값   | –              | 정상(`alt` 는 superseded)       |
 *
 * 그래서:
 *
 * - `aria-label` 이 있으면 그 값을 `alt` 로 낸다 — 접근명은 `aria-label` 이 이기고 `alt` 는
 *   superseded 지만, **이미지 로드 실패 시 화면에 나오는 대체 텍스트**로 계속 쓸모가 있다.
 * - `aria-label` 이 없고 `title` 이 있으면 **`alt` 를 아예 내지 않는다.** 그래야 `title` 이
 *   accname step 2I 로 정상적인 접근명이 된다(2행). `title` 을 `alt` 로 승격하지 않는 이유는
 *   3행이다 — 이름과 설명이 같은 문자열로 두 번 나간다.
 * - 둘 다 없으면 `alt=""`. `aria-labelledby` 만 있는 경우가 여기인데, `alt=""` 여도
 *   presentational 로 떨어지지 않고 참조값이 접근명이 된다(4행). 아무 이름 소스도 없으면
 *   `aria-hidden="true"` 가 함께 붙어 트리에서 사라진다.
 *
 * 잠금: `Icon.stories.tsx` 의 `ImageNameSourceContract`(참조 스와치 포함).
 */
const imageAlt = (label: string | undefined, title: string | undefined) =>
	label ?? (title === undefined ? "" : undefined);

/**
 * `aria-label`·`aria-labelledby`·`title` 중 어느 것도 없으면 **장식 아이콘**으로 보고
 * `aria-hidden="true"` 를 자동 부여한다 — 부모(버튼·메뉴 항목 등)의 접근명에 섞이지 않게 한다. 셋 중 하나라도 주면 `role="img"` 로 접근성 트리에
 * 노출된다(단, 빈 문자열은 "주어지지 않은 것"으로 취급해 장식 처리된다).
 *
 * **아이콘 전용 인터랙티브 요소(버튼 등)는 `Icon` 이 아니라 부모에 이름을 줘야 한다** —
 * `IconButton` 의 `label` prop 을 참고.
 *
 * `title` 을 순수 툴팁 용도로만 쓰려던 것이라면 노출을 원치 않는 것이므로 `Tooltip` 을 쓰거나
 * `aria-hidden` 을 명시하라 — 그러지 않으면 그 문구가 부모 접근명에 합류한다.
 *
 * 탈출구: 호출자가 명시한 `aria-hidden`(`false` 포함)·`role` 은 항상 이 기본값을 덮어쓴다.
 *
 * **접근명 우선순위는 두 유형이 같다** — `aria-labelledby` > `aria-label` > (`type="image"` 만)
 * `alt` > `title`(chromium AX 실측). 다만 `type="image"` 는 `alt` 라는 네이티브 이름 소스를
 * 하나 더 갖고 그것이 `title` 을 밀어낼 수 있어, 언제 `alt` 를 내는지가 계약이다 —
 * 위 `imageAlt` 의 주석 참조.
 */
const Icon = (prop: IconProps) => {
	const size = useContext(IconSizeContext) ?? prop.size ?? "md";

	const domAttributes = pickDomAttributes(prop);

	// 접근명 prop 이 없으면 장식 아이콘이다. aria-label="" 은 접근명을 만들지 못하므로
	// 주어지지 않은 것으로 본다.
	const label = prop["aria-label"] || undefined;
	// title 도 accname 계산의 정당한 폴백 소스(accname step 2I)이므로 "의미 있는 아이콘" 판정에 포함한다.
	// title="" 빈 문자열도 aria-label="" 과 동일하게 "주어지지 않은 것"으로 취급한다.
	const title = prop.title || undefined;
	const isLabelled = Boolean(label) || Boolean(prop["aria-labelledby"]) || Boolean(title);

	// 호출자가 명시한 값이 항상 이긴다(aria-hidden={false} 로 노출을 강제할 수 있다).
	const ariaHidden = prop["aria-hidden"] ?? (isLabelled ? undefined : true);

	if (prop.type === "image") {
		return (
			<img
				{...domAttributes}
				alt={imageAlt(label, title)}
				aria-hidden={ariaHidden}
				src={prop.src}
				className={twMerge(icon({ size, type: "image" }), prop.className)}
			/>
		);
	}

	return (
		<span
			{...domAttributes}
			role={prop.role ?? (isLabelled ? "img" : undefined)}
			aria-hidden={ariaHidden}
			className={twMerge(icon({ size, type: "svg" }), prop.className)}
		>
			{prop.children}
		</span>
	);
};

export { Icon, IconSizeContext };

export type {
	IconCommonStyleProps,
	IconDomProps,
	IconImageStyleProps,
	IconProps,
	IconStyleProps,
	IconSvgProps,
	IconSvgStyleProps,
	NamedDomKey,
};
