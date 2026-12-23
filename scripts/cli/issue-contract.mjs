// 이슈 왕복의 **계약 단일 출처** — 대상 프로젝트와 라벨 체계.
//
// 소비처에서 도는 `issue.mjs`(bin `develma-ui-issue`)와 저장소 전용
// `scripts/issue-labels.mjs` 가 **둘 다** 이것을 읽는다. 두 벌로 두면 소비처가 붙이는
// 라벨과 우리가 만드는 라벨이 갈라진다 — 이 저장소가 `@font-face` 두 벌에서 이미 데인 형태다.
//
// **이 파일은 순수하다 — node 내장 모듈을 import 하지 않는다.** 회귀 가드
// `Tests/IssueLabelContract` 가 브라우저 모드(Vitest + Playwright)에서 라벨 정의를 읽기
// 때문이다. `node:child_process` 를 여기 두면 Vite 가 externalize 해 **가드가 통째로 로드에
// 실패한다**(실측). `gh` 호출은 `issue-gh.mjs` 로 갈라 뒀다.
//
// 절차: `docs/guides/issue-roundtrip.md`

// ───────── 대상 고정 ─────────
//
// `gh` 는 현재 디렉터리의 git 리모트로 저장소를 정한다. 이 명령은 **소비처의 저장소 안에서** 돌므로 그대로
// 두면 이슈가 소비처에 생긴다. 대상은 언제나 여기 적힌 것이고, 부를 때마다 경로로 준다(`issue-gh.mjs`).
export const GITHUB_HOST = "github.com";
export const REPO_PATH = "jang2162/develma-ui";
export const PROJECT_URL = `https://${GITHUB_HOST}/${REPO_PATH}`;

// ───────── 라벨 체계 ─────────
//
// 어휘를 새로 짓지 않는다. `영향::` 세 값은 **`CHANGELOG.md` 의 소제목과 글자까지 같다** —
// 라벨을 붙이는 행위가 곧 "이 이슈가 릴리스 노트의 어느 절로 가는가"를 정하는 행위가 된다.
// 번역도 매핑 표도 없다. 그 일치는 `Tests/IssueLabelContract` 가 전수로 잠근다.
//
// **`축::값` 의 배타성은 GitHub 가 강제하지 않는다.** 라벨은 그냥 이름이라 같은 축의 둘이 함께 붙는다.
// 그래서 도구가 대신 강제한다: `assertOneLabelPerAxis()` 가 축당 둘 이상을 거부하고, 라벨 적용은 항상
// **전체교체**로 한다. 한계는 `docs/guides/issue-roundtrip.md` 에 있다.
export const ISSUE_LABELS = [
	{ name: "종류::결함", axis: "종류", color: "#D9534F", by: "보고자", description: "문서화된 계약과 다르게 동작한다" },
	{
		name: "종류::요청",
		axis: "종류",
		color: "#5CB85C",
		by: "보고자",
		description: "계약대로지만 다른 동작·새 기능을 원한다",
	},
	{
		name: "종류::질문",
		axis: "종류",
		color: "#5BC0DE",
		by: "보고자",
		description: "쓰는 법을 모르겠다. 닫힐 때 대개 문서 결함으로 재분류된다",
	},
	{
		name: "영향::코드가 깨질 수 있다",
		axis: "영향",
		color: "#AD4363",
		by: "사람",
		description: "CHANGELOG 의 같은 이름 소제목으로 간다. 등급 판정은 자동화하지 않는다",
	},
	{
		name: "영향::화면이 바뀐다",
		axis: "영향",
		color: "#ED9121",
		by: "사람",
		description: "CHANGELOG 의 같은 이름 소제목으로 간다. 등급 판정은 자동화하지 않는다",
	},
	{
		name: "영향::더해진 것",
		axis: "영향",
		color: "#428BCA",
		by: "사람",
		description: "CHANGELOG 의 같은 이름 소제목으로 간다. 등급 판정은 자동화하지 않는다",
	},
	{
		name: "상태::분류대기",
		axis: "상태",
		color: "#8E8E8E",
		by: "기계",
		description: "새 이슈의 기본. 공이 ui 쪽에 있다",
	},
	{
		name: "상태::재현필요",
		axis: "상태",
		color: "#F0AD4E",
		by: "사람",
		description: "준 정보로 재현이 안 된다. 공이 보고자에게 있다",
	},
	{
		name: "상태::이월",
		axis: "상태",
		color: "#6699CC",
		by: "사람",
		description: "실재하는데 이번 릴리스가 아니다. 다음 판으로 미뤘다",
	},
	// **이것은 `처리완료` 가 아니다.** `docs/guides/issue-roundtrip.md` 는 "`상태::` 에 '처리완료' 가
	// 없다 — 닫힌 이슈의 상태는 GitHub 의 `closed` 가 말한다. 라벨로 두 벌 적지 않는다" 고
	// 못박고 있고, 그 논거는 지금도 유효하다. 이 값이 거기 안 걸리는 이유는 **참인 구간이
	// 다르기** 때문이다 —
	//
	//   `처리완료` : 닫힌 뒤에 참  → `closed` 와 같은 말이다. 두 벌이다
	//   `릴리스대기`: **열려 있는 동안에만** 참 → 닫는 순간 거짓이 된다
	//
	// 즉 `closed` 가 **원리적으로 표현할 수 없는** 상태다. "구현은 끝났는데 아직 안 나갔다"를
	// 열린 이슈에 적을 자리가 그전까지 없었고, 그래서 이미 실려 나간 이슈 둘이
	// 다음 릴리스까지 열린 채로 남아도 아무도 이상하게 보지 않았다.
	//
	// 색은 기존 10종과 겹치지 않는 값을 골랐다(기존: D9534F 5CB85C 5BC0DE AD4363 ED9121
	// 428BCA 8E8E8E F0AD4E 6699CC 7F5AB6). 청록 계열은 이 팔레트에 아직 없다.
	{
		name: "상태::릴리스대기",
		axis: "상태",
		color: "#2E8B7A",
		by: "사람",
		description: "구현이 main 에 들어갔고 다음 릴리스에서 닫힌다. 공이 릴리스에 있다",
	},
	// 축이 아니라 **표식**이라 `::` 를 쓰지 않는다. `상태::` 에 넣으면 이월과 배타가 되는데
	// 둘은 동시에 참일 수 있다 — 축이 아닌 것을 축에 넣으면 그 자리에서 거짓말이 된다.
	{ name: "사각지대", axis: null, color: "#7F5AB6", by: "사람", description: "실재하는데 이것을 잡을 가드가 없다" },
];

/** 라벨 이름 → 정의. 모르는 이름을 조용히 통과시키지 않기 위한 입구다. */
export const labelByName = (name) => ISSUE_LABELS.find((label) => label.name === name);

/** 보고자가 고를 수 있는 것은 `종류::` 뿐이다 — 등급 판정은 사람이 나중에 붙인다. */
export const kindLabels = () => ISSUE_LABELS.filter((label) => label.axis === "종류");

/**
 * 축마다 하나인지 검사하고, 아니면 던진다.
 *
 * GitHub 가 안 하는 것을 도구가 대신하는 자리다(위 주석). 모르는 라벨도 함께 막는다 —
 * 오타 하나로 새 라벨이 생기면 분류 체계가 조용히 늘어난다.
 */
export const assertOneLabelPerAxis = (names) => {
	const unknown = names.filter((name) => !labelByName(name));
	if (unknown.length > 0) {
		throw new Error(
			`모르는 라벨: ${unknown.join(", ")}\n` +
				`→ 쓸 수 있는 것: ${ISSUE_LABELS.map((label) => label.name).join(" · ")}`,
		);
	}

	const byAxis = new Map();
	for (const name of names) {
		const { axis } = labelByName(name);
		if (axis === null) continue;
		byAxis.set(axis, [...(byAxis.get(axis) ?? []), name]);
	}

	const violations = [...byAxis].filter(([, list]) => list.length > 1);
	if (violations.length > 0) {
		throw new Error(
			violations.map(([axis, list]) => `축 '${axis}::' 에 ${list.length}개가 왔다: ${list.join(", ")}`).join("\n") +
				"\n→ 축마다 하나다. GitHub 가 이것을 막지 않으므로 이 도구가 막는다.\n" +
				"→ 두 축이 진짜로 다 해당하면 이슈를 둘로 나눈다 — 하나의 이슈가 CHANGELOG 의 두 절로 갈 수 없다.",
		);
	}
};
