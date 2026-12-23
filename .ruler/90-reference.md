# 이 저장소의 참조 문서

아래 작업을 할 때는 **시작하기 전에** 그 문서를 읽는다. 저절로 주입되지 않는다.

| 언제                                                       | 읽을 문서                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------- |
| 부품의 색, 크기, 모양을 고치거나 새 부품을 만들 때         | `docs/guides/design-system.md`                                         |
| 순수 CSS 의 클래스와 견본을 찾을 때                        | `docs/manual/css-classes.md` — 생성물. `pnpm gen:css-docs`             |
| 버전을 올릴 때, 변경이 major·minor·patch 중 무엇인지 볼 때 | `docs/guides/versioning.md` — **"화면이 바뀌는가"가 따로 있는 축**이다 |
| 배포할 때                                                  | `docs/guides/releasing.md`                                             |
| 릴리스에 무엇이 들어갔는지 볼 때, 릴리스 노트를 쓸 때      | `CHANGELOG.md`                                                         |
| 앱이 버전 사이를 옮기는 절차                               | `docs/manual/migration/<이전>-to-<지금>.md`                            |
| 앱이 이 패키지를 설치하고 설정하는 방법                    | `README.md` — 공개 API 를 바꾸면 여기가 어긋나지 않는지 본다           |
| 올라온 이슈를 분류하고 닫을 때                             | `docs/guides/issue-roundtrip.md`                                       |
| CI 가 무엇을 언제 돌리는지                                 | `.github/workflows/`                                                   |
| 로컬 훅이 커밋과 push 를 무엇으로 막는지                   | `lefthook.yml`                                                         |
| 의존성 버전이 왜 그 값인지                                 | `pnpm-workspace.yaml` 의 주석                                          |

새 문서를 만들었으면 이 표에 한 줄 더한다.
