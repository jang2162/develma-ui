# 기여하기

버그와 바꿔 달라는 것은 [이슈](https://github.com/jang2162/develma-ui/issues/new/choose)로 올린다. 새 부품이나 모양이 바뀌는 일은 고치기 전에
이슈에서 먼저 이야기한다. 한 앱만의 사정이면 넣지 않을 수 있다([새 부품의 기준](docs/guides/design-system.md#새-부품)).

_Issues and pull requests in English are welcome._

## 준비

Node 26 과 pnpm 12 가 필요하다. [mise](https://mise.jdx.dev) 를 쓰면 `mise.toml` 이 맞춰 준다.

```bash
mise trust && mise install                 # mise 를 쓸 때만
pnpm install
pnpm exec playwright install chromium      # 시험에 쓴다
pnpm storybook                             # http://localhost:6006
```

`pnpm install` 이 git 훅을 심는다. 커밋할 때 포맷, 린트, 타입을 보고, 밀 때 배포물까지 확인한다(1–2분).

## 폴더

| 폴더              | 무엇                                                |
| ----------------- | --------------------------------------------------- |
| `src/primitives/` | 단추, 입력처럼 혼자 쓰는 부품                       |
| `src/components/` | 부품을 모아 만든 것(표, 옆 메뉴, 확인 창)           |
| `src/form/`       | 라벨, 설명, 오류를 잇는 `Field`                     |
| `src/theme/`      | 색을 만드는 규칙과 크기 표                          |
| `src/css/`        | React 없이 쓰는 `.ui-*` 클래스의 목록               |
| `src/stories/`    | 문서이자 시험. `Tests/` 는 시험만 있다              |
| `scripts/`        | 앱이 쓰는 명령(`cli/`), 배포물 확인(`smoke/`), 빌드 |

## 확인

```bash
pnpm typecheck
pnpm test                     # Chromium. 입력, 표, CSS, 링크를 고쳤으면 아래 둘도
pnpm test:webkit              # 먼저: pnpm exec playwright install webkit firefox
pnpm test:firefox
pnpm build && pnpm api:check  # 공개 API 가 바뀌었으면 pnpm api:report 로 다시 만들고 차이를 읽는다
pnpm smoke                    # 배포물을 저장소 밖 앱에 설치해 본다
```

PR 을 열면 GitHub Actions 가 같은 것을 돌린다.

## 지킬 것

- 시험은 `src/stories/` 의 스토리에 `play` 로 쓴다. 클래스가 아니라 **계산된 값**을 잰다.
- 고친 것을 되돌렸을 때 그 시험이 실패하는지 본다.
- 색과 크기는 `--ui-*` 변수로만 쓴다. 규칙은 [docs/guides/design-system.md](docs/guides/design-system.md) 에 있다.
- 앱에 보이는 변화는 `CHANGELOG.md` 의 `## Unreleased` 에 적는다.
- 자세한 관례는 [.ruler/](.ruler) 에 있다. 코딩 에이전트도 같은 것을 읽는다(`pnpm install` 이 `AGENTS.md` 로 펼친다).
- `.guideline/` 은 여러 저장소가 함께 쓰는 에이전트 지침의 사본이라 고치지 않는다. 이 저장소만의 규칙은 `.ruler/*.md` 에 쓰고
  `pnpm exec guideline apply` 를 돌린다.

기여한 것은 [MIT 라이선스](LICENSE)로 배포된다.
