import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { extractGuardGroup, extractStoryGroups } from "../../../scripts/cli/story-groups.mjs";
import { GUARD_GROUP, STORY_GROUPS } from "../story-groups.ts";

/**
 * 회귀 가드 — **소비처 런처가 뽑아 쓰는 그룹 배열이 진짜 배열과 같은가.**
 *
 * ## 이 가드가 막는 것
 *
 * `develma-ui-storybook`(소비처 런처)은 사이드바 순서를 **배열 리터럴로** 생성 main(`storySorts`,
 * Storybook 11)과 생성 preview(`storySort.order`, 10)에 찍는다 — 10 은 preview 를 소스에서
 * 정적 파싱하기 때문이다(`getStorySortParameter`).
 * 재export 로 공유하면 파서가 값을 못 찾고 **정렬이 조용히 알파벳순으로 떨어진다**(실측:
 * `Foundations → Primitives → Components` 가 `Foundations → Components → Primitives` 가 됐다).
 *
 * 소비처엔 TS 로더가 없어 CLI 는 `story-groups.ts` 를 import 하지 못하고 **텍스트에서
 * 파싱**한다(`scripts/cli/story-groups.mjs`). 그 파서가 파일 표기와 어긋나면 런처는
 * 던지거나 잘못된 순서를 찍는데, **저장소 안에서는 아무 증상이 없다** — `.storybook/main.ts` 는
 * 파서를 거치지 않고 배열을 값으로 import 하기 때문이다.
 *
 * 그래서 여기서 파서와 값을 맞대 본다. 파일의 배열 표기를 바꾸면 이 가드가 **먼저** 깨진다.
 *
 * ## 이 가드가 못 잡는 것
 *
 * - **생성된 preview 가 실제로 그 순서로 렌더되는가.** 그것은 저장소 밖 문제라
 *   CI 의 런처 종단 잡(`J:order`)이 소비처 `index.json` 으로 판정한다.
 * - `DOC_GROUP` 은 런처가 쓰지 않으므로 파서 대상이 아니다.
 */
const meta = {} satisfies Meta;
export default meta;

export const ParserMatchesSource: StoryObj = {
	parameters: { controls: { disable: true } },

	// meta 에 component 가 없으므로 렌더할 것을 직접 준다 — 없으면 Storybook 이
	// "component annotation is missing" 로 실패한다(형제 가드들과 같은 이유).
	render: () => <p>런처의 STORY_GROUPS 파서가 소스와 일치하는지 검증한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		const source = (await import("../story-groups.ts?raw")).default as string;

		// ① 측정 수단 접지 — `?raw` 가 조용히 비면 아래 파싱이 던지긴 하지만, 무엇이
		//    잘못됐는지(파서인가 로딩인가)를 여기서 갈라 준다.
		expect(source.length, "`?raw` 로 story-groups.ts 를 읽지 못했다 — 이 가드가 아무것도 재지 않는다").toBeGreaterThan(
			0,
		);

		const parsed = extractStoryGroups(source);

		// ② 순서까지 같아야 한다. 배열의 **순서가 곧 사이드바 정렬**이다.
		expect(parsed, "파서가 뽑은 그룹이 STORY_GROUPS 와 다르다 — 배열 표기를 바꿨다면 파서도 함께 고칠 것").toEqual([
			...STORY_GROUPS,
		]);

		// ③ 가드 그룹도 같은 출처에서 온다. 런처 글로브(`!(Tests)/**`)와 `J:no-tests` 가
		//    **둘 다** 이 값을 쓰므로, 파서가 어긋나면 한쪽은 옛 이름을 빼려 들고 다른 쪽은
		//    새 이름을 찾는 상태가 된다 — 저장소 안에서는 아무 증상이 없다.
		expect(
			extractGuardGroup(source),
			"파서가 뽑은 가드 그룹이 GUARD_GROUP 과 다르다 — 선언 표기를 바꿨다면 파서도 함께 고칠 것",
		).toBe(GUARD_GROUP);
	},
};
