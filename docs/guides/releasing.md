# 배포 절차

`v<버전>` 태그를 밀면 GitHub Actions(`.github/workflows/release.yml`)가 검사하고, 빌드하고, npm 에 **바로 공개한다.** 중간에 사람의
승인이 없다. **공개한 버전은 되돌리기 어려우니 태그를 밀기 전에 `main` 의 CI 와 연습이 통과한 것을 본다.**

## 매번 하는 일

1. `CHANGELOG.md` 의 `## Unreleased` 내용을 새 `## <버전>` 절로 옮긴다. 어느 자리를 올릴지는 `docs/guides/versioning.md` 로 정한다.
2. `MINOR` 가 오르면 `docs/manual/migration/<이전>-to-<지금>.md` 를 쓰고 그 절에서 절대 주소로 링크한다.
3. `package.json` 의 `version` 을 올려 커밋하고 `main` 에 넣는다.
4. 그 커밋의 CI 와 연습(`gh workflow run release.yml`)이 끝까지 통과한 것을 보고 태그를 만들어 민다. 관리자만 할 수 있다.

   ```bash
   git tag -a v0.7.1 -m "0.7.1"
   git push origin v0.7.1
   ```

5. 워크플로가 끝나면 공개됐는지 본다. 몇 분은 안 보일 수 있다. 다시 배포하지 말고 기다린다.

   ```bash
   npm view @develma/ui@0.7.1 version dist.attestations
   ```

   pnpm 12 는 나온 지 하루가 안 된 버전을 스스로 고르지 않는다. `pnpm add @develma/ui` 만 하면 앞 버전이 들어온다. 그날 올리는 앱은
   `develma-ui upgrade --yes` 를 쓰거나 버전을 적는다(`pnpm add @develma/ui@0.7.1`).

6. `pnpm issue:close --released <버전>` 으로 실려 나간 이슈를 닫는다.

다음 가운데 하나라도 걸리면 공개하기 전에 멈춘다. 그때는 태그를 지우고 고친 뒤 다시 만든다.

- 태그, `package.json`, `dist/build.json` 의 버전이 서로 다르다.
- 태그를 단 커밋이 `main` 에 없다.
- 그 버전이 npm 에 이미 있다.
- 1이나 2가 빠졌다.

잘못 나간 버전은 지우지 않고 고친 다음 버전을 낸다. 지워도 같은 번호는 다시 쓸 수 없다. 문제 버전에는 안내를 단다.

```bash
npm deprecate @develma/ui@0.7.1 "<사유>. 0.7.2 를 쓴다"
```

## 연습

같은 길을 가되 npm 에 아무것도 올리지 않는다(`--dry-run`). 배포 신원과 `npm` 환경도 받지 않는다. 이미 공개한 버전이면 npm 이 거절하므로
번호를 하나 올려 본다.

- `package.json` 의 버전이나 배포 스크립트를 바꾼 PR 에서 저절로 돈다.
- 손으로 부르려면 `gh workflow run release.yml` 이다.

연습은 아래의 「이틀 안에 첫 배포」에 들지 않는다.

## 인증 — 토큰을 두지 않는다

npm 의 [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) 을 쓴다. GitHub Actions 가 그때그때 짧은 인증을 받아 올리므로
저장소에 npm 토큰이 없다. 출처 증명(provenance)도 저절로 붙는다. npm 쪽 설정은 이렇다.

| 항목             | 값                    |
| ---------------- | --------------------- |
| 저장소           | `jang2162/develma-ui` |
| 워크플로 파일    | `release.yml`         |
| GitHub 환경 이름 | `npm`                 |
| 허용             | `npm publish`         |

**설정하고 이틀 안에 첫 배포가 성공해야 한다.** 넘기면 설정이 만료되어 지우고 다시 만들어야 한다.

## 맨 처음 한 번

`@develma/ui` 는 2026-12-23 에 이 순서로 첫 배포를 마쳤다. 설정을 다시 만들거나 새 패키지를 낼 때 본다.

npm 은 **이미 있는 패키지에만** Trusted Publishing 을 걸 수 있다. 그래서 **이름 만들기, `npm trust`, 첫 배포** 순서로 한다. npm 11.15
이상이 필요하다. 첫 배포는 올려 두고 승인하는 방식으로 했고, `0.8.0` 부터 바로 공개한다.

> **이름을 만들려고 올려 둔 버전을 거절(`npm stage reject`)하지 않는다.** 정식 버전이 하나도 없을 때 거절하면 npm 이 패키지 이름까지
> 지운다(Unpublished). 그 뒤 `npm trust` 는 404 로 실패하고, 지워진 버전 번호는 다시 쓸 수 없다.

1. GitHub 저장소의 설정을 한다.
   - Settings → Environments 에 `npm` 을 만들고, 배포할 수 있는 태그를 `v*` 로 제한한다.
   - Settings → Rules 에 `v*` 태그의 ruleset 을 만든다. 만들기, 바꾸기, 지우기를 관리자만 할 수 있게 한다. 워크플로 안의 검사는 그
     태그 커밋의 것이 돌아서, 검사를 지운 커밋에 태그를 달면 뚫린다. ruleset 이 그것을 막는다.
   - Settings → Security 에서 비공개 취약점 신고(Private vulnerability reporting)를 켠다. 안 켜면 `SECURITY.md` 의 링크가 안 된다.
   - `pnpm issue:labels --sync` 로 이슈 라벨을 만든다.
2. npm 계정에 2단계 인증을 켜고 `npm login` 을 한다. 계정이 `develma` 조직에 쓰기 권한을 가져야 한다.
3. 빈 폴더에서 이름만 만든다. npm 이 자리 표시용 `0.0.0-stage` 를 공개하고, `0.0.1` 은 올려 둔 채로 남는다. **승인도 거절도 하지 않는다.**

   ```bash
   mkdir /tmp/develma-ui-name && cd /tmp/develma-ui-name
   echo '{"name":"@develma/ui","version":"0.0.1","license":"MIT"}' > package.json
   npm stage publish --access public
   npm view @develma/ui versions       # 이름이 생겼는지 본다
   ```

   만든 직후 1분쯤은 `npm view` 가 404 일 수 있다. 다시 올리지 말고 기다린다.

4. Trusted Publishing 을 건다. 404 가 나오면 이름이 아직 없거나 지워진 것이다.

   ```bash
   npm trust github @develma/ui --repo jang2162/develma-ui --file release.yml --env npm --allow-publish
   ```

5. 이틀 안에 위 「매번 하는 일」의 4와 5를 한다.
6. 공개된 뒤 npm 의 패키지 설정에서 Publishing access 를 「Require two-factor authentication and disallow tokens」로 바꾼다.

### 이름이 지워졌을 때

3을 다시 하되 버전 번호를 올린다. 이 패키지도 `0.0.1` 을 거절했다가 이름이 지워져 `0.0.2` 로 다시 만들었다.

### 남아 있는 `0.0.2`

이름을 만들 때 올린 `0.0.2` 가 아직 `staged` 로 남아 있다. **승인도 거절도 하지 말고 그대로 둔다.** 정식 버전이 있을 때는 거절해도 이름이
안 지워지는지 확인하지 못했다. 남아 있어도 앱이 설치하는 버전에는 영향이 없다.
