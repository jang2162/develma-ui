import { cva } from "cva";

import type { COLOR, TEXT_ALIGN } from "../../constant.ts";

/**
 * 타이포 색 축.
 *
 * 무채색 3톤(`default`/`muted`/`strong`)은 on-surface 램프를, semantic 6색은
 * `text-{color}` 를 쓴다. **새 토큰은 하나도 만들지 않는다.**
 *
 * `COLOR` 자체를 넓히지 않고 여기서만 확장하는 이유는 `BUTTON_COLOR = "neutral" | COLOR`
 * 와 같다 — 이 값을 감당할 소비자가 타이포 두 컴포넌트뿐이기 때문이다.
 */
type TEXT_COLOR = "default" | "muted" | "strong" | "inherit" | COLOR;

/** primitive weight 램프(400/500/600/700). 생략하면 역할 토큰이 번들한 weight 가 산다. */
type TEXT_WEIGHT = "regular" | "medium" | "semibold" | "bold";

/** 본문 크기. 기본 단계에서 12, 12, 14, 16px 이다. `xs` 와 `sm` 은 같다. */
type TEXT_SIZE = "xs" | "sm" | "md" | "lg";

/** 제목 크기. 기본 단계에서 28, 28, 20, 20, 16px 이다. 이름은 다섯이지만 값은 셋이다. */
type HEADING_SIZE = "display" | "lg" | "md" | "sm" | "title";

/** 시맨틱 제목 레벨 — 렌더 태그(h1~h6)를 정한다. 시각 크기와 독립이다. */
type HEADING_LEVEL = 1 | 2 | 3 | 4 | 5 | 6;

/** `true` = 1줄 말줄임, 숫자 = 그 줄 수의 line-clamp */
type TRUNCATE = boolean | 2 | 3 | 4 | 5 | 6;

/** `default` 를 뺀 나머지 색은 두 컴포넌트가 그대로 공유한다. */
const SHARED_COLOR_CLASS = {
	muted: "ui:text-muted",
	strong: "ui:text-fg",

	// 클래스를 방출하지 않는다 — 색 표면(Alert·Toast·Badge) 안에서 부모 색을 그대로 받기 위한
	// opt-out 이다. `text-inherit` 을 쓰면 호출자 className 의 색과 twMerge 충돌 그룹에서
	// 경쟁하게 되어 "아무것도 강제하지 않는다"는 의도가 흐려진다.
	inherit: "",

	primary: "ui:text-accent-text",
	danger: "ui:text-danger-text",
	warn: "ui:text-warn-text",
	success: "ui:text-success-text",
	info: "ui:text-info-text",
} as const;

/** `default` 의 실값은 컴포넌트마다 다르다 — "그 역할에 맞는 on-surface 톤"이 그 의미다. */
const TEXT_COLOR_CLASS: Record<TEXT_COLOR, string> = {
	default: "ui:text-fg",
	...SHARED_COLOR_CLASS,
};

const HEADING_COLOR_CLASS: Record<TEXT_COLOR, string> = {
	default: "ui:text-fg",
	...SHARED_COLOR_CLASS,
};

const TEXT_WEIGHT_CLASS: Record<TEXT_WEIGHT, string> = {
	regular: "ui:font-normal",
	medium: "ui:font-medium",
	semibold: "ui:font-semibold",
	bold: "ui:font-bold",
};

const TEXT_ALIGN_CLASS: Record<TEXT_ALIGN, string> = {
	left: "ui:text-left",
	center: "ui:text-center",
	right: "ui:text-right",
	start: "ui:text-start",
	end: "ui:text-end",
	justify: "ui:text-justify",
};

/**
 * 1줄 말줄임에 `block` 을 함께 방출하는 이유: `Text` 의 기본 태그가 `<span>` 인데
 * **비치환 인라인 박스에는 `overflow` 가 적용되지 않는다** — `block` 이 없으면 말줄임이
 * 무증상으로 죽는다. flex/grid 아이템은 어차피 blockify 되므로 부작용이 없다.
 *
 * 줄 수를 유니온으로 제한한 것은 Tailwind 가 빌드타임 스캔이라 `line-clamp-${n}` 을
 * 런타임에 조립할 수 없기 때문이다(조립하면 클래스가 존재하지 않아 조용히 무효가 된다).
 */
const TRUNCATE_CLASS = {
	true: "ui:block ui:truncate",
	false: "",
	2: "ui:line-clamp-2",
	3: "ui:line-clamp-3",
	4: "ui:line-clamp-4",
	5: "ui:line-clamp-5",
	6: "ui:line-clamp-6",
} as const;

/** `SHARED_COLOR_CLASS` 가 담당하는 색 — `Text`/`Heading` 의 `default`(역할별 무채색)만 뺀 나머지. */
type SHARED_TEXT_COLOR = keyof typeof SHARED_COLOR_CLASS;

/**
 * 링크 색 축.
 *
 * 두 가지를 물어 정했다. ① 무채색이 필요한가(예: 푸터의 본문색 링크)
 * ② 무채색이 기본값인가(아니오, 링크의 기본은 primary) → `"neutral" | COLOR`.
 * `Button`·`IconButton` 과 같은 형태이고, `default` 가 아니라 `neutral` 인 이유도 같다
 * — 기본값이 `primary` 라 `color="default"` 가 "기본값을 달라"로 오독된다.
 *
 * 여기에 타이포 계열의 무채색 나머지 톤(`muted`·`strong`)과 상속 opt-out(`inherit`)을
 * `SHARED_COLOR_CLASS` 통째 재사용으로 얹는다(새 매핑 0).
 */
type LINK_COLOR = "neutral" | SHARED_TEXT_COLOR;

/** 밑줄 정책. 기본은 `always` — 본문 안의 링크를 색만으로 구분하면 WCAG 1.4.1 위반이다. */
type LINK_UNDERLINE = "always" | "hover" | "none";

/** 등폭 계열(`Code`·`Kbd`)의 크기 축 — 역할 토큰 2개를 그대로 노출한다. */
type MONO_SIZE = "sm" | "md";

const LINK_COLOR_CLASS: Record<LINK_COLOR, string> = {
	neutral: "ui:text-fg",
	...SHARED_COLOR_CLASS,
};

/**
 * `always` 에 hover 변화가 없는 것은 의도다 — 링크 식별은 정적 밑줄이 이미 하고 있고
 * hover 피드백은 UA 의 `cursor: pointer` 가 한다. 그 이상을 얹으려면 `primary-hover`
 * 같은 새 색 토큰이 필요한데 이 저장소에 없다(새 색 토큰 0).
 */
const LINK_UNDERLINE_CLASS: Record<LINK_UNDERLINE, string> = {
	always: "ui:underline ui:underline-offset-2",
	hover: "ui:no-underline ui:underline-offset-2 ui:hovered:underline",
	none: "ui:no-underline",
};

/** `Code`·`Kbd` 공통 — 역할 토큰 `text-code`(14/400) 와 `text-caption`(12/400). */
const MONO_SIZE_CLASS: Record<MONO_SIZE, string> = {
	sm: "ui:text-sub",
	md: "ui:text-base",
};

/** 키캡은 `K` 처럼 좁은 글자도 정사각에 가깝게 보이도록 최소 폭을 함께 준다. */
const KBD_KEY_SIZE_CLASS: Record<MONO_SIZE, string> = {
	sm: "ui:min-w-5 ui:text-sub",
	md: "ui:min-w-6 ui:text-base",
};

const TEXT_SIZE_CLASS: Record<TEXT_SIZE, string> = {
	xs: "ui:text-sub",
	sm: "ui:text-sub",
	md: "ui:text-base",
	lg: "ui:text-title ui:font-normal",
};

const HEADING_SIZE_CLASS: Record<HEADING_SIZE, string> = {
	display: "ui:text-display",
	lg: "ui:text-display",
	md: "ui:text-heading",
	sm: "ui:text-heading",
	title: "ui:text-title",
};

/**
 * `size` 를 생략했을 때 레벨이 고르는 기본 시각 크기.
 *
 * h4~h6 이 전부 `title` 인 것은 토큰 집합의 한계를 그대로 드러낸 것이다 —
 * 16/600 아래의 제목 토큰이 없고, 없는 값을 만들지 않는다(새 토큰 0).
 */
const HEADING_LEVEL_SIZE: Record<HEADING_LEVEL, HEADING_SIZE> = {
	1: "lg",
	2: "md",
	3: "sm",
	4: "title",
	5: "title",
	6: "title",
};

const textCva = cva({
	variants: {
		size: TEXT_SIZE_CLASS,
		color: TEXT_COLOR_CLASS,
		weight: TEXT_WEIGHT_CLASS,
		align: TEXT_ALIGN_CLASS,
		truncate: TRUNCATE_CLASS,
	},
});

const headingCva = cva({
	variants: {
		size: HEADING_SIZE_CLASS,
		color: HEADING_COLOR_CLASS,
		weight: TEXT_WEIGHT_CLASS,
		align: TEXT_ALIGN_CLASS,
		truncate: TRUNCATE_CLASS,
	},
});

/**
 * 인라인 링크.
 *
 * `size` 를 생략하면 클래스를 방출하지 않아 **둘러싼 본문 크기를 그대로 물려받는다**
 * (`Text` 의 `weight`·`align` 과 같은 "미방출=상속" 관용구). 인라인 링크의 기본 용례다.
 *
 * 포커스 링은 `outline-none` 이 아니라 **`outline-0`** 이다 — `outline-none` 은
 * `--tw-outline-style` 을 `none` 으로 고정해, 뒤에 오는 `focus-visible:outline-2` 가
 * 굵기·색만 주고 스타일은 계속 `none` 으로 resolve 되게 만든다(클래스는 다 붙는데
 * 화면엔 링이 안 보인다).
 */
const linkCva = cva({
	base: "ui:rounded-sm ui:outline-0 ui:focusvisible:focus-ring",
	variants: {
		size: TEXT_SIZE_CLASS,
		color: LINK_COLOR_CLASS,
		underline: LINK_UNDERLINE_CLASS,
		weight: TEXT_WEIGHT_CLASS,
	},
});

/**
 * 인라인 코드 칩.
 *
 * 배경·패딩·라운드는 **고정**이다. 색 축을 배경까지 확장하면 `<Code color="danger">` 가
 * `bg-danger-container` 여야 하는지 같은 질문이 생기는데, 그건 `Badge`·`Chip` 이 이미
 * 담당하는 자리다. 코드 칩은 "중립 표면 위의 글자색 변형" 한 가지 해석만 갖는다.
 *
 * `display` 를 방출하지 않는다 — `<code>` 의 인라인 성질이 곧 이 컴포넌트의 정의다.
 *
 * **`font-mono` 는 preflight 와 중복이지만 일부러 남긴다.** Tailwind v4 preflight 가
 * `code, kbd, samp, pre` 에 이미 등폭 스택을 깔아 주므로 계산값은 이 클래스 없이도 같다
 * (그래서 계산값 가드로는 제거를 잡을 수 없다 — 스토리가 클래스 자체를 함께 단언한다).
 * preflight 를 끈 소비자에게도 등폭을 보장하는 이중 방어다.
 */
const codeCva = cva({
	base: "ui:bg-track ui:rounded-sm ui:px-1.5 ui:py-0.5 ui:font-mono",
	variants: {
		size: MONO_SIZE_CLASS,
		color: TEXT_COLOR_CLASS,
	},
});

/** 여러 줄 코드. `plain` 은 표 칸이나 알림 안에 넣는 작은 글로, 상자 없이 줄을 바꾼다. */
const codeBlockCva = cva({
	base: "ui:block ui:font-mono",
	variants: {
		variant: {
			box: "ui:overflow-x-auto ui:rounded ui:border ui:border-border ui:bg-sunken ui:p-(--ui-gap) ui:text-base ui:text-fg",
			plain: "ui:text-sub ui:whitespace-pre-wrap ui:wrap-anywhere",
		},
	},
	defaultVariants: { variant: "box" },
});

/**
 * 키캡 한 알.
 *
 * `inline-flex` 라서 **부모가 flex/grid 면 `flex` 로 계산된다** — display 를 재는 가드는
 * 반드시 블록 컨테이너 안에서 잰다(`Text` 의 truncate 가 걸린 함정과 같다).
 */
const kbdKeyCva = cva({
	base: "ui:border-border ui:bg-sunken ui:text-fg ui:inline-flex ui:items-center ui:justify-center ui:rounded-sm ui:border ui:px-1.5 ui:align-middle ui:font-mono",
	variants: {
		size: KBD_KEY_SIZE_CLASS,
	},
});

/**
 * 조합(2키 이상)을 감싸는 바깥 `<kbd>`. **키캡 크롬을 주지 않는다** —
 * HTML 표준 마크업(`<kbd><kbd>Ctrl</kbd>+<kbd>N</kbd></kbd>`)에서 바깥 `kbd` 는
 * "이건 하나의 입력이다"라는 묶음일 뿐이고, 크롬을 주면 이중 키캡이 그려진다.
 */
const kbdGroupCva = cva({
	base: "ui:text-fg ui:inline-flex ui:items-center ui:gap-1 ui:font-mono",
	variants: {
		size: MONO_SIZE_CLASS,
	},
});

export { codeBlockCva, codeCva, HEADING_LEVEL_SIZE, headingCva, kbdGroupCva, kbdKeyCva, linkCva, textCva };

export type {
	HEADING_LEVEL,
	HEADING_SIZE,
	LINK_COLOR,
	LINK_UNDERLINE,
	MONO_SIZE,
	TEXT_COLOR,
	TEXT_SIZE,
	TEXT_WEIGHT,
	TRUNCATE,
};
