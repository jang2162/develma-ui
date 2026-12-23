// `src/stories/story-groups.ts` 의 `STORY_GROUPS` 배열을 **텍스트에서** 뽑는다.
//
// ## 왜 import 하지 않고 파싱하나
//
// 이 함수를 쓰는 쪽은 소비처에서 도는 `develma-ui-storybook` CLI(`.mjs`)다. 소비처에는
// TypeScript 로더가 없으므로 `.ts` 파일을 import 할 수 없다. 그렇다고 배열을 CLI 안에
// 복사해 두면 **두 벌이 되어 조용히 갈라진다** — 그러면 소비처 사이드바만 알파벳 순서로
// 떨어지고 아무도 모른다.
//
// JSON 으로 빼는 안은 버렸다. `story-groups.ts` 의 `as const` 는 하중을 받고 있고
// (`DOC_GROUP`·`GUARD_GROUP` 의 원소 타입), JSON import 는 `string[]` 로
// 넓어져 그 결합이 공허해진다 — 그 파일의 docblock 이 명시적으로 경고하는 형태다.
//
// ## 파서가 어긋나는 것을 무엇이 막나
//
// `Tests/StoryGroupsExtraction` 이 같은 파일을 `?raw` 로 읽어 이 함수에 넣고, 값으로
// import 한 `STORY_GROUPS` 와 **일치하는지** 단언한다. 표기를 바꾸면 그 가드가 먼저 깨진다.
// 이 파일은 부수효과도 fs 접근도 없다 — 그래야 브라우저 모드에서 도는 그 가드가 쓸 수 있다.

/** `export const STORY_GROUPS = [...] as const;` 를 통째로 잡는다. */
const DECLARATION = /export\s+const\s+STORY_GROUPS\s*=\s*\[([\s\S]*?)\]\s*as\s+const\s*;/;

const MEMBER = /"([^"]+)"/g;

/**
 * @param {string} source `src/stories/story-groups.ts` 의 원본 텍스트
 * @returns {string[]} 선언된 순서 그대로의 최상위 그룹 이름
 * @throws 선언을 못 찾거나 원소가 하나도 없으면. **조용히 빈 배열을 돌려주지 않는다** —
 *   그러면 런처가 빈 순서 배열을 찍고 사이드바가 알파벳 순서로 떨어지는데
 *   에러가 없어 아무도 못 본다.
 */
export const extractStoryGroups = (source) => {
	const declaration = DECLARATION.exec(source);

	if (!declaration) {
		throw new Error(
			"story-groups.ts 에서 `export const STORY_GROUPS = [...] as const;` 선언을 찾지 못했다 — " +
				"표기가 바뀌었으면 이 파서(scripts/cli/story-groups.mjs)도 함께 고칠 것.",
		);
	}

	const groups = [...declaration[1].matchAll(MEMBER)].map((match) => match[1]);

	if (groups.length === 0) {
		throw new Error("STORY_GROUPS 선언은 찾았으나 원소가 하나도 없다 — 파서가 어긋났거나 배열이 비었다.");
	}

	return groups;
};

/** `export const GUARD_GROUP: ... = "Tests";` 의 값을 잡는다. */
const GUARD_DECLARATION = /export\s+const\s+GUARD_GROUP\s*:[^=]*=\s*"([^"]+)"\s*;/;

/**
 * 회귀 가드 그룹 이름. 소비처 글로브에서 빼는 쪽과 `J:no-tests` 가 **같은 값**을 쓰게 하는
 * 것이 목적이다 — 두 곳에 리터럴을 따로 적으면 이름을 바꿀 때 한쪽만 고쳐도 아무 증상이 없다.
 *
 * @param {string} source `src/stories/story-groups.ts` 의 원본 텍스트
 * @returns {string} 가드 그룹 이름
 * @throws 선언을 못 찾으면. **기본값으로 떨어지지 않는다** — 조용히 `"Tests"` 를 쓰면
 *   이름이 바뀐 뒤에도 런처가 옛 이름을 빼려 들고 가드 스토리가 소비처로 새어 나간다.
 */
export const extractGuardGroup = (source) => {
	const declaration = GUARD_DECLARATION.exec(source);

	if (!declaration) {
		throw new Error(
			'story-groups.ts 에서 `export const GUARD_GROUP: ... = "...";` 선언을 찾지 못했다 — ' +
				"표기가 바뀌었으면 이 파서(scripts/cli/story-groups.mjs)도 함께 고칠 것.",
		);
	}

	return declaration[1];
};
