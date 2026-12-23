/**
 * 레이아웃 프리미티브가 공유하는 태그 유니온과 간격 램프.
 *
 * 소비자: `Box`·`Grid`·`Container`·`Stack`.
 */

/**
 * 다형 `as` 가 받는 태그 — props 를 `HTMLAttributes<HTMLElement>` **하나로 고정**할 수 있는
 * 것만 담는다.
 *
 * 이 제약이 설계의 핵심이다. `<a href>`·`<img src alt>`·`<button type>`·`<input>` 을 넣는 순간
 * props 가 태그에 의존하게 되어 **제네릭 다형**이 필요해지고, 그러면 이 타입을 쓰는 모든 자리의
 * 추론이 무거워진다. `<a>`/`<button>` 이 필요한 자리는 레이아웃이 아니라 인터랙티브 컴포넌트의
 * 영역이다.
 *
 * **10개 중 `ol` 하나만 요소 고유 속성을 갖는다.** React 타입상 `OlHTMLAttributes` 라
 * `reversed`·`start`·`type` 셋이 있고, 나머지 9개는 순수 `HTMLAttributes` 다. props 를 고정한
 * 대가로 **그 셋은 이 유니온을 통해서는 쓸 수 없다** — `<Grid as="ol" start={3} />` 은
 * `TS2322 "Property 'start' does not exist"` 로 막힌다(실측. `Box`·`Container`·`Stack` 도 같고,
 * 맨 `<ol start={3} reversed type="a">` 는 대조군으로 통과한다). **조용히 버려지는 것이 아니라
 * 컴파일이 멈추므로** 잘못된 코드가 살아남지 않는다. (타입을 우회하면 `{...rest}` 를 타고 DOM 에
 * 그대로 붙어 `ol.start === 3` 이 되지만 — 실측 — 계약이 아니므로 기대면 안 된다.)
 *
 * 그럼에도 `ol` 을 빼지 않은 이유는 세 속성이 **전부 선택적**이고 기본 동작(1부터 오름차순)이
 * 대다수 용례라, 뺄 때 잃는 것(시맨틱 목록 컨테이너)이 더 크기 때문이다. 고유 속성이 **태그의
 * 존재 이유**인 `<a href>`·`<img src>` 와는 처지가 다르다. 번호를 제어해야 하는 목록은 `List`
 * 나 맨 `<ol>` 로 간다 — 시맨틱 목록형은 전용 컴포넌트를 먼저 보라는 `Stack` 의 지침과 같은
 * 방향이다.
 */
const LAYOUT_TAGS = ["div", "section", "article", "aside", "header", "footer", "main", "nav", "ul", "ol"] as const;

type LAYOUT_TAG = (typeof LAYOUT_TAGS)[number];

/*
 * ───────────── `ref` 를 아직 받지 않는다 (이월. 소비자 넷 전부) ─────────────
 *
 * `Box`·`Grid`·`Container`·`Stack` 의 props 에 `ref` 가 **없다.** 넘기면
 * `TS2322 "Property 'ref' does not exist"` 다(실측. `as="ul"` 로 태그를 맞춰도 같다).
 *
 * **왜 이월인가.** 이 유니온과 상충하기 때문이다. `ref` 를 제대로 받으려면 태그별로 요소 타입이
 * 좁혀져야 하는데(`as="ul"` → `HTMLUListElement`), 그러려면 위에서 피한 **제네릭 다형**이
 * 돌아온다. 하나로 뭉뚱그려 `HTMLElement` 로 받으면 호출자가 매번 캐스팅한다. 어느 쪽도 한 줄로
 * 끝나지 않아 선행 설계가 필요하다.
 *
 * **이월해도 안전한 근거는 실패가 조용하지 않다는 것이다.** 컴파일이 멈추므로 "ref 가 안 붙는
 * 컴포넌트"가 몰래 굴러다니지 않는다. 아픈 자리(스크롤 컨테이너·IntersectionObserver·크기 측정)
 * 를 만나면 호출자는 맨 `<div>` 로 내려가고 간격·반경 램프를 잃는다 — 그 비용을 알고 미룬 것이다.
 *
 * **런타임에서는 붙는다. 하지만 계약이 아니다.** React 19 는 `ref` 를 일반 prop 으로 넘기므로,
 * 타입을 우회하면 `{...rest}` 를 타고 실제로 연결된다(실측: `boxRef.current === 그 div` → `true`).
 * 타입이 보증하지 않는 우연이므로 기대지 말 것. 필요하면 위 설계를 먼저 하라.
 */

/** 간격 램프의 이름. `Stack.gap` · `Box.padding` · `Grid.gap` · `Container.gutter` 가 공유한다. */
const SPACING_KEYS = ["none", "xs", "sm", "md", "lg", "xl"] as const;

type SPACING = (typeof SPACING_KEYS)[number];

/*
 * ───────────── 간격 램프 — 세 표가 같은 6단계다 (0·4·8·16·24·32 px) ─────────────
 *
 * **왜 표가 셋인가.** Tailwind v4 는 소스에서 **클래스 문자열 리터럴**을 스캔한다. 램프를 숫자
 * 하나로 두고 `` `p-${step}` `` 처럼 조립하면 스캐너가 못 보고 유틸리티가 **생성되지 않는다**
 * (에러 없이 스타일만 사라진다). 그래서 접두사마다 리터럴 표가 필요하다.
 *
 * **셋이 따로 드리프트할 수 있다는 뜻이므로** 회귀 가드가 세 표를 같은 기대 px 로 대조한다 —
 * `stories/Tests/LayoutTokens` 의 `SpacingRampAgree`.
 *
 * 값 자체는 Tailwind 기본 램프를 그대로 쓴다. 새 CSS 토큰(`--spacing-md` 등)을 만들지 않는 이유는
 * 이렇다. 같은 값을 가리키는 표현이 `p-4` 와
 * `p-md` 둘이 되고, 커스텀 이름은 tailwind-merge 가 모르는 클래스라 `className` 우선 계약을
 * 지키려면 충돌군을 전부 확장해야 한다. 우리가 강제하는 것은 값이 아니라 **선택지가 6단계라는 것**
 * 이고, 그건 prop 유니온이 이미 강제한다.
 */

/** `gap-*` — flex/grid 아이템 간격. */
const GAP_CLASS = {
	none: "ui:gap-0",
	xs: "ui:gap-1",
	sm: "ui:gap-2",
	md: "ui:gap-4",
	lg: "ui:gap-6",
	xl: "ui:gap-8",
} as const satisfies Record<SPACING, string>;

/** `p-*` — 사방 안쪽 여백. */
const PADDING_CLASS = {
	none: "ui:p-0",
	xs: "ui:p-1",
	sm: "ui:p-2",
	md: "ui:p-4",
	lg: "ui:p-6",
	xl: "ui:p-8",
} as const satisfies Record<SPACING, string>;

/** `px-*` — 좌우 안쪽 여백만. `Container` 의 gutter 가 쓴다(세로 여백은 만들지 않는다). */
const PADDING_X_CLASS = {
	none: "ui:px-0",
	xs: "ui:px-1",
	sm: "ui:px-2",
	md: "ui:px-4",
	lg: "ui:px-6",
	xl: "ui:px-8",
} as const satisfies Record<SPACING, string>;

export { GAP_CLASS, LAYOUT_TAGS, PADDING_CLASS, PADDING_X_CLASS, SPACING_KEYS };

export type { LAYOUT_TAG, SPACING };
