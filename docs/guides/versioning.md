# 버전 정책 — `@develma/ui` 는 무엇을 SemVer 로 재는가

## 왜 이 문서가 필요한가

`@develma/ui` 는 디자인 시스템이다. 일반 라이브러리와 달리 **API 가 안 바뀌어도 화면이 바뀔 수 있다**
— 색 규칙 하나, 컴포넌트 리터럴 기본값 하나를 고치면 타입은 그대로인데 소비처 화면이
달라진다. SemVer 의 원래 정의("API 호환성")를 그대로 적용하면 이런 변경이 patch 로 새 나가고,
소비처는 `^0.1.0` 같은 caret 범위에서 **아무것도 안 바꿨는데 조용히** 새 화면을 받는다.

그래서 이 문서가 재는 축은 둘이다 — **"소비처 코드가 깨지는가"** 와 **"소비처 화면이 바뀌는가"**.
전자만 SemVer 의 API 호환성과 일치하고, 후자는 이 패키지가 디자인 시스템이라서 추가되는 축이다.

## 세 단계의 정의

| 단계      | 무엇                                                                                                                                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **major** | 소비처 코드가 안 돌거나 타입이 깨진다 — 배럴 export 제거·개명, 컴포넌트 prop 제거·타입 좁힘, 시멘틱 토큰 이름 제거·변경, `exports` 경로 제거, CLI 인자 변경  |
| **minor** | **화면이 바뀐다** — `src/theme/` 의 색 규칙이나 크기 표 변경, 컴포넌트 리터럴 기본값 변경, 간격·크기 조정. 그리고 새 컴포넌트·새 prop·새 `exports` 경로 추가 |
| **patch** | 화면도 API 도 안 바뀐다 — 버그 수정, 내부 리팩터, 접근성 속성 보강, 문서                                                                                     |

### 왜 시각 변경이 patch 가 아닌가

색 하나 바꾼 것을 patch 로 내면 소비처가 caret 범위(`^0.1.0` 이든 `^1.2.3` 이든)에서 **조용히**
받아 화면이 달라진다. 일반 라이브러리라면 "동작은 같은데 내부 구현이 바뀐" 수준으로 넘어가지만,
디자인 시스템에서 화면이 달라지는 것은 소비처 입장에서 실질적 breaking 이다 — 리뷰도 못 받고
배포된 화면이 바뀐다. 그래서 화면이 바뀌는 변경은 API 가 그대로여도 minor 로 취급해, 소비처가
**명시적으로 버전을 올릴 때만** 받게 한다.

새 컴포넌트·새 prop·새 `exports` 경로를 minor 에 두는 것은 일반 SemVer 관행과 같다 — 추가는
기존 소비처를 깨지 않지만, 아무것도 안 하고 받아도 되는 patch 보다는 무거운 변경이라서다.

## 0.x 동안의 매핑

아래 예는 `0.4.2` 를 기준으로 든다. SemVer 의 필드명은 0.x 구간에서도 그대로 `MAJOR.MINOR.PATCH` 다 —
이름 자체가 바뀌지는 않는다. 다만 이 구간에서는 `MAJOR` 가 항상 `0` 으로 고정돼 있어 실질적으로
쓸 수 있는 레버가 `MINOR` 와 `PATCH`(`0.MINOR.PATCH`) 둘뿐이고, **`MINOR` 자리의 의미가 1.0
이후와 달라진다** — 통상의 minor 급뿐 아니라 major 급 변경까지 그 자리로 받는다.

- **major 급과 minor 급을 합쳐 `MINOR` 를 올리는 것(minor bump)으로** 내보낸다 — "코드가
  깨진다"와 "화면이 바뀐다"를 0.x 동안은 같은 자리에 싣는다는 뜻이다. `0.4.2` 기준으로는
  다음 릴리스가 `0.5.0` 이 되는 식이다
- **patch 급만 `PATCH` 를 올린다** — `0.4.2` 기준으로는 `0.4.3`·`0.4.4`…이고, 다음 minor
  bump(`0.5.0`) 이후에는 `0.5.1`·`0.5.2`… 로 자리가 옮겨간다. 즉 이 규칙은 "몇 번째 자리인가"가
  아니라 "`PATCH` 필드인가"로 항상 판단한다
- 릴리스 노트가 **둘 중 어느 쪽인지 반드시 밝힌다** — "코드가 깨진다"인지 "화면이 바뀐다"인지.
  `MINOR` 가 올랐다는 숫자만으로는 소비처가 구분할 수 없기 때문이다
- **`1.0.0` 으로 올리는 시점**: 실제 소비 프로젝트가 붙어 계약이 검증된 뒤. 그 전까지는 0.x 를
  유지한다

## 소비처가 알아야 할 것 — `^0.4.0` 은 0.4.x 만 받는다

npm 의 caret(`^`) 범위는 **1.0.0 미만에서는 patch 만** 허용한다. 즉 `^0.4.0` 은 `0.4.0` ~
`0.4.x` 까지만 받고, `0.5.0`(minor bump)은 범위 밖이라 자동으로 받지 않는다. 이는 1.0 이후의
"`^1.2.3` 은 `1.x.x` 전부를 받는다"와 다른 동작이다.

따라서 이 저장소의 0.x 매핑과 합쳐 읽으면:

- **`PATCH` 만 오른 버전**(`0.4.2` 기준 `0.4.3`·`0.4.4`…) → 소비처는 **자동으로** 받는다
  (caret 범위 안)
- **`MINOR` 가 오른 버전**(`0.4.2` 기준 `0.5.0`, "코드가 깨지거나 화면이 바뀜") → 소비처가
  **명시적으로 버전을 올려야** 받는다(caret 범위 밖)

**이게 의도된 것이다.** 화면이 바뀌거나 코드가 깨지는 변경을 소비처가 리뷰 없이 받는 사고를
0.x 구간에서부터 caret 의 기본 동작으로 막는다.

## 무엇이 공개 API 인가

아래를 건드리면 위 표(major/minor)의 대상이다.

| 무엇                   | 어디                                                                                                                                                                    | 건드리면                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 배럴 export            | `src/index.ts`                                                                                                                                                          | 제거·개명 = major, 추가 = minor                                                                           |
| `exports` 경로         | `.` · `./theme` · `./theme-watch.js` · `./theme-boot.js` · `./styles.css` · `./tokens.css` · `./components.css` · `./tailwind.css` · `./icons/*.svg` · `./package.json` | 경로 제거 = major, 경로 추가 = minor                                                                      |
| `bin` (CLI)            | `develma-ui` (서브커맨드 `init`·`upgrade`·`theme`·`css`) · `develma-ui-storybook` · `develma-ui-issue`                                                                  | 인자 형태 변경·종료코드 계약 변경·CLI 제거 = major, 인자 추가(하위 호환)·CLI 추가·서브커맨드 추가 = minor |
| `files`                | `CHANGELOG.md` · `THIRD_PARTY.md` · `dist` · `src` · `scripts/color-math.mjs` · `scripts/cli` · `.github/ISSUE_TEMPLATE`                                                | 경로 제거 = major(`bin` 이 찾는 형제 모듈이 빠지면 CLI 가 죽는다), 경로 추가 = minor                      |
| `peerDependencies`     | `react`·`react-dom`·`react-aria`·`react-aria-components` (필수) · `tailwindcss`·storybook 툴체인 6종 (optional)                                                         | 하한 상향·필수화(optional 해제)·제거 = major, 새 optional peer 추가·하한 유지 = minor                     |
| 토큰 이름              | `src/styles/tokens.css` 의 `--ui-*` 와 `tailwind.css` 의 `--color-ui-*`. `--_ui-*` 는 내부용이라 아니다                                                                 | 이름 제거·변경 = major, 이름 추가 = minor. **값** 변경은 화면이 바뀌므로 minor                            |
| CSS 클래스             | `components.css` 의 `.ui-*` 와 `data-ui-*` 속성(`Foundations/CSS`)                                                                                                      | 이름 제거·변경, 견본 HTML 의 구조 변경 = major, 추가 = minor                                              |
| 컴포넌트 prop 타입     | `src/primitives/**`·`src/form/**`·`src/components/**` 의 공개 컴포넌트                                                                                                  | 제거·타입 좁힘 = major, 추가 = minor                                                                      |
| 컴포넌트 리터럴 기본값 | 위와 동일 파일들의 `defaultProps`/기본 인자                                                                                                                             | 값 변경 = minor (화면이 바뀜)                                                                             |
| 색 규칙과 크기 표      | `src/theme/createTheme.ts`, `src/theme/density.ts`                                                                                                                      | 값 변경 = minor (화면이 바뀜)                                                                             |

`files` 와 `peerDependencies` 가 표에 있는 이유는 **소비처 코드가 그것으로 깨지기 때문**이다.
`files` 는 tarball 에 무엇이 실리는가이고, `bin` 대상 파일은 packlist 가 `files` 와 무관하게
강제 포함하지만 그 **형제 모듈**(`story-groups.mjs`·`storybook-config.mjs`·`issue-contract.mjs`·
`issue-gh.mjs`·`init.mjs`·`upgrade.mjs`·`version-probe.mjs`·`pointer.mjs`·`changelog.mjs`)은
그렇지 않다 — `scripts/cli` 가 `files` 에서 빠지면 CLI 가 소비처에서
죽는다. `.github/ISSUE_TEMPLATE` 도 같은 부류다: `develma-ui-issue` 가
읽는 이슈 템플릿이 그 아래 있고 `bin` 강제 포함의 보호를 받지 못한다.

`peerDependencies` 는 하한을 올리는 순간 그 아래 버전에 고정된 소비처의 설치가 깨지므로
하한 상향이 major 다. 반대로 **optional peer 를 새로 더하는 것은 minor** 다 — pnpm 이 optional
peer 를 자동 설치하지 않으므로 기존 소비처의 설치 그래프가 움직이지 않는다.

`src` 가 `files` 에 있어 `src/**` 는 전부 tarball 에 실리지만, 실린다고 공개 API 가 되는 것은
아니다 — `exports` 가 서브패스를 막으므로 소비처는 `@develma/ui/src/...` 로 import 할 수 없다.
`src/stories/story-groups.ts` 가 정확히 그 자리다: 배포물 안에 있지만 읽는 것은 우리 CLI 뿐이라
`exports` 경로 계약이 아니고, 위 표의 판단 대상도 아니다.

토큰 이름이 공개 API 인 이유는 앱의 CSS 가 그 이름을 부르기 때문이다. React 없는 앱은 `.ui-*` 클래스와 견본의 HTML 구조까지
자기 저장소에 적으므로 그것도 계약이다.

버전을 실제로 올리고 배포하는 순서는 `docs/guides/releasing.md` 에 있다.
