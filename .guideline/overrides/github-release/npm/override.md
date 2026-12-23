# github-release/npm 바꿈

## 올려 두기만 하고 사람이 npm 에서 승인한다

바꾸는 절: `github-release/npm/02-publish-job.md` 「pnpm 워크스페이스는 설치 뒤 `pnpm pack` 한 tarball 을 올린다」

게시 잡은 `npm publish` 가 아니라 `npm stage publish --ignore-scripts` 를 폴더에서 바로 부른다. 관리자가 npm 에서 승인해야 공개된다. Trusted Publisher 에는 `npm stage publish` 만 허용하고 `npm publish` 는 끈다. 순서와 명령은 `docs/guides/releasing.md` 가 정본이다.

- **Why:** 공개한 버전은 되돌리기 어려워 사람이 한 번 본다. 단일 패키지이고 `workspace:` 의존이 없어 미리 팩할 까닭이 없다.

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
