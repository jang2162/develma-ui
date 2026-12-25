import path from "node:path";
import { fileURLToPath } from "node:url";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import type { CDPSession, Frame, Page } from "playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

const dirname = path.dirname(fileURLToPath(import.meta.url));

declare module "vitest/internal/browser" {
	interface BrowserCommands {
		/**
		 * `prefers-reduced-motion` 을 에뮬레이트한다. Playwright 의 `page.emulateMedia`
		 * 를 경유하므로 실제 미디어쿼리가 뒤집힌다(클래스 토글이 아니다).
		 *
		 * Storybook 스토리는 페이지를 공유하므로, 켠 스토리는 반드시 `null` 로
		 * 리셋해야 한다 — 안 그러면 이후에 실행되는 모든 스토리가 reduced-motion
		 * 상태로 오염된다.
		 */
		emulateReducedMotion: (reducedMotion: "reduce" | "no-preference" | null) => Promise<void>;

		/** 고대비 모드를 흉내 낸다. 끝나면 `null` 로 되돌린다. */
		emulateForcedColors: (forcedColors: "active" | "none" | null) => Promise<void>;

		/**
		 * 브라우저의 **진짜 포인터를 뷰포트 밖으로 치운다.**
		 *
		 * 스토리의 hover 는 `userEvent.hover` 의 **가상 포인터**(합성 이벤트)로 만든다.
		 * 그런데 페이지에는 Chromium 이 관리하는 **진짜 커서**가 따로 있고, 그 좌표는
		 * 가상 포인터와 아무 상관이 없다. 레이아웃이 바뀌면 Chromium 은 그 진짜 좌표를
		 * 다시 hit-test 해서 **trusted `pointerover`/`pointerout`** 을 쏜다.
		 *
		 * `@react-aria/interactions` 의 `useHover` 는 hover 가 시작될 때 document 에
		 * capture 단계 `pointerover` 리스너를 건다(useHover.mjs — "hovered 요소가 제거되면
		 * pointerleave 가 안 오므로 새 대상의 pointerover 로 감지한다"). 이 리스너는
		 * **진짜 커서가 만든 그 이벤트**를 "마우스가 트리거 밖으로 나갔다" 로 읽고
		 * `triggerHoverEnd` 를 부른다 → 방금 연 툴팁·hover 배경이 **수 ms 만에 되돌아간다.**
		 *
		 * 진짜 커서를 뷰포트 밖(-1,-1)에 두면 hit-test 결과가 항상 "요소 없음" 이라
		 * 레이아웃이 아무리 바뀌어도 boundary 이벤트가 생기지 않는다 — 페이지 안에서
		 * 움직이는 포인터는 가상 포인터 하나뿐이 된다.
		 *
		 * 어서션을 느슨하게 만드는 우회가 아니라, 테스트 환경이 만들어낸 **두 번째 포인터**
		 * 를 없애는 것이다(`src/stories/test-utils/pointerModality.ts` 와 같은 부류).
		 */
		parkRealPointer: () => Promise<void>;

		/** OS 의 라이트·다크 설정을 흉내 낸다. 켠 스토리는 `null` 로 되돌려야 한다. */
		/** 진짜 마우스의 왼쪽 단추를 누르거나 뗀다. 자리는 마지막 `hover` 다. */
		setRealPointerDown: (down: boolean) => Promise<void>;

		/** 진짜 마우스를 시험 화면의 이 자리로 옮긴다. 음수나 화면보다 큰 값이면 창 밖이다. */
		moveRealPointer: (x: number, y: number) => Promise<void>;

		emulateColorScheme: (scheme: "light" | "dark" | null) => Promise<void>;

		/** 글자를 조합하다가 Enter 로 확정한다. 입력기가 보내는 순서 그대로다. Chromium 에서만 된다. */
		composeAndPressEnter: (text: string) => Promise<void>;
		composeText: (text: string) => Promise<void>;

		/** 터치가 주된 입력인 기기(`pointer: coarse`)를 흉내 낸다. 켠 스토리는 `false` 로 되돌려야 한다. */
		emulateTouchDevice: (enabled: boolean) => Promise<void>;

		/** 손가락으로 두드린다. 요소의 `data-tap` 을 찾는다. `emulateTouchDevice` 를 켠 Chromium 에서만 된다. */
		tapMarked: () => Promise<void>;
	}
}

/**
 * vitest 4 에서 `BrowserCommandContext` 는 `page` 를 직접 주지 않는다(v3 와의 차이).
 * playwright provider 의 `getCommandsContext(sessionId)` 가 `{ page, context, frame }`
 * 를 돌려주므로 거기서 Playwright `Page` 를 꺼낸다.
 */
const emulateReducedMotion: BrowserCommand<[reducedMotion: "reduce" | "no-preference" | null]> = async (
	context,
	reducedMotion,
) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	await page.emulateMedia({ reducedMotion });
};

const emulateForcedColors: BrowserCommand<[forcedColors: "active" | "none" | null]> = async (context, forcedColors) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	await page.emulateMedia({ forcedColors });
};

/** 위 `parkRealPointer` 선언의 JSDoc 참고. */
const parkRealPointer: BrowserCommand<[]> = async (context) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	await page.mouse.move(-1, -1);
};

const setRealPointerDown: BrowserCommand<[down: boolean]> = async (context, down) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	await (down ? page.mouse.down() : page.mouse.up());
};

const moveRealPointer: BrowserCommand<[x: number, y: number]> = async (context, x, y) => {
	const { page, frame } = context.provider.getCommandsContext(context.sessionId) as {
		page: Page;
		frame: () => Promise<Frame>;
	};
	// 시험 화면은 페이지 안의 `<iframe>` 이고, 창보다 크면 줄여 그린다.
	const tester = await frame();
	const box = (await (await tester.frameElement()).boundingBox())!;
	const width = await tester.evaluate(() => innerWidth);
	const scale = box.width / width;
	await page.mouse.move(box.x + x * scale, box.y + y * scale);
};

const emulateColorScheme: BrowserCommand<[scheme: "light" | "dark" | null]> = async (context, colorScheme) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	await page.emulateMedia({ colorScheme });
};

// Playwright 의 `emulateMedia` 에는 `pointer` 가 없다. CDP 의 터치와 모바일 흉내가 함께 켜져야 `coarse` 가 된다.
// 세션을 닫으면 흉내도 풀리므로 켜 둔 동안 붙들고 있는다.
const touchSessions = new WeakMap<Page, CDPSession>();

/**
 * 흉내가 화면에 반영될 때까지 기다린다. CDP 의 답은 그 전에 온다. 「껐다」는 답을 받고 바로 읽으면 Linux 에서 100번에 한 번쯤
 * 아직 `coarse` 였다.
 */
const waitForPointer = async (page: Page, isCoarse: boolean) => {
	await Promise.all(
		page
			.frames()
			.map((frame) =>
				frame.waitForFunction((want) => matchMedia("(pointer: coarse)").matches === want, isCoarse, { polling: "raf" }),
			),
	);
};

const emulateTouchDevice: BrowserCommand<[enabled: boolean]> = async (context, enabled) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	if (!enabled) {
		await touchSessions.get(page)?.detach();
		touchSessions.delete(page);
		await waitForPointer(page, false);
		return;
	}
	const cdp = await page.context().newCDPSession(page);
	touchSessions.set(page, cdp);
	const { width, height } = page.viewportSize() ?? { width: 1280, height: 720 };
	await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
	await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
	await waitForPointer(page, true);
};

const tapMarked: BrowserCommand<[]> = async (context) => {
	const { page, frame } = context.provider.getCommandsContext(context.sessionId) as {
		page: Page;
		frame: () => Promise<Frame>;
	};
	const box = await (await frame()).locator("[data-tap]").boundingBox();
	const cdp = touchSessions.get(page);
	if (!box || !cdp) throw new Error("두드릴 것이 없거나 터치를 켜지 않았다.");
	const touchPoints = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
	await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
	await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
};

/** 조합 중인 채로 둔다. 한글 입력기로 치다가 다른 곳을 누르는 때다. */
const composeText: BrowserCommand<[text: string]> = async (context, text) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	const cdp = await page.context().newCDPSession(page);
	await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
	await cdp.detach();
};

const composeAndPressEnter: BrowserCommand<[text: string]> = async (context, text) => {
	const { page } = context.provider.getCommandsContext(context.sessionId) as { page: Page };
	const cdp = await page.context().newCDPSession(page);
	const enter = { key: "Enter", code: "Enter", windowsVirtualKeyCode: 229 };
	await cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
	await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...enter });
	await cdp.send("Input.insertText", { text });
	await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...enter });
	await cdp.detach();
};

/** 어느 엔진으로 돌릴지. `pnpm test:webkit`, `pnpm test:firefox` 가 준다. */
const ENGINES = ["chromium", "firefox", "webkit"] as const;
const engine = ENGINES.find((name) => name === (process.env["UI_TEST_ENGINE"] ?? "chromium"));
if (engine === undefined) throw new Error(`UI_TEST_ENGINE 은 ${ENGINES.join(", ")} 가운데 하나다.`);

/**
 * 실패한 시험의 Playwright 기록을 시험 파일 옆 `__traces__/` 에 남긴다. CI 의 Firefox 가 켠다. 드물게 멈추는 시험은 다시 돌리면
 * 까닭이 사라지므로 처음 실패를 남긴다. <https://trace.playwright.dev> 에서 연다. 화면과 DOM 은 뺀다. 넣으면 두 배 가까이 느려진다.
 *
 * `tracesDir` 로 한곳에 모으지 않는다. 이름에 파일이 안 들어가서 이름이 같은 스토리끼리 덮어쓴다.
 */
const keepsTraces = Boolean(process.env["UI_TEST_TRACES"]);

export default defineConfig({
	plugins: [
		react(),
		storybookTest({
			configDir: path.join(dirname, ".storybook"),
			storybookScript: "pnpm storybook --no-open",
		}),
	],
	// react-aria 의 가상 목록은 시험 환경이면 크기를 재지 않고 전부 그린다. 이 값이 있어야 진짜 크기로 돈다. 브라우저에는 `process` 가
	// 없어서 안 바꿔 주면 던지기까지 한다.
	define: { "process.env.VIRT_ON": JSON.stringify("1") },
	test: {
		name: "storybook",
		// 진짜 마우스로 여러 부품을 하나씩 재는 시험이 있다. 기본값(15초)이면 CI 처럼 느린 기계에서 도중에 끊긴다. 빠른
		// 기계에서는 10초 안에 끝난다.
		testTimeout: 90_000,
		// Firefox 는 한 브라우저의 페이지들이 마우스 하나를 나눠 쓴다. 까닭은 `scripts/test-firefox.mjs` 에 있다.
		fileParallelism: engine !== "firefox",
		// Storybook 의 플러그인이 서버의 주소를 바꾸면 Vitest 는 바깥에 열렸다고 보고 쓰기를 막는다. 기록을 남길 때만 연다.
		...(keepsTraces ? { api: { allowWrite: true } } : null),
		browser: {
			enabled: true,
			provider: playwright(),
			headless: true,
			instances: [{ browser: engine }],
			...(keepsTraces ? { trace: { mode: "retain-on-failure", screenshots: false, snapshots: false } } : null),
			commands: {
				composeAndPressEnter,
				composeText,
				emulateColorScheme,
				emulateForcedColors,
				emulateReducedMotion,
				emulateTouchDevice,
				moveRealPointer,
				parkRealPointer,
				setRealPointerDown,
				tapMarked,
			},
		},
		setupFiles: ["./.storybook/vitest.setup.ts"],
	},
});
