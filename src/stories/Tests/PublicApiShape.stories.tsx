import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import * as publicApi from "../../index.ts";

/**
 * 회귀 가드 — **공개 API 표면은 `src/index.ts` 하나가 정한다.**
 *
 * `exports` 에서 `"./*"` 딥임포트를 없앤 뒤로, 소비자가 닿을 수 있는 심볼은
 * 이 배럴이 내보내는 것뿐이다. 새 컴포넌트를 만들면서 배럴에 넣는 것을 잊으면
 * **소비자는 그것을 쓸 수 없는데 저장소 안에서는 아무 증상이 없다**(스토리는
 * 상대 경로로 import 하므로 통과한다).
 *
 * **개수를 세지 않는다 — 이름을 하나씩 대조한다.** 개수 비교(`exported >= files`)는
 * 한 파일이 심볼 둘을 내보내면 다른 파일의 누락을 상쇄해 **조용히 통과한다.**
 * 저장소 관례상 `Button.tsx` 는 `Button` 을 내보내므로, 파일명에서 기대 심볼을
 * 도출해 전수로 확인할 수 있다.
 *
 * **glob 은 계층을 나열하지 않고 소스 트리 전체를 덮는다.**
 * 전에는 `{primitives,components,form}` 처럼 계층을 하드코딩해서, `src/layout/` 같은 새
 * 최상위 계층을 만들어도 배럴에 안 넣으면 이 가드가 조용히 통과했다. `Tests/SourceCoverage`
 * 가 "새 계층이 자동으로 대상에 들어온다"를 명시적 설계 목표로 삼은 것과 정면으로 반대였다.
 * 지금은 아래 `modules` 의 glob 패턴으로 전체를 훑고 `EXCLUDED` 로 **제외 목록**만 뺀다 —
 * 새 계층은 손대지 않아도 자동으로 대상에 들어온다.
 *
 * ## 이 가드가 못 잡는 것
 *
 * - 배럴에 **넣지 말았어야 할 것**이 들어온 것 (내부 구현 유출). 기대 목록에 없는
 *   추가 export 는 세지 않는다. 늘어난 이유는 사람이 diff 로 판단한다.
 * - **타입 전용 export.** 런타임 객체에 안 나타나므로 `ButtonProps` 가 빠져도 통과한다.
 * - 파일명이 PascalCase 가 아닌 모듈(`context.ts` 등). 관례상 심볼명을 도출할 수 없어
 *   대상에서 제외한다.
 */
const meta = {} satisfies Meta;
export default meta;

// `stories/` 는 스토리 자체(컴포넌트가 아님), `headless/` 는 의도적으로 비공개인 구현
// 계층이다(`src/index.ts` 상단 주석의 "뺀 것" 참고). `SourceCoverage.stories.tsx` 의
// `EXCLUDED` 와 같은 형태로 맞춘다 — 왜 빼는지는 위에 적는다.
const EXCLUDED = new Set(["stories", "headless"]);

/** 부품 안에서만 쓰는 조각. 공개하면 접근명을 챙기는 약속까지 앱에 새어 나간다. */
const INTERNAL = new Set([
	"ApprovalCommand",
	"BoxAndText",
	"ButtonCore",
	"ComposingEscape",
	"InsetIconButton",
	"OverlayEscape",
	"SteadyText",
	"SwapLabel",
]);

export const BarrelCoversAllComponents: StoryObj = {
	parameters: { controls: { disable: true } },

	// meta 에 component 가 없으므로 렌더할 것을 직접 준다 — 없으면 Storybook 이
	// "component annotation is missing" 로 실패한다(실측). 검사 대상은 이 렌더 결과가
	// 아니라 아래 play 의 배럴 이름 대조다.
	render: () => <p>public API 배럴의 이름만 대조한다 — 렌더할 것이 없다.</p>,

	play: async () => {
		// 키만 본다 — 모듈을 평가하지 않는다.
		const modules = import.meta.glob("../../**/*.tsx");

		const expected = Object.keys(modules)
			.filter((p) => {
				if (!p.startsWith("../../")) return false; // 스토리 쪽 파일
				const topLevel = p.replace(/^\.\.\/\.\.\//, "").split("/")[0];
				return !EXCLUDED.has(topLevel);
			})
			.map((p) =>
				p
					.split("/")
					.at(-1)!
					.replace(/\.tsx$/, ""),
			)
			.filter((name) => /^[A-Z][A-Za-z0-9]*$/.test(name));

		expect(expected.length, "대상 컴포넌트를 하나도 못 찾았다 — glob 경로를 확인할 것").toBeGreaterThan(0);

		const missing = expected.filter((name) => !INTERNAL.has(name) && !(name in publicApi));
		expect(
			[...INTERNAL].filter((name) => name in publicApi),
			"내부 조각이 배럴로 나갔다",
		).toEqual([]);

		expect(missing, `배럴(src/index.ts)에서 빠진 컴포넌트: ${missing.join(", ")}`).toEqual([]);
	},
};
