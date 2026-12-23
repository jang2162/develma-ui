import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { assertOneLabelPerAxis, ISSUE_LABELS } from "../../../scripts/cli/issue-contract.mjs";

/**
 * 회귀 가드 — **이슈 라벨 체계가 `CHANGELOG.md` 와 계속 같은 말을 하는가.**
 *
 * ## 이 가드가 막는 것
 *
 * 이슈 절차는 `영향::` 라벨의 이름이 **`CHANGELOG.md` 의 소제목과 글자까지
 * 같다**는 것 위에 서 있다. 라벨을 붙이는 행위가 곧 "이 이슈가 릴리스 노트의 어느 절로
 * 가는가"를 정하는 행위이고, 그래서 번역표도 매핑 코드도 없다.
 *
 * 그 일치가 깨지는 경로가 둘이다. **둘 다 아무 증상이 없다** —
 *
 * - `CHANGELOG.md` 의 소제목을 다듬는다 → 라벨은 그대로. 분류는 계속 되는데 옮겨 적을
 *   절이 없어진다
 * - 라벨 이름을 다듬는다 → CHANGELOG 는 그대로. 이슈에는 붙는데 릴리스 노트로 안 간다
 *
 * 그래서 **양방향으로** 대조한다. 한쪽만 보면 소제목이 새로 생기는 경우를 놓친다.
 *
 * 함께 잠그는 것이 **둘** 더 있다.
 *
 * 하나는 **축 배타를 도구가 실제로 거부하는가.** GitHub 는
 * 그것을 강제하지 않으므로 `assertOneLabelPerAxis()` 가 유일한 강제
 * 지점이다. 그 함수가 조용히 통과하도록 바뀌면 분류 체계가 축에 값을 쌓기 시작한다.
 *
 * 다른 하나는 **저장소 텍스트가 말하는 라벨 개수가 계약과 같은가**(`CountLiteralsMatchContract`).
 * 추측으로 더한 것이 아니다 — 라벨을 열 종에서 열한 종으로 늘린 커밋이 세 자리 중 **두 자리만**
 * 고치고 `scripts/issue-labels.mjs` 의 docblock 을 놓쳤다. 같은 파일의
 * 런타임 help 는 `ISSUE_LABELS.length` 를 찍고 있었으므로 **한 파일 안에서** 두 숫자가 갈렸고,
 * 아무 검사도 그것을 안 봤다.
 *
 * ## 이 가드가 못 잡는 것 (장부)
 *
 * - **GitHub 에 실제로 만들어진 라벨**은 안 본다. 네트워크가 필요하고 브라우저 모드에서
 *   돌 수 없다. `pnpm issue:labels --sync` 가 멱등이라 그 자리를 메우지만, 누군가 웹 UI 로
 *   라벨을 지우거나 이름을 바꾸면 여기서는 안 보인다
 * - **도구를 안 거치고 웹 UI 로 붙인 라벨**의 축 배타는 아무도 못 막는다. 이것이 `::` 를
 *   쓰기로 하면서 의도적으로 연 사각지대다(`docs/guides/issue-roundtrip.md`)
 * - CHANGELOG 소제목이 **어느 절 아래** 있는지는 안 본다. `## Unreleased` 와 버전 절의
 *   소제목을 구분하지 않고 전부 모은다
 * - 개수 리터럴은 **텍스트 스캔**이라 `COUNT_CLAIM` 정규식이 닿는 표기까지만 전수다. 표기를
 *   바꾸면(예: "라벨 열한 종") 조용히 안 걸린다 — 그래서 **하나도 못 찾으면 실패**하는 접지를
 *   함께 뒀다. 하지만 그것은 *전부* 사라진 경우만 잡는다. 셋 중 하나만 표기가 바뀌면 남은
 *   둘로 접지가 통과하고 그 하나는 안 잰다
 * - 훑는 것은 **소스**뿐이다(`.ruler/*.md` · `docs/guides/`·`docs/manual/` 한 겹 · `scripts/` 의 issue 계열 다섯).
 *   생성물 `AGENTS.md` 는 gitignore 라 `?raw` 대상이 아니고, 어차피 `.ruler/*.md` 를
 *   이어붙인 것이라 소스를 잡으면 따라온다. 다만 **`guideline apply` 를 안 돌린 상태**는
 *   여기서 안 보인다
 * - 위 범위 **밖에 새로 생긴 파일**은 자동으로 안 들어온다. 새 `docs/` 문서는 한 겹 글로브가
 *   받지만, 다른 디렉터리에 개수를 적으면 글로브를 함께 늘려야 한다
 */
const meta = {} satisfies Meta;
export default meta;

const IMPACT_AXIS = "영향";

export const LabelNamesMatchChangelogHeadings: StoryObj = {
	parameters: { controls: { disable: true } },

	// meta 에 component 가 없으므로 렌더할 것을 직접 준다 — 없으면 Storybook 이
	// "component annotation is missing" 로 실패한다(형제 가드들과 같은 이유).
	render: () => <p>이슈 라벨 `영향::` 세 값이 CHANGELOG 소제목과 같은지 검증한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		const changelog = (await import("../../../CHANGELOG.md?raw")).default as string;

		// ① 측정 수단 접지 — `?raw` 가 조용히 비면 아래 집합 비교가 "둘 다 비었으니 같다"로
		//    통과해 버린다. 가드가 아무것도 안 재는 상태를 먼저 배제한다.
		expect(changelog.length, "`?raw` 로 CHANGELOG.md 를 읽지 못했다 — 이 가드가 아무것도 재지 않는다").toBeGreaterThan(
			500,
		);

		const headings = [...changelog.matchAll(/^### +(.+?)\s*$/gm)].map((match) => match[1]);
		expect(headings.length, "CHANGELOG.md 에서 '### ' 소제목을 하나도 못 찾았다").toBeGreaterThan(0);

		const impactValues = ISSUE_LABELS.filter((label) => label.axis === IMPACT_AXIS).map((label) =>
			label.name.slice(`${IMPACT_AXIS}::`.length),
		);

		// ② 양방향. 정렬해 비교하는 이유는 순서가 계약이 아니기 때문이다. `toSorted()` 를 안 쓰는 것은
		//    tsconfig 의 `lib` 이 ES2020 이라 타입이 없기 때문이다(실측: typecheck EXIT 1). 갓 만든
		//    배열이라 제자리 정렬이 안전하다 — oxlint 의 `no-array-sort` 경고는 이 자리에서 거짓 양성이다.
		const fromLabels = [...new Set(impactValues)].sort();
		const fromChangelog = [...new Set(headings)].sort();

		expect(
			fromChangelog,
			`'영향::' 라벨 값과 CHANGELOG.md 의 '### ' 소제목이 어긋난다.\n` +
				`  라벨:      ${fromLabels.join(" · ")}\n` +
				`  CHANGELOG: ${fromChangelog.join(" · ")}\n` +
				`→ 이슈 분류가 릴리스 노트의 어느 절로 가는지가 이 일치 위에 서 있다. 한쪽만 고치지 말 것.`,
		).toEqual(fromLabels);
	},
};

export const AxisShapeAndExclusivity: StoryObj = {
	parameters: { controls: { disable: true } },

	render: () => <p>라벨 이름과 축 표기가 맞는지, 축 배타를 도구가 거부하는지 검증한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		// ① 축이 있는 라벨은 이름이 `축::` 으로 시작하고, 축이 없는 것은 `::` 를 안 쓴다.
		//    `사각지대` 를 `상태::` 로 옮기면 이월과 배타가 되는데 둘은 동시에 참일 수 있다 —
		//    축이 아닌 것을 축에 넣는 순간 그 자리에서 거짓말이 된다.
		for (const label of ISSUE_LABELS) {
			if (label.axis === null) {
				expect(label.name, `축이 없는 라벨에 '::' 가 있다: ${label.name}`).not.toContain("::");
			} else {
				expect(
					label.name.startsWith(`${label.axis}::`),
					`라벨 이름과 축이 어긋난다: ${label.name} (축 ${label.axis})`,
				).toBe(true);
			}
		}

		// ② 이름은 유일해야 한다 — 중복이 있으면 `labelByName` 이 첫 것만 본다.
		const names = ISSUE_LABELS.map((label) => label.name);
		expect(new Set(names).size, `라벨 이름이 중복된다: ${names.join(" · ")}`).toBe(names.length);

		// ③ **도구가 축 배타를 실제로 거부하는가.** GitHub 가 안 막는 것을 이 함수가 막는다.
		//    거부하지 않으면 분류 체계가 축에 값을 쌓기 시작한다.
		const sameAxis = ISSUE_LABELS.filter((label) => label.axis === IMPACT_AXIS)
			.slice(0, 2)
			.map((label) => label.name);
		expect(sameAxis.length, "'영향::' 라벨이 둘 미만이라 배타 검사를 실증할 수 없다").toBe(2);
		expect(
			() => assertOneLabelPerAxis(sameAxis),
			`assertOneLabelPerAxis() 가 같은 축 둘을 통과시켰다: ${sameAxis.join(" · ")}\n` +
				`→ GitHub 는 축 배타를 강제하지 않는다. 이 함수가 유일한 강제 지점이다.`,
		).toThrow(/축 '영향::'/);

		// ④ 반대로 축마다 하나면 통과해야 한다 — 거짓 양성이면 도구를 우회하게 된다.
		const oneEach = ["종류::결함", "영향::화면이 바뀐다", "상태::이월", "사각지대"];
		expect(() => assertOneLabelPerAxis(oneEach)).not.toThrow();

		// ⑤ 모르는 이름도 막는다 — 오타 하나로 새 라벨이 생기면 체계가 조용히 늘어난다.
		expect(() => assertOneLabelPerAxis(["종류::버그"])).toThrow(/모르는 라벨/);
	},
};

/**
 * 개수 주장을 담을 수 있는 저장소 텍스트 — **`?raw` 로 읽는다.**
 *
 * 이 가드는 브라우저 모드(Vitest + Playwright)에서 돌아 `node:fs` 를 못 쓴다. 위
 * `CHANGELOG.md?raw` 가 이미 쓰는 방식이고, 여기서 저장소 파일을 읽는 유일한 길이다.
 * 경로는 `Tests/StoryTitleShape` 와 같은 이유로 **정적 리터럴**이어야 한다(상수를 보간하면
 * `Invalid glob import syntax` 로 빌드가 죽는다).
 *
 * 범위를 넷으로 잡은 근거 —
 *
 * - `.ruler/*.md` · `docs/{guides,manual}/*.md`: 사람과 에이전트가 실제로 읽는 두 층이다. 앞의 것은 항상 주입되고 뒤의
 *   것은 `.ruler/90-reference.md` 를 보고 찾아간다
 * - `scripts/issue-*.mjs` · `scripts/cli/issue*.mjs`: 이 개수를 말할 이유가 있는 코드 전부
 */
const COUNT_CLAIM_SOURCES = {
	...(import.meta.glob("/.ruler/*.md", { query: "?raw", eager: true, import: "default" }) as Record<string, string>),
	...(import.meta.glob("/docs/{guides,manual}/*.md", { query: "?raw", eager: true, import: "default" }) as Record<
		string,
		string
	>),
	...(import.meta.glob("/scripts/issue-*.mjs", { query: "?raw", eager: true, import: "default" }) as Record<
		string,
		string
	>),
	...(import.meta.glob("/scripts/cli/issue*.mjs", { query: "?raw", eager: true, import: "default" }) as Record<
		string,
		string
	>),
};

/**
 * "라벨이 N종이다" 라고 말하는 리터럴. 연결형 셋을 받는다 —
 * `라벨 11종` · `라벨 — 11종` · `계약된 11종`.
 *
 * **좁게 잡는 것이 의도다.** `issue-contract.mjs` 의 "색은 기존 10종과 겹치지 않는 값을
 * 골랐다" 는 **그때의 사실**이지 지금 계약의 개수 주장이 아니다 — 넓히면 그 줄이 계약을
 * 따라 흔들리게 되고, 그러면 과거 근거를 고치게 된다. `라벨 ${ISSUE_LABELS.length}종` 처럼
 * 값을 계산해 찍는 자리도 `$` 때문에 안 걸린다 — 그쪽은 애초에 갈릴 수 없다.
 */
const COUNT_CLAIM = /(?:라벨|계약된)\s*(?:—\s*)?(\d+)\s*종/g;

export const CountLiteralsMatchContract: StoryObj = {
	parameters: { controls: { disable: true } },

	render: () => <p>저장소 텍스트의 `라벨 N종` 리터럴이 계약과 같은지 검증한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		// ① 측정 수단 접지 (1/2) — 글로브가 아무것도 안 잡으면 아래 루프가 0회 돌고 "전부
		//    일치했다"로 통과한다. 이 부류 가드의 전형적인 죽음이라 먼저 배제한다.
		const paths = Object.keys(COUNT_CLAIM_SOURCES);
		expect(paths.length, "`?raw` 글로브가 파일을 하나도 못 읽었다 — 이 가드가 아무것도 재지 않는다").toBeGreaterThan(0);

		const hits = paths.flatMap((path) =>
			[...COUNT_CLAIM_SOURCES[path].matchAll(COUNT_CLAIM)].map((match) => ({
				path,
				text: match[0],
				count: Number(match[1]),
			})),
		);

		// ② 측정 수단 접지 (2/2) — 정규식이 문서 표기를 못 따라가게 되는 순간 hits 가 비고,
		//    그러면 "0개가 전부 일치했다"로 조용히 통과한다. 잡은 것이 있어야 잰 것이다.
		expect(
			hits.length,
			`저장소 텍스트에서 '라벨 N종' 리터럴을 하나도 못 찾았다 — 이 가드가 아무것도 재지 않는다.\n` +
				`  훑은 파일 ${paths.length}개: ${paths.join(" · ")}\n` +
				`→ 표기가 바뀌었으면 COUNT_CLAIM 정규식을 함께 고친다. 리터럴을 지웠다면 이 가드를 지운다.`,
		).toBeGreaterThan(0);

		// ③ 본 검사. **숫자를 문서에서 빼지 않고 잠그는 쪽을 골랐다** — "몇 개짜리 체계인가"는
		//    사람이 문서를 읽는 그 자리에서 즉시 얻는 것이 값싸고, 지우면 그 값을 잃는다.
		//    지우는 대신 잠근다. 이 저장소가 `Tests/TwMergeContract`·`Tests/StoryTitleShape` 에서
		//    이미 고른 쪽이고, 실제로 필요했다 — 이 가드를 만든 커밋의 직전 커밋이 세 자리 중
		//    두 자리만 10→11 로 고치고 `issue-labels.mjs` 의 docblock 을 놓쳤다.
		const wrong = hits.filter((hit) => hit.count !== ISSUE_LABELS.length);
		expect(
			wrong.map((hit) => `${hit.path}: '${hit.text}'`),
			`문서가 말하는 라벨 개수가 계약(${ISSUE_LABELS.length}종)과 어긋난다.\n` +
				`  찾은 주장 ${hits.length}건 중 ${wrong.length}건이 다르다.\n` +
				`→ 계약의 단일 출처는 scripts/cli/issue-contract.mjs 의 ISSUE_LABELS 다. 문서 쪽을 맞춘다.`,
		).toEqual([]);
	},
};
