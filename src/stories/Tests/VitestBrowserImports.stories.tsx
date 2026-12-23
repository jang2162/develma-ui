import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

/**
 * 회귀 가드 — **`vitest/browser` 계열을 최상위에서 직접 import 하지 않는다.**
 *
 * ## 이 가드가 막는 것 (실제로 두 번 새어 나갔다)
 *
 * `vitest/browser` 와 `@vitest/browser/context` 는 **모듈 평가 시점에** 브라우저 모드 밖이면
 * 던진다(`vitest/browser can be imported only inside the Browser Mode`). 스토리 파일이 이것을
 * 최상위에서 import 하면 **러너는 통과하는데** 사람이 여는 스토리북 dev 서버에서는 그 파일의
 * 스토리가 **전부 렌더 실패**한다 — 화면에 빨간 에러 박스만 남는다.
 *
 * 실제로 `tests/ReducedMotionConsumption`(4차 스윕)과 `primitives/anchor/Anchor`(5차 스윕)가
 * 스토리 **26개**를 깨뜨린 채 병합·push 됐고, 그동안 스위트는 **779개 전부 초록**이었다.
 *
 * ## 왜 테스트 단언이 아니라 소스 스캔인가
 *
 * **러너에서는 그 import 가 성공하는 것이 정상이다.** 즉 어떤 런타임 단언을 더해도 이 결함을
 * 재현할 수 없다 — 러너와 dev 서버의 **모듈 해석 환경이 다른** 것이 원인이기 때문이다. 그래서
 * 런타임 값이 아니라 **소스 텍스트**를 잰다. 이 저장소에서 `TwMergeContract` 가 같은 방식으로
 * 임의값 표기를 잠근다.
 *
 * ## 통로는 하나뿐이다
 *
 * `test-utils/vitestBrowser.ts` 가 동적 import 로 감싸 러너 밖이면 `null` 을 돌려준다. 호출자는
 * `null` 이면 play 를 조기 종료한다. **그 파일만 예외**이고, 새 스토리가 브라우저 커맨드나 신뢰
 * 이벤트를 쓰려면 반드시 그것을 경유해야 한다.
 *
 * ## 이 가드의 경계 — 변이로 실측했다
 *
 * | 변이                                                       | 러너            | 실제 피해                              |
 * | ---------------------------------------------------------- | --------------- | -------------------------------------- |
 * | M1 `Anchor.stories` 에 `import … from "vitest/browser"` 복원 | **이 가드 FAIL** | dev 서버에서 그 파일 스토리 **전부 렌더 실패** |
 * | M2 `isVitestBrowser()` 를 `() => true` 로 고정                | 780 전부 통과   | dev 서버에서 **play 만 실패**(렌더는 정상) |
 *
 * **M2 는 어떤 자동 검사로도 못 잡는다** — 러너에서는 그 값이 원래 `true` 라 관측할 것이 없다.
 * 다만 피해가 M1 과 다르다: 구조적 원인(최상위 import)은 **렌더를 죽이고** 이 가드가 잠그는
 * 반면, 판정 플래그가 틀리면 **컴포넌트는 보이고 play 만 깨진다**(실측: 두 스토리 모두
 * `sb-show-main` 으로 정상 렌더). 그래서 잠글 가치가 큰 쪽을 잠갔다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/**
 * 패키지 소스 전수. `?raw` 라 **텍스트**로 들어오므로 import 를 평가하지 않는다 —
 * 이 가드가 금지 대상을 스스로 import 해 깨지는 일이 없다.
 */
const PACKAGE_SOURCES = import.meta.glob("../../**/*.{ts,tsx}", {
	query: "?raw",
	eager: true,
	import: "default",
}) as Record<string, string>;

/** 이 통로만 허용된다 — 동적 import 로 감싸 러너 밖에서 `null` 을 돌려주는 파일. */
const ALLOWED_PATH = "test-utils/vitestBrowser.ts";

/**
 * **정적** import/re-export 만 잡는다(`import … from "x"` · `export … from "x"`).
 *
 * `await import("x")` 는 대상이 아니다 — 동적 import 는 평가를 미루므로 애초에 이 결함을
 * 만들지 않고, 허용 파일이 쓰는 것이 정확히 그 형태다.
 */
const STATIC_VITEST_BROWSER_IMPORT =
	/^\s*(?:import|export)\b[^;]*?\bfrom\s*["'](vitest\/browser|@vitest\/browser\/[^"']+)["']/gm;

/** 블록 주석 제거 — JSDoc 은 설명하려고 **금지된 표기 그대로**를 적는다(이 파일이 그렇다). */
const stripBlockComments = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, "");

export const NoDirectImport: Story = {
	parameters: { controls: { disable: true } },

	render: () => <div>vitest/browser 직접 import 금지 — 소스 전수 검사</div>,

	play: async () => {
		const files = Object.entries(PACKAGE_SOURCES);

		// 접지 ① — 소스를 실제로 읽었는가. 아니면 아래 전수 검사는 공허하다.
		await expect(
			files.length,
			"소스를 `?raw` 로 읽지 못했습니다 — 전수 검사가 아무것도 재지 않습니다.",
		).toBeGreaterThan(100);

		// 접지 ② — 정규식이 금지 표기를 실제로 집는가. 이 프로브가 죽으면 검사도 죽는다.
		const PROBE = [
			'import { commands } from "vitest/browser";',
			'import { userEvent } from "@vitest/browser/context";',
			'export { commands } from "vitest/browser";',
		].join("\n");
		await expect(
			[...PROBE.matchAll(STATIC_VITEST_BROWSER_IMPORT)].length,
			"정규식이 정적 import 를 못 집습니다 — 전수 검사가 무력합니다.",
		).toBe(3);

		// 접지 ③ — 동적 import 는 오탐하지 않는다(허용 파일이 쓰는 형태다).
		await expect(
			[...'return (await import("vitest/browser")).commands;'.matchAll(STATIC_VITEST_BROWSER_IMPORT)].length,
			"정규식이 동적 import 를 오탐합니다 — 허용 통로 자체가 막힙니다.",
		).toBe(0);

		// 접지 ④ — 허용 파일이 실재하는가. 경로가 바뀌면 allowlist 가 조용히 무의미해진다.
		await expect(
			files.some(([path]) => path.endsWith(ALLOWED_PATH)),
			`허용 통로 \`${ALLOWED_PATH}\` 가 없습니다 — 경로가 바뀌었다면 이 가드도 함께 고치세요.`,
		).toBe(true);

		// 전수 — 허용 파일 밖의 정적 import 는 0 이어야 한다.
		const offenders = files
			.filter(([path]) => !path.endsWith(ALLOWED_PATH))
			.flatMap(([path, source]) =>
				[...stripBlockComments(source).matchAll(STATIC_VITEST_BROWSER_IMPORT)].map(
					(match) => `${path}  ${match[0].trim()}`,
				),
			);

		await expect(
			offenders,
			`\`vitest/browser\` 계열을 최상위에서 import 하면 **스토리북 dev 서버에서 그 파일의 스토리가 전부 렌더 실패**합니다(러너는 통과하므로 다른 테스트로는 못 잡습니다). \`${ALLOWED_PATH}\` 의 \`browserCommands()\`/\`trustedUserEvent()\` 를 쓰고, \`null\` 이면 play 를 조기 종료하세요.`,
		).toEqual([]);
	},
};
