import { extendTailwindMerge } from "tailwind-merge";

import { ANIMATE_NAMES, CONTAINER_SCALE, TEXT_ROLES } from "./tw.tokens.ts";

/**
 * 커스텀 테마 토큰을 tailwind-merge의 충돌 그룹에 등록한다.
 *
 * **왜 필요한가 — 모르는 클래스는 병합되지 않는다.** tailwind-merge는 자기가 아는 클래스만
 * 같은 그룹으로 묶어 뒤엣것을 살린다. 커스텀 네임스페이스 토큰은 미지 클래스라 충돌해도 **둘 다
 * 살아남고**, 그러면 승자를 CSS 소스 순서가 정하게 되어 `twMerge(ourClasses, className)` 의
 * "호출자가 우리를 이긴다" 계약이 깨진다.
 *
 * **`theme` 으로 등록하지 `classGroups` 로 하지 않는다.** tailwind-merge 의 `theme` 키는
 * Tailwind 의 `@theme` 네임스페이스와 1:1 로 대응하고, 그 네임스페이스가 만드는 **모든**
 * 유틸리티 계열에 한 번에 반영된다. `classGroups` 로 계열을 하나씩 적으면 계열을 빠뜨린다 —
 * 실제로 `--container-content-*` 가 `classGroups: { "max-w": … }` 로만 등록돼 있어서,
 * 같은 토큰이 만드는 나머지 7계열(`w`·`min-w`·`basis`·`columns`·`inline`·`max-inline`·
 * `min-inline`)이 전부 병합되지 않고 있었다.
 *
 * ## 등록한 네임스페이스
 *
 * - **`text`** (font-size) — 등록하지 않으면 `text-label-lg`(폰트사이즈)를
 *   `text-on-primary`(색)와 같은 `text-*` 그룹으로 오인해, 뒤에 오는 토큰이 색 클래스를
 *   제거한다(예: solid 버튼의 글자색이 사라짐). 역할 토큰을 font-size로 명시하면 색 토큰과
 *   다른 그룹이 되어 둘 다 보존된다.
 * - **`container`** — 등록 전에는 `twMerge("max-w-content-md", "max-w-sm")` 이 **둘 다**
 *   남겼다(실측). `Container` 의 size를 호출자가 `className` 으로 못 이기게 된다.
 * - **`animate`** — 등록 전에는 `twMerge("animate-skeleton", "animate-none")` 이 둘 다
 *   남겼고, 브라우저 실측 결과 CSS 소스 순서가 **우리 편**이라 호출자의 `animate-none` 이
 *   무시됐다(`animationName: skeleton-pulse` 유지). 즉 무증상이 아니라 실제 결함이었다.
 *
 * ## `classGroups` 가 아직 필요한 자리
 *
 * tailwind-merge 3.6 의 `inline-size`·`max-inline-size`·`min-inline-size` 그룹은
 * `theme.container` 를 읽지 않는다(실측). Tailwind v4.3 이 `--container-*` 에 이 논리
 * 프로퍼티 계열을 더한 것을 tailwind-merge 가 아직 따라오지 않은 것이라, 그때까지만 손으로
 * 적는다. **`theme.container` 의 목록과 같은 값을 쓴다** — `CONTAINER_SCALE` 로 묶어 둔 이유다.
 *
 * `@utility` 로 만든 커스텀 유틸리티도 여기다. **`theme` 으로는 등록할 수 없다** — `theme` 키는
 * `@theme` 네임스페이스와 1:1 인데 `@utility` 는 네임스페이스가 없는 **클래스 이름 하나**라
 * 대응할 자리가 없다. 위 원칙("`theme` 으로 등록하지 `classGroups` 로 하지 않는다")의 예외가
 * 아니라 적용 대상이 아닌 것이다.
 *
 * - **`focus-ring`**(`ui.css` 의 `@utility focus-ring` — 링의 굵기·offset·style) — 등록하지
 *   않으면 `twMerge("… outline-0 outline-offset-0 …", "focus-ring")` 이 넷을 **전부** 남긴다
 *   (실측). 그러면 `.focus-ring` 이 core 유틸리티보다 **먼저** 방출되고 `.outline-0` 과 특이도가
 *   (0,1,0) 으로 같아 소스 순서에서 져, 계산된 `outline-width` 가 `0px` 로 남는다 — 클래스는 다
 *   붙었는데 **링이 안 보인다.** 변형이 붙은 자리는 (0,2,0) 이라 무사하지만, `Checkbox`·
 *   `RadioGroup`·`Switch` 는 RAC 렌더프롭의 JS 조건으로 **bare** 로 얹으므로 정통으로 맞는다.
 *   `conflictingClassGroups` 는 한 방향뿐이다 — `focus-ring` 이 **앞의** `outline-w`·
 *   `outline-offset` 을 지운다. 반대 방향(뒤에 오는 `outline-4` 가 `focus-ring` 을 지우는 것)은
 *   등록하지 않는다. 근거는 소비자 형태별로 갈린다.
 *   - **변형이 붙은 7곳** — 호출자가 주는 것은 bare `outline-4` 라 변형 접두사가 달라
 *     `twMerge` 가 애초에 합치지 않는다(합치지 않으니 지울 것도 없다).
 *   - **bare 로 얹는 셋**(`Checkbox`·`RadioGroup`·`Switch`) — 호출자 `className` 이 **링 요소에
 *     닿지 않는다.** 셋 다 `className` 은 바깥 label(`AriaCheckbox`/`AriaRadio`/`AriaSwitch` 루트)
 *     로 가고 링은 안쪽 상자 span 이 그린다. 한 요소에서 만나는 일이 없다.
 *   - 설령 만나도 **호출자가 이긴다** — `.focus-ring` 은 core 보다 먼저 방출되고 특이도가
 *     (0,1,0) 으로 같아 소스 순서에서 진다(실측: `twMerge("focus-ring", "outline-4")` 는 둘 다
 *     남기고 계산된 `outline-width` 가 `4px`). **이 마지막 줄만 잠금이 없다** — `CustomUtilityMerge`
 *     는 병합 **문자열**까지만 보므로, Tailwind 가 `@utility` 방출 위치를 core 뒤로 옮기면
 *     호출자 override 가 조용히 뒤집힌다. 지금 그 경로를 타는 소비자가 없어 이월로 둔다.
 *   새 그룹 id 는 `DefaultClassGroupIds` 밖이라 **타입 파라미터로 알려야** 한다
 *   (`extendTailwindMerge<"focus-ring">`). 안 주면 컴파일되지 않는다.
 *
 * **`extend` 는 추가지 교체가 아니다** — 위 항목 중 하나를 지우면 그쪽 회귀가 되살아난다.
 *
 * 회귀 가드: `stories/Tests/TwMergeContract`(theme-names.css 를 파싱해 **모든** `@theme` 토큰이
 * 만드는 유틸리티를 전수로 잰다 — 새 토큰은 자동으로 대상에 들어온다. `@utility` 는 토큰이
 * 아니라 그 전수에 **안 들어오므로** `CustomUtilityMerge` 가 손으로 적어 잰다) ·
 * `Container.stories` 의 `MaxWidthOverride`(소비자 관점).
 */
export const twMerge = extendTailwindMerge<"focus-ring" | "overlay">({
	// 우리 클래스는 전부 `ui:` 로 시작한다. 앱이 넘긴 접두사 없는 클래스는 병합하지 않고 둔다 —
	// 앱의 레이어가 `ui` 보다 뒤라 CSS 가 앱 편을 든다.
	prefix: "ui",
	extend: {
		theme: {
			// theme-names.css 의 `--text-{role}` 정의에서 생성 — src/tw.tokens.ts
			text: [...TEXT_ROLES],

			// theme-names.css 의 `--container-content-*` 정의에서 생성 — src/tw.tokens.ts
			container: [...CONTAINER_SCALE],

			// ui.css 의 `--animate-*` 정의에서 생성 — src/tw.tokens.ts
			animate: [...ANIMATE_NAMES],
		},

		classGroups: {
			"inline-size": [{ inline: [...CONTAINER_SCALE] }],
			"max-inline-size": [{ "max-inline": [...CONTAINER_SCALE] }],
			"min-inline-size": [{ "min-inline": [...CONTAINER_SCALE] }],

			// ui.css 의 `@utility focus-ring` — 네임스페이스가 없어 `theme` 으로는 못 적는다.
			"focus-ring": ["focus-ring"],

			// 올림과 누름을 겹치는 유틸리티(`src/styles/ui.css`).
			overlay: ["overlay-hover", "overlay-press", "overlay-none"],
		},

		conflictingClassGroups: {
			// `focus-ring` 이 굵기·offset 을 통째로 정하므로 앞의 접지 클래스를 지운다.
			// `outline-style` 은 유틸리티가 스스로 갖는다(그쪽 docblock).
			"focus-ring": ["outline-w", "outline-offset"],
		},
	},
});
