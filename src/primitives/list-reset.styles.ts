/**
 * 목록 컨테이너(`<ul>`/`<ol>`)의 기본 마커·여백·패딩 리셋.
 *
 * 소비자 8 — `List`(`listCva`) · `Sidebar`(`sidebarListCva`) · `Timeline`(`timelineCva`) ·
 * `Breadcrumb`(`breadcrumbListCva`) · `Pagination`(`paginationListCva`) · `Steps`(`stepsListCva`) ·
 * `FileUpload`(파일 타일 목록, 인라인) · `Anchor`(`anchorListCva`).
 *
 * **"8" 은 이 상수를 쓰는 소비자 수다.** `<dl>` 을 내는 `DescriptionList` 는 성질이 달라 빠져
 * 있다(아래 "소비자가 아닌 것"). 이 패키지가 내는 목록의 전수로 읽지 말 것 — 새 목록을 만들면
 * 여기에 더해야 한다.
 *
 * ## 왜 명시하는가 — Tailwind preflight 가 이미 하는데도
 *
 * preflight 는 `ol, ul, menu { list-style: none }` 과 `* { margin: 0; padding: 0 }` 을 깔아 준다.
 * 그래서 **이 저장소 안에서는 세 유틸리티를 지워도 계산값이 변하지 않는다.** 그럼에도 명시하는
 * 이유는 이 패키지가 **범용 라이브러리**이기 때문이다 — 소비처가 `@layer base { ul { list-style:
 * disc; padding-inline-start: 40px; margin-block: 1em } }` 같은 규칙(요소 선택자, 특이도 (0,0,1))을
 * 두면 preflight 가 아니라 그 규칙이 남고(같은 레이어·같은 특이도·나중 선언), 유틸리티 (0,1,0)
 * 만이 그것을 이긴다.
 *
 * 바꿔 말하면 **"지워도 아무 일도 안 일어나는 것처럼 보이는 코드"** 다. 그래서 근거를 여기 한
 * 곳에 모은다 — 추출 당시 여섯 중 셋에만 설명이 있었고 나머지 셋(`Breadcrumb`·`Pagination`·
 * `Steps`)에는 없어서, 정리하다 지우기 딱 좋은 상태였다.
 *
 * ## 방어 범위 — **레이어 안의 전역 규칙까지다**
 *
 * Tailwind v4 는 유틸리티를 `@layer utilities` 에 넣고, CSS 캐스케이드에서 **레이어 없는 author
 * 스타일은 모든 레이어를 이긴다**(특이도와 무관). 그래서 소비처가 **레이어 없이**
 * `ul { list-style: disc }` 를 선언하면 `list-none` 은 **지지 않는 게 아니라 아예 진다** —
 * 이 라이브러리의 모든 유틸리티 클래스가 같은 처지다.
 *
 * 첫 가드 시도가 레이어 없는 규칙을 주입했다가 **하드코딩 참조 스와치(`class="list-none p-0"`)
 * 조차 `disc` 로 읽혀** 이 사실이 드러났다. 가드는 `@layer base` 안의 규칙으로 고쳤다 —
 * 그것이 이 리셋이 실제로 이길 수 있는 조건이고, 흔한 소비처 형태(prose 플러그인·레이어에 담은
 * normalize·앱의 `@layer base` 리셋)이기도 하다.
 *
 * ## `m-0` 을 넣는다
 *
 * 옛 결론은 "여섯 중 어디에도 없으니 얹으면 무손실 추출이 아니라 **동작 변경**"이었다. 그 문장은
 * **추출 리팩터링에 대해서는** 맞았지만, 추출이 끝난 지금의 질문은 다르다 — *이 리셋이
 * `margin-block` 을 방어해야 하는가.* 답은 그렇다. 근거 셋을 전부 실측했다.
 *
 * **① 방어 구멍이 실재한다.** 가드가 재현하는 조건(`@layer base` 안의 전역 목록 규칙)에
 * `margin-block: 1em` 을 더해 재 봤다:
 *
 * ```
 * 리셋 없는 참조 <ul>              mbs=16px mbe=16px
 * list-none p-0 참조               mbs=16px mbe=16px   ← 방어 못 한다
 * list-none p-0 m-0 참조           mbs=0px  mbe=0px    ← 방어한다
 * 소비자 7 (당시 list-none p-0)    전부 16px   ← 이 측정 시점의 소비자 수다(Anchor 는 뒤에 합류)
 *                                  (Breadcrumb 만 14px — 1em 이 그 목록의 text-body-sm 기준이라)
 * ```
 *
 * `list-style` 과 `padding-inline-start` 를 막으면서 셋 중 **가장 눈에 띄는** 세로 여백만 열어
 * 두는 것은 일관되지 않는다. UA·prose 플러그인·normalize 가 전부 이 셋을 함께 준다.
 *
 * **② 이 저장소 안에서는 무손실이다.** 전역 규칙이 없을 때 소비자의 목록은 이미 전부
 * `margin-block: 0px` 이다(preflight `* { margin: 0 }` 이 먼저 하고 있다). `m-0` 은 이미 그 값인
 * 것을 명시할 뿐이라 이 저장소의 렌더는 바뀌지 않는다.
 *
 * **③ 호출자를 막지 않는다.** `m-0` 뒤에 오는 호출자 margin 이 이긴다(실측):
 * `list-none p-0 m-0 mt-4` → `mbs=16px` · `list-none p-0 m-0 m-8` → `32px` ·
 * `<List className="mt-4">` → `mbs=16px`.
 *
 * ## 여기 넣지 않는 것
 *
 * - **레이아웃(`flex`·`flex-col`·`gap-*`)** — 여덟이 `flex` 를 공유하지만 방향·wrap·간격이 전부
 *   달라서 리셋이 아니라 각자의 선택이다(`SURFACE_BASE` 가 둥글기·패딩을 뺀 것과 같은 기준).
 *
 * ## 가드
 *
 * 계산값만 재는 가드는 preflight 때문에 **정의상 통과**한다("브라우저·프레임워크
 * 기본값이 가드를 장식으로 만든다" — 리스트 기본 마커가 그 예로 이미 적혀 있다).
 * `stories/Tests/ListReset` 은 소비처의 전역 규칙을 스토리 안에서 재현하고, **리셋 없는 참조
 * `<ul>`** 이 `disc`/`40px`/`16px` 로 읽히는지 먼저 확인한 뒤 여덟 소비자를 절대값으로 단언한다.
 *
 * ## 소비자가 아닌 것 — `DescriptionList` (성질이 다르다)
 *
 * `<dl>` 은 마커가 없어 `list-none` 이 무의미하다. `m-0` 이 이 상수에 들어오면서 공통분은
 * `p-0` 하나에서 `m-0 p-0` 둘로 두꺼워졌지만, 그래도 합치지 않는다 — `<dl>` 에 `list-none` 을
 * 붙이는 것은 지울 마커가 없는 **죽은 클래스**이고, 그것을 감추려고 상수를 공유하면 "이 상수를
 * 쓰는 것 = 마커가 있는 목록"이라는 읽기가 깨진다.
 */
const LIST_RESET = "ui:list-none ui:m-0 ui:p-0";

export { LIST_RESET };
