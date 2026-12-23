import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

/**
 * 목차 컨테이너(`<nav>`). 크롬이므로 색 축이 없다 — `Breadcrumb`·`Steps` 와 같은 결이다.
 * (색 prop 흐름도는 "색 prop 이 **필요할 때** 어떤 형태를 쓰나"를 정하는 규칙이고,
 * 내비게이션 크롬은 그 앞 질문에서 걸러진다. 강조는 활성 항목 하나뿐이라 `primary` 고정.)
 */
const anchorNavCva = cva({ base: "ui:text-base" });

/** 항목 목록(`<ol>`). 마커·패딩 리셋의 근거는 `LIST_RESET` 주석에 있다. */
const anchorListCva = cva({ base: ["ui:flex ui:flex-col", LIST_RESET] });

/**
 * 목차 링크.
 *
 * **포커스 링은 `outline-0` + `focus-visible:outline-2`** — `outline-none` 이 아니다.
 * `outline-none` 은 `--tw-outline-style` 을 `none` 으로 고정해 뒤에 오는 `outline-2` 가
 * 굵기만 주고 스타일은 계속 `none` 으로 resolve 된다(`.ruler/30-package.md` "스타일 관례").
 *
 * **RAC 의 `data-focus-visible` 이 아니라 CSS `:focus-visible` 을 쓴다** — 이 링크는 순수
 * `<a href>` 라 RAC 이 상태 속성을 방출하지 않는다. `data-focus-visible:` 을 그대로 베끼면
 * 클래스는 붙는데 선택자가 영영 매치되지 않아 링이 안 보인다.
 *
 * 활성 표시는 **색 + 굵기 + 왼쪽 레일** 셋을 함께 쓴다. 색 하나로만 구분하면 WCAG 1.4.1
 * (색에만 의존하지 않기) 위반이다.
 */
const anchorLinkCva = cva({
	base: [
		"ui:block ui:border-s-2 ui:px-(--ui-px) ui:py-1 ui:text-base",
		"ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:focusvisible:outline-2",
	],
	variants: {
		// 밑줄형 탭과 같다: 바탕 없이 강조색 글자와 선으로 나타낸다.
		active: {
			true: "ui:border-accent-text ui:font-semibold ui:text-accent-text ui:forced-colors:border-[Highlight]",
			false: "ui:border-border ui:text-muted ui:hovered:text-fg",
		},
	},
	defaultVariants: { active: false },
});

/**
 * 스크롤 대상(섹션 제목 등)에 붙이는 클래스.
 *
 * `#id` 프래그먼트 이동이 `--anchor-scroll-offset` 만큼 아래에 착지하게 한다. **같은 커스텀
 * 프로퍼티를 `useScrollSpy` 도 읽는다** — 활성 판정선과 착지선이 어긋나지 않게 하는 것이
 * 이 상수의 존재 이유다. 값의 근거와 기본 0 인 이유는 `ui.css` 의 Anchor 블록에 있다.
 */
const ANCHOR_SCROLL_TARGET = "ui:scroll-mt-[var(--ui-anchor-scroll-offset)]";

/**
 * 스크롤 루트에 붙이는 클래스 — 부드러운 스크롤 + reduced-motion 해제.
 *
 * **`motion-reduce:` 변형이 base 를 이긴다** — 여기서는 base 가 `.scroll-smooth`(0,1,0)라
 * 같은 특이도의 변형이 소스 순서로 이긴다. (오버레이 애니메이션에서 `motion-reduce:` 가
 * 졌던 것은 base 가 `data-[entering]:`(0,2,0) 이었기 때문이다 — 전제가 다르다.)
 *
 * **크로미움은 이 클래스가 없어도 reduced-motion 에서 부드러운 스크롤을 접는다**(실측:
 * 2 rAF 후 381/400 vs 평상시 1/400). 그럼에도 명시하는 이유는 그것이 UA 재량이고, 이
 * 패키지가 범용 라이브러리라 UA 동작에 계약을 맡길 수 없기 때문이다. 계산값을 뒤집는 것은
 * 우리 클래스이므로 가드(`ReducedMotionScrollBehavior`)가 지운 순간 FAIL 한다.
 */
const ANCHOR_SCROLL_ROOT = "ui:scroll-smooth ui:motion-reduce:scroll-auto";

export { ANCHOR_SCROLL_ROOT, ANCHOR_SCROLL_TARGET, anchorLinkCva, anchorListCva, anchorNavCva };
