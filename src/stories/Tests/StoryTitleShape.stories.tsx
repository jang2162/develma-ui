import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { DOC_GROUP, GUARD_GROUP, STORY_GROUPS } from "../story-groups.ts";

/**
 * 회귀 가드 — **사이드바 트리의 형태를 파일 경로가 혼자 정한다.**
 *
 * ## 이 가드가 막는 것
 *
 * Storybook 의 autotitle(`autoTitle.ts` 의 `sanitize`)은 세그먼트를 **말없이 접는다**.
 * 분기는 둘이고 순서대로 평가된다(실제 소스, `storybook@10.5.3`):
 *
 * ```js
 * lastStripped && nextToLast && lastStripped.toLowerCase() === nextToLast.toLowerCase()
 *   ? [...parts.slice(0, -2), lastStripped]   // ① 버려지는 건 폴더, 남는 건 파일명
 *   : lastStripped && (/^(story|stories)([.][^.]+)$/i.test(last) || /^index$/i.test(lastStripped))
 *     ? parts.slice(0, -1)                    // ② 버려지는 건 파일명
 * ```
 *
 * 정리 전 실측(`pnpm build-storybook` 산출물, title 101개 기준):
 *
 * - 같은 그룹 안에서 **깊이가 갈렸다** — 2단 39 · 3단 62
 * - 소문자로 시작하는 **하위 그룹 노드 35개**(그중 kebab-case 13개)
 * - 대소문자만 다른 노드가 같은 층에 **4쌍** — `Avatar`/`avatar`, `Form`/`form`,
 *   `Sidebar`/`sidebar`, `Badge`/`badge`
 *
 * 피해는 두 갈래다:
 *
 * - (a) 폴더명 ≠ 파일명 → 트리에 kebab·소문자 노드가 한 층 더 생긴다
 *   (`primitives/input/NumberInput`). 경로 형태·표기 검사(A~D)가 막는다.
 * - (b) autotitle 이 접는다 → **조용히 깊이가 갈린다.** 같은 그룹 안에서 39/62 로
 *   갈리던 것이 이 경우다. 아래 변이 시험(`Primitives/Button/Button.stories.tsx`)이
 *   그 예시다: 폴더와 파일명이 같아 autotitle 이 접으면 title 은 원래와 **똑같이**
 *   `Primitives/Button` 이 되어 사이드바만 봐서는 아무 문제도 드러나지 않는다.
 *
 * 한때는 이걸 **폴더 자체를 금지**해서 막았다. `Primitives` 가 62개로
 * 불어나 하위 그룹 한 겹을 허용하면서, 넓은 금지를 **더 좁은 검사 둘**로 바꿨다:
 *
 * - `foldViolations` — 접힘 자체를 잰다(아래 표). 깊이와 무관하게 성립한다.
 * - `groupDepthViolations` — **한 그룹 안에서 2단과 3단이 섞이는 것**을 막는다.
 *   원래 결함(2단 39 · 3단 62)이 정확히 이 형태였다.
 *
 * 그래서 지금 허용되는 배치는 스토리 `<Group>/<Name>` 또는
 * `<Group>/<SubGroup>/<Name>`, 문서 `Foundations/<Topic>/<Name>.mdx` 이고,
 * **그룹마다 둘 중 하나로 고정**된다.
 *
 * 접힘은 깊이와 무관하게 남는다 — **규칙을 지킨 깊이에서도** 되살아난다.
 * 그래서 `foldViolations` 가 두 분기를 따로 잰다:
 *
 * | 규칙상 합법인 경로               | 접힌 실제 title       | 분기 |
 * | -------------------------------- | --------------------- | ---- |
 * | `Foundations/Colors/Colors.mdx`  | `Foundations/Colors`  | ①    |
 * | `Primitives/Primitives.stories.tsx` | `Primitives`       | ①    |
 * | `Primitives/Index.stories.tsx`   | `Primitives`          | ②    |
 *
 * 첫 줄이 특히 나쁘다 — 형제 문서는 3단인데 이것만 2단으로 뜬다. 이 브랜치가 없앤 바로
 * 그 결함이 규칙을 지킨 것처럼 보이는 경로에서 되살아난다.
 *
 * ## mdx 의 `<Meta>` (검사 F)
 *
 * R1 의 나머지 절반이다. 경로 검사는 파일이 **어디** 있는지만 보므로, 제자리에 있는 mdx 가
 * `<Meta title="…">` 로 딴 자리를 선언하면 무성 통과한다. 그래서 문서 소스도 `?raw` 로 읽어
 * `<Meta` 태그를 직접 잡는다(`docMetaViolations`).
 *
 * ## 왜 title 을 읽지 않고 경로를 재는가
 *
 * title 을 읽으려면 스토리 모듈을 평가해야 하고, 평가되지 않는 배치 오류(잘못된
 * 폴더에 놓인 파일)는 그때 이미 늦다. 경로는 모듈을 평가하지 않고 `import.meta.glob`
 * 의 **키**만으로 재진다.
 *
 * ## 검사 E — 처음엔 모듈을 봤다가 `?raw` 텍스트 스캔으로 바꿨다
 *
 * "메타에 `title:` 이 없다"는 소스 텍스트만으로는 못 잰다 — `args: { title: "제목" }` 처럼
 * **컴포넌트 prop 으로서의 `title`** 이 Alert·Banner·Dialog·Drawer·Result·EmptyState·Toast
 * 등에 널려 있어 전부 오탐한다. 그래서 원래는 이 검사만 loader 를 호출해 `default.title` 을
 * 직접 읽으려 했다.
 *
 * 실측해보니 그 방식은 **런타임에 죽는다.** 95개 스토리 모듈을 전부 `await load()` 로
 * 평가하면 "Illegal invocation" 으로 전체 검사가 실패한다. 원인은 개별 스토리의 부작용이
 * 아니라 **react-aria 를 import 하는 모든 모듈의 평가 자체**다 — `react-aria@3.50.0` 의
 * `useFocusVisible.mjs:190` 이 모듈 평가 시점에 `setupGlobalFocusEvents()` 를 무조건
 * 호출하고, 그 안(`:115`)의 `let focus = windowObject.HTMLElement.prototype.focus` 가
 * Storybook 의 `focus` 접근자와 충돌한다. 렌더는커녕 **모듈 평가**만으로 죽으므로, 렌더
 * 없이 경로만으로 재는 이 가드의 취지에는 오히려 더 안 맞는 방식이었다.
 *
 * 그래서 검사 E 도 `?raw` 텍스트 스캔으로 바꿨다. 처음엔 "meta title" 과 "컴포넌트 prop
 * title"을 슬래시 유무로만 갈랐는데, 그러면 `title: "Introduction"` 처럼 **슬래시 없는
 * 최상위 title** 을 놓친다. 그래서 줄 선두 **탭 1개**(메타 객체 최상위) 규칙을 추가했다가,
 * 이 규칙이 **줄 앵커**를 요구하는 바람에 슬래시가 있는데도 한 줄 선언
 * (`const meta = { title: "Primitives/Alert", component: X };`)이나 스페이스 들여쓰기
 * 메타를 놓치는 회귀를 냈다(실제 입력 셋으로 대조해 발견함:
 * inline·2-space 는 새 규칙에서 `undefined`, 탭1 만 값을 돌려줬다). 슬래시 유무 규칙은
 * **앵커가 없어서** 원래 이 문제가 없었다.
 *
 * 그래서 최종적으로 **OR 두 갈래**로 합쳤다 — 어느 하나만 걸려도 메타 title 로 본다:
 * ① 값에 슬래시가 있다(줄·들여쓰기 무관, 무앵커) — 슬래시 title 전부를 잡는다.
 * ② `title:` 줄이 탭 1개로 시작한다(메타 객체 최상위, 줄 앵커) — 슬래시 없는 최상위
 * title 을 잡는다. 컴포넌트 prop `title`(Alert 등)은 전부 `argTypes`/`args` 안에 있어
 * 탭 2개 이상이고 값도 슬래시 없는 한국어라서, 이 트리 전체에서 `^\ttitle:` 에 걸리는
 * 줄이 0건이다(실측). ①이 이 트리에서 실제로 잡는 건 이 가드 자신의 JSDoc·fixture
 * 문자열뿐인데, glob 이 자기 자신을 제외하므로 `STORY_SOURCES` 에는 안 들어와 자기신고로
 * 이어지지 않는다(실측 — 전체 스위트 통과로 확인).
 *
 * 그래도 남는 사각지대는 아래 "이 가드가 못 잡는 것" 참고.
 *
 * ## 경계 — 변이로 실측했다
 *
 * | 변이                                                          | 결과     |
 * | --------------------------------------------------------------- | -------- |
 * | M1 `Primitives/Button/Button.stories.tsx` 로 되돌림             | **FAIL** |
 * | M2a `Alert` 메타에 탭1 `title: "Primitives/Alert"` 복원          | **FAIL** |
 * | M2b `Alert` 메타에 한 줄 `title: "Primitives/Alert"` 복원        | **FAIL** |
 * | M3 `Primitives/color-picker.stories.tsx` 로 rename               | **FAIL** |
 * | M4 `Alert` 메타에 슬래시 없는 `title: "Introduction"` 삽입       | **FAIL** |
 * | M5 `Foundations/Colors/Colors.mdx` 추가 (접힘 ①)                 | **FAIL** |
 * | M6 `Primitives/Primitives.stories.tsx` 추가 (접힘 ①)             | **FAIL** |
 * | M7 `Primitives/Index.stories.tsx` 추가 (접힘 ②)                  | **FAIL** |
 * | M8 `ColorRules.mdx` 에 `<Meta title="…" />` 삽입                 | **FAIL** |
 * | M9 `Primitives` 스토리 하나만 평면(2단)으로 되돌림 *(08-04)*     | **FAIL** |
 * | M10 `Primitives/Tests/LeakProbe.stories.tsx` 추가 *(08-16)*      | **FAIL** |
 *
 * M9 의 실패 메시지: `Primitives — 그룹 안에서 깊이가 갈립니다: 2단 1개 / 3단 61개`.
 *
 * M10 은 사이드바가 아니라 **배포** 때문에 있는 검사다(`guardNestingViolations`) — 그 경로는
 * 저장소 규칙을 전부 지키면서도 소비처 카탈로그로 새어 나간다. 근거는 그 함수의 주석에 있다.
 *
 * 접지 자체도 검출기를 변이시켜 실측했다 — fixture 가 의도한 분기에서 끊기는지 확인한 것이다:
 * `storyViolations` 에서 `foldViolations` 호출을 빼면 접지 ⑥ 이, 접힘 ① 분기를 죽이면
 * 접지 ⑥ 이 2건 중 1건만 남고, `^index$` 의 `$` 앵커를 빼면 접지 ③(정상 `IndexTable`)이,
 * `<Meta[\s/>]` 의 문자클래스를 빼면 접지 ⑦(정상 `<Metadata>`)이 각각 깨진다.
 *
 * ## 이 가드가 못 잡는 것
 *
 * - **leaf 이름이 실제 컴포넌트명과 다른 경우.** `Primitives/Buton.stories.tsx` 는 형태상
 *   합법이다. 소스 심볼과의 대응은 리뷰가 맡는다.
 * - **`STORY_GROUPS` 의 순서.** 검사 D 는 멤버십만 본다. 순서가 바뀌어도 트리는 안 깨지고
 *   정렬만 달라진다.
 * - **동적 title 값.** `title: TITLE_CONST` 처럼 문자열 리터럴이 아니면 정규식이 못 잡는다.
 *   현재 트리엔 이런 패턴이 없다(실측) — 생기면 이 검사가 놓친다.
 * - **슬래시 없는 최상위 title 을 탭 1개가 아닌 형태로 쓴 경우.** 예:
 *   `const meta = { title: "Introduction", component: X };` 처럼 한 줄로 쓰거나
 *   스페이스로 들여쓰면, 값에 슬래시가 없는 한 규칙 ①(슬래시)·②(탭1 줄 앵커) 어느 쪽에도
 *   안 걸린다. 슬래시가 있는 title 은 한 줄·스페이스 들여쓰기라도 ①이 잡으므로 문제없다
 *   (아래 변이 시험으로 확인). 이 저장소의 oxfmt 는 여러 줄 메타의 들여쓰기는 탭으로
 *   강제하지만 **한 줄 선언 자체를 여러 줄로 바꿔주지는 않는다**(실측) — 슬래시 없는
 *   title 을 한 줄로 쓰면 이 사각지대에 들어간다.
 * - **mdx 의 `<Meta>` 는 텍스트로만 잰다.** 코드펜스·인용문 안에 설명 목적으로 `<Meta …>` 를
 *   적어도 위반으로 낸다(오탐). 반대로 `import { Meta as M }` 처럼 **별칭**으로 바꿔 쓰면
 *   `<M …>` 가 되어 못 잡는다. 현재 문서 6개엔 둘 다 없다(실측).
 * - **title 의 접두(prefix) 자체가 바뀌는 경우.** `.storybook/main.ts` 의 `stories` glob 이나
 *   `titlePrefix` 를 바꾸면 autotitle 의 `directory` 가 달라져 트리 전체가 이동하는데, 이
 *   가드는 glob 키(파일 경로)만 보므로 그 변화를 못 본다. 두 glob 이 같은 트리를 가리킨다는
 *   전제 위에 서 있다.
 * - **`sanitize` 의 세 번째 조건**(`last` 자체가 `stories.<ext>` 인 경우)은 재지 않는다 —
 *   `*.stories.tsx` glob 은 `.stories.tsx` 앞에 이름이 있어야 매치되므로 도달할 수 없다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/**
 * 스토리 트리의 루트. `segmentsOf` 에서 glob 키의 프리픽스를 벗기는 데 쓴다.
 *
 * glob 패턴 자체는 이 상수를 쓰지 못한다 — vite 의 `import.meta.glob` 은 패턴을
 * **정적 문자열 리터럴**이어야 파싱한다(실측: 템플릿 리터럴로 바꾸면
 * `Invalid glob import syntax: Expected glob to be a string, but got dynamic
 * template literal` 로 빌드 자체가 죽는다 — 상수를 보간해도 마찬가지다). 그래서
 * 아래 두 glob 은 리터럴 `"/src/stories/**\/*.stories.tsx"` 를 그대로 쓰고, 이
 * 상수와 값이 같다는 사실에만 의존한다.
 *
 * 프로젝트 루트 기준 **절대 경로**를 쓰는 이유: vite 의 "같은 디렉터리는 상대
 * 경로를 접는다" 축약을 원천 차단하기 위해서다 — 상대 glob(`../**`)을 썼다면 이
 * 가드 자신이 Tests/ 안에 있어 형제 회귀 가드 20개(95개 중 21%)의 키가
 * `../Tests/Name.ext` 대신 `./Name.ext` 로 축약되고, 그룹 세그먼트가 파일시스템에서
 * 읽히지 않는 상수(`GUARD_GROUP` 같은)에 의존하게 됐을 것이다(실측). 절대 glob 은
 * 모든 파일에 항상 `/src/stories/` 로 시작하는 동일한 모양의 키를 준다.
 */
const STORY_ROOT = "/src/stories/";

/**
 * 스토리 모듈 — 옵션 없는 glob 은 **lazy loader 맵**이라 키만 읽는 검사(A·C·D)는
 * 모듈을 평가하지 않는다(`load()` 를 호출하지 않는다). vite 의 glob 은 자기 자신을
 * 제외하므로 이 파일은 목록에 없다(실측: 96개 중 95개).
 */
const STORY_MODULES = import.meta.glob("/src/stories/**/*.stories.tsx") as Record<
	string,
	() => Promise<{ default?: { title?: unknown } }>
>;

/**
 * 검사 E 전용 — 스토리 소스를 텍스트로 읽는다(vite `?raw`). 모듈을 평가하지 않으므로
 * react-aria 모듈 평가 부작용이 안전하다. 위 JSDoc "검사 E" 절 참고.
 */
const STORY_SOURCES = import.meta.glob("/src/stories/**/*.stories.tsx", {
	query: "?raw",
	eager: true,
	import: "default",
}) as Record<string, string>;

/**
 * ① 값에 슬래시가 있으면 메타 title 로 본다 — **줄 앵커가 없다.** 한 줄 선언
 * (`{ title: "Primitives/Alert", component: X }`)이나 스페이스 들여쓰기라도 잡는다.
 */
const TITLE_WITH_SLASH = /title:\s*["'`]([^"'`]*\/[^"'`]*)["'`]/;

/**
 * ② `title:` 줄이 **탭 1개로 시작**하면(메타 객체 최상위) 슬래시가 없어도 메타 title 로
 * 본다. 탭이 정확히 1개일 때만 매치되도록 리터럴 "title:" 을 탭 바로 뒤에 둔다 — 탭이
 * 2개 이상이면 두 번째 문자가 "t" 가 아니라 매치가 실패한다.
 */
const TOP_LEVEL_TITLE_LINE = /^\ttitle:\s*["'`]([^"'`]*)["'`]/;

/**
 * `title:` 줄에서 메타 title 값을 뽑는다. ①·② 를 OR 로 합친다 — 위 JSDoc "검사 E" 절의
 * 실측 근거 참고.
 */
const metaTitleOf = (code: string): string | undefined => {
	const slashMatch = TITLE_WITH_SLASH.exec(code);
	if (slashMatch) return slashMatch[1];

	for (const line of code.split("\n")) {
		const match = TOP_LEVEL_TITLE_LINE.exec(line);
		if (match) return match[1];
	}

	return undefined;
};

/**
 * 문서 소스 — 경로(키)와 **내용**(값)을 함께 읽는다. 검사 F 가 mdx 의 `<Meta>` 를 잡으려면
 * 내용이 있어야 한다. mdx 도 `?raw` 로 읽으면 mdx 플러그인의 transform 을 타지 않는다
 * (요청 id 가 `....mdx?raw` 라 플러그인의 `.mdx` 확장자 판정이 거짓이 된다 — 실측). 문서는
 * 소수(현재 6개)라 eager 로 전부 읽어도 부담이 없다.
 */
const DOC_SOURCES = import.meta.glob("/src/stories/**/*.mdx", {
	query: "?raw",
	eager: true,
	import: "default",
}) as Record<string, string>;

const DOC_PATHS = Object.keys(DOC_SOURCES);

/** 모든 세그먼트가 만족해야 하는 표기. 공백·하이픈·언더스코어·소문자 시작을 전부 막는다. */
const SEGMENT = /^[A-Z][A-Za-z0-9]*$/;

/**
 * `/src/stories/Primitives/Button.stories.tsx` → `["Primitives", "Button"]`.
 *
 * 키가 `STORY_ROOT` 로 시작하지 않으면 `undefined` 를 돌려준다 — vite 의 root 설정이
 * 바뀌어 glob 키 모양이 달라진 경우, 프리픽스를 무검증으로 잘라 그룹을 조용히
 * 잘못 읽는 대신 호출자가 이를 명시적 위반으로 낸다.
 */
const segmentsOf = (key: string, suffix: string): string[] | undefined =>
	key.startsWith(STORY_ROOT) ? key.slice(STORY_ROOT.length, -suffix.length).split("/") : undefined;

/**
 * autotitle 이 **세그먼트를 접어** 사이드바 깊이를 한 단 줄이는 두 형태. 경로 형태 검사
 * (2단·3단)만으로는 둘 다 **통과**하므로 따로 잡는다.
 *
 * `sanitize`(storybook@10.5.3)의 분기 순서를 그대로 옮긴 것이다 — 앞 분기가 걸리면 뒤
 * 분기는 보지 않는다:
 *
 * ```js
 * lastStripped.toLowerCase() === nextToLast.toLowerCase()
 *   ? [...parts.slice(0, -2), lastStripped]  // ① 폴더 세그먼트를 버린다
 *   : /^index$/i.test(lastStripped)
 *     ? parts.slice(0, -1)                   // ② 파일명 세그먼트를 버린다
 * ```
 *
 * 그래서 규칙을 지킨 것처럼 보이는 경로가 형제와 다른 깊이로 뜬다 —
 * `Foundations/Colors/Colors.mdx` 는 3단인데 title 은 `Foundations/Colors` 2단이 되고,
 * `Primitives/Primitives.stories.tsx` 는 2단인데 title 은 최상위 leaf `Primitives` 하나가
 * 된다. 이 브랜치가 없앤 바로 그 결함이라 위반으로 낸다.
 */
const foldViolations = (key: string, segments: string[]): string[] => {
	const leaf = segments[segments.length - 1];
	const parent = segments[segments.length - 2];

	if (segments.length >= 2 && leaf.toLowerCase() === parent.toLowerCase())
		return [
			`${key} — 파일명이 상위 세그먼트 "${parent}" 와 같습니다(대소문자 무시). autotitle 이 상위 세그먼트를 버려 사이드바가 한 단 얕아집니다`,
		];

	if (/^index$/i.test(leaf))
		return [
			`${key} — 파일명이 "index" 입니다(대소문자 무시). autotitle 이 파일명 세그먼트를 버려 사이드바가 한 단 얕아집니다`,
		];

	return [];
};

/**
 * 스토리 경로 위반을 사람이 읽을 이유와 함께 낸다.
 *
 * 깊이는 **2단 또는 3단**이다. `Primitives` 가 62개로 불어나 한 층에
 * 늘어놓기 어려워지면서 하위 그룹을 허용했다 — 단 그룹 **안에서는 깊이가 갈리지 않는다**
 * (`groupDepthViolations`).
 *
 * 원래 결함은 "깊이가 3단이라서"가 아니라 **같은 그룹 안에서 사이드바와 무관한 조건
 * (폴더명 == 파일명)으로 깊이가 갈렸기** 때문이었다(정리 전 실측: 2단 39 · 3단 62).
 * 그 조건은 `foldViolations` 가 따로 막으므로, 그룹 단위로 깊이를 고정하면 재발하지 않는다.
 */
const storyViolations = (keys: string[]): string[] =>
	keys.flatMap((key) => {
		const segments = segmentsOf(key, ".stories.tsx");

		if (!segments) return [`${key} — glob 키가 예상한 루트(${STORY_ROOT})로 시작하지 않습니다`];

		if (segments.length !== 2 && segments.length !== 3)
			return [`${key} — 스토리는 <Group>/<Name> 또는 <Group>/<SubGroup>/<Name> 이어야 합니다`];

		const [group] = segments;

		if (group === DOC_GROUP) return [`${key} — ${DOC_GROUP} 에는 문서(mdx)만 둡니다`];

		if (!STORY_GROUPS.includes(group as (typeof STORY_GROUPS)[number]))
			return [`${key} — 최상위 그룹이 STORY_GROUPS 밖입니다`];

		return [
			...foldViolations(key, segments),
			...guardNestingViolations(key, segments),
			...segments.filter((s) => !SEGMENT.test(s)).map((s) => `${key} — 세그먼트 "${s}" 가 PascalCase 가 아닙니다`),
		];
	});

/**
 * **가드 그룹 이름을 최상위가 아닌 자리에 쓰지 않는다.**
 *
 * 사이드바 형태 때문이 아니라 **배포 때문에** 있는 검사다. 소비처 런처가 생성하는 스토리
 * 글로브는 `!(Tests)/**` 로 **첫 세그먼트**만 제외한다(picomatch 의 `!(...)` 는 세그먼트
 * 단위다). 그래서 `Primitives/Tests/LeakProbe` 같은 배치는 저장소 안에서는 규칙을 다 지키고도
 * **소비처 카탈로그로 새어 나간다** — 실측에서 엔트리가 819 → 820 이 됐고, 그때
 * `J:no-tests` 는 첫 세그먼트만 보느라 초록이었다.
 *
 * 지금은 `J:no-tests` 도 깊이를 안 보지만 그것은 **CI 에서만** 도는 backstop 이다. 여기서
 * 막으면 `pnpm test` 로 로컬에서 즉시 걸린다.
 */
const guardNestingViolations = (key: string, segments: string[]): string[] =>
	segments
		.slice(1)
		.filter((s) => s === GUARD_GROUP)
		.map(
			() =>
				`${key} — "${GUARD_GROUP}" 는 최상위 그룹 자리에서만 씁니다(소비처 런처 글로브가 첫 세그먼트만 제외하므로 하위에 두면 카탈로그로 새어 나갑니다)`,
		);

/**
 * **한 그룹 안에서 깊이가 갈리지 않는다.**
 *
 * 이것이 하위 그룹 허용의 대가로 새로 필요해진 검사다. 그룹이 평면(2단)이면 전부 평면이고,
 * 하위 그룹을 쓰면(3단) 전부 3단이어야 한다. 섞이면 사이드바에서 어떤 컴포넌트는 바로
 * 보이고 어떤 것은 한 번 더 펼쳐야 하는, 정리 전 상태로 되돌아간다.
 *
 * 그룹이 하위 그룹을 쓰는지는 **선언하지 않고 실제 파일에서 유도한다** — 별도 설정은
 * 파일과 어긋날 수 있고, 어긋난 설정은 이 검사가 잡아야 할 바로 그 결함이다.
 */
const groupDepthViolations = (keys: string[]): string[] => {
	const depthsByGroup = new Map<string, Map<number, string[]>>();

	for (const key of keys) {
		const segments = segmentsOf(key, ".stories.tsx");
		if (!segments || segments.length < 2 || segments.length > 3) continue; // 형태 위반은 위에서 낸다

		const group = segments[0];
		if (!depthsByGroup.has(group)) depthsByGroup.set(group, new Map());

		const byDepth = depthsByGroup.get(group) as Map<number, string[]>;
		if (!byDepth.has(segments.length)) byDepth.set(segments.length, []);
		(byDepth.get(segments.length) as string[]).push(key);
	}

	return [...depthsByGroup.entries()].flatMap(([group, byDepth]) => {
		if (byDepth.size <= 1) return [];

		// `toSorted` 를 쓰지 않는다 — 이 저장소의 tsconfig target lib 에 없어 typecheck 가
		// 깨진다(oxlint --fix 가 자동으로 바꾸려 하므로 스프레드로 복사본을 먼저 만든다).
		const sorted = [...byDepth.entries()];
		sorted.sort(([a], [b]) => a - b);

		const detail = sorted.map(([depth, ks]) => `${depth}단 ${ks.length}개(예: ${ks[0]})`).join(" / ");

		return [`${group} — 그룹 안에서 깊이가 갈립니다: ${detail}`];
	});
};

/** 문서 경로 위반. */
const docViolations = (keys: string[]): string[] =>
	keys.flatMap((key) => {
		const segments = segmentsOf(key, ".mdx");

		if (!segments) return [`${key} — glob 키가 예상한 루트(${STORY_ROOT})로 시작하지 않습니다`];

		if (segments.length !== 3) return [`${key} — 문서는 ${DOC_GROUP}/<Topic>/<Name>.mdx 3단이어야 합니다`];

		if (segments[0] !== DOC_GROUP) return [`${key} — 문서는 ${DOC_GROUP} 안에만 둡니다`];

		return [
			...foldViolations(key, segments),
			...segments.filter((s) => !SEGMENT.test(s)).map((s) => `${key} — 세그먼트 "${s}" 가 PascalCase 가 아닙니다`),
		];
	});

/**
 * mdx 의 `<Meta>` — 태그 **이름 경계**까지 본다. `<Meta of={…} />`(공백)·`<Meta/>`(슬래시)·
 * `<Meta>`(닫는 꺾쇠)는 잡고, 이름만 겹치는 `<Metadata …>` 는 잡지 않는다.
 */
const DOC_META_TAG = /<Meta[\s/>]/;

/**
 * 문서 소스에서 `<Meta>` 사용을 낸다. R1 의 나머지 절반 — 경로 검사는 파일이 **어디** 있는지만
 * 보므로, mdx 가 `<Meta title="…">` 로 자기 자리를 따로 선언하면 경로 검사는 무성 통과한다.
 */
const docMetaViolations = (sources: Record<string, string>): string[] =>
	Object.entries(sources).flatMap(([key, code]) =>
		DOC_META_TAG.test(code) ? [`${key} — mdx 가 <Meta> 로 사이드바 위치를 경로 밖에서 정합니다`] : [],
	);

const BAD_STORY_KEYS = [
	"/src/stories/Primitives/Forms/Input/TextInput.stories.tsx", // 4단 — 하위 그룹은 한 겹까지
	"/src/stories/Primitives/color-picker.stories.tsx", // kebab-case
	"/src/stories/Primitives/forms/Select.stories.tsx", // 소문자 하위 그룹
	"/src/stories/primitives/Button.stories.tsx", // 소문자 최상위 그룹
	"/src/stories/Foundations/Anything.stories.tsx", // 문서 그룹에 스토리
];

const BAD_STORY_MESSAGES = [
	"/src/stories/Primitives/Forms/Input/TextInput.stories.tsx — 스토리는 <Group>/<Name> 또는 <Group>/<SubGroup>/<Name> 이어야 합니다",
	'/src/stories/Primitives/color-picker.stories.tsx — 세그먼트 "color-picker" 가 PascalCase 가 아닙니다',
	'/src/stories/Primitives/forms/Select.stories.tsx — 세그먼트 "forms" 가 PascalCase 가 아닙니다',
	"/src/stories/primitives/Button.stories.tsx — 최상위 그룹이 STORY_GROUPS 밖입니다",
	"/src/stories/Foundations/Anything.stories.tsx — Foundations 에는 문서(mdx)만 둡니다",
];

const GOOD_STORY_KEYS = [
	"/src/stories/Components/Field.stories.tsx",
	"/src/stories/Primitives/Forms/TextInput.stories.tsx",
	// `^index$` 의 앵커를 재는 근접 이름 — 접힘 규칙 ②가 "index 로 시작한다" 로 느슨해지면
	// 여기서 걸린다. (실제 파일은 아니고 합법 형태의 가상 키다.)
	"/src/stories/Primitives/Forms/IndexTable.stories.tsx",
];

/** 그룹 안에서 깊이가 갈리는 배치 — `groupDepthViolations` 접지용. */
const MIXED_DEPTH_KEYS = [
	"/src/stories/Primitives/Forms/TextInput.stories.tsx",
	"/src/stories/Primitives/Button.stories.tsx",
];

/** 두 그룹이 서로 다른 깊이를 쓰는 것은 정상이다 — 그룹 **안에서만** 일관하면 된다. */
const CONSISTENT_DEPTH_KEYS = [
	"/src/stories/Primitives/Forms/TextInput.stories.tsx",
	"/src/stories/Primitives/Actions/Button.stories.tsx",
	"/src/stories/Components/Field.stories.tsx",
	"/src/stories/Components/Table.stories.tsx",
];

const BAD_DOC_KEYS = [
	"/src/stories/Foundations/Colors/Color rules.mdx", // 파일명에 공백
	"/src/stories/Foundations/ColorRules.mdx", // 2단
	"/src/stories/Primitives/Icons/Buttons.mdx", // 문서 그룹 밖(2단이 아니라 3단이라야 이 분기를 재는 접지가 된다)
];

const BAD_DOC_MESSAGES = [
	'/src/stories/Foundations/Colors/Color rules.mdx — 세그먼트 "Color rules" 가 PascalCase 가 아닙니다',
	"/src/stories/Foundations/ColorRules.mdx — 문서는 Foundations/<Topic>/<Name>.mdx 3단이어야 합니다",
	"/src/stories/Primitives/Icons/Buttons.mdx — 문서는 Foundations 안에만 둡니다",
];

const GOOD_DOC_KEYS = ["/src/stories/Foundations/Colors/ColorRules.mdx"];

// autotitle 접힘 fixture — 경로 형태(2단·3단)·그룹 멤버십·PascalCase 를 **전부 통과**하도록
// 고른 이름들이다. 그래야 앞 분기에서 먼저 끊기지 않고 접힘 분기만 잰다. 스토리 쪽은
// ①(파일명 == 상위 세그먼트) 정확 일치와 ②(index) 대문자 변형을, 문서 쪽은 그 반대 조합을
// 재서 두 분기 × 대소문자 무시를 모두 덮는다.
const FOLDING_STORY_KEYS = [
	"/src/stories/Primitives/Primitives.stories.tsx", // ① 파일명 == 그룹명 → 그룹 세그먼트가 버려진다
	"/src/stories/Primitives/INDEX.stories.tsx", // ② index(대문자) → 파일명이 버려진다
];

const FOLDING_STORY_MESSAGES = [
	'/src/stories/Primitives/Primitives.stories.tsx — 파일명이 상위 세그먼트 "Primitives" 와 같습니다(대소문자 무시). autotitle 이 상위 세그먼트를 버려 사이드바가 한 단 얕아집니다',
	'/src/stories/Primitives/INDEX.stories.tsx — 파일명이 "index" 입니다(대소문자 무시). autotitle 이 파일명 세그먼트를 버려 사이드바가 한 단 얕아집니다',
];

const FOLDING_DOC_KEYS = [
	"/src/stories/Foundations/Colors/COLORS.mdx", // ① 파일명 == 폴더명(대소문자만 다름)
	"/src/stories/Foundations/Colors/Index.mdx", // ② index
];

const FOLDING_DOC_MESSAGES = [
	'/src/stories/Foundations/Colors/COLORS.mdx — 파일명이 상위 세그먼트 "Colors" 와 같습니다(대소문자 무시). autotitle 이 상위 세그먼트를 버려 사이드바가 한 단 얕아집니다',
	'/src/stories/Foundations/Colors/Index.mdx — 파일명이 "index" 입니다(대소문자 무시). autotitle 이 파일명 세그먼트를 버려 사이드바가 한 단 얕아집니다',
];

// 가드 그룹 중첩 fixture — 형태·표기·깊이를 **전부 통과**하는 합법 경로여야 이 분기만 잰다.
// `Primitives/Tests/LeakProbe` 가 실제로 소비처 카탈로그로 새어 나간 형태 그대로다.
const NESTED_GUARD_STORY_KEYS = [`/src/stories/Primitives/${GUARD_GROUP}/LeakProbe.stories.tsx`];

const NESTED_GUARD_STORY_MESSAGES = [
	`/src/stories/Primitives/${GUARD_GROUP}/LeakProbe.stories.tsx — "${GUARD_GROUP}" 는 최상위 그룹 자리에서만 씁니다(소비처 런처 글로브가 첫 세그먼트만 제외하므로 하위에 두면 카탈로그로 새어 나갑니다)`,
];

/** 최상위 자리의 가드 그룹은 정상이다 — 오탐 접지. */
const TOP_LEVEL_GUARD_STORY_KEYS = [`/src/stories/${GUARD_GROUP}/StoryTitleShape.stories.tsx`];

// 검사 F 검출기 그라운딩용 fixture — `<Meta>` 두 형태(공백·슬래시)와, 이름만 겹쳐서
// 잡히면 안 되는 `<Metadata>`. 세 번째가 메시지 목록에 없다는 것이 오탐 접지다.
const META_DOC_FIXTURES: Record<string, string> = {
	"/src/stories/Foundations/Colors/WithMetaOf.mdx": ["# Colors", "", "<Meta of={ColorRulesStories} />"].join("\n"),
	"/src/stories/Foundations/Colors/WithMetaSelfClosing.mdx": ["# Colors", "", "<Meta/>"].join("\n"),
	"/src/stories/Foundations/Colors/WithMetadata.mdx": ["# Colors", "", "<Metadata of={ColorRulesStories} />"].join(
		"\n",
	),
};

const META_DOC_MESSAGES = [
	"/src/stories/Foundations/Colors/WithMetaOf.mdx — mdx 가 <Meta> 로 사이드바 위치를 경로 밖에서 정합니다",
	"/src/stories/Foundations/Colors/WithMetaSelfClosing.mdx — mdx 가 <Meta> 로 사이드바 위치를 경로 밖에서 정합니다",
];

// 검사 E 검출기 그라운딩용 fixture — 슬래시 있는 것(탭1·한 줄·스페이스 들여쓰기 3형태) /
// 슬래시 없는 최상위 title / 들여쓴 prop title.
const META_TITLE_WITH_SLASH_FIXTURE = ["const meta = {", '\ttitle: "Primitives/Alert",', "};"].join("\n");
const META_TITLE_TOP_LEVEL_NO_SLASH_FIXTURE = ["const meta = {", '\ttitle: "Introduction",', "};"].join("\n");
const META_TITLE_NESTED_PROP_FIXTURE = [
	"const meta = {",
	"\targTypes: {",
	'\t\ttitle: { control: "text" },',
	"\t},",
	"};",
].join("\n");
// 한 줄 선언 — 실제로 대조해 회귀를 발견한 형태 그대로.
const META_TITLE_INLINE_SLASH_FIXTURE =
	'const meta: Meta<typeof Alert> = { title: "Primitives/Alert", component: Alert };';
// 스페이스 들여쓰기 — 탭1 줄 앵커 규칙이 못 잡는 형태.
const META_TITLE_SPACE_INDENT_SLASH_FIXTURE = ["const meta = {", '  title: "Primitives/Alert",', "};"].join("\n");

// segmentsOf 의 루트 프리픽스 검증 그라운딩용 — vite root 가 바뀌어 키 모양이 달라진 상황을 흉내낸다.
const ROOT_MISMATCH_STORY_KEY = "/other-root/Primitives/Button.stories.tsx";

export const PathShapeIsSole: Story = {
	parameters: { controls: { disable: true } },

	render: () => <p>스토리/문서 경로만 검사한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		const storyKeys = Object.keys(STORY_MODULES);

		// 접지 ① — glob 이 실제로 걷었는가. 하한을 실제 값(95)에 가깝게 잡아, 패턴이
		// 좁아져도(예: Primitives/** 로 축소되면 62개) 통과하지 않게 한다.
		await expect(storyKeys.length, "스토리 glob 이 비었습니다 — 검사가 무의미합니다.").toBeGreaterThan(90);
		await expect(DOC_PATHS.length, "문서 glob 이 비었습니다 — 검사가 무의미합니다.").toBeGreaterThan(0);

		// 문서 glob 은 이제 `?raw` 로 **본문**까지 읽는다. 본문이 안 오면 검사 F 가 조용히
		// 항상 통과하므로, 실제 문서 하나의 알려진 문자열로 접지한다.
		const docAnchor = DOC_SOURCES["/src/stories/Foundations/Colors/ColorRules.mdx"];
		await expect(typeof docAnchor, "문서 소스 glob 이 비었습니다 — 검사 F 가 무의미합니다.").toBe("string");
		await expect(
			docAnchor.includes("## 지키는 대비"),
			"`?raw` 가 mdx 본문을 주지 않았습니다 — 검사 F 가 무의미합니다.",
		).toBe(true);

		// glob 이 특정 그룹으로만 좁아지지 않았는가 — 스토리를 가진 그룹 전부가 등장해야 한다.
		const groupsPresent = new Set(
			storyKeys.flatMap((key) => {
				const segments = segmentsOf(key, ".stories.tsx");
				return segments ? [segments[0]] : [];
			}),
		);
		await expect(
			["Primitives", "Components", "Tests"].every((g) => groupsPresent.has(g)),
			"글로브가 일부 그룹만 걷었습니다 — 패턴이 좁아졌을 수 있습니다.",
		).toBe(true);

		// 접지 ② — 검출기가 위반을 실제로 집는가. 개수가 아니라 메시지 값 자체를 못박는다
		// (개수만 보면 엉뚱한 이유로 같은 수가 나와도 통과한다 — StoryDocComments 관례).
		await expect(storyViolations(BAD_STORY_KEYS), "검출기가 스토리 위반을 놓칩니다.").toEqual(BAD_STORY_MESSAGES);
		await expect(docViolations(BAD_DOC_KEYS), "검출기가 문서 위반을 놓칩니다.").toEqual(BAD_DOC_MESSAGES);

		// 접지 ③ — 정상 배치를 오탐하지 않는가. `IndexTable`·`ColorRules` 처럼 접힘 규칙에
		// 근접한 이름을 섞어 둬서, 규칙이 느슨해지면(예: `^index$` 앵커를 잃으면) 여기서 걸린다.
		await expect(storyViolations(GOOD_STORY_KEYS), "검출기가 정상 스토리를 위반으로 봅니다.").toEqual([]);
		await expect(docViolations(GOOD_DOC_KEYS), "검출기가 정상 문서를 위반으로 봅니다.").toEqual([]);

		// 접지 ③-b — 그룹 깊이 일관성 검출기. 섞인 배치는 잡고, 그룹마다 깊이가 달라도
		// 각 그룹 안에서 일관하면 통과해야 한다(그게 오늘의 실제 배치다 — Primitives 3단,
		// Components 2단).
		await expect(groupDepthViolations(MIXED_DEPTH_KEYS), "검출기가 그룹 안 깊이 혼재를 놓칩니다.").toEqual([
			"Primitives — 그룹 안에서 깊이가 갈립니다: 2단 1개(예: /src/stories/Primitives/Button.stories.tsx) / 3단 1개(예: /src/stories/Primitives/Forms/TextInput.stories.tsx)",
		]);
		await expect(groupDepthViolations(CONSISTENT_DEPTH_KEYS), "검출기가 그룹별로 다른 깊이를 위반으로 봅니다.").toEqual(
			[],
		);

		// 접지 ④ — 검사 E 검출기가 다섯 형태(탭1 슬래시 / 한 줄 슬래시 / 스페이스 들여쓰기
		// 슬래시 / 슬래시 없는 최상위 / 들여쓴 prop)를 정확히 가르는가. 한 줄·스페이스
		// 들여쓰기는 리뷰가 실제로 대조해 회귀를 발견한 형태다 — ①(슬래시, 무앵커)이
		// 잡아야 하고, 탭1 줄 앵커 규칙만 있었다면 못 잡았을 것이다.
		await expect(metaTitleOf(META_TITLE_WITH_SLASH_FIXTURE), "검출기가 슬래시 있는 메타 title 을 놓칩니다.").toBe(
			"Primitives/Alert",
		);
		await expect(
			metaTitleOf(META_TITLE_INLINE_SLASH_FIXTURE),
			"검출기가 한 줄로 쓴 슬래시 있는 메타 title 을 놓칩니다.",
		).toBe("Primitives/Alert");
		await expect(
			metaTitleOf(META_TITLE_SPACE_INDENT_SLASH_FIXTURE),
			"검출기가 스페이스로 들여쓴 슬래시 있는 메타 title 을 놓칩니다.",
		).toBe("Primitives/Alert");
		await expect(
			metaTitleOf(META_TITLE_TOP_LEVEL_NO_SLASH_FIXTURE),
			"검출기가 슬래시 없는 최상위 메타 title 을 놓칩니다.",
		).toBe("Introduction");
		await expect(
			metaTitleOf(META_TITLE_NESTED_PROP_FIXTURE),
			"검출기가 들여쓴 컴포넌트 prop title 을 메타 title 로 오인합니다.",
		).toBeUndefined();

		// 접지 ⑤ — segmentsOf 가 STORY_ROOT 프리픽스 불일치를 조용히 잘못 자르지 않고
		// 명시적 위반으로 내는가(vite root 설정이 바뀐 상황을 흉내낸 fixture).
		await expect(storyViolations([ROOT_MISMATCH_STORY_KEY]), "검출기가 루트 프리픽스 불일치를 놓칩니다.").toEqual([
			`${ROOT_MISMATCH_STORY_KEY} — glob 키가 예상한 루트(${STORY_ROOT})로 시작하지 않습니다`,
		]);

		// 접지 ⑥ — autotitle 접힘 두 분기를 실제로 집는가. 이 fixture 들은 경로 형태·그룹·
		// PascalCase 를 전부 통과하므로 **접힘 분기에서만** 끊긴다(앞 분기가 먼저 끊으면
		// 이 접지는 공허해진다 — 이름을 그렇게 고른 것이다).
		await expect(storyViolations(FOLDING_STORY_KEYS), "검출기가 접히는 스토리 경로를 놓칩니다.").toEqual(
			FOLDING_STORY_MESSAGES,
		);
		await expect(docViolations(FOLDING_DOC_KEYS), "검출기가 접히는 문서 경로를 놓칩니다.").toEqual(
			FOLDING_DOC_MESSAGES,
		);

		// 접지 ⑧ — 가드 그룹을 하위 세그먼트로 쓴 경로를 집는가, 그리고 **최상위** 자리의
		// 같은 이름은 오탐하지 않는가(두 번째 단언이 오탐 접지다). 이 fixture 도 형태·표기·
		// 깊이를 전부 통과하므로 이 분기에서만 끊긴다.
		await expect(
			storyViolations(NESTED_GUARD_STORY_KEYS),
			"검출기가 하위에 중첩된 가드 그룹을 놓칩니다 — 소비처 카탈로그로 새어 나갑니다.",
		).toEqual(NESTED_GUARD_STORY_MESSAGES);
		await expect(storyViolations(TOP_LEVEL_GUARD_STORY_KEYS), "검출기가 최상위 가드 그룹을 위반으로 봅니다.").toEqual(
			[],
		);

		// 접지 ⑦ — mdx `<Meta>` 검출기가 두 표기(`<Meta …/>`·`<Meta/>`)를 집고, 이름만 겹치는
		// `<Metadata …>` 는 오탐하지 않는가. 세 번째 fixture 가 기대 메시지에 없다는 것이 오탐 접지다.
		await expect(docMetaViolations(META_DOC_FIXTURES), "검출기가 mdx 의 <Meta> 를 놓치거나 오탐합니다.").toEqual(
			META_DOC_MESSAGES,
		);

		// 본 검사 A·B·C·D — 경로 형태·표기·그룹
		await expect(
			storyViolations(storyKeys),
			"스토리 경로가 사이드바 규칙을 벗어났습니다. <Group>/<Name> 또는 <Group>/<SubGroup>/<Name> 으로 두세요.",
		).toEqual([]);

		// 본 검사 G — 그룹 안에서 깊이가 갈리지 않는다(하위 그룹 허용의 대가).
		await expect(
			groupDepthViolations(storyKeys),
			"한 그룹 안에 평면(2단)과 하위 그룹(3단)이 섞였습니다. 그룹 전체를 한쪽으로 맞추세요.",
		).toEqual([]);

		await expect(
			docViolations(DOC_PATHS),
			`문서 경로가 사이드바 규칙을 벗어났습니다. ${DOC_GROUP}/<Topic>/<Name>.mdx 로 두세요.`,
		).toEqual([]);

		// 본 검사 E — 메타에 명시 title 이 없다(경로가 유일한 출처). 모듈을 평가하지
		// 않고 소스 텍스트에서 메타 title 만 잡는다 — 위 JSDoc "검사 E" 절 참고.
		const titled = Object.entries(STORY_SOURCES).flatMap(([key, code]) => {
			const title = metaTitleOf(code);
			return title !== undefined ? [`${key} → ${title}`] : [];
		});

		await expect(
			titled,
			"메타에 title 을 쓰면 파일 경로와 사이드바 위치가 갈립니다. title 을 지우고 파일을 옮기세요.",
		).toEqual([]);

		// 본 검사 F — mdx 도 `<Meta>` 를 쓰지 않는다(R1 의 나머지 절반). 경로 검사만으로는
		// 파일이 제자리에 있으면서 `<Meta title="…">` 로 딴 자리를 선언하는 것을 못 본다.
		await expect(
			docMetaViolations(DOC_SOURCES),
			"mdx 의 <Meta> 는 사이드바 위치를 경로 밖에서 정합니다. <Meta> 를 지우고 파일 경로로만 자리를 정하세요.",
		).toEqual([]);
	},
};
