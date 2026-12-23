#!/usr/bin/env node
// 소비처가 `@develma/ui` 저장소에 **재현 가능한** 변경 요청 이슈를 올리는 CLI.
//
// ───────── 왜 SKILL 이 아니라 `bin` 인가 ─────────
// Claude Code 의 스킬 탐색 경로는 전역 `~/.claude/skills/` · 프로젝트 `<repo>/.claude/skills/` ·
// 마켓플레이스 플러그인 셋뿐이고 **`node_modules` 를 스킬 소스로 더하는 설정 키가 없다**(실측).
// 즉 "패키지에 실어 배포"는 스킬로는 원리적으로 성립하지 않는다. 전역에 두면 에이전트별·
// 머신별로 갈리고 리뷰도 버전 관리도 안 된다. 소비처마다 사본을 커밋하면 사본이 갈라진다. 남는 길이 `bin` 이다.
//
// 대가는 **자동으로 안 불려진다**는 것이다 — 이름을 알아야 한다. 그래서 `README.md` 의
// 소비처가 읽는 자리에 이 명령을 넣었다.
//
// ───────── 이 CLI 가 하는 일은 "사실 수집"이다 ─────────
// 판단(무엇이 기대이고 무엇이 실제인가)은 사람이 적는다. 기계가 맡는 것은 **사람이 틀리기
// 쉬운 것**뿐이다 — 버전과 그 해석 기준.
//
// 그 수집은 어렵고(기준점이 둘이고 소박한 방법이 둘 다 막힌다) `develma-ui upgrade` 도 똑같이
// 필요로 하므로 **`version-probe.mjs` 한 곳**에 있다 — 근거 전문은 그 파일 상단 주석.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { GITHUB_HOST, kindLabels, labelByName, PROJECT_URL, REPO_PATH } from "./issue-contract.mjs";
import { hasGh, isAuthed, repoApi, verifyTarget } from "./issue-gh.mjs";
import { collect, findRoots, pnpmVersion } from "./version-probe.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(HERE, "../..");
const TEMPLATE = join(PACKAGE_ROOT, ".github/ISSUE_TEMPLATE/change-request.md");
const MARKER_OPEN = "<!-- develma-ui-issue:환경 -->";
const MARKER_CLOSE = "<!-- /develma-ui-issue:환경 -->";

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

const USAGE = `사용법: develma-ui-issue [옵션]

  @develma/ui 저장소(${PROJECT_URL})에 올릴 변경 요청 본문을 만든다.
  버전·소비처 형태·번들러는 이 명령이 수집한다 — 손으로 적으면 틀린다.

옵션
  -t, --title <제목>   이슈 제목 (--submit 에 필요)
  -k, --kind <라벨>    ${kindLabels()
		.map((label) => label.name)
		.join(" | ")}
                       (기본 종류::결함)
      --submit         채워 둔 본문을 올린다. 없으면 만들기만 한다
  -o, --output <경로>  본문을 쓸 위치 (기본 node_modules/.cache/develma-ui-issue/issue.md)
  -h, --help           이 도움말

  올리려면 gh 가 필요하다. 없어도 본문은 만들어지므로 웹 UI 에 붙여넣을 수 있다.`;

// ── 인자 ────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
let title;
let kind = "종류::결함";
let submit = false;
let outputArg;

for (let i = 0; i < argv.length; i++) {
	const arg = argv[i];

	if (arg === "-h" || arg === "--help") {
		console.log(USAGE);
		process.exit(0);
	} else if (arg === "-t" || arg === "--title") {
		title = argv[++i];
	} else if (arg === "-k" || arg === "--kind") {
		kind = argv[++i];
	} else if (arg === "--submit") {
		submit = true;
	} else if (arg === "-o" || arg === "--output") {
		outputArg = argv[++i];
	} else {
		die(`모르는 인자: ${arg}`, "", USAGE);
	}
}

// 보고자가 고를 수 있는 것은 `종류::` 뿐이다 — 등급(`영향::`)은 사람이 분류할 때 붙인다.
// 자동 등급 판정을 열지 않는 것은 이 저장소가 Changesets 를 버린 것과 **같은 근거**다.
if (!kindLabels().some((label) => label.name === kind)) {
	die(
		`--kind 값이 라벨 체계에 없다: ${kind}`,
		`→ 쓸 수 있는 것: ${kindLabels()
			.map((label) => label.name)
			.join(" · ")}`,
		"",
		"등급(영향::)은 여기서 못 고른다 — 사람이 분류할 때 붙인다.",
	);
}

// ── 기준점 둘 ───────────────────────────────────────────────────────
// 번들러는 앱 기준, 버전은 워크스페이스 최상위 기준 — 근거는 `version-probe.mjs` 상단.
const roots = findRoots();
if (!roots) die("package.json 을 찾지 못했다 — 소비 프로젝트 디렉터리에서 실행할 것.");

const { appRoot, wsRoot, isWorkspace } = roots;

// ── 버전 수집 ───────────────────────────────────────────────────────
const ui = collect("@develma/ui", wsRoot);

if (ui.versions.length === 0) {
	die(
		`이 프로젝트에서 @develma/ui 를 찾지 못했다 (기준: ${wsRoot}).`,
		"소비 프로젝트가 아니거나 아직 설치되지 않았다 — pnpm install 후 다시 실행할 것.",
	);
}

// ── 번들러 ──────────────────────────────────────────────────────────
// **앱 기준**이다(버전과 기준점이 다르다 — 상단 주석). 못 찾으면 막지 않고 그대로 적어
// 보낸다: 처리하는 쪽이 "Vite 가 아닐 수도 있다"를 알아야 하기 때문이다. Next.js·webpack
// 소비처는 이 저장소 전체가 미검증 영역이다.
const BUNDLERS = [
	["Vite", ["vite.config.ts", "vite.config.js", "vite.config.mjs", "vite.config.mts"]],
	["Next.js — **미검증 영역**", ["next.config.js", "next.config.mjs", "next.config.ts"]],
	["webpack — **미검증 영역**", ["webpack.config.js", "webpack.config.mjs", "webpack.config.ts"]],
];

let bundler = `확인 못 함 — \`${relative(wsRoot, appRoot) || "."}\` 에 설정 파일이 없다. 직접 적을 것`;
for (const [label, files] of BUNDLERS) {
	const hit = files.find((file) => existsSync(join(appRoot, file)));
	if (hit) {
		bundler = `${label} (\`${join(relative(wsRoot, appRoot) || ".", hit)}\`)`;
		break;
	}
}

// ── 환경 표 ─────────────────────────────────────────────────────────
//
// **공개 저장소의 이슈에 그대로 올라간다.** 앱과 패키지의 이름, 이 컴퓨터의 절대 경로는 넣지 않는다.
//
// **`via` 가 비었다고 "직접 의존" 이 아니다.** `pnpm why` 가 돌았으면 dependents 를 실제로
// 훑은 결과라 비어 있는 것이 곧 직접 의존이지만, 폴백(`node_modules 탐색`)은 **경유를 아예
// 안 본다** — 거기서 "직접 의존" 이라고 쓰면 재지 않은 것을 잰 것처럼 적는 것이 된다.
const pkgVersion = (info) => {
	if (info.versions.length === 0) return "**찾지 못함**";
	const chain = info.via.length
		? " — 다른 패키지를 거쳐 들어왔다"
		: info.how === "pnpm why"
			? " — 직접 의존"
			: " — 경유 정보 없음(탐색으로 찾았다)";
	return `**${info.versions.join(" · ")}**${chain}`;
};

// 마커는 **출력에 남기지 않는다.** 생성된 본문은 한 번 쓰고 마는 산출물이고(다시 돌리면
// 템플릿에서 새로 만든다), 이슈에 남은 마커는 "이 자리는 CLI 가 채운다"는 안내가 사람에게
// 다시 필요한 것처럼 보이게 한다. 스모크 판정 `I:issue` 가 마커가 실제로 소비됐는지 본다.
const envTable = [
	`> 이 표는 \`develma-ui-issue\` 가 수집했다 — 손으로 적지 않았다.`,
	"",
	"| 항목 | 값 |",
	"| --- | --- |",
	`| 소비처 형태 | ${isWorkspace ? "pnpm 워크스페이스" : "단일 패키지"} |`,
	`| \`@develma/ui\` | ${pkgVersion(ui)} |`,
	`| 번들러 | ${bundler} |`,
	`| node / pnpm | ${process.version} / ${pnpmVersion()} |`,
	`| 수집 방법 | ${ui.how} |`,
	"",
	`**해석 기준**: 버전은 워크스페이스 최상위에서 쟀다. 번들러만 앱 디렉터리(\`${relative(wsRoot, appRoot) || "."}\`) 기준이다.`,
].join("\n");

// ── 본문 ────────────────────────────────────────────────────────────
if (!existsSync(TEMPLATE)) {
	die(
		`이슈 템플릿을 찾지 못했다: ${TEMPLATE}`,
		"패키지가 손상됐거나 files 목록에서 .github 가 빠졌다 — 재설치해 볼 것.",
	);
}

const template = readFileSync(TEMPLATE, "utf8");
const open = template.indexOf(MARKER_OPEN);
const close = template.indexOf(MARKER_CLOSE);

// 마커가 없으면 **조용히 넘어가지 않는다.** 템플릿이 바뀌었는데 CLI 가 옛 형태를 가정하는
// 것이 이 저장소가 반복해 데인 형태다 — 사실 표 없는 이슈가 EXIT 0 으로 올라가면 안 된다.
if (open === -1 || close === -1 || close < open) {
	die(
		`템플릿에서 '${MARKER_OPEN}' … '${MARKER_CLOSE}' 마커를 찾지 못했다.`,
		`  ${TEMPLATE}`,
		"CLI 가 환경 표를 꽂을 자리다. 템플릿을 고쳤다면 마커를 되살릴 것.",
	);
}

const body = template.slice(0, open) + envTable + template.slice(close + MARKER_CLOSE.length);
// 템플릿 자신에 대한 것(GitHub 가 읽는 머리말과 맨 위 HTML 주석)은 이슈 본문에 들어갈 필요가 없다.
const cleaned = body.replace(/^---\n[\s\S]*?\n---\n+/, "").replace(/^<!--[\s\S]*?-->\n+/, "");

const outputPath = outputArg
	? resolve(process.cwd(), outputArg)
	: join(wsRoot, "node_modules/.cache/develma-ui-issue/issue.md");

// ── 두 걸음이다: 만든다 → (사람이 채운다) → 올린다 ─────────────────
//
// **`--submit` 은 갓 만든 템플릿이 아니라 파일에 있는 것을 올린다.** 한 걸음으로 합치면
// 판단 칸이 **빈 채로** 이슈가 올라간다 — 그러면 처리하는 쪽이 재현을 못 해
// `상태::재현필요` 로 되돌리고, 왕복이 한 바퀴 헛돈다. 이 CLI 의 존재 이유가
// "재현 가능한 이슈"이므로 그 자리를 비워 두고 올리는 경로를 막는다.
//
// 그래서 이미 있는 파일을 **덮어쓰지 않는다.** 덮으면 사람이 쓴 것이 사라진다.
const exists = existsSync(outputPath);

if (!exists) {
	mkdirSync(dirname(outputPath), { recursive: true });
	writeFileSync(outputPath, cleaned);
	console.log(`본문을 썼다: ${outputPath}`);
} else {
	console.log(`이미 있는 본문을 쓴다(덮어쓰지 않았다): ${outputPath}`);
	console.log("  → 사실 표를 새로 수집하려면 이 파일을 지우고 다시 실행한다.");
}
console.log("");

const draft = exists ? readFileSync(outputPath, "utf8") : cleaned;

// 판단 칸이 그대로인지 본다. 템플릿의 빈 표 행이 남아 있으면 아무도 안 채운 것이다.
// **문장의 질은 안 본다** — 막는 것은 "빈 채로 올라가는 것"까지다(거짓 양성이 더 나쁘다).
const UNFILLED = [
	["기대/실제 표", /^\| 기대 \|\s*\|$/m],
	["재현 절차", /^1\.\s*$/m],
];
const unfilled = UNFILLED.filter(([, pattern]) => pattern.test(draft)).map(([label]) => label);

// ── 올리기 ──────────────────────────────────────────────────────────
//
// **본문이 먼저 만들어진다는 것이 핵심이다.** gh 가 없어도 사람이 웹 UI 로 올릴 수 있다 —
// 안내만 하고 아무것도 안 주는 것과 다르다(런처의 "그 안내가 이 설계의 성패다"와 같은 결).
const manualHint = [
	"본문은 이미 만들어졌다. 웹 UI 로도 올릴 수 있다:",
	`  ${PROJECT_URL}/issues/new?template=change-request.md  (위 파일 내용으로 교체)`,
];

if (!submit) {
	if (unfilled.length > 0) console.log(`아직 비어 있는 칸: ${unfilled.join(" · ")}`);
	console.log("이슈는 공개된다. 앱 이름, 주소, 비밀값이 들어가지 않았는지 본다.");
	console.log("→ 판단이 필요한 칸(무슨 일이 있었나 · 기대/실제 · 재현 절차)을 채운 뒤 올린다.");
	console.log("");
	console.log('그다음 같은 명령에 --submit --title "<한 줄 제목>" 을 준다.');
	process.exit(0);
}

if (!title) die("--submit 에는 --title 이 필요하다.", "", ...manualHint);

if (unfilled.length > 0) {
	die(
		`판단 칸이 아직 비어 있다: ${unfilled.join(" · ")}`,
		`  ${outputPath}`,
		"",
		"기계가 채우는 것은 사실(버전·형태·번들러)뿐이다. 무엇이 기대이고 무엇이 실제인지는",
		"사람이 적어야 한다 — 그것 없이 올리면 처리하는 쪽이 재현을 못 해 되돌아온다.",
		"",
		...manualHint,
	);
}

if (!hasGh()) {
	die(
		"gh 가 없다 — GitHub CLI 가 있어야 여기서 이슈를 올릴 수 있다.",
		"",
		"  brew install gh              # macOS",
		"  https://cli.github.com",
		"",
		...manualHint,
	);
}

if (!isAuthed()) {
	die(
		`gh 가 ${GITHUB_HOST} 에 로그인돼 있지 않다. 머신마다 한 번이면 된다.`,
		"",
		`  gh auth login --hostname ${GITHUB_HOST}`,
		"",
		...manualHint,
	);
}

const target = verifyTarget();
if (!target.ok) {
	die(target.reason, "", "이슈를 만들지 않았다. 대상이 확인되기 전에는 아무것도 올리지 않는다.", "", ...manualHint);
}

// `gh issue create --label` 이 아니라 REST 다. 저장소에 쓰기 권한이 없는 사람이 올리면 GitHub 가 라벨만 떨어뜨리고
// 이슈는 만든다. `gh issue create` 는 라벨을 못 찾으면 이슈까지 안 만든다.
const created = repoApi("/issues", {
	method: "POST",
	body: { title, body: draft, labels: [kind, "상태::분류대기"] },
});
if (!created.ok || !created.json?.html_url) {
	die(`이슈를 만들지 못했다: ${created.stderr.trim() || "응답 없음"}`, "", ...manualHint);
}

console.log(`${REPO_PATH} 에 올렸다: ${created.json.html_url}`);
console.log("");
// 조사를 붙이지 않는다 — `by` 값(`보고자`·`사람`·`기계`)마다 이/가가 갈리는데 문자열
// 보간으로는 그것을 못 고른다. 명사로 끊으면 어느 값이 와도 문장이 성립한다.
console.log(`분류는 '${kind}'(부착 주체: ${labelByName(kind).by})에서 시작한다.`);
console.log("등급(영향::)은 ui 쪽 사람이 붙인다.");
