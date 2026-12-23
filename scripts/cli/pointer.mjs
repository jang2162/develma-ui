// 소비처 저장소에 심는 **포인터** — 절차가 아니라 "이 명령이 존재한다"는 사실 한 블록.
//
// 에이전트는 명령의 존재를 모르면 부르지 않는다. 절차(내용)는 버전마다 달라지므로 명령이 갖고, 소비처에는 **버전과 무관해서
// 낡지 않는** 안내만 심는다.
//
// ───────── 지키는 것 넷 ─────────
//
//   1. **조용히 쓰지 않는다.** `develma-ui init` 이 무엇을 어디에 쓸지 보여주고 확인을 받는다
//      (`--yes` 로 열거나 `--no-pointer` 로 거부할 수 있다)
//   2. **멱등하다.** 마커로 감싼 블록만 교체하므로 두 번 돌려도 중복되지 않고, 사람이 그
//      **밖**을 고쳐도 안 깨진다. 블록 안을 고쳤으면 다음 실행이 되돌리는데, 그 안은 한
//      줄짜리 포인터라 손댈 이유가 없다(절차가 아니다)
//   3. **안 쓰는 선택지가 있다.** 거부하면 같은 문장을 찍어 주고 "직접 넣어라"로 끝낸다 —
//      아무것도 안 주고 마는 것과 다르다. **`--no-pointer` 도 이 경로다**
//   4. **살아남는 자리에만 쓴다.** 아래 "생성물에 쓰지 않는다".
//
// ───────── 생성물에 쓰지 않는다 ─────────
//
// 루트의 `CLAUDE.md`·`AGENTS.md` 가 도구(ruler 등)가 만드는 **생성물이고 gitignore 대상**인 저장소가 있다. 거기 심으면
//
//   · 커밋되지 않는다. 다른 사람과 CI 에 안 간다
//   · 다음 생성이 지운다. `git status` 는 계속 깨끗해서 아무도 모른다
//   · 그 저장소의 규칙을 우리가 어긴다
//
// 그래서 **쓰기 전에 그 파일이 살아남는 자리인지 판정한다.** 근거는 셋이고 하나라도
// 걸리면 안 쓴다 —
//
//   1. `git check-ignore -q -- <파일>` 이 EXIT 0 → git 이 무시한다 = 커밋되지 않는다.
//      `.gitignore`·`.git/info/exclude`·전역 excludes 를 전부 포괄하는 **권위 있는** 판정이라
//      이것을 1순위로 쓴다
//   2. 그 명령이 **0 도 1 도 아닌 코드로 죽었는데 `.git` 은 실재한다** → git 이 답을 못
//      했다. **모르면 안 쓴다**(아래 "fail-open 이었다")
//   3. 파일 안에 생성물 헤더(`<!-- Source: … -->`)가 있다 → 재생성이 지운다.
//      gitignore 되지 **않은** 생성물(소비처가 생성물을 커밋하는 구성)을 이쪽이 잡는다
//
// ───────── 2번이 없을 때 fail-open 이었다 ─────────
//
// 이 자리의 첫 판은 근거가 **둘**이었고, 1번 주석이 "git 이 없거나 저장소가 아니면
// 실패하므로 2번(헤더)이 받친다"고 적고 있었다. **그 문장은 절반만 맞다** — 헤더 검사는
// *생성물*만 받는다. **gitignore 된 손글씨 지침 파일**은 받는 것이 하나도 없어서 그대로
// 쓰였다. 실측: `git` 을 `exit 128`(`fatal: detected dubious ownership in repository`) 로
// 만드는 shim 을 PATH 에 두고 `/CLAUDE.md` 가 gitignore 된 저장소에서 `init --yes` →
// `갱신: CLAUDE.md`. **이 파일이 존재하는 이유(= 커밋되지 않는 자리에 조용히 쓴다) 그
// 자체가 그대로 일어났다.** `git status` 는 무시 대상이라 계속 깨끗하다.
//
// 원인은 `status === 0` 만 본 것이다 — 종료코드가 셋인데 둘로 뭉갰다. `1`(무시 안 함)과
// `128`(못 답함)은 **정반대 방향으로 떨어져야 한다.**
//
//   0   무시함        → 쓰지 않는다
//   1   무시 안 함    → 써도 된다
//   그 밖 못 답함     → **저장소인지부터 가른다** (아래)
//
// "저장소가 아니다"와 "저장소인데 git 이 못 답한다"는 **둘 다 128** 이라 종료코드로는 못
// 가른다(실측: 빈 `.git` 디렉터리 · 없는 gitdir 을 가리키는 `.git` 파일 · `.git` 자체가
// 없는 디렉터리 — 셋 다 128). 그런데 방향은 반대다 — 앞은 무시라는 개념이 없으니 **써야
// 하고**, 뒤는 **쓰면 안 된다**. 구분자는 **`.git` 이 실재하는가**를 위로 훑는 것이다:
// git 바이너리가 필요 없고, dubious ownership(디렉터리를 읽지 못하는 게 아니라 git 이
// 거부하는 것)에도 막히지 않는다. 위 실측 셋에서 `.git` 존재는 `true·true·false` 로
// 정확히 갈렸다.
//
// 판정 `W:pointer:판단불가` 가 이 갈림을 **양쪽으로** 잰다 — 손상된 저장소에서 안 쓰는
// 것과, 저장소가 아닌 곳에서는 여전히 쓰는 것. 뒤쪽이 없으면 "전부 거부"로 되돌려도
// 판정이 통과한다.
//
// 그리고 **ruler 소비처에는 갈 자리가 따로 있다** — 생성물이 아니라 **소스**다.
// `.ruler/` 가 있으면 `.ruler/90-develma-ui.md` 에 쓴다. ruler 는 `.ruler/*.md` 를 이름순으로
// 글로브하므로(실측: 새 파일을 만들고 `ruler apply` → 두 생성물에 `Source:` 헤더와 함께
// 들어왔다) 목록에 등록할 필요가 없고, 그 파일은 무시 대상이 아니라 **커밋된다**.
// 대신 심는 것만으로는 생성물에 안 나타나므로 호출자가 `applyCommand` 를 안내해야 한다.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// `.git` 을 위로 훑는 데 쓴다. 같은 걸 여기 다시 쓰지 않는다 — 두 벌이 되면 "어디까지
// 올라가는가"가 갈린다.
import { dlxInvocationFor, findUp } from "./version-probe.mjs";

export const MARKER_OPEN = "<!-- develma-ui:포인터 -->";
export const MARKER_CLOSE = "<!-- /develma-ui:포인터 -->";

// `0.6.0` 까지 `@pkg/ui` 가 심던 것. 아래 `findBlock` 이 새 블록으로 갈아 끼운다.
const LEGACY_MARKER_OPEN = "<!-- pkg-ui:포인터 -->";
const LEGACY_MARKER_CLOSE = "<!-- /pkg-ui:포인터 -->";

/** 에이전트 지침 파일 후보. 있는 것 **전부**에 심는다 — 어느 에이전트가 올지 모른다. */
export const AGENT_DOCS = ["CLAUDE.md", "AGENTS.md", "GEMINI.md"];

/**
 * 심을 본문. **절차가 아니라 포인터다** — 무엇을 확인해야 하는지는 CLI 가 그때 말한다.
 *
 * `calls` 는 이 소비처의 **설치형**이다(`version-probe.mjs` 의 `invocationFor`).
 * 워크스페이스면 `pnpm --filter <이름> exec …` 가 들어온다 — 여기에 `pnpm exec …` 를
 * 적어 두면 그 소비처에서 **안 도는 명령**을 심는 것이 된다. `upgrade` 와 `issue` 를
 * **둘 다 그 함수로 만든다** — 하나만 거치면 나머지 한 줄이 조용히 틀린다.
 *
 * ───────── 왜 이슈까지 한 블록에 담는가 ─────────
 *
 * 포인터가 푸는 문제는 하나다 — **소비처가 그 명령의 존재를 알 통로가 없다.** 버전
 * 올리기가 그랬고 `develma-ui-issue`도 똑같다. 소비처는 대개 `@develma/ui` 의
 * 메인테이너가 아니므로, 컴포넌트·토큰·동작이 요구와 다를 때 **맞는 경로는 이슈**인데
 * 그 사실이 소비처 저장소 어디에도 없었다. 없으면 그 자리에서 우회하거나 래퍼에 덧대고,
 * 그 덧댐은 다음 릴리스에도 남는다.
 *
 * **마커를 둘로 나누지 않는다.** 나누면 (1) `pointerState` 가 블록별 상태를 내야 하고
 * (2) `writePointer` 가 "A 는 있고 B 는 없다" — 즉 **이미 심은 모든 소비처가
 * 놓인 바로 그 상태** — 를 따로 다뤄야 하며 (3) 새 블록을 어디에 끼울지(A 뒤인가 파일
 * 끝인가)가 생긴다. 얻는 것은 없다: 둘은 트리거만 다를 뿐 같은 사실("이 프로젝트는
 * `@develma/ui` 를 쓴다")에서 나오고, 수명 주기도 `develma-ui init` 하나로 같고, 거부는
 * `--no-pointer` 하나로 전부다. 한 블록이면 기존 소비처는 마커가 그대로라 `낡음` →
 * **교체**로 떨어진다 — 이미 있고 판정된 경로다(`W:pointer` 의 "낡은것교체").
 *
 * ───────── dlx 폴백이 붙는 이유 ─────────
 *
 * **아직 안 깔린 소비처에서는 설치형이 안 돈다.** 올리라고 심은 안내가 죽는 명령이면 안 되므로, 설치 없이 도는 형태를 함께
 * 싣는다. 두 명령 다 그렇다.
 *
 * ───────── `gh` 는 기본 경로다, 없어도 되는 것이 아니다 ─────────
 *
 * `issue.mjs` 는 `gh` 가 있고 로그인돼 있으면 `--submit` 으로 **이슈를 만들고**, 아니면 exit 1 과 함께 무엇을
 * 하면 되는지와 웹 UI 를 안내한다. 이 절도 그 순서로 적는다. "없어도 된다"로 시작하면 **소비처는 폴백을
 * 기본으로 읽고** 웹 UI 로 붙여넣는 왕복을 매번 돈다. 판정은 `I:issue:올리기` 가 세 경로를 다 태운다.
 *
 * 그렇다고 그 소비처에는 dlx 형태를 심는 식으로 **갈라 심지 않는다.** 이 블록은 소비처
 * 저장소에 **남는** 것이라, 심는 시점의 상태를 박아 두면 올린 다음 날부터 낡는다 — 이
 * 파일 상단의 "절차가 아니라 포인터" 가 그것을 피하려고 세운 선이다.
 *
 * 그래서 **한 블록이 둘 다 말한다.** 설치형이 주(主)이고, 그것이 죽었을 때 무엇을 쓰는지가
 * 따라붙는다. 그 폴백은 **버전과 무관해서 낡지 않고**(dlx 는 언제나 돈다) 어느 시점에
 * 심어도 참이다.
 */
export const pointerBody = ({ upgrade, issue }) =>
	[
		MARKER_OPEN,
		"",
		"## `@develma/ui` — 버전 올리기 · 고쳐 달라고 하기",
		"",
		"이 프로젝트는 `@develma/ui`(별도 저장소로 배포되는 UI 컴포넌트 라이브러리)를 쓴다.",
		"**여기서 못 고치는 것이라 명령이 둘 있다.**",
		"",
		"### 버전을 올릴 때",
		"",
		"**`package.json` 을 직접 고치지 않는다.** 아래를 쓴다:",
		"",
		"```bash",
		upgrade,
		"```",
		"",
		"이 명령이 릴리스 사이의 변경 목록과 이동 절차를 **올리기 전에** 보여준다.",
		"`@develma/ui` 는 API 가 안 바뀌어도 **화면이 바뀌는** 릴리스가 있어서, 버전만 올리고",
		"넘어가면 리뷰 없이 화면이 달라진다.",
		"",
		"### `@develma/ui` 의 컴포넌트·토큰·동작을 고쳐야 할 때",
		"",
		"**이 저장소에서 우회하거나 래퍼에 덧대기 전에** `@develma/ui` 저장소에 이슈를 올린다 —",
		"이 프로젝트는 그쪽 메인테이너가 아니고, 여기서 덧댄 것은 다음 릴리스에도 그대로 남는다.",
		"",
		"```bash",
		issue,
		`${issue} --submit --title "<한 줄 제목>"`,
		"```",
		"",
		"**두 걸음이다.** 앞의 것이 버전·소비처 형태·번들러를 수집해 본문을 만들고, 판단 칸",
		"(무엇이 기대이고 무엇이 실제인가)을 채운 뒤 뒤의 것으로 올린다.",
		"",
		"**올리는 것은 `gh` 가 한다** — 설치돼 있고 로그인돼 있으면 `--submit` 이 그대로 이슈를",
		"만든다. 없거나 로그인이 안 됐으면 명령이 무엇을 하면 되는지 말해 주고, **본문은 이미",
		"만들어져 있으므로** 그 파일을 웹 UI 에 붙여넣어도 된다 — 어느 쪽이든 막히지 않는다.",
		"",
		'### 둘 중 하나가 `Command "…" not found` 로 죽으면',
		"",
		"이 저장소에 아직 안 깔린 것이다. `pnpm install` 을 먼저 하고, 그래도 없으면 설치 없이 도는",
		"아래를 쓴다:",
		"",
		"```bash",
		`${dlxInvocationFor("develma-ui")} upgrade`,
		dlxInvocationFor("develma-ui-issue"),
		"```",
		"",
		"> 이 블록은 `develma-ui init` 이 관리한다. 절차 본문은 여기 없다 — 버전마다 다르므로",
		"> 명령이 그때 말한다. 이 블록 밖은 자유롭게 고쳐도 된다.",
		"",
		MARKER_CLOSE,
	].join("\n");

/**
 * 심긴 블록의 자리. **옛 이름(`pkg-ui`)의 마커도 우리 것으로 본다** — 못 알아보면 새 블록을 뒤에
 * 덧붙여, 소비처의 지침이 없는 명령과 있는 명령을 함께 가리킨다.
 */
const findBlock = (source) => {
	for (const [open, close] of [
		[MARKER_OPEN, MARKER_CLOSE],
		[LEGACY_MARKER_OPEN, LEGACY_MARKER_CLOSE],
	]) {
		const start = source.indexOf(open);
		const end = source.indexOf(close);
		if (start !== -1 && end > start) return { start, end: end + close.length };
	}
	return null;
};

/**
 * 이 파일에 포인터가 이미 있는가 · 있다면 지금 것과 같은가.
 *
 * 반환: `"없음"` · `"최신"` · `"낡음"`. 호출자가 문구를 고른다.
 */
export const pointerState = (filePath, calls) => {
	if (!existsSync(filePath)) return "없음";
	const source = readFileSync(filePath, "utf8");
	const block = findBlock(source);
	if (!block) return "없음";
	return source.slice(block.start, block.end) === pointerBody(calls) ? "최신" : "낡음";
};

/**
 * 마커 블록을 심거나 갱신한다. **마커 밖은 한 글자도 안 건드린다.**
 *
 * 파일이 없으면 만들지 않는다 — 소비처가 안 쓰는 에이전트의 지침 파일을 새로 만드는 것은
 * "포인터를 심는다"가 아니라 "쓰지도 않는 파일을 늘린다"이다. 어느 파일에도 심지 못하면
 * 호출자가 §안내 경로로 떨어진다.
 *
 * **예외는 ruler 소스 하나다**(`create`). `.ruler/90-develma-ui.md` 는 우리가 만드는 것이 곧
 * 목적이고, ruler 가 `.ruler/*.md` 를 글로브하므로 만드는 즉시 소비처의 지침에 편입된다.
 * 그 판단은 `planPointer` 가 이미 했으므로 여기서는 호출자가 시키는 대로 한다.
 */
export const writePointer = (filePath, calls, { create = false } = {}) => {
	if (!existsSync(filePath)) {
		if (!create) return false;
		writeFileSync(filePath, pointerBody(calls) + "\n");
		return true;
	}

	const source = readFileSync(filePath, "utf8");
	const body = pointerBody(calls);
	const block = findBlock(source);

	if (block) {
		const next = source.slice(0, block.start) + body + source.slice(block.end);
		if (next === source) return false;
		writeFileSync(filePath, next);
		return true;
	}

	// 없으면 **끝에 붙인다.** 앞에 끼우면 사람이 쓴 문서의 도입부를 밀어낸다.
	const separator = source.endsWith("\n\n") ? "" : source.endsWith("\n") ? "\n" : "\n\n";
	writeFileSync(filePath, source + separator + body + "\n");
	return true;
};

/** 소비처 루트에 실재하는 에이전트 지침 파일들. */
export const findAgentDocs = (root) => AGENT_DOCS.map((name) => join(root, name)).filter((path) => existsSync(path));

// ───────── 살아남는 자리인가 ─────────

/**
 * git 이 이 경로를 무시하는가 = **커밋되지 않는가**. 답은 **셋**이다.
 *
 * `check-ignore` 의 종료코드는 0=무시함 · 1=무시 안 함 · 그 밖(주로 128)=답을 못 함.
 * **셋째를 둘째로 뭉개면 fail-open 이 된다** — 상단 "fail-open 이었다" 참고.
 *
 * 못 답했을 때 `.git` 을 위로 훑어 갈린다:
 *   · 실재한다 → 저장소인데 git 이 못 답한 것이다(손상·dubious ownership·바이너리 부재).
 *     **`"판단불가"`** — 호출자는 안 쓰는 쪽으로 떨어진다
 *   · 없다 → 애초에 저장소가 아니라 **무시라는 개념이 없다.** `"아님"` 으로 답한다 —
 *     여기서 거부하면 git 을 안 쓰는 소비처에 영원히 못 심는다
 */
export const gitIgnoreState = (filePath, cwd) => {
	const result = spawnSync("git", ["check-ignore", "-q", "--", filePath], { cwd, stdio: "ignore" });
	if (result.status === 0) return "무시";
	if (result.status === 1) return "아님";
	return findUp(".git", cwd) ? "판단불가" : "아님";
};

/** git 축 하나만 본 이유. 이 축에서 안전하면 `null`. */
const gitReason = (filePath, cwd) => {
	const state = gitIgnoreState(filePath, cwd);
	if (state === "무시") return "git 이 무시한다(써도 커밋되지 않는다)";
	if (state === "판단불가") return "git 이 답을 못 했다(저장소인데 check-ignore 가 실패했다 — 모르면 안 쓴다)";
	return null;
};

/**
 * 이 파일이 **생성물**인가. ruler 는 각 소스 앞에 `<!-- Source: .ruler/00-policy.md -->` 를
 * 찍는다(실측). gitignore 되지 않은 생성물도 이쪽이 잡는다.
 *
 * 거짓 양성(사람이 쓴 문서에 우연히 같은 주석이 있는 경우)의 결과는 "안 쓰고 안내한다"라
 * 안전한 쪽이다.
 */
export const GENERATED_HEADER = /<!--\s*Source:\s*\S+\s*-->/;
export const isGenerated = (filePath) => {
	try {
		return GENERATED_HEADER.test(readFileSync(filePath, "utf8"));
	} catch {
		return false;
	}
};

/** 이 파일에 쓰면 안 되는 이유. 써도 되면 `null`. */
export const unsafeReason = (filePath, root) =>
	gitReason(filePath, root) ?? (isGenerated(filePath) ? "생성물이다(다음 재생성이 지운다)" : null);

/** ruler 소비처에서 포인터가 갈 **소스** 파일 이름. 이름순 글로브라 뒤로 간다. */
export const RULER_SOURCE = "90-develma-ui.md";

/**
 * `.ruler/` 소스를 생성물에 반영하는 명령. 공용 지침을 받는 저장소(`guideline.json`)는 `guideline apply` 가 받은 지침을
 * 펼친 뒤 ruler 까지 돌린다. 거기서 `ruler apply` 만 돌리면 받은 지침이 낡거나 빠진 채로 생성물이 나온다.
 */
export const applyCommand = (root) =>
	existsSync(join(root, "guideline.json")) ? "pnpm exec guideline apply" : "pnpm exec ruler apply";

/** 옛 이름으로 심긴 파일. 있으면 새로 만들지 않고 그 안을 갈아 끼운다 — 둘이면 ruler 가 둘 다 주입한다. */
const LEGACY_RULER_SOURCE = "90-pkg-ui.md";

/**
 * 포인터를 **실제로 써도 되는 곳**을 정한다. 쓰기 전에 반드시 이것을 거친다.
 *
 * 반환 `mode`:
 *   · `"ruler"` — `.ruler/` 가 있다. `targets` 는 그 안의 소스 하나. 쓰고 나서 `applyCommand`
 *     가 필요하다(호출자가 안내한다)
 *   · `"직접"`  — 살아남는 지침 파일이 있다. `targets` 가 그것들
 *   · `"거부"`  — 쓸 수 있는 자리가 없다. `targets` 는 비고 호출자는 §안내로 떨어진다
 *
 * `refused` 는 **왜 못 썼는지**를 파일별로 담는다 — 조용히 빼면 소비처는 심겼다고 믿는다.
 */
export const planPointer = (root) => {
	const rulerDir = join(root, ".ruler");
	if (existsSync(rulerDir)) {
		// 아직 없는 파일이라 생성물 헤더 검사는 할 것이 없다 — git 축만 본다.
		const legacy = join(rulerDir, LEGACY_RULER_SOURCE);
		const renamed = join(rulerDir, RULER_SOURCE);
		const source = !existsSync(renamed) && existsSync(legacy) ? legacy : renamed;
		const why = gitReason(source, root);
		return why
			? { mode: "거부", targets: [], refused: [{ path: source, why }] }
			: { mode: "ruler", targets: [source], refused: [] };
	}

	const targets = [];
	const refused = [];
	for (const path of findAgentDocs(root)) {
		const why = unsafeReason(path, root);
		if (why) refused.push({ path, why });
		else targets.push(path);
	}
	return { mode: targets.length > 0 ? "직접" : "거부", targets, refused };
};
