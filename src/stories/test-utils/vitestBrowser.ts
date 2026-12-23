/**
 * vitest 브라우저 모드 전용 API 를 **스토리북 dev 서버에서도 안전하게** 다루는 통로.
 *
 * ## 왜 필요한가 — `pnpm test` 는 전부 초록인데 스토리북이 깨진다
 *
 * `vitest/browser` 와 `@vitest/browser/context` 는 **모듈 평가 시점에** 브라우저 모드 밖이면
 * 던진다(`vitest/browser can be imported only inside the Browser Mode`). 스토리 파일이 이것을
 * **최상위에서 import** 하면 러너는 브라우저 모드라 통과하지만, 사람이 여는 스토리북 dev
 * 서버에서는 **그 파일의 스토리가 전부 렌더 실패**한다 — 화면에 빨간 에러 박스만 남는다.
 *
 * 실제로 그렇게 두 파일(`tests/ReducedMotionConsumption` · `primitives/anchor/Anchor`)이
 * 스토리 26개를 깨뜨린 채 병합·push 됐다. **테스트 스위트로는 원리적으로 못 잡는다** —
 * 러너에서는 정확히 그 import 가 성공하는 것이 정상이기 때문이다.
 *
 * ## 어떻게 푸는가
 *
 * 동적 import 로 미루고, **러너 밖이면 `null`** 을 돌려준다. 호출자는 `null` 이면 play 를 조기
 * 종료한다 — 그러면 스토리북에서 컴포넌트는 정상 렌더되고, 가드는 러너에서만 돈다.
 *
 * ## 러너 안에서는 조용히 넘어가지 않는다
 *
 * 판정은 `globalThis.__vitest_browser__` 로 한다 — 브라우저 모드가 켜 주는 플래그다
 * (`@vitest/browser/dist/state.js:217` 의 `globalThis.__vitest_browser__ = true`).
 *
 * **import 실패를 `catch` 로 삼켜 `null` 을 내지 않는다.** 그렇게 하면 러너 안에서 import 가
 * 깨져도 가드가 조용히 통과해 **장식 가드**가 된다(이 저장소가 반복해 당한 형태). 러너 안이라고
 * 판정한 뒤의 import 실패는 그대로 터뜨린다.
 */

/** 브라우저 모드가 켜 주는 플래그. 스토리북 dev 서버에는 없다(실측). */
const isVitestBrowser = (): boolean => (globalThis as { __vitest_browser__?: boolean }).__vitest_browser__ === true;

/**
 * vitest 브라우저 커맨드(`vitest.config.ts` 의 `test.browser.commands`).
 *
 * 러너 밖이면 `null` — 호출자는 그때 play 를 조기 종료한다.
 */
const browserCommands = async () => {
	if (!isVitestBrowser()) return null;

	return (await import("vitest/browser")).commands;
};

let fixedCount = 0;

/**
 * 누를 요소에 잠깐 표식을 달아, 둘레의 글이 바뀌어도 그 요소를 찾게 한다.
 *
 * 요소를 넘기면 Vitest 는 Playwright 가 찾을 주소를 만든다. 같은 단추가 여럿이면 둘레의 글까지 넣는다(「`2024. 01. 일.` 이 적힌
 * 폼의 단추」). 주소를 만든 뒤 화면이 다시 그려져 그 글이 바뀌면 요소가 그대로 있어도 못 찾고 시험의 제한 시간까지 멈춘다.
 * `data-testid` 가 있으면 그것만 쓴다. 잠금: `Tests/TrustedTarget`.
 */
const withFixedTargets = <T extends object>(user: T): T =>
	new Proxy(user, {
		get: (target, key) => {
			const method: unknown = Reflect.get(target, key);
			if (typeof method !== "function") return method;
			return async (...args: unknown[]) => {
				const marked = args.filter((arg) => arg instanceof Element && !arg.hasAttribute("data-testid")) as Element[];
				for (const element of marked) element.setAttribute("data-testid", `fixed-target-${++fixedCount}`);
				try {
					return await (method.apply(target, args) as unknown);
				} finally {
					for (const element of marked) element.removeAttribute("data-testid");
				}
			};
		},
	});

/**
 * Playwright 를 경유하는 **신뢰 사용자 이벤트**(`isTrusted=true`).
 *
 * `storybook/test` 의 `userEvent` 는 합성이라 브라우저 기본 동작(스크롤 등)을 만들지 못한다.
 * 러너 밖이면 `null` — 호출자는 그때 play 를 조기 종료한다.
 */
const trustedUserEvent = async () => {
	if (!isVitestBrowser()) return null;

	// `@vitest/browser/context` 가 아니라 `vitest/browser` 다. 앞의 것은 Vitest 4 부터 호환용
	// 껍데기이고, Storybook 10 의 `@storybook/addon-vitest` 만 그것을 가상 모듈로 풀어 줬다 —
	// 11 은 그 처리를 빼서 껍데기가 그대로 실려 던진다(7건 실패).
	return withFixedTargets((await import("vitest/browser")).userEvent);
};

/** 화면 크기를 바꿔 놓고 `run` 을 돌린 뒤 되돌린다. 화면 폭으로 갈리는 모양(`max-[640px]`)을 잴 때 쓴다. 러너 밖이면 돌리지 않는다. */
const atViewport = async (width: number, height: number, run: () => Promise<void>): Promise<void> => {
	if (!isVitestBrowser()) return;

	const { page } = await import("vitest/browser");
	const before = [window.innerWidth, window.innerHeight] as const;
	await page.viewport(width, height);
	try {
		await run();
	} finally {
		await page.viewport(...before);
	}
};

export { atViewport, browserCommands, isVitestBrowser, trustedUserEvent };
