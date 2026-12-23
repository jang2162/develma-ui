# github-release/npm 바꿈

## 게시 잡은 의존성을 설치하지 않고 스크립트도 돌리지 않는다

바꾸는 절: `github-release/npm/01-manifest.md` 「어느 경로로 게시하든 도는 검사를 `prepack` 에 둔다」

게시 잡은 앞 잡이 만든 `dist` 를 받아 `--ignore-scripts` 로 올린다. `prepack` 은 두지 않는다. 판 검사는 `scripts/release-version.mjs` 가, 배포물 검사는 앞 잡의 `pnpm smoke` 가 한다. 손으로 게시하지 않는다.

- **Why:** 배포 권한을 가진 자리에서 남의 코드를 돌리지 않는다. 설치하지 않으므로 `prepare` 가 돌면 `lefthook` 을 찾다가 멈춘다.

## 게시 잡에는 의존성 설치를 두지 않는다

바꾸는 절: `github-release/npm/03-release.md` 「게시 잡에도 PR CI 와 같은 의존성 설치를 둔다」

시험은 게시 잡이 아니라 `release.yml` 이 부르는 `ci.yml` 에서 돈다. 게시 잡에는 설치도 시험도 없다.

- **Why:** 원본 절이 막으려는 것(게시 잡의 시험이 도구가 없어 죽는 것)이 여기에는 없다.

## `publishConfig.registry` 를 공개 npm 으로 적어 둔다

바꾸는 절: `github-release/npm/01-manifest.md` 「스코프 패키지는 `publishConfig.access: "public"` 을 두고, `publishConfig.registry` 는 두지 않는다」

```json
"publishConfig": { "access": "public", "registry": "https://registry.npmjs.org/" }
```

- **Why:** 이 패키지가 갈 곳은 공개 npm 하나다. 개발자 기계의 `~/.npmrc` 에 이 스코프를 다른 레지스트리로 돌린 줄이 있어도 엉뚱한 곳에 올라가지 않는다. 원본 절이 걱정하는 「다른 곳으로 게시하려는 설정이 무시되는 것」 이 여기서는 바라는 동작이다.
