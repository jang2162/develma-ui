/**
 * 이슈 라벨 도구 — **저장소 전용**(`files` 에 없다. 소비처는 이것을 받지 않는다).
 *
 *   pnpm issue:labels --sync               계약된 라벨 전부를 GitHub 에 만든다/맞춘다 (멱등)
 *   pnpm issue:labels --set <번호> <라벨…>  축 배타를 검사하고 **전체교체**로 붙인다
 *   pnpm issue:labels --list [<번호>]       지금 붙어 있는 것과 계약을 대조한다
 *
 * ## 왜 `--set` 이 따로 있나 — GitHub 가 안 하는 것을 도구가 한다
 *
 * GitHub 의 라벨은 그냥 이름이다. `축::값` 은 **강제되는 것처럼 보이는데 강제되지 않아** 같은 축의 둘이 함께 붙는다.
 *
 * 두 겹으로 막는다.
 *   1. `assertOneLabelPerAxis()` — 같은 축 둘을 인자로 주면 **붙이기 전에** 거부한다
 *   2. **PUT 전체교체** — 더하는 API(`POST`)를 쓰지 않는다. 그래서 새 `영향::` 을 주면 옛
 *      `영향::` 이 남지 않는다. 더하는 방식이었으면 축에 값이 쌓인다
 *
 * 이 사각지대(도구를 안 거치고 웹 UI 로 붙이면 여전히 뚫린다)는 `docs/guides/issue-roundtrip.md`
 * 에 적혀 있다.
 */
import { assertOneLabelPerAxis, ISSUE_LABELS } from "./cli/issue-contract.mjs";
import { repoApi, verifyTarget } from "./cli/issue-gh.mjs";

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

const argv = process.argv.slice(2);
const mode = argv[0];

if (!mode || mode === "--help" || mode === "-h") {
	console.log(`사용법:
  pnpm issue:labels --sync              라벨 ${ISSUE_LABELS.length}종을 만든다/맞춘다 (멱등)
  pnpm issue:labels --set <번호> <라벨…>  축 배타 검사 + PUT 전체교체
  pnpm issue:labels --list [<번호>]     계약(과 이슈)의 라벨을 본다`);
	process.exit(0);
}

// 어떤 모드든 **먼저 대상을 대조한다**(`issue-gh.mjs` 의 `verifyTarget`).
const target = verifyTarget();
if (!target.ok) die(target.reason, "", "아무것도 바꾸지 않았다.");

/** 서버의 라벨 전부. 못 읽으면 죽는다 — 빈 목록으로 삼키면 있는 라벨을 없다고 본다. */
const serverLabels = () => {
	const { ok, json, stderr } = repoApi("/labels?per_page=100");
	if (!ok || !json)
		die(`서버의 라벨 목록을 조회하지 못했다: ${stderr.trim() || "응답 없음"}`, "", "아무것도 바꾸지 않았다.");
	return json;
};

if (mode === "--list") {
	const number = argv[1];
	console.log(`계약된 라벨 ${ISSUE_LABELS.length}종:`);
	for (const label of ISSUE_LABELS) {
		console.log(`  ${label.name.padEnd(26)} 축=${label.axis ?? "(없음)"} 붙이는 주체=${label.by}`);
	}
	if (number) {
		// **조회 실패를 `(없음)` 으로 삼키지 않는다.** `docs/guides/issue-roundtrip.md` 는 웹 UI 로 붙은
		// 라벨(축 배타가 뚫리는 유일한 경로)을 정기적으로 이 명령으로 보는 것을 **하나뿐인
		// 방어선**이라고 적는다. 실패가 "라벨이 없다" 로 보이면 그 방어선이 조용히 죽는다.
		const { ok, json, stderr } = repoApi(`/issues/${number}`);
		if (!ok || !json) die("", `이슈 #${number} 를 조회하지 못했다: ${stderr.trim() || "응답 없음"}`);
		console.log(
			`\n이슈 #${number} 에 붙어 있는 것: ${json.labels?.length ? json.labels.map((label) => label.name).join(", ") : "(없음)"}`,
		);
	}
	process.exit(0);
}

if (mode === "--sync") {
	let created = 0;
	let updated = 0;

	const existing = serverLabels();
	const byName = new Map(existing.map((label) => [label.name, label]));

	for (const { name, color, description } of ISSUE_LABELS) {
		const current = byName.get(name);
		// GitHub 는 색을 `#` 없이 받고 돌려준다.
		const spec = { color: color.slice(1).toLowerCase(), description };

		if (!current) {
			const result = repoApi("/labels", { method: "POST", body: { name, ...spec } });
			if (!result.ok) die(`라벨 생성 실패: ${name}`, result.stderr.trim());
			created++;
			console.log(`+ ${name}`);
		} else if (current.color.toLowerCase() !== spec.color || (current.description ?? "") !== description) {
			const result = repoApi(`/labels/${encodeURIComponent(name)}`, { method: "PATCH", body: spec });
			if (!result.ok) die(`라벨 갱신 실패: ${name}`, result.stderr.trim());
			updated++;
			console.log(`~ ${name}`);
		}
	}

	// 계약에 없는 라벨은 **지우지 않고 알리기만** 한다. 손으로 만든 것을 도구가 조용히
	// 지워 버리면 그게 더 나쁜 사고다.
	const extra = existing.filter((label) => !ISSUE_LABELS.some((spec) => spec.name === label.name));
	console.log(`\n생성 ${created} · 갱신 ${updated} · 그대로 ${ISSUE_LABELS.length - created - updated}`);
	if (extra.length > 0)
		console.log(`계약에 없는 라벨 ${extra.length}종(지우지 않았다): ${extra.map((l) => l.name).join(", ")}`);
	process.exit(0);
}

if (mode === "--set") {
	const number = argv[1];
	const names = argv.slice(2);

	if (!number || names.length === 0) die("사용법: pnpm issue:labels --set <번호> <라벨…>");

	try {
		assertOneLabelPerAxis(names);
	} catch (error) {
		die(error.message, "", "아무것도 바꾸지 않았다.");
	}

	// **서버에 그 라벨이 실재하는가.** `assertOneLabelPerAxis()` 는 *계약*만 본다. 서버에 없는 이름을 붙이면
	// GitHub 가 계약과 다른 색으로 라벨을 **자동 생성**한다. 계약에 라벨을 더하고 `--sync` 를 안 돌린 상태가
	// 실제로 있었다. `per_page=100` 을 넘는 저장소에서는 있는 라벨을 없다고 볼 수 있는데, 그 오류는
	// **거부** 쪽으로 떨어져 안전하다.
	const onServer = new Set(serverLabels().map((label) => label.name));
	const missing = names.filter((name) => !onServer.has(name));
	if (missing.length > 0) {
		die(
			`GitHub 에 없는 라벨을 붙이려 했다: ${missing.join(" · ")}`,
			`  계약 ${ISSUE_LABELS.length}종 · 서버 ${onServer.size}종`,
			"",
			"→ pnpm issue:labels --sync 로 계약을 서버에 맞춘 뒤 다시 돌린다.",
			"→ 그냥 붙이면 GitHub 가 계약과 다른 색으로 라벨을 만든다. 아무것도 바꾸지 않았다.",
		);
	}

	// **PUT 전체교체.** 더하지 않는다 — 위 헤더 주석의 2번.
	const result = repoApi(`/issues/${number}/labels`, { method: "PUT", body: { labels: names } });
	if (!result.ok || !result.json) die(`라벨 적용 실패: ${result.stderr.trim() || "응답 없음"}`);

	console.log(`#${number} 라벨: ${result.json.map((label) => label.name).join(", ")}`);
	process.exit(0);
}

die(`모르는 모드: ${mode}`, "", "pnpm issue:labels --help");
