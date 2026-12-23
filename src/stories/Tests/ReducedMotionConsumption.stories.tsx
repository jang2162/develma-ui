import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { Sidebar, SidebarHeader } from "../../components/sidebar/Sidebar.tsx";
import { Button } from "../../primitives/Button.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { Progress } from "../../primitives/progress/Progress.tsx";
import { eventually } from "../test-utils/eventually.ts";
import { StoryIcon } from "../test-utils/StoryIcon.tsx";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * 회귀 가드 — `prefers-reduced-motion` 이 실제 컴포넌트에 적용되는지.
 *
 * `ReducedMotion.stories.tsx` 는 **토큰 값**(ui.css 의 컴파일된 CSS 선언)만
 * 검사한다. 그것만으로는 어떤 컴포넌트도 그 토큰을 실제로 소비한다는 것을
 * 증명하지 못한다 — 예를 들어 컴포넌트가 토큰 대신 Tailwind 기본
 * `animate-spin` 을 인라인으로 계속 썼어도 토큰 가드는
 * 통과했을 것이다.
 *
 * 이 스토리는 그 간극을 메운다: `loading` `Button`/`IconButton` 이 렌더한
 * 스피너의 **computed `animation-name`** 이 평상시 `spinner-rotate`, 에뮬레이트한
 * reduced-motion 아래에서 `spinner-fade` 로 실제로 바뀌는지 확인한다.
 *
 * `vitest.config.ts` 에 등록한 `emulateReducedMotion` 커맨드로 Playwright 의
 * `page.emulateMedia()` 를 호출해 미디어쿼리 자체를 뒤집는다(클래스 토글이
 * 아니다). Storybook 스토리는 페이지를 공유하므로, 이 스토리가 켠
 * reduced-motion 은 `finally` 에서 반드시 리셋한다 — 안 그러면 이후 스토리가
 * 전부 reduced-motion 상태로 오염된다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

const getSpinnerGlyph = (canvasElement: HTMLElement, testcase: string) =>
	canvasElement.querySelector<HTMLElement>(`[data-testcase="${testcase}"] button [data-icon="loader"]`);

export const SpinnerAnimationFlips: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<span data-testcase="button">
				<Button label="loading" loading />
			</span>
			<span data-testcase="icon-button">
				<IconButton label="홈" icon={<StoryIcon name="home" />} loading />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const button = getSpinnerGlyph(canvasElement, "button");
		const iconButton = getSpinnerGlyph(canvasElement, "icon-button");

		await expect(button).not.toBeNull();
		await expect(iconButton).not.toBeNull();

		// 평상시 — 회전.
		await expect(
			getComputedStyle(button as HTMLElement).animationName,
			"Button 스피너가 평상시 spinner-rotate 를 쓰지 않습니다.",
		).toBe("ui-rotate");
		await expect(
			getComputedStyle(iconButton as HTMLElement).animationName,
			"IconButton 스피너가 평상시 spinner-rotate 를 쓰지 않습니다.",
		).toBe("ui-rotate");

		// 스토리북 dev 서버에는 vitest 브라우저 커맨드가 없다. 미디어쿼리를 실제로 뒤집는
		// 아래 단언은 러너에서만 유효하므로 여기서 끝낸다 — 그래야 스토리가 렌더된다.
		const commands = await browserCommands();
		if (!commands) return;

		try {
			await commands.emulateReducedMotion("reduce");

			// reduced-motion 아래 — 저강도 페이드로 교체.
			await expect(
				getComputedStyle(button as HTMLElement).animationName,
				"Button 스피너가 prefers-reduced-motion 아래에서도 spinner-rotate 를 유지합니다 — 회귀입니다.",
			).toBe("ui-breathe");
			await expect(
				getComputedStyle(iconButton as HTMLElement).animationName,
				"IconButton 스피너가 prefers-reduced-motion 아래에서도 spinner-rotate 를 유지합니다 — 회귀입니다.",
			).toBe("ui-breathe");
		} finally {
			// 다음 스토리를 오염시키지 않도록 항상 리셋한다(단언 실패로도 반드시 실행).
			await commands.emulateReducedMotion(null);
		}
	},
};

/**
 * 회귀 가드 — `Sidebar` 셸이 폭 전이에 `--ui-motion-sidebar` **토큰을 실제로 소비**한다.
 *
 * `ReducedMotion.stories.tsx` 는 토큰 **값**(ui.css 의 컴파일된 선언)만 검사하고,
 * 사이드바 가드들(`RailGeometry` 등)은 `settleMotion()` 후 **최종 폭**만 잰다. 그래서
 * `sidebar.styles.ts` 의 `duration-[var(--ui-motion-sidebar)]` 를 `duration-200`
 * 리터럴로 바꿔도 **전부 통과했다** — reduced-motion 사용자에게 폭 전이가 200ms 로 남아
 * 접근성 계약이 무증상으로 깨지는데 아무도 못 잡는 상태였다.
 * 3-D·5-D 가 겪은 리터럴 회귀와 같은 계열이다.
 *
 * 여기서는 셸의 **computed `transition-duration`** 이 평상시 `0.2s`, 에뮬레이트한
 * reduced-motion 아래에서 `0s` 로 실제로 뒤집히는지 확인한다. 리터럴을 쓰면 뒤집히지
 * 않으므로 두 번째 단언에서 잡힌다.
 *
 * 위 스토리와 같은 이유로 `finally` 에서 반드시 리셋한다 — Storybook 스토리는 페이지를
 * 공유하므로 켜 둔 채 끝나면 이후 스토리가 전부 reduced-motion 으로 오염된다.
 */
export const SidebarWidthTransitionFlips: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="h-40">
			<Sidebar data-testid="sidebar-shell">
				<SidebarHeader>LOGO</SidebarHeader>
			</Sidebar>
		</div>
	),

	play: async ({ canvasElement }) => {
		const shell = canvasElement.querySelector<HTMLElement>('[data-testid="sidebar-shell"]');

		await expect(shell).not.toBeNull();

		// 평상시 — 토큰 기본값 200ms 로 해석된다.
		await expect(
			getComputedStyle(shell as HTMLElement).transitionDuration,
			"Sidebar 셸의 폭 전이가 --ui-motion-sidebar(200ms)으로 해석되지 않습니다.",
		).toBe("0.2s");

		// 스토리북 dev 서버에는 vitest 브라우저 커맨드가 없다. 미디어쿼리를 실제로 뒤집는
		// 아래 단언은 러너에서만 유효하므로 여기서 끝낸다 — 그래야 스토리가 렌더된다.
		const commands = await browserCommands();
		if (!commands) return;

		try {
			await commands.emulateReducedMotion("reduce");

			// reduced-motion 아래 — 토큰이 0s 로 붕괴하므로 전이가 즉시 끝난다.
			// 리터럴 duration 을 쓰면 여기서 0.2s 가 그대로 나와 FAIL 한다.
			await expect(
				getComputedStyle(shell as HTMLElement).transitionDuration,
				"Sidebar 셸이 prefers-reduced-motion 아래에서도 폭 전이 시간을 유지합니다 — 토큰이 아니라 리터럴 duration 을 쓰고 있습니다.",
			).toBe("0s");
		} finally {
			await commands.emulateReducedMotion(null);
		}
	},
};

/**
 * 회귀 가드 — linear indeterminate 바가 reduced-motion 에서 **트랙을 채우고 계속 맥동**한다.
 *
 * 교정 전에는 교체 keyframes(`progress-fade`)가 `transform` 을 안 건드려 바가 트랙 시작에
 * **40% 폭으로 정지**했다(실측: `width=0.400 left=0.0 transform=none`, 밝기만 0.997→0.453).
 * 불확정 표시자인데 **"40% 에서 멈춤"이라는 확정값**으로 읽히는 것이 결함의 본질이다.
 * 폭을 `--ui-motion-progress-width` 로 뒤집어 트랙을 채운다.
 *
 * ### 두 조각을 잰다
 *
 * 1. **기하** — reduced-motion 에서 바 폭 = 트랙 폭(평상시 40%). `getBoundingClientRect()` 로
 *    재므로 클래스 문자열을 보지 않는다. 소비처를 `w-2/5` 리터럴로 되돌리면 여기서 FAIL 하고
 *    `ReducedMotion > TokenExpectations` 는 **그대로 통과한다** — 값 토큰만 등록하고 소비 경로를
 *    안 잠그면 리터럴 회귀가 무증상으로 지나간다는 3-D·5-D·5-E 의 교훈이 이 자리에도 그대로다.
 * 2. **시간축** — reduced-motion 에서 `opacity` 가 실제로 변한다(= 완전히 멈춘 것으로 읽히지
 *    않는다). 값이 달라질 때까지 폴링한다 — 두 시점을 한 번만 비교하면 맥동의 대칭점에서
 *    우연히 같을 수 있다. `getComputedStyle` 이 애니메이션 중인 보간값을 돌려주는 것은 실측으로
 *    확인했다.
 *
 * 평상시에는 반대로 폭이 40% 이고 `transform` 이 이동하는지 확인한다 — reduced-motion 교체가
 * 평상시 동작까지 덮어쓰지 않았다는 증거다.
 *
 * 위 스토리들과 같은 이유로 `finally` 에서 반드시 리셋한다.
 */
export const ProgressIndeterminateBarFlips: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="w-80" data-testid="progress-wrap">
			<Progress aria-label="진행 중" isIndeterminate />
		</div>
	),

	play: async ({ canvasElement }) => {
		const wrap = canvasElement.querySelector<HTMLElement>('[data-testid="progress-wrap"]');
		await expect(wrap).not.toBeNull();

		// RAC ProgressBar 는 껍데기만 주고 트랙·바 DOM 은 우리가 만든다(Progress.tsx) —
		// role 에서 출발해 자식으로 내려가야 DOM 구조가 바뀔 때 조용히 다른 노드를 재지 않는다.
		const root = (wrap as HTMLElement).querySelector<HTMLElement>('[role="progressbar"]');
		const track = root?.querySelector<HTMLElement>(":scope > div");
		const bar = track?.querySelector<HTMLElement>(":scope > div");

		await expect(track, "linear 트랙을 찾지 못했습니다 — DOM 구조가 바뀌었습니다.").not.toBeNull();
		await expect(bar, "linear 바를 찾지 못했습니다 — DOM 구조가 바뀌었습니다.").not.toBeNull();

		const widthRatio = () =>
			(bar as HTMLElement).getBoundingClientRect().width / (track as HTMLElement).getBoundingClientRect().width;

		// 평상시 — 트랙의 40% 를 스윕한다.
		await expect(widthRatio(), "평상시 indeterminate 바가 트랙의 40% 가 아닙니다.").toBeCloseTo(0.4, 2);
		await expect(
			getComputedStyle(bar as HTMLElement).animationName,
			"평상시 바가 progress-indeterminate 를 쓰지 않습니다.",
		).toBe("ui-progress");
		await expect(
			getComputedStyle(bar as HTMLElement).transform,
			"평상시 바가 transform 으로 이동하지 않습니다 — 스윕이 죽었습니다.",
		).not.toBe("none");

		// 스토리북 dev 서버에는 vitest 브라우저 커맨드가 없다. 미디어쿼리를 실제로 뒤집는
		// 아래 단언은 러너에서만 유효하므로 여기서 끝낸다 — 그래야 스토리가 렌더된다.
		const commands = await browserCommands();
		if (!commands) return;

		try {
			await commands.emulateReducedMotion("reduce");

			// ① 기하 — 트랙을 가득 채운다. 40% 로 남으면 "확정값" 오독이 그대로다.
			await waitFor(async () => {
				await expect(
					widthRatio(),
					"reduced-motion 에서 바가 트랙을 채우지 않습니다 — 정지한 40% 바는 확정값으로 읽힙니다.",
				).toBeCloseTo(1, 2);
			});

			await expect(
				getComputedStyle(bar as HTMLElement).animationName,
				"reduced-motion 에서 교체 keyframes 가 적용되지 않았습니다.",
			).toBe("ui-breathe");

			// ② 시간축 — opacity 가 실제로 변한다(= 멈춘 것으로 읽히지 않는다).
			const first = getComputedStyle(bar as HTMLElement).opacity;
			await eventually(async () => {
				await expect(
					getComputedStyle(bar as HTMLElement).opacity,
					"reduced-motion 에서 바가 완전히 정지했습니다 — 진행 중이라는 정보가 사라집니다.",
				).not.toBe(first);
			});
		} finally {
			await commands.emulateReducedMotion(null);
		}
	},
};

/**
 * 회귀 가드 — 포커스 링이 `--ui-motion-focus` **토큰을 실제로 소비**한다.
 *
 * `Tests/FocusRingTransition` 은 `transition-duration` 이 0s 가 **아니라는 것**까지만
 * 잰다. 그래서 `transition-focus` 의 duration 을 `150ms` 리터럴로 바꿔도 통과한다 —
 * 그러면 reduced-motion 사용자에게 링이 계속 자라나고, 접근성 계약이 무증상으로 깨진다.
 * `Sidebar` 폭 전이가 겪은 것과 **같은 계열의 구멍**이다(위 스토리 docblock).
 *
 * 여기서는 `Button` 의 computed `transition-duration` 이 평상시 `0.15s`, 에뮬레이트한
 * reduced-motion 아래에서 `0s` 로 실제로 뒤집히는지 본다. 리터럴이면 두 번째 단언에서 잡힌다.
 *
 * **포커스하지 않는다.** `transition-duration` 은 상태와 무관하게 선언돼 있고, 포커스를
 * 넣으면 RAC 모달리티 연출이 끼어들어 이 축과 상관없는 취약함이 생긴다.
 *
 * 형제 스토리들과 같은 이유로 `finally` 에서 반드시 리셋한다 — Storybook 스토리는 페이지를
 * 공유하므로 켜 둔 채 끝나면 이후 스토리가 전부 reduced-motion 으로 오염된다.
 */
export const FocusRingTransitionFlips: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Button label="포커스 링" data-testid="ring-button" />,

	play: async ({ canvasElement }) => {
		const button = canvasElement.querySelector<HTMLElement>('[data-testid="ring-button"]');

		await expect(button).not.toBeNull();

		// 평상시 — 토큰 기본값 100ms 로 해석된다.
		await expect(
			getComputedStyle(button as HTMLElement).transitionDuration,
			"포커스 링 전이가 --ui-motion-focus(100ms)으로 해석되지 않습니다.",
		).toBe("0.1s");

		// 스토리북 dev 서버에는 vitest 브라우저 커맨드가 없다 — 러너에서만 아래가 유효하다.
		const commands = await browserCommands();

		if (!commands) return;

		try {
			await commands.emulateReducedMotion("reduce");

			// reduced-motion 아래 — 토큰이 0s 로 붕괴하므로 링이 즉시 뜬다.
			await expect(
				getComputedStyle(button as HTMLElement).transitionDuration,
				"포커스 링이 prefers-reduced-motion 아래에서도 전이 시간을 유지합니다 — 토큰이 아니라 리터럴 duration 을 쓰고 있습니다.",
			).toBe("0s");
		} finally {
			await commands.emulateReducedMotion(null);
		}
	},
};
