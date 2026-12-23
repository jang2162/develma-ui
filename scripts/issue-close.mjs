/**
 * 이슈 닫기 — **릴리스 절차의 한 단계**. 저장소 전용(`files` 에 없다. 소비처는 이것을 받지 않는다).
 *
 *   pnpm issue:close --released <버전> [--dry-run]  그 버전 절이 링크한 이슈를 닫는다
 *   pnpm issue:close --audit                        릴리스됐는데 안 닫힌 이슈를 찾는다 (읽기 전용)
 *
 * 이슈는 배포가 끝난 뒤에 닫아야 해서 잊기 쉽다. 안 닫아도 아무 경고가 없다. 그래서 `--released` 를 배포 절차
 * (`docs/guides/releasing.md`)의 마지막에 두고, `--audit` 이 빠뜨린 것을 찾는다.
 *
 * ## `--audit` 이 태그를 보는 이유 — 안 보면 거짓 양성이 난다
 *
 * 배포 절차는 **1단계에서 `## <버전>` 절을 쓰고 4단계에서 태그를 민다.** 그 사이의
 * 저장소에는 절만 있고 릴리스는 없다. 절만 보고 세면 **아직 안 나간 릴리스의 이슈**를
 * "릴리스됐는데 안 닫혔다"고 지목한다 — 릴리스를 준비하는 그 순간에 정확히 틀린다.
 * 그래서 `git tag -l v<버전>` 으로 **태그가 실재하는 절만** 릴리스된 것으로 센다.
 *
 * ## 이 도구가 못 잡는 것 (장부)
 *
 * `--audit` 은 **로컬 태그**를 본다(`git tag -l`). 로컬 refs 가 낡으면 릴리스된 절이 "아직
 * 안 나갔다" 로 빠지고, 그러면 그 절이 링크한 이슈를 **한 건도 조회하지 않는다.** 즉 이 도구가
 * 존재하는 이유(누락을 잡는 것)가 정확히 그 상황에서 조용히 통과한다 — 거짓 **음성**이다.
 * 실측: `git clone --no-tags` 클론에서 `태그 있음 0 · 태그 없음 8` 을 찍고
 * **EXIT 0 "깨끗하다"** 를 냈다. 두 겹으로 좁혔다.
 *
 *   1. 감사 시작 전에 `git fetch --tags` 를 **최선노력**으로 한 번 시도한다. 실패해도 죽지
 *      않되(네트워크 없는 자리에서 도구가 통째로 못 도는 쪽이 더 나쁘다) **실패했다는 것을
 *      출력에 남긴다** — "태그가 낡았을 수 있다" 를 사람이 보고 판단한다
 *   2. 그러고도 **태그가 붙은 절이 하나도 없으면** EXIT 1 한다. 측정 수단을 먼저 접지하는
 *      것은 이 저장소의 관례다(`Tests/IssueLabelContract` 의 `?raw` 접지 · `release-docs.mjs`
 *      의 절 없음 판정). **"깨끗하다" 를 말할 자격이 없는 상태와 깨끗한 상태는 다르다.**
 *
 * **남는 구멍 — 이 둘로도 완전히는 못 막는다.** 페치가 실패했는데 로컬에 **옛 태그는 있고
 * 최신 것만 없는** 경우다. 태그가 붙은 절이 있으므로 2번을 통과하고, 최신 절만 "아직 안
 * 나갔다" 로 빠져 그 절의 이슈가 안 세어진다. 자동으로는 못 가른다 — "안 받아온 태그" 와
 * "아직 안 민 태그" 는 로컬에서 **구별되지 않는다.** 사람이 보는 신호는 둘이다: 1번이 찍는
 * 페치 실패 줄과 "아직 태그가 없어 세지 않은 절" 목록. **그 둘이 함께 보이면 태그를 받아 온
 * 뒤 다시 돌릴 것.**
 *
 * ## 훅·CI 에 걸지 않는다
 *
 * 이 명령은 `gh` 로그인과 네트워크를 쓴다. pre-push 나 CI 잡에 걸면 오프라인에서 push 가
 * 막히고, **"항상 실패하는 게이트"** 가 된다 — 그런 게이트는
 * 결국 무시되고, 무시되는 게이트는 없는 것보다 나쁘다. 강제 지점은 **릴리스 절차 문서와 이
 * 명령까지**이고, 그 한계는 `docs/guides/issue-roundtrip.md` 에 적혀 있다.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { compare, migrationLinks, sectionsBetween } from "./cli/changelog.mjs";
import { PROJECT_URL } from "./cli/issue-contract.mjs";
import { repoApi, verifyTarget } from "./cli/issue-gh.mjs";

const REPO = resolve(import.meta.dirname, "..");
const CHANGELOG = resolve(REPO, "CHANGELOG.md");

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

// ───────── CHANGELOG 를 읽는다 ─────────

/**
 * `sectionsBetween` 의 `to` 는 **상한**이라 "전부"를 뜻하는 값이 필요하다. 여기서 헤딩을 다시
 * 훑어 최댓값을 구하면 그 함수의 파싱을 두 벌로 갖게 된다 — 이 저장소가 `@font-face` 두 벌에서
 * 이미 데인 형태다. 상한 하나로 대신한다.
 */
const ALL_VERSIONS = "999.999.999";

/**
 * 절 본문의 이슈 링크에서 번호를 중복 없이 모은다.
 *
 * 링크는 **저장소 절대 URL** 이라(`CHANGELOG.md` 는 tarball 에 실린다 — 상대 경로 금지)
 * `PROJECT_URL` 로 못박을 수 있다. 다른 저장소의 이슈 링크가 섞여도 안 센다.
 */
const ISSUE_LINK = new RegExp(`${PROJECT_URL.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/issues/(\\d+)`, "g");
const numbersIn = (body) => [...new Set([...body.matchAll(ISSUE_LINK)].map((match) => Number(match[1])))];

/**
 * `## Unreleased` 절의 본문.
 *
 * `sectionsBetween` 은 **버전 절만** 돌려준다 — `## Unreleased` 는 버전이 아니라 의도적으로
 * 건너뛴다. 재구현이 아니라 그 함수가 안 보기로 한 자리라서 여기서만 자른다. 끝은
 * `release-docs.mjs`·`changelog.mjs` 와 같은 규약으로 **다음 `## ` 아무거나**로 잡는다.
 */
const unreleasedBody = (changelog) => {
	const start = changelog.search(/^## +Unreleased\s*$/m);
	if (start === -1) return "";
	const rest = changelog.slice(start + 1);
	const next = rest.search(/^## /m);
	return next === -1 ? rest : rest.slice(0, next);
};

/** 그 버전의 태그가 실재하는가. 위 docblock "태그를 보는 이유". */
const hasTag = (version) => {
	try {
		return execFileSync("git", ["tag", "-l", `v${version}`], { cwd: REPO, encoding: "utf8" }).trim() !== "";
	} catch {
		return false;
	}
};

/**
 * 태그를 **최선노력**으로 받아 온다 — 위 docblock 장부의 1번.
 *
 * 실패는 죽음이 아니다. 대신 **실패했다는 사실을 돌려준다** — 호출자가 그것을 출력에 남겨
 * 사람이 "태그가 낡았을 수 있다" 를 알게 한다.
 *
 * 인증을 물어보는 리모트에서 **매달리지 않게** 셋을 건다: `GIT_TERMINAL_PROMPT=0`(자격증명
 * 프롬프트) · `BatchMode=yes`(ssh 프롬프트. 호출자가 이미 `GIT_SSH_COMMAND` 를 줬으면 그것을
 * 존중한다) · `timeout`(둘이 다 새는 경우의 마지막 방어). 읽기 전용 명령이 대기 상태로
 * 멈추면 사람이 Ctrl-C 로 죽이고, 그러면 감사 자체가 안 돈다.
 *
 * **리모트가 없으면 실패로 친다.** `git fetch --tags` 는 리모트가 하나도 없는 저장소에서
 * **EXIT 0** 이다(실측 — 할 일이 없으니 성공이다). 그것을 성공으로 받으면 아래 호출자가
 * "태그를 받아 왔는데도 없다" 고 말하는데, 받아 온 적이 없으므로 그 자리에서 거짓말이 된다.
 */
const fetchTags = () => {
	try {
		const remotes = execFileSync("git", ["remote"], { cwd: REPO, encoding: "utf8" }).trim();
		if (remotes === "") return { ok: false, reason: "리모트가 없다 — 받아 올 곳이 없다" };
	} catch (error) {
		return { ok: false, reason: `리모트를 못 읽었다: ${String(error.message).trim()}` };
	}

	try {
		execFileSync("git", ["fetch", "--tags", "--quiet"], {
			cwd: REPO,
			encoding: "utf8",
			timeout: 20_000,
			stdio: ["ignore", "pipe", "pipe"],
			env: {
				...process.env,
				GIT_TERMINAL_PROMPT: "0",
				GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND ?? "ssh -o BatchMode=yes",
			},
		});
		return { ok: true, reason: "" };
	} catch (error) {
		// **첫** 줄이다. git 의 실패 stderr 는 여러 줄이고 뒤쪽은 일반 안내문이라
		// (`Please make sure you have the correct access rights / and the repository exists.`)
		// 마지막 줄을 뽑으면 무엇이 틀렸는지 안 보인다(실측: "and the repository exists." 만 남았다).
		const detail = String(error.stderr || error.message || error).trim();
		return {
			ok: false,
			reason:
				detail
					.split("\n")
					.find((line) => line.trim() !== "")
					?.trim() || "이유 없음",
		};
	}
};

// ───────── GitHub ─────────

/**
 * 이슈 하나의 상태. **조회 실패를 `closed` 로 삼키지 않는다** — 그러면 `--audit` 이 조용히
 * 통과하고 `--released` 가 조용히 건너뛴다. 둘 다 이 도구가 막으려는 바로 그 결말이다.
 */
const issueState = (number) => {
	const { ok, json, stderr } = repoApi(`/issues/${number}`);
	if (!ok || !json) return { ok: false, state: null, title: "", reason: stderr.trim() || "응답 없음" };
	return { ok: true, state: json.state, title: json.title ?? "", reason: "" };
};

// ───────── 되돌림 코멘트 ─────────

/**
 * 릴리스 노트 절의 **저장소 절대 URL**.
 *
 * `main` 이 아니라 **그 태그**에 못박는다 — 태그 시점의 `CHANGELOG.md` 에서는 그 버전이 맨 위
 * 버전 절이라, 앵커가 안 먹어도 사람이 바로 본다. GitHub 의 헤딩 id 는 소문자화 후 단어·하이픈·
 * 공백이 아닌 문자를 지우므로 `## 0.5.0` → `#050` 이다.
 */
const changelogSectionUrl = (version) => `${PROJECT_URL}/blob/v${version}/CHANGELOG.md#${version.replaceAll(".", "")}`;

const minorOf = (version) => version.split(".").slice(0, 2).join(".");

/**
 * `^<버전>` 이 **못 넘는** 하한. 0.x 에서 caret 은 MINOR 를 못 넘고(`^0.4.2` → `<0.5.0`),
 * 1.0 부터는 MAJOR 를 못 넘는다. 상수로 `0.` 을 박아 두면 이 패키지가 1.0 을 내는 날
 * **아무 경고 없이 틀린 주의문**을 소비처에게 보낸다.
 */
const caretUpper = (version) => {
	const [major, minor] = version.split(".").map(Number);
	return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`;
};

/**
 * 닫으면서 남길 되돌림 코멘트.  * 넷이 전부 들어간다 — 버전·태그 / CHANGELOG 절 / (MINOR 면) 마이그레이션 문서 / caret 주의.
 *
 * **caret 문구는 등급에 따라 갈린다.** `^0.4.2`(= `>=0.4.2 <0.5.0`)는 `0.5.0` 을 **안 받지만**
 * `0.4.3` 은 **받는다**. PATCH 릴리스에도 "자동으로 안 받는다"고 적으면 그 자리에서 거짓말이
 * 된다 — 0.x caret 은 소비처가 가장 자주 틀리는 자리라 틀린 주의문이 특히 비싸다. 판정은
 * 문자열 비교가 아니라 `compare()` 로 한다(`changelog.mjs` 의 SemVer 비교를 재사용).
 */
const closingNote = ({ version, previous, migration }) => {
	const lines = [
		`**\`${version}\` 으로 릴리스됐다** — 태그 \`v${version}\`. 이 이슈의 처리 결과가 그 릴리스에 실렸다.`,
		"",
		`- 릴리스 노트: ${changelogSectionUrl(version)}`,
	];

	for (const url of migration) lines.push(`- 이동 절차: ${url}`);
	lines.push("");

	if (!previous) {
		lines.push("첫 릴리스라 비교할 이전 범위가 없다.");
	} else if (compare(version, caretUpper(previous)) >= 0) {
		lines.push(
			`**\`^${previous}\` 를 쓰고 있으면 이 릴리스를 자동으로 받지 않는다.** caret 의 실제 범위는`,
			`\`>=${previous} <${caretUpper(previous)}\` 라 그 경계를 넘지 않는다 — 0.x 에서는 MINOR 가 그 경계다.`,
			`\`package.json\` 의 범위를 \`^${version}\` 으로 올려야 한다.`,
		);
	} else {
		lines.push(
			`\`^${previous}\`(= \`>=${previous} <${caretUpper(previous)}\`)의 범위 **안**이라 이 릴리스는 자동으로 받는다 —`,
			"`pnpm update @develma/ui` 로 올라간다. MINOR 가 오르는 릴리스는 그 경계를 넘어 안 온다는 것은 그대로다.",
		);
	}

	return lines.join("\n");
};

// ───────── 진입 ─────────

const argv = process.argv.slice(2);
const mode = argv[0];

if (!mode || mode === "--help" || mode === "-h") {
	console.log(`사용법:
  pnpm issue:close --released <버전> [--dry-run]   그 버전 절이 링크한 이슈를 닫는다 (멱등)
  pnpm issue:close --audit                        릴리스됐는데 안 닫힌 이슈를 찾는다 (읽기 전용)

배포 절차(docs/guides/releasing.md)의 마지막이 --released 다. 이슈 절차: docs/guides/issue-roundtrip.md`);
	process.exit(0);
}

/**
 * 모드마다 **받는 것**. 여기 없는 것은 거부한다 — 아래 `rejectUnknownFlags` 의 근거.
 * `--released` 의 첫 인자는 버전이라 `flags` 검사에서 빠진다(버전 정규식이 따로 본다) —
 * 그래서 `usage` 가 그 자리를 말해 준다. `--released --dry-run 0.5.0` 처럼 **순서가 뒤바뀐**
 * 호출이 "모르는 인자: 0.5.0" 만 보고 무엇이 틀렸는지 모르는 일이 없게 한다.
 */
const MODE_SHAPE = {
	"--audit": { flags: [], usage: "pnpm issue:close --audit" },
	"--released": { flags: ["--dry-run"], usage: "pnpm issue:close --released <버전> [--dry-run] — 버전이 첫 인자다" },
};

/**
 * **모르는 인자를 받으면 아무것도 하지 않는다.**
 *
 * 이 도구의 다른 판정은 전부 "모르면 안 하는 쪽" 으로 떨어진다 — 태그가 없으면 거부, 조회가
 * 실패하면 죽음, 모르는 모드면 거부. **여기만 반대 방향이었다.** 실측:
 * `--released 0.5.0 --dryrun` 이 오타를 조용히 무시하고 **진짜 쓰기 경로**로 갔다
 * (`argv.includes("--dry-run")` 이 false 니까). `--dry_run`·`-n`·`--dry` 도 전부 통과했다.
 *
 * `--audit --dry-run` 처럼 **무해한 조합도 거부한다.** 조용히 무시하면 사용자는 dry-run 인
 * 줄 안다 — 그 오해가 다음번에 `--released` 에서 값을 치른다.
 *
 * 대상 대조(`verifyTarget()`)보다 **먼저** 돈다. 인자를 못 읽는 호출은 네트워크도 안 만진다.
 */
const rejectUnknownFlags = (operands, { flags, usage }) => {
	const unknown = operands.filter((arg) => !flags.includes(arg));
	if (unknown.length === 0) return;
	die(
		`모르는 인자: ${unknown.join(" ")}`,
		`  ${mode} 가 받는 플래그는 ${flags.length > 0 ? flags.join(" · ") : "(없음)"} 뿐이다.`,
		"",
		`→ ${usage}`,
		"→ 아무것도 바꾸지 않았다.",
	);
};

// `Object.hasOwn` 이다 — `MODE_SHAPE[mode]` 로 보면 `toString` 같은 프로토타입 키가 진리값이 되어
// 아래 `flags.includes` 가 TypeError 로 죽는다. 모르는 모드는 맨 아래 `모르는 모드` 로 떨어져야 한다.
if (Object.hasOwn(MODE_SHAPE, mode))
	rejectUnknownFlags(mode === "--released" ? argv.slice(2) : argv.slice(1), MODE_SHAPE[mode]);

// 어떤 모드든 **먼저 대상을 대조한다.** `--audit` 은 읽기 전용이지만 **엉뚱한 대상에서 "깨끗하다"고
// 말하는 것**이 더 나쁘다.
const target = verifyTarget();
if (!target.ok) die(target.reason, "", "아무것도 바꾸지 않았다.");

const changelog = readFileSync(CHANGELOG, "utf8");

if (mode === "--audit") {
	const sections = sectionsBetween(changelog, null, ALL_VERSIONS);
	if (sections.length === 0) die("CHANGELOG.md 에서 버전 절을 하나도 못 찾았다 — 이 감사가 아무것도 재지 않는다.");

	// 태그를 먼저 받아 온다 — docblock 장부 1번. 실패해도 계속하되 **그 사실을 찍는다.**
	const fetched = fetchTags();
	if (!fetched.ok) {
		console.log(`git fetch --tags 가 실패했다 — 로컬 태그가 낡았을 수 있다: ${fetched.reason}`);
		console.log("  아래 '아직 태그가 없어 세지 않은 절' 이 함께 보이면 태그를 받아 온 뒤 다시 돌릴 것.\n");
	}

	const released = [];
	const pending = [];
	for (const section of sections) (hasTag(section.version) ? released : pending).push(section);

	// **측정 수단 접지** — docblock 장부 2번. 태그가 붙은 절이 하나도 없으면 이 감사는 이슈를
	// 한 건도 조회하지 않는다. 그 상태에서 "깨끗하다"고 EXIT 0 하는 것이 거짓 음성이다.
	if (released.length === 0) {
		die(
			`CHANGELOG 버전 절 ${sections.length}개 중 태그가 붙은 것이 하나도 없다 — 이 감사가 아무것도 재지 않는다.`,
			`  절: ${sections.map((s) => s.version).join(" · ")}`,
			"",
			fetched.ok
				? "→ 태그를 받아 왔는데도 없다면 아직 아무것도 릴리스되지 않은 저장소다."
				: "→ 태그를 못 받아 왔다(위 실패 줄). git fetch --tags 가 되는 자리에서 다시 돌릴 것.",
			"→ '깨끗하다' 를 말할 자격이 없는 상태와 깨끗한 상태는 다르다. 아무것도 판정하지 않았다.",
		);
	}

	// number → 그 이슈를 링크한 **릴리스된** 버전들.
	const byNumber = new Map();
	for (const section of released) {
		for (const number of numbersIn(section.body))
			byNumber.set(number, [...(byNumber.get(number) ?? []), section.version]);
	}

	const unreleasedNumbers = numbersIn(unreleasedBody(changelog)).filter((number) => !byNumber.has(number));

	console.log(`CHANGELOG 버전 절 ${sections.length}개 — 태그 있음 ${released.length} · 태그 없음 ${pending.length}`);
	if (pending.length > 0) {
		// 태그가 없는 절은 **아직 안 나간 릴리스**다. 세지 않았다는 것을 보이게 찍는다 —
		// 안 보이면 이 구분이 살아 있는지 아무도 모른다.
		console.log(`  아직 태그가 없어 세지 않은 절: ${pending.map((s) => s.version).join(" · ")}`);
	}
	console.log(`릴리스된 절이 링크한 이슈 ${byNumber.size}건을 조회한다…\n`);

	const stuck = [];
	const failed = [];
	for (const [number, versions] of byNumber) {
		const state = issueState(number);
		if (!state.ok) {
			failed.push({ number, reason: state.reason });
			continue;
		}
		if (state.state === "open") stuck.push({ number, versions, title: state.title });
	}

	// **조회 실패를 통과로 삼키지 않는다.** 못 본 것과 깨끗한 것은 다르다.
	if (failed.length > 0) {
		console.error("조회에 실패한 이슈가 있다 — 감사 결과를 믿을 수 없다:");
		for (const { number, reason } of failed) console.error(`  #${number}  ${reason}`);
		process.exit(1);
	}

	if (unreleasedNumbers.length > 0) {
		console.log(
			`참고 — \`## Unreleased\` 절만 링크하는 이슈: ${unreleasedNumbers.map((number) => `#${number}`).join(" ")}`,
		);
		console.log("  아직 안 나갔으므로 열려 있는 것이 정상이다. `상태::릴리스대기` 가 붙어 있어야 한다.\n");
	}

	if (stuck.length === 0) {
		console.log("릴리스된 절이 링크한 이슈 중 열려 있는 것은 없다.");
		process.exit(0);
	}

	stuck.sort((a, b) => compare(b.versions.at(-1), a.versions.at(-1)));
	console.error(`릴리스됐는데 아직 열려 있는 이슈 ${stuck.length}건:`);
	for (const { number, versions, title } of stuck) {
		console.error(`  #${number}  ${versions.map((v) => `${v} (v${v})`).join(", ")}  ${title}`);
	}
	console.error("");
	for (const v of new Set(stuck.flatMap((s) => s.versions))) console.error(`→ pnpm issue:close --released ${v}`);
	process.exit(1);
}

if (mode === "--released") {
	const version = argv[1];
	// 위 `rejectUnknownFlags` 가 이미 모르는 인자를 걸렀으므로, 여기 도달한 플래그는
	// `--dry-run` 뿐이다. 그 검사가 없으면 `--dryrun` 오타가 여기서 false 가 되어 진짜 쓰기로 간다.
	const dryRun = argv.includes("--dry-run");

	if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
		die(`버전을 못 읽었다 — 'pnpm issue:close --released 0.5.0' 형태로 줄 것 (받은 값: ${version ?? "(없음)"})`);
	}

	const upTo = sectionsBetween(changelog, null, version);
	const section = upTo.at(-1);
	if (!section || section.version !== version) {
		die(`CHANGELOG.md 에 '## ${version}' 절이 없다.`, "", "→ 릴리스 절을 먼저 쓴다('버전을 올릴 때' 1단계).");
	}

	// **태그가 없으면 릴리스가 아니다.** 이 명령은 "릴리스됐으니 닫는다"고 코멘트를 남기는데,
	// 태그가 없으면 그 문장도 그 문장이 거는 링크(`blob/v<버전>`)도 거짓이 된다. `--audit` 이
	// 태그 없는 절을 안 세는 것과 같은 판정을 여기서도 쓴다 — 둘이 갈리면 한쪽이 거짓말한다.
	if (!hasTag(version)) {
		die(
			`태그 v${version} 이 없다 — 아직 릴리스되지 않았다.`,
			"",
			"→ docs/guides/releasing.md 대로 태그를 밀고 배포한 **뒤에** 이것을 돌린다.",
			"→ 아무것도 바꾸지 않았다.",
		);
	}

	const numbers = numbersIn(section.body);
	const previous = upTo.at(-2)?.version ?? null;
	const migration = migrationLinks(section.body);

	// `release-docs` 게이트가 "MINOR 가 오르면 그 절이 마이그레이션 문서를 링크해야 한다"를
	// 이미 강제하므로, 없다면 **그 사실 자체가 이상 신호다.** 조용히 넘어가지 않는다.
	if (previous && minorOf(previous) !== minorOf(version) && migration.length === 0) {
		console.error(`경고 — MINOR 가 올랐는데(${previous} → ${version}) '## ${version}' 절에 마이그레이션 링크가 없다.`);
		console.error("  코멘트에 이동 절차 링크가 빠진다. release-docs 게이트가 통과한 릴리스라면 절을 확인할 것.\n");
	}

	console.log(`대상: ${version} (태그 v${version}) · 이슈 ${numbers.length}건 링크${dryRun ? " · --dry-run" : ""}`);
	if (numbers.length === 0) {
		console.log("그 절이 링크한 이슈가 없다 — 닫을 것이 없다.");
		process.exit(0);
	}

	const note = closingNote({ version, previous, migration });
	console.log(`\n── 남길 코멘트 ──\n${note}\n─────────────────\n`);

	let closed = 0;
	let skipped = 0;
	for (const number of numbers) {
		const state = issueState(number);
		// 조회가 실패하면 **건너뛰지 않고 죽는다.** "닫혀 있나 보다" 로 넘어가면 이 도구가
		// 막으려는 결말(릴리스됐는데 열린 채로 남는 것)을 이 도구가 만들어 낸다.
		if (!state.ok) die("", `#${number} 를 조회하지 못했다: ${state.reason}`, `→ ${closed}건 닫은 뒤 멈췄다.`);

		// **멱등.** 이미 닫힌 것은 코멘트도 안 남긴다 — 두 번 돌려도 손해가 없어야 한다.
		if (state.state !== "open") {
			console.log(`#${number}  ${state.state} — 건너뛴다 (이미 닫혀 있다)`);
			skipped++;
			continue;
		}

		if (dryRun) {
			console.log(`#${number}  open — 닫는다 (dry-run 이라 아무것도 쓰지 않았다)  ${state.title}`);
			closed++;
			continue;
		}

		const noted = repoApi(`/issues/${number}/comments`, { method: "POST", body: { body: note } });
		if (!noted.ok)
			die("", `#${number} 에 코멘트를 남기지 못했다: ${noted.stderr.trim()}`, `→ ${closed}건 닫은 뒤 멈췄다.`);

		// 순서가 계약의 일부다 — **코멘트가 먼저**다. 닫고 나서 코멘트가 실패하면 되돌림 링크
		// 없이 닫힌 이슈가 남고, 그건 사람이 다시 찾아내야 하는 상태다.
		const shut = repoApi(`/issues/${number}`, {
			method: "PATCH",
			body: { state: "closed", state_reason: "completed" },
		});
		if (!shut.ok)
			die("", `#${number} 를 닫지 못했다: ${shut.stderr.trim()}`, `→ 코멘트는 남았다. ${closed}건 닫은 뒤 멈췄다.`);

		console.log(`#${number}  닫았다  ${state.title}`);
		closed++;
	}

	console.log(`\n${dryRun ? "닫을 것" : "닫음"} ${closed} · 건너뜀 ${skipped}`);
	process.exit(0);
}

die(`모르는 모드: ${mode}`, "", "pnpm issue:close --help");
