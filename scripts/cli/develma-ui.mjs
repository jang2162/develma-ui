#!/usr/bin/env node
// `develma-ui` — 소비처 생애주기 CLI. 서브커맨드는 `init`, `upgrade`, `theme`, `css` 다.
//
// ───────── 왜 기존 것을 흡수하지 않는가 ─────────
//
// `bin` 은 공개 API 다 — `docs/guides/versioning.md` 의 표가 "제거 = major" 라고 못박는다. 기존
// `develma-ui-issue`·`develma-ui-storybook` 을 서브커맨드로 흡수하고 원래
// 이름을 지우면 그 자체로 major 급이고, 그 이름을 `scripts` 나 CI 에 박아 둔 소비처가
// 깨진다. **추가는 minor 다** — 그래서 이번에는 우산을 하나 더하기만 한다.
//
// 별칭(`develma-ui issue` 등)을 여는 것도 addition 이라 가능하지만 하지 않는다 — 그 순간
// 진입점이 "4개 이름 + 3개 별칭"이 되어 표면이 오히려 복잡해진다. 통합은 1.0 때 볼 문제다.
import { runCss } from "./css.mjs";
import { runInit } from "./init.mjs";
import { runTheme } from "./theme.mjs";
import { runUpgrade } from "./upgrade.mjs";

const USAGE = `사용법: develma-ui <명령> [옵션]

명령
  init       이 프로젝트에 @develma/ui 를 붙인다 (의존성·안내·에이전트 포인터)
  upgrade    @develma/ui 버전을 올린다 — **올리기 전에** 그 사이 변경 목록을 보여준다
  theme      강조색 하나에서 앱의 색 파일을 만든다
  css        React 를 안 쓰는 앱의 폴더에 CSS 를 넣는다

옵션
  -h, --help   이 도움말

그 밖의 명령 (별도 bin — 이 우산에 흡수하지 않았다)
  develma-ui-storybook     이 프로젝트 테마로 카탈로그를 띄운다
  develma-ui-issue         변경 요청 이슈를 올린다`;

const [command, ...rest] = process.argv.slice(2);

if (!command || command === "-h" || command === "--help") {
	console.log(USAGE);
	process.exit(0);
}

if (command === "init") {
	runInit(rest);
} else if (command === "upgrade") {
	await runUpgrade(rest);
} else if (command === "theme") {
	runTheme(rest);
} else if (command === "css") {
	runCss(rest);
} else {
	console.error(`모르는 명령: ${command}`);
	console.error("");
	console.error(USAGE);
	process.exit(1);
}
