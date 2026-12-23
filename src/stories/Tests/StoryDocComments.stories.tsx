import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

/**
 * 회귀 가드 — **스토리 JSDoc 이 뒤에 낀 선언에 흡수되지 않는다.**
 *
 * `tags: ["autodocs"]` 스토리의 설명은 babel 이 붙인 `leadingComments` 에서 나온다
 * (`storybook/internal/csf-tools` 의 `extractDescription`). 그래서 JSDoc 과 `export const`
 * 선언 **사이에** 다른 선언이 끼면, 그 JSDoc 은 낀 선언 것이 되고 스토리 설명은 **통째로
 * 사라진다.** 낀 선언 자신도 JSDoc 을 달고 있으면 소스만 봐서는 눈에 띄지 않는다.
 *
 * **이 부류는 테스트가 전부 통과한 채로 문서만 죽는다.** 실제로 두 번 일어났고 둘 다
 * 리뷰 전까지 아무도 못 봤다 — 실측(`extractDescription` 으로 잰 설명 길이):
 *
 * | 자리 | 흡수 상태 | 고친 뒤 |
 * | ---- | --------- | ------- |
 * | `Chip.stories.tsx` `RestPassthrough` (`hitOwner` 가 낌) | **0** | 847 |
 * | `Icon.stories.tsx` `DomAttributeAllowlist` (`droppedInObjectLiteral` 이 낌) | **0** | 850 |
 *
 * 검사는 소스 텍스트에서 **블록 주석이 선언 없이 연속으로 붙은 자리**를 찾는다. 그 배치는
 * 앞 주석이 필연적으로 다른 대상을 겨냥했다가 흡수된 것이라 오탐이 없다 — 헬퍼에 JSDoc 을
 * 다는 정상 관례(측정 시점 20자리)는 주석 사이에 선언이 있어 걸리지 않는다.
 *
 * 잡지 **못하는** 형태도 적어 둔다: 낀 선언이 주석을 아예 안 달았거나 `//` 만 단 경우는
 * 이 검사를 통과한다. 그것까지 잡으려면 스토리 설명의 "의도된 소유자"를 알아야 하는데
 * 소스만으로는 판정할 수 없다. 실제로 발생한 두 건은 모두 연속 블록 주석 형태였다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/**
 * 소스에서 블록 주석이 연속으로 붙은 자리를 1-기반 줄 번호로 돌려준다.
 * (`*` + `/` 로 닫힌 뒤 다음 비공백이 `/` + `*` 인 자리)
 */
const orphanedDocLines = (code: string): number[] => {
	const lines: number[] = [];
	const re = /\*\/[ \t]*\r?\n[\s]*\/\*/g;
	let match: RegExpExecArray | null = re.exec(code);
	while (match !== null) {
		lines.push(code.slice(0, match.index).split("\n").length);
		re.lastIndex = match.index + 2; // 겹치는 자리도 놓치지 않는다
		match = re.exec(code);
	}
	return lines;
};

// 스토리 소스를 텍스트로 읽는다(vite `?raw`). 이 파일 자신도 대상에 들어간다.
const SOURCES = import.meta.glob("../**/*.stories.tsx", {
	query: "?raw",
	eager: true,
	import: "default",
}) as Record<string, string>;

// 검출기 접지용 fixture — 배열로 조립해서 이 **파일 소스**에는 연속 블록 주석이 생기지
// 않게 한다(자기 자신을 잘못 잡지 않도록). 런타임 문자열은 회귀 당시 배치 그대로다.
const BROKEN_FIXTURE = ["/**", " * 스토리 설명.", " */", "/** 헬퍼 설명 */", "const helper = 1;"].join("\n");

const OK_FIXTURE = ["/** 헬퍼 설명 */", "const helper = 1;", "", "/**", " * 스토리 설명.", " */"].join("\n");

export const StoryDocNotOrphaned: Story = {
	parameters: { controls: { disable: true } },

	render: () => <p>스토리 소스 텍스트만 검사한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		// ① 측정 수단 — glob 이 조용히 비거나 `?raw` 가 텍스트를 안 주면 이 가드는 항상
		//    통과한다. 실제로 흡수가 일어났던 파일이 목록에 있고 그 **본문**이 읽히는지로
		//    접지한다(파일 수를 못박으면 스토리가 늘 때마다 깨진다).
		//    vite 의 glob 은 **자기 자신을 제외**하므로 이 파일로는 접지할 수 없다(실측).
		const anchor = SOURCES["../Primitives/DataDisplay/Chip.stories.tsx"];
		await expect(typeof anchor, "스토리 소스 glob 이 비었습니다 — 검사가 무의미합니다.").toBe("string");
		await expect(
			anchor.includes("export const RestPassthrough"),
			"`?raw` 가 소스 텍스트를 주지 않았습니다 — 검사가 무의미합니다.",
		).toBe(true);

		// ② 검출기 자체 — 회귀 형태는 잡고 정상 배치는 통과시킨다. 두 값이 갈려야 한다.
		await expect(orphanedDocLines(BROKEN_FIXTURE), "검출기가 회귀 형태를 놓칩니다.").toEqual([3]);
		await expect(orphanedDocLines(OK_FIXTURE), "검출기가 정상 배치를 위반으로 봅니다.").toEqual([]);

		// ③ 본 검사 — 위반 자리를 전부 이름으로 낸다.
		const violations = Object.entries(SOURCES).flatMap(([file, code]) =>
			orphanedDocLines(code).map((line) => `${file}:${line}`),
		);
		await expect(
			violations,
			"블록 주석이 연속으로 붙어 뒤 선언이 앞 주석을 흡수합니다 — 낀 선언을 스토리 JSDoc 위로 옮기세요.",
		).toEqual([]);
	},
};
