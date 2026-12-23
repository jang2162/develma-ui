/**
 * 사이드바 최상위 그룹 — 이 배열이 유일한 출처다.
 *
 * **왜 `.storybook/` 이 아니라 여기 있나.** `.storybook/` 은
 * `package.json` 의 `files` 에 없어 tarball 에 실리지 않는다. 소비처 런처
 * (`develma-ui-storybook`)가 생성하는 main·preview 는 사이드바 순서를 **배열 리터럴로**
 * 자기 소스에 들고 있어야 하고(Storybook 10 의 preview 정적 파싱 제약), 그 값을 이 파일에서 뽑아 쓴다 —
 * 그러려면 이 파일이 배포물 안에 있어야 한다. `src/stories/` 에 두면 `files: ["src"]`
 * 로 실리면서도 `vite.config.ts` 의 빌드 엔트리(`src/stories/**` 제외) 밖이라 `dist` 에
 * 안 들어가고, 배포 CSS 진입점이 `dist/styles.css` 라 그 `@source "./"` 가 여기 닿지 않는다.
 * (**`@source not "./stories"` 가 막아 준다고 읽지 말 것** — 그 제외는 이 저장소의
 * 스토리북/vitest 파이프라인에서는 상대 경로가 어긋나 아무것도 제외하지 않는다.
 * 실측.)
 *
 * 뽑아내는 쪽은 `scripts/cli/story-groups.mjs` 의 `extractStoryGroups()` 이고,
 * 그 파서가 이 파일과 어긋나지 않는지는 `Tests/StoryGroupsExtraction` 이 잠근다.
 * **이 파일의 배열 리터럴 표기를 바꾸면 그 가드가 먼저 깨진다.**
 *
 * 저장소의 사이드바 순서는 `.storybook/main.ts` 의 `storySorts` 가 이 배열을 **값으로**
 * import 해 정한다. Storybook 11 은 preview 의 `storySort` 를 읽지 않고, main 은 정적
 * 파싱이 아니라 평가되므로 리터럴 사본이 필요 없다(그 전에는 `preview.tsx` 가
 * 리터럴을 `satisfies typeof STORY_GROUPS` 로 묶어 들고 있었다). 가드 `Tests/StoryTitleShape`
 * 도 이 배열을 **값으로** import 해 멤버십을 직접 검사한다.
 *
 * 배열의 **순서가 곧 사이드바 정렬**이다. 하위 그룹은 지정하지 않는 한 알파벳순이다.
 *
 * **`as const` 를 떼지 말 것 — 하중을 받고 있다.** 떼면 `typeof STORY_GROUPS` 가 `string[]`
 * 로 넓어져 아래 `DOC_GROUP`·`GUARD_GROUP` 의 타입이 `string` 이 되어 오타를 못 잡는다.
 * 런처의 텍스트 파서(`extractStoryGroups`)도 `as const` 표기를 찾는다. 가드는 이것을 **못 잡는다** — 멤버십을 런타임 값으로만 보기 때문에
 * `as const` 유무와 무관하게 통과한다.
 */
export const STORY_GROUPS = ["Foundations", "Primitives", "Components", "Templates", "Examples", "Tests"] as const;

/**
 * mdx 문서만 담는 그룹. 이 그룹만 `<Topic>/<DocName>` 3단이고,
 * 나머지 그룹은 `<Name>` 2단 스토리만 담는다.
 *
 * `STORY_GROUPS` 의 원소로 타입을 묶어 둔다 — 배열에서 그룹 이름이 바뀌면 여기도
 * typecheck 로 걸린다(무링크였다면 이 상수만 조용히 어긋났을 것이다).
 */
export const DOC_GROUP: (typeof STORY_GROUPS)[number] = "Foundations";

/**
 * 회귀 가드 스토리만 담는 그룹. **저장소 안에서만 보이고 소비처 카탈로그에서는 빠진다**(D4).
 *
 * 이 이름을 읽는 곳이 셋이고, 셋이 **이 상수 하나**를 출처로 쓴다 —
 * 갈라지면 한쪽만 고쳐도 아무 증상이 없기 때문이다.
 *   1. 런처가 생성하는 `main.mjs` 의 스토리 글로브(`!(Tests)/**`) — 소비처에서 빼는 쪽
 *   2. `pnpm smoke:launcher` 의 `J:no-tests` — 실제로 빠졌는지 재는 쪽
 *   3. `Tests/StoryTitleShape` — 이 이름을 **하위** 세그먼트로 쓰지 못하게 막는 쪽
 *
 * 3번이 필요한 이유: 글로브는 **첫 세그먼트**만 제외하므로 `Primitives/Tests/X` 는
 * 소비처로 새어 나간다(실측 — 819 → 820, 그때 `J:no-tests` 는 초록이었다).
 * 이름 자체를 하위에서 금지하면 그 형태가 애초에 만들어지지 않고, 그래도 새면
 * `J:no-tests` 가 **깊이와 무관하게** 잡는다.
 *
 * `.mjs` 쪽(소비처에서 도는 CLI)은 이 선언을 텍스트에서 파싱한다
 * (`scripts/cli/story-groups.mjs` 의 `extractGuardGroup`). 표기를 바꾸면
 * `Tests/StoryGroupsExtraction` 이 먼저 깨진다.
 */
export const GUARD_GROUP: (typeof STORY_GROUPS)[number] = "Tests";
