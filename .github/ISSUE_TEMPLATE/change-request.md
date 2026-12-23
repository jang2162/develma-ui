---
name: 변경 요청
about: 결함, 바꿔 달라는 것, 질문
labels: ["종류::결함", "상태::분류대기"]
---

<!--
`@develma/ui` 변경 요청 템플릿.

이 파일은 **두 곳에서 읽힌다.** GitHub 의 새 이슈 화면과, tarball 에 실려 소비처에서 도는 `develma-ui-issue` 다.
tarball 로 나르면 네트워크가 필요 없고 설치된 버전과 짝이 맞는다.

아래 `develma-ui-issue:환경` 마커 사이는 CLI 가 통째로 갈아 끼운다. **마커를 지우면 CLI 가
죽는다**(조용히 넘어가지 않는다) — 템플릿이 바뀌었는데 CLI 가 옛 형태를 가정하는 것을 막는다.
-->

## 무슨 일이 있었나

<!-- 사람이 적는다. 한두 문단. 이 이슈는 공개된다. 앱 이름, 주소, 비밀값은 적지 않는다. -->

## 기대 / 실제

<!--
**에러 메시지가 없어도 되는 자리다.** `@develma/ui` 의 결함은 대개 에러가 안 난다 —
CSS 를 부르는 순서가 바뀌어도 `vite build` 는 EXIT 0 이고 화면만 다르다. "에러 로그"를 필수로 두면 가장 중요한 부류가 막힌다.
-->

|      |     |
| ---- | --- |
| 기대 |     |
| 실제 |     |

## 재현 절차

1.
2.
3.

## 환경

<!-- develma-ui-issue:환경 -->

**이 자리는 `develma-ui-issue` 가 채운다.** 손으로 적으면 틀린다 — 버전 해석 기준이 소비처
최상위이고, 래퍼를 경유해 들어오는 경우가 있다.

```bash
pnpm exec develma-ui-issue                       # 본문을 만들어 준다
pnpm exec develma-ui-issue --submit --title "…"  # 칸을 채운 뒤 올린다
```

<!-- /develma-ui-issue:환경 -->

## 내가 이미 확인한 것

- [ ] `@develma/ui/styles.css` 를 앱의 색 파일보다 **먼저** import 했다
- [ ] 색은 `--ui-*` 변수로만 덮었다
- [ ] `CHANGELOG.md` 와 `docs/manual/migration/` 에서 이미 다뤄진 건인지 봤다
