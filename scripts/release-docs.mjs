/**
 * 릴리스 문서 검사 — **문서를 안 쓰면 배포가 안 된다.** `release.yml` 이 다른 검사보다 먼저 돌린다.
 *
 * 1. `CHANGELOG.md` 의 **첫 번째** 버전 절이 이 태그의 버전인가
 * 2. `MINOR` 가 올랐으면 `docs/manual/migration/<이전>-to-<지금>.md` 가 있는가
 * 3. 그 문서가 비어 있지 않은가. 내용의 질은 안 본다
 * 4. **이 릴리스 절이** 그 문서를 링크하는가. 옛 절에 남은 경로는 세지 않는다
 *
 * `PATCH` 만 오르면 2·3·4 를 묻지 않는다. 이전 버전은 태그가 아니라 `CHANGELOG.md` 에서 읽는다. CI 는 저장소를
 * 얕게 받아서 앞의 태그가 안 보일 수 있다.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "..");
const CHANGELOG = resolve(REPO, "CHANGELOG.md");

const raw = process.argv[2] ?? process.env.GITHUB_REF_NAME ?? "";
const version = raw.replace(/^v/, "");
if (!/^\d+\.\d+\.\d+$/.test(version)) {
	console.error(`버전을 못 읽었다 — 인자나 GITHUB_REF_NAME 으로 'v1.2.3' 형태를 줄 것 (받은 값: ${raw || "(없음)"})`);
	process.exit(1);
}

if (!existsSync(CHANGELOG)) {
	console.error("CHANGELOG.md 가 없다.");
	process.exit(1);
}

const changelog = readFileSync(CHANGELOG, "utf8");

// `## Unreleased` 같은 비-버전 절은 건너뛴다 — 버전 절만 순서대로 모은다.
// `index` 를 함께 들고 있는 이유는 아래 4번에서 **절을 잘라야** 하기 때문이다.
const versionHeadings = [...changelog.matchAll(/^## +(\d+\.\d+\.\d+)\s*$/gm)];
const versions = versionHeadings.map((m) => m[1]);

if (versions[0] !== version) {
	console.error(
		`CHANGELOG.md 의 첫 버전 절이 '${versions[0] ?? "(없음)"}' 인데 태그는 '${version}' 이다.\n` +
			`→ '## ${version}' 절을 CHANGELOG.md 맨 위(Unreleased 아래)에 쓴다.`,
	);
	process.exit(1);
}

const previous = versions[1];
if (!previous) {
	console.log(`릴리스 문서 확인 — '## ${version}' 절이 있다. 첫 릴리스라 마이그레이션 문서는 면제.`);
	process.exit(0);
}

const minorOf = (v) => v.split(".").slice(0, 2).join(".");
const [from, to] = [minorOf(previous), minorOf(version)];

if (from === to) {
	console.log(`릴리스 문서 게이트 통과 — '## ${version}' 절 확인. PATCH 릴리스라 마이그레이션 문서는 면제.`);
	process.exit(0);
}

// 파일명을 버전 **쌍**으로 두는 이유: 0.x 에서 caret 은 MINOR 를 안 넘으므로 소비처가 걸린
// 자리는 항상 `0.<MINOR>` 이고, 이동 단위도 그 자리다. PATCH 자리는 이름에 안 넣는다.
const rel = `docs/manual/migration/${from}-to-${to}.md`;
if (!existsSync(resolve(REPO, rel))) {
	console.error(
		`MINOR 가 올랐는데(${previous} → ${version}) ${rel} 이 없다.\n` +
			"→ 소비처가 '언제 올려도 되는지' 판단할 근거다. docs/manual/migration/0.6-to-0.7.md 를 본으로 쓴다.",
	);
	process.exit(1);
}

// 존재만 보면 `touch` 한 0바이트 파일이 통과한다(실증). 내용이 있는지까지 본다.
const MIN_CONTENT_LINES = 5;
const contentLines = readFileSync(resolve(REPO, rel), "utf8")
	.split("\n")
	.filter((l) => l.trim());
if (contentLines.length < MIN_CONTENT_LINES) {
	console.error(
		`${rel} 이 사실상 비어 있다 — 내용이 있는 줄 ${contentLines.length}줄(최소 ${MIN_CONTENT_LINES}줄).\n` +
			"→ 파일만 만들어 게이트를 넘기는 것을 막는 검사다. docs/manual/migration/0.6-to-0.7.md 를 본으로 쓴다.",
	);
	process.exit(1);
}

// **이 릴리스 절 안에서만** 찾는다. 파일 전체를 보면 옛 절에 남은 경로 문자열로도
// 통과해 버린다(실증) — 그건 "이 릴리스의 이동 절차를 링크했다"가 아니다.
//
// 끝은 **다음 `## ` 아무거나**로 잡는다(다음 *버전* 절이 아니라). 사이에 버전이 아닌
// `## ` 절이 끼면 그것까지 이 릴리스의 것으로 세게 되기 때문이다.
const sectionStart = versionHeadings[0].index;
const rest = changelog.slice(sectionStart + 1);
const nextHeading = rest.search(/^## /m);
const section = nextHeading === -1 ? changelog.slice(sectionStart) : rest.slice(0, nextHeading);

if (!section.includes(rel)) {
	console.error(
		`${rel} 이 있는데 CHANGELOG.md 의 '## ${version}' 절이 그것을 링크하지 않는다 — 고아 문서가 된다.\n` +
			"→ 그 절 안에 링크를 넣을 것(다른 절에 있는 것은 세지 않는다).",
	);
	process.exit(1);
}

console.log(`릴리스 문서 게이트 통과 — '## ${version}' 절 · ${rel}(${contentLines.length}줄) · 그 절의 링크 확인.`);
