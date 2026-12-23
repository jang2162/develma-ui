// `CHANGELOG.md` 를 구간으로 잘라 읽는다 — `upgrade` 가 "그 사이 무엇이 있었나"를 내는 근거.
//
// ───────── 왜 이것이 오프라인으로 되는가 ─────────
//
// `CHANGELOG.md` 는 **append-only 누적본**이고 `files` 에 실려 tarball 로 온다. 즉 목표
// 버전 tarball **하나**에 그 이전 릴리스 절이 전부 들어 있다(실측 — `0.3.0` tarball 안에
// `## 0.3.0`·`## 0.2.0`·`## 0.1.0` 셋 다). 그래서 `0.1 → 0.3` 처럼 **여러 칸을 건너뛰어도**
// 파일 이름을 하나씩 조합해 추측할 필요가 없다 — 구간의 절을 그냥 세면 된다.
//
// 반대로 `docs/manual/migration/*.md` 는 `files` 에 없어 **어떤 소비처에도 안 온다.** 오는 것은
// 각 절 안의 **저장소 절대 URL** 뿐이다(그래서 상대 경로를 쓰지 않는다).

/** `## 1.2.3` 형태의 버전 절만 순서대로. `## Unreleased` 같은 비-버전 절은 건너뛴다. */
const versionHeadings = (changelog) => [...changelog.matchAll(/^## +(\d+\.\d+\.\d+)\s*$/gm)];

/** `0.3.0` → `[0, 3, 0]`. 비교용. */
const parse = (v) => v.split(".").map(Number);

/** SemVer 대소 비교. a < b 면 음수. */
export const compare = (a, b) => {
	const [x, y] = [parse(a), parse(b)];
	for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
	return 0;
};

/**
 * `(from, to]` 구간의 버전 절을 **오래된 것부터** 돌려준다.
 *
 * `from` 이 없으면(설치 버전을 못 잼) `to` 이하 전부를 돌려준다 — 덜 보여주는 것보다
 * 더 보여주는 쪽이 안전하다.
 *
 * 각 항목: `{ version, body }`. `body` 는 그 절의 본문(헤딩 줄 제외).
 */
export const sectionsBetween = (changelog, from, to) => {
	const headings = versionHeadings(changelog);
	const out = [];

	for (let i = 0; i < headings.length; i++) {
		const version = headings[i][1];
		if (compare(version, to) > 0) continue;
		if (from && compare(version, from) <= 0) continue;

		const start = headings[i].index;
		// 끝은 **다음 `## ` 아무거나**로 잡는다(다음 *버전* 절이 아니라). 사이에 버전이 아닌
		// `## ` 절이 끼면 그것까지 이 릴리스의 것으로 세게 된다 — `release-docs.mjs` 와 같은 규약.
		const rest = changelog.slice(start + 1);
		const nextHeading = rest.search(/^## /m);
		const section = nextHeading === -1 ? changelog.slice(start) : changelog.slice(start, start + 1 + nextHeading);

		out.push({ version, body: section.replace(/^## +\d+\.\d+\.\d+\s*\n/, "").trimEnd() });
	}

	return out.reverse();
};

/**
 * 절 본문에서 마이그레이션 문서 **절대 URL** 을 뽑는다.
 *
 * `release-docs` 게이트가 "`MINOR` 가 오르면 그 절이 문서를 링크해야 한다"를 이미
 * 강제하므로, `MINOR` 가 오른 절에는 항상 이것이 있다고 신뢰할 수 있다. 없으면 그 사실
 * 자체가 이상 신호이므로 호출자가 그렇게 말한다 — 조용히 넘어가지 않는다.
 */
export const migrationLinks = (body) => [
	...new Set([...body.matchAll(/https?:\/\/\S*?docs\/manual\/migration\/[\w.-]+\.md/g)].map((m) => m[0])),
];

/** 그 URL 이 가리키는 저장소 경로(`docs/manual/migration/0.2-to-0.3.md`). `upgrade` 가 본문을 받을 때 쓴다. */
export const repoPathOf = (url) => url.slice(url.indexOf("docs/manual/migration/"));

/**
 * 마이그레이션 문서에서 **소비처가 눈으로 봐야 하는 항목**을 뽑는다.
 *
 * `--verify` 가 재는 것은 "빌드가 깨졌는가"뿐이고 **"화면이 바뀌었는가"는 못 잡는다**
 * (이 패키지의 전형적 실패 모드가 정확히 그것이다 — 빌드는 성공하는데 다크 화면만 다르다).
 * 그래서 문서의 "확인 절차" 소제목 아래를 그대로 뽑아 마지막 체크리스트로 준다.
 *
 * **하드코딩된 일반론이 아니다** — 그 릴리스 문서에 실제로 있는 것만 나온다. 문서에 없으면
 * 빈 배열이고, 그때는 체크리스트에 그 줄이 아예 안 뜬다.
 */
export const manualChecks = (migrationDoc) => {
	const out = [];
	// `**확인 절차**` (굵게) 와 `#### 확인 절차` (헤딩) 둘 다 받는다 — 실물이 둘 다 쓴다.
	const pattern = /^(?:#{2,6} *|\*\*)확인 절차\*?\*?\s*$/gm;
	for (const match of migrationDoc.matchAll(pattern)) {
		const rest = migrationDoc.slice(match.index + match[0].length);
		// 다음 헤딩이나 다음 굵은-줄 라벨 전까지가 그 절이다.
		const end = rest.search(/^(?:#{2,6} |\*\*[^*\n]+\*\*\s*$)/m);
		const section = (end === -1 ? rest : rest.slice(0, end)).trim();
		if (section) out.push(section);
	}
	return out;
};
