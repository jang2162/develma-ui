# 코드 스타일

포매팅과 린트는 전부 도구가 강제한다. **스타일을 손으로 맞추려 하지 말고 도구를 돌려라.** 아래는 도구가 무엇을 강제하는지와, 도구가 잡아주지 못하는 관례다.

## oxfmt (`.oxfmtrc.json`)

| 항목      | 값                       |
| --------- | ------------------------ |
| 들여쓰기  | **탭** (`useTabs: true`) |
| 줄바꿈    | LF                       |
| 따옴표    | 큰따옴표                 |
| 세미콜론  | 있음                     |
| 후행 쉼표 | 항상 (`all`)             |

- **import 정렬 자동**: `builtin → external → internal → [parent, sibling, index]` 순으로 그룹핑된다. 손으로 정렬하지 않는다.
- **Tailwind 클래스 정렬 자동**: `className` 뿐 아니라 `cx`, `cva`, `twMerge`, `twJoin` 호출 안의 클래스 문자열도 정렬 대상이다. 클래스 순서를 임의로 바꿔도 포매터가 되돌린다.
- **대상은 코드만이 아니다.** `lefthook.yml` 의 pre-commit glob 이 `ts,tsx,js,mjs,json,css,md,yml,yaml` 이고 pre-push 는 `oxfmt --check .` 로 저장소 전체를 본다 — **마크다운과 YAML 도 포맷된다.** 문서를 고쳤으면 코드와 똑같이 포맷을 통과해야 push 된다.
  - 마크다운 한 줄에 단일 `~` 를 2개 이상 쓰면 oxfmt 가 취소선으로 바꾼다. 백틱으로 감싼다.
- **도구 버전은 lockfile 이 정한다. `pnpx` 로 도구를 부르지 말 것** — `pnpx` 는 `pnpm dlx` 라 레지스트리 최신본을 받아 쓴다. oxfmt 는 아직 0.x 라 마이너마다 출력이 달라지고, 사람마다 다른 버전을 돌리면 같은 파일이 왕복한다. **로컬은 `pnpm fmt`, 훅은 `pnpm exec oxfmt`, CI 는 `pnpm exec oxfmt --check .`** 로 전부 lockfile 이 고정한 버전(현재 `oxfmt@0.83.0`)을 쓴다.
  - **`.oxfmtrc.json` 의 `tabWidth: 2`·`printWidth: 120` 을 지우지 말 것**. 0.83 은 `.editorconfig` 의 `indent_size = 4` 를 읽어 탭 폭을 4 로 잡고 YAML 을 4칸으로 들인다 — 지우면 파일 200여 개가 다시 줄바꿈된다.
  - **마크다운 코드 블록도 import 정렬 대상이다.** 순서 자체가 설명인 예시(주석으로 단을 가르는 import 목록 등)는 블록 바로 위에 `<!-- prettier-ignore -->` 를 둔다 — `.ruler/30-package.md` 의 "스토리를 새로 만들 때" 예시가 그렇게 망가졌었다.
  - **`ruler` 는 `0.3.44` 정확 버전으로 묶었다.** `0.3.46` 은 표식이 없는 기존 `.bak` 을 만나면 `Refusing to use existing unverified backup file` 로 죽는다. `prepare` 가 실패해 이미 클론한 체크아웃의 `pnpm install` 이 깨진다.

## oxlint (`.oxlintrc.json`)

- `correctness` = **error**, `suspicious` = **warn**. 개별 `rules` 오버라이드는 현재 비어 있다.
- `pnpm lint` 는 `--fix` 를 포함한다. CI 는 `pnpm exec oxlint`(fix 없음)로 검사만 한다.
- 규칙을 끄고 싶으면 파일 안에 임의로 disable 주석을 흩뿌리지 말고, 정당한 이유와 함께 `.oxlintrc.json` 에서 조정할지 먼저 판단한다.

## .editorconfig

도구 설정이 없는 파일 타입에 적용된다: UTF-8, LF, 마지막 줄 개행, 기본 스페이스 4칸(JSON·CSS 는 2칸), max_line_length 120. JS/TS/MD/YAML 은 oxfmt 가 우선한다.

## 도구가 잡아주지 못하는 관례

### 생성물을 편집하지 않는다

아래는 전부 생성물이다. 소스를 고치고 재생성한다.

| 생성물                                  | 소스 / 재생성                                                                                                                                                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 루트 `AGENTS.md`·`CLAUDE.md` (+ `.bak`) | `.ruler/*.md` → `pnpm exec ruler apply` (gitignore)                                                                                                                                                                                                                                                                       |
| `src/tw.tokens.ts`                      | `src/styles/theme-names.css` 등의 `@theme` 블록 → `pnpm gen:tw-tokens` (**커밋된다.** 낡으면 `Tests/TwMergeContract` 의 `GeneratedTokenListsAreFresh` 가 잡는다. 생성기 출력은 oxfmt 를 안 거치므로 돌린 뒤 `pnpm fmt` 를 함께 돌린다 — 안 돌리면 토큰은 그대로인데 **포맷 전용 diff** 가 떠서 낡은 것으로 오해하기 쉽다) |
| `src/styles/tokens.css`                 | `src/theme/` 의 색 규칙과 크기 표 → `pnpm gen:tokens` (**커밋된다.** 낡으면 `Tests/ThemeSelectors` 의 `TokensAreFresh` 가 잡는다)                                                                                                                                                                                         |
| `docs/css-classes.md`                   | `src/css/recipes.ts` → `pnpm gen:css-docs` (**커밋된다.** 낡으면 `Tests/CssParity` 의 `ClassDocsAreFresh` 가 잡는다)                                                                                                                                                                                                      |
| `etc/develma-ui.api.md`                 | `dist/**/*.d.ts` → `pnpm build && pnpm api:report` (**커밋된다.** api-extractor 산출물이라 **oxfmt 를 태우면 안 된다** — `.prettierignore` 에 등록돼 있다. oxfmt 를 걸면 커밋 때 흘리고 다음 검사가 되돌려 게이트가 영구히 빨개진다)                                                                                      |
| `etc/develma-ui.package-contract.json`  | `package.json` 의 `exports`·`files`·`bin`·`peerDependencies` → 같은 명령 (**커밋된다.** 이쪽은 생성기가 oxfmt 를 **직접 부르므로** 훅과 충돌하지 않는다)                                                                                                                                                                  |
| `dist/`                                 | `pnpm build` (gitignore. CI 의 `build` 가 만든 것을 배포가 그대로 올린다)                                                                                                                                                                                                                                                 |
| `temp/`                                 | api-extractor 가 매 실행마다 리포트를 여기 쓰고 `etc/` 의 커밋된 것과 대조한다 (gitignore)                                                                                                                                                                                                                                |
| `storybook-static/`                     | `pnpm build-storybook` (gitignore)                                                                                                                                                                                                                                                                                        |

**생성물처럼 보이지만 손으로 고치는 것** — 헷갈리기 쉬우니 함께 적는다.

| 파일           | 왜 손으로 고치나                                                                                                                                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/index.ts` | `scripts/gen-barrel.ts` 는 **초안 생성기**다. 지금 파일은 그 기계적 목록을 사람이 좁혀 확정한 결과(내부 컨텍스트 제외 등, 파일 상단 주석 참고)라 다시 돌리면 그 조정이 날아간다. 생성기 자신이 결과 파일이 있으면 거부하고 `--force` 를 요구한다. |

### 주석

- 코드가 그대로 말하는 내용을 반복하지 않는다. **왜 그렇게 했는지**, 특히 비직관적인 선택의 근거를 남긴다. 이 저장소의 설정 파일(`lefthook.yml`·`pnpm-workspace.yaml`)은 그 근거를 주석으로 들고 있다 — 같은 밀도를 유지한다.
- 주석 언어는 그 파일의 기존 관례를 따른다(이 저장소는 한국어 주석이 다수다).
- **이미 사라진 과거 구현을 참조하는 주석은 남기지 않는다.** 지금 저장소에 없는 코드·파일·명령을 가리키는 주석은 제거 대상이다.

### 파일 배치

- 계층 규칙은 `.ruler/30-package.md` 의 "소스 계층 규칙" 이 정한다.
- 새 공용 유틸을 만들 때는 소비처보다 **아래 계층**에 둔다. 하위 계층이 상위를 import 하면 계층 역전이다.
