import type { Meta, StoryObj } from "@storybook/react-vite";
import { type HTMLAttributes, useRef, useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { ANCHOR_SCROLL_ROOT, ANCHOR_SCROLL_TARGET } from "../../../primitives/anchor/anchor.styles.ts";
import { Anchor, AnchorItem } from "../../../primitives/anchor/Anchor.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { engine } from "../../test-utils/engine.ts";
import { uiColor } from "../../test-utils/uiColor.ts";
import { browserCommands, trustedUserEvent } from "../../test-utils/vitestBrowser.ts";

const meta: Meta<typeof Anchor> = {
	component: Anchor,

	tags: ["autodocs"],

	argTypes: {
		"aria-label": { control: "text" },
		activeId: { control: "text" },
	},

	parameters: { controls: { include: ["aria-label", "activeId"] } },
};

export default meta;

type Story = StoryObj<typeof Anchor>;

const SECTIONS = [
	{ id: "intro", label: "소개" },
	{ id: "install", label: "설치" },
	{ id: "usage", label: "사용법" },
	{ id: "faq", label: "자주 묻는 질문" },
] as const;

/** 스크롤 루트 높이(px). 섹션 높이와 함께 아래 가드의 기대 스크롤 위치를 정한다. */
const ROOT_HEIGHT = 200;

/** 섹션 높이(px). 루트보다 낮게 잡아 마지막 섹션이 상단선에 닿지 못하는 조건을 만든다. */
const SECTION_HEIGHT = 150;

/** 문서 루트 가드의 섹션 높이(px). 뷰포트와 무관하게 네 섹션이 각각 상단선을 지나야 한다. */
const DOC_SECTION_HEIGHT = 400;

/** 비-px 오프셋 가드가 쓰는 값. `rem` 이라 `readOffset` 의 **환산 분기**를 밟는다. */
const REM_OFFSET = "3rem";

/**
 * 스크롤 컨테이너 + 목차 데모.
 *
 * 목차가 **컨테이너 밖**에 있는 것이 실제 배치다 — 스크롤과 함께 움직이면 목차가 아니다.
 */
const Demo = ({
	activeId,
	offset,
	idPrefix = "",
	withScrollRootClass = true,
}: {
	activeId?: string;
	offset?: string;
	/**
	 * 섹션 `id` 앞에 붙는 접두사. **한 스토리에 데모를 둘 이상 둘 때 반드시 준다.**
	 *
	 * `useScrollSpy` 는 `document.getElementById` 로 대상을 찾는다 — 링크의 `#id` 프래그먼트가
	 * 해석되는 방식과 **같게** 맞춘 것이다. 그래서 id 가 겹치면 두 데모의 스파이가 **같은**
	 * (문서상 첫 번째) 섹션을 재고, 오프셋을 바꿔도 답이 안 변한다. 실제로 `ScrollOffsetToken`
	 * 의 JS 팔이 이 이유로 장식이었다(변이 시험이 무증상 통과해 드러났다).
	 */
	idPrefix?: string;
	withScrollRootClass?: boolean;
}) => {
	const rootRef = useRef<HTMLDivElement>(null);
	const sectionId = (id: string) => `${idPrefix}${id}`;

	return (
		<div className="flex gap-4" style={offset ? ({ "--ui-anchor-scroll-offset": offset } as never) : undefined}>
			<Anchor root={rootRef} activeId={activeId} data-testid="nav">
				{SECTIONS.map((section) => (
					<AnchorItem key={section.id} id={sectionId(section.id)} data-testid={`item-${section.id}`}>
						{section.label}
					</AnchorItem>
				))}
			</Anchor>

			<div
				ref={rootRef}
				data-testid="root"
				className={withScrollRootClass ? ANCHOR_SCROLL_ROOT : undefined}
				style={{ height: ROOT_HEIGHT, overflow: "auto", width: 260 }}
			>
				{SECTIONS.map((section) => (
					<section
						key={section.id}
						id={sectionId(section.id)}
						data-testid={`sec-${section.id}`}
						className={ANCHOR_SCROLL_TARGET}
						style={{ height: SECTION_HEIGHT }}
					>
						<h2>{section.label}</h2>
					</section>
				))}
			</div>
		</div>
	);
};

/** 현재 `aria-current="location"` 인 항목의 텍스트. 없으면 `null`. */
const currentLabel = (canvasElement: HTMLElement) =>
	canvasElement.querySelector('[aria-current="location"]')?.textContent ?? null;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/** 참조 스와치용 미지 prop. 이 파일에서 유일해야 한다 — React 는 이름당 한 번만 경고한다. */
const LEAK_PROBE_NAME = "anchorleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLElement>;

/**
 * `root`·`activeId` 가 DOM 으로 새지 않는다. **파일의 첫 export 여야 한다**(경고 예산 —
 * React 는 prop 이름당 한 번만 경고하므로 이 이름들의 파일 내 첫 등장이 여기여야 한다).
 *
 * 두 팔이 서로의 사각지대를 덮는다 — `activeId` 는 camelCase 문자열이라 속성이 소문자로
 * 기록되면서 **경고도** 난다. `root` 는 객체라 **경고 없이** 속성만 생긴다. 참조 스와치는
 * 불리언이라 반대로 속성 없이 경고만 난다. 근거 표는 `test-utils/consoleErrors.ts` 에 있다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			<div data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Anchor data-testid="nav" activeId="intro">
				<AnchorItem id="intro">소개</AnchorItem>
			</Anchor>
			<div id="intro" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다 — 이 스와치가 경고를 못 내면 아래 ③ 은 정의상 통과한다.
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist — denylist 면 목록에 없는 이름이 그대로 통과한다.
		const attributeNames = canvas.getByTestId("nav").getAttributeNames();
		await expect(attributeNames).toHaveLength(3);
		for (const name of ["aria-label", "class", "data-testid"]) await expect(attributeNames).toContain(name);

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	args: { "aria-label": "목차" },

	render: (args) => <Demo activeId={args.activeId} />,
};

/**
 * **신뢰 휠 이벤트**로 스크롤을 만들어 활성 항목이 따라 움직이는지 잰다.
 *
 * 합성 이벤트로는 이것을 못 잰다 — 이 하네스에서 `storybook/test` 의 `userEvent` 는
 * `isTrusted=false` 라 브라우저 기본 스크롤 동작이 돌지 않는다(실측: 합성 `{ArrowDown}` 뒤
 * `scrollTop` 0, 신뢰 `{ArrowDown}` 뒤 40). 그래서 Playwright 를 경유하는
 * `vitest/browser` 의 `userEvent` 를 쓴다(`test-utils/vitestBrowser.ts` 의 `trustedUserEvent`).
 *
 * **`aria-current` 만 보지 않는다** — 실제 `scrollTop` 이 움직였는지 먼저 단언한다. 스크롤이
 * 0 인 채로 활성이 안 바뀌면 "가드가 통과"하는 것이 아니라 관측이 실패한 것이다.
 */
export const ScrollTracking: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => <Demo />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		await waitFor(() => expect(currentLabel(canvasElement), "초기 활성이 첫 항목이 아닙니다.").toBe("소개"));

		// 스토리북 dev 서버에는 신뢰 이벤트 통로가 없다. 합성 휠은 브라우저 기본 스크롤을
		// 만들지 못하므로(위 JSDoc 실측) 여기서 끝낸다 — 이 가드는 러너에서만 유효하다.
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		// 한 섹션(150px)을 넘긴다 — 활성화 선(루트 상단)을 두 번째 섹션이 통과한다.
		await trustedUser.wheel(root, { delta: { x: 0, y: SECTION_HEIGHT + 10 } });

		// ① 관측이 성립했는가 — 실제로 스크롤됐는지 먼저 본다.
		await waitFor(() =>
			expect(root.scrollTop, "신뢰 휠 이벤트가 스크롤을 만들지 못했습니다 — 관측 실패입니다.").toBeGreaterThan(
				SECTION_HEIGHT,
			),
		);

		// ② 그 결과 활성이 옮겨갔는가.
		await waitFor(() => expect(currentLabel(canvasElement), "휠 스크롤이 활성 항목을 옮기지 못했습니다.").toBe("설치"));

		await trustedUser.wheel(root, { delta: { x: 0, y: SECTION_HEIGHT } });
		await waitFor(() => expect(currentLabel(canvasElement), "두 번째 휠 스크롤이 반영되지 않았습니다.").toBe("사용법"));
	},
};

/**
 * **바닥 규칙** — 루트를 끝까지 내리면 마지막 항목이 현재다.
 *
 * 이 한 줄이 없으면 `IntersectionObserver` 의 상단선 정책과 **같은 결함**이 생긴다. 실측:
 * 높이 200 루트에 150 섹션 4개(`maxScrollTop` 400)를 두고 `rootMargin: "0px 0px -80% 0px"`
 * 로 재면 바닥에서도 답이 `c` 였고 `d` 는 한 번도 활성이 되지 않았다. 마지막 섹션의 상단이
 * 활성화 선까지 올라올 수 없기 때문이다(섹션 높이 < 루트 높이).
 *
 * 여기서는 스크롤 위치를 **절대값으로** 지정한다 — 신뢰 휠은 바닥에 정확히 닿는 것을
 * 보장하지 않아 이 경계 규칙에는 부적합하다. 대신 위 `ScrollTracking` 이 실이벤트를 맡는다.
 */
export const BottomRule: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => <Demo />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		const maxScrollTop = root.scrollHeight - root.clientHeight;
		await expect(maxScrollTop, "스크롤 여지가 없으면 이 가드는 아무것도 재지 못합니다.").toBe(
			SECTIONS.length * SECTION_HEIGHT - ROOT_HEIGHT,
		);

		// 바닥 직전 — 상단선 규칙이 지배한다(`사용법` 의 상단이 활성화 선에 막 닿았다).
		root.scrollTop = SECTION_HEIGHT * 2;
		await waitFor(() => expect(currentLabel(canvasElement), "바닥 직전 활성이 다릅니다.").toBe("사용법"));

		// 바닥.
		root.scrollTop = maxScrollTop;
		await waitFor(() => expect(root.scrollTop).toBe(maxScrollTop));

		// **바닥 규칙이 없으면 답이 무엇이 되는지**를 먼저 못박는다 — 마지막 섹션의 상단은
		// 바닥에서도 활성화 선 아래로 내려오지 못한다(섹션 높이 150 < 루트 높이 200).
		// 즉 상단선 규칙만으로는 `자주 묻는 질문` 이 영영 활성이 될 수 없다.
		const lastTop = canvas.getByTestId("sec-faq").getBoundingClientRect().top;
		const line = root.getBoundingClientRect().top;
		await expect(
			lastTop - line,
			"마지막 섹션이 바닥에서 활성화 선에 닿아 버립니다 — 이 스토리는 바닥 규칙을 재지 못합니다.",
		).toBe(ROOT_HEIGHT - SECTION_HEIGHT);

		await waitFor(() =>
			expect(currentLabel(canvasElement), "바닥에서 마지막 항목이 활성이 아닙니다 — 바닥 규칙이 죽었습니다.").toBe(
				"자주 묻는 질문",
			),
		);
	},
};

/**
 * `--ui-anchor-scroll-offset` **한 값이 두 소비자를 동시에** 움직인다.
 *
 * 어긋나면 "클릭해서 간 섹션"과 "현재로 표시되는 섹션"이 달라진다. 그래서 두 팔을 함께 잰다.
 *
 * - **CSS 팔** — 대상의 `scroll-margin-top` 계산값이 토큰과 같다.
 * - **JS 팔** — 같은 값만큼 활성화 선이 내려간다. 오프셋 0 이면 `사용법` 인 스크롤 위치에서
 *   오프셋 `SECTION_HEIGHT` 면 `자주 묻는 질문` 이 된다.
 *
 * 참조 스와치는 **오프셋 0 데모**다 — 같은 `scrollTop` 에서 답이 갈리는 것을 보여야 JS 팔이
 * 토큰을 실제로 읽는다는 증거가 된다(값이 같으면 이 가드는 아무것도 안 지킨다).
 */
export const ScrollOffsetToken: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<div data-testid="zero">
				<Demo idPrefix="off0-" />
			</div>
			<div data-testid="shifted">
				<Demo idPrefix="offN-" offset={`${SECTION_HEIGHT}px`} />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const zero = within(canvasElement.querySelector('[data-testid="zero"]') as HTMLElement);
		const shifted = within(canvasElement.querySelector('[data-testid="shifted"]') as HTMLElement);

		// ── CSS 팔 ─────────────────────────────────────────────
		await expect(
			getComputedStyle(zero.getByTestId("sec-usage")).scrollMarginTop,
			"기본 오프셋이 0px 이 아닙니다.",
		).toBe("0px");
		await expect(
			getComputedStyle(shifted.getByTestId("sec-usage")).scrollMarginTop,
			"덮어쓴 --ui-anchor-scroll-offset 이 scroll-margin-top 에 닿지 않습니다.",
		).toBe(`${SECTION_HEIGHT}px`);

		// ── JS 팔 ──────────────────────────────────────────────
		// `사용법`(3번째, offsetTop 300)의 상단이 활성화 선에 막 닿는 위치.
		const at = SECTION_HEIGHT * 2;
		zero.getByTestId("root").scrollTop = at;
		shifted.getByTestId("root").scrollTop = at;

		await waitFor(() =>
			expect(
				zero.getByTestId("nav").querySelector('[aria-current="location"]')?.textContent,
				"오프셋 0 에서 활성이 다릅니다.",
			).toBe("사용법"),
		);
		await waitFor(() =>
			expect(
				shifted.getByTestId("nav").querySelector('[aria-current="location"]')?.textContent,
				"오프셋을 준 쪽의 활성화 선이 내려가지 않았습니다 — useScrollSpy 가 토큰을 안 읽고 있습니다.",
			).toBe("자주 묻는 질문"),
		);
	},
};

/**
 * **비-px 오프셋(`rem`)도 두 팔이 같은 값을 쓴다.**
 *
 * 위 `ScrollOffsetToken` 은 픽스처가 전부 `px` 라 `readOffset` 의 **환산 분기를 한 번도 밟지
 * 않는다** — 그 분기를 상수 0 으로 바꿔도 무증상으로 통과했다(변이 X3). JSDoc 은 `<length>`
 * 지원을 공개 계약으로 명시하므로 그 분기에도 가드가 필요하다.
 *
 * 스크롤 위치는 **환산된 px 에서 거꾸로 계산한다** — `rem` 이 몇 px 인지는 루트 폰트 크기에
 * 달렸으므로 상수로 박으면 테마가 바뀔 때 조용히 무의미해진다.
 *
 * `%` 는 계약 밖이다 — 같은 토큰을 읽는 `scroll-margin` 이 백분율을 받지 않아서, JS 팔만
 * 움직이고 CSS 팔은 값을 무시하게 된다.
 */
export const ScrollOffsetTokenRem: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<div data-testid="zero">
				<Demo idPrefix="rem0-" />
			</div>
			<div data-testid="shifted">
				<Demo idPrefix="remN-" offset={REM_OFFSET} />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const zero = within(canvasElement.querySelector('[data-testid="zero"]') as HTMLElement);
		const shifted = within(canvasElement.querySelector('[data-testid="shifted"]') as HTMLElement);

		// CSS 팔이 실제로 쓴 px — JS 팔도 같은 값을 써야 한다.
		const offsetPx = Number.parseFloat(getComputedStyle(shifted.getByTestId("sec-usage")).scrollMarginTop);

		// 접지 ① — 환산이 일어났는가. 0 이면 비-px 분기가 값을 못 만든 것이고 아래는 공허하다.
		await expect(offsetPx, "rem 오프셋이 px 로 환산되지 않았습니다.").toBeGreaterThan(11);
		// 접지 ② — 참조 스와치는 0 이다. 두 데모의 답이 갈려야 이 가드가 무언가를 지킨다.
		await expect(
			getComputedStyle(zero.getByTestId("sec-usage")).scrollMarginTop,
			"참조 스와치에 이미 오프셋이 걸려 있습니다.",
		).toBe("0px");

		// `사용법` 상단이 활성화 선보다 10px **위**에 오는 위치. 오프셋 0 이면 아직 `설치` 구간.
		const at = SECTION_HEIGHT * 2 - offsetPx + 10;
		zero.getByTestId("root").scrollTop = at;
		shifted.getByTestId("root").scrollTop = at;

		await waitFor(() => expect(currentLabel(zero.getByTestId("nav")), "오프셋 0 에서 활성이 다릅니다.").toBe("설치"));
		await waitFor(() =>
			expect(
				currentLabel(shifted.getByTestId("nav")),
				"rem 오프셋이 활성화 선을 내리지 못했습니다 — readOffset 의 비-px 분기가 죽었습니다.",
			).toBe("사용법"),
		);
	},
};

/**
 * `ANCHOR_SCROLL_ROOT` 가 reduced-motion 에서 `scroll-behavior` 를 뒤집는다.
 *
 * **참조 스와치가 필요하다** — 클래스를 안 붙인 루트는 두 조건 모두 `auto` 다. 그것을 함께
 * 재야 "우리 클래스가 값을 만든다"는 것이 증명된다(안 그러면 `auto` 를 읽고 통과하는 장식).
 *
 * 크로미움은 이 클래스가 없어도 reduced-motion 에서 부드러운 스크롤을 접는다(실측: 2 rAF 후
 * 381/400 vs 평상시 1/400). 그래서 이 가드는 **UA 동작이 아니라 우리 방출**을 잰다 —
 * `motion-reduce:scroll-auto` 를 지우면 `reduce` 칸이 `smooth` 로 남아 FAIL 한다.
 */
export const ReducedMotionScrollBehavior: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<div data-testid="with" className={ANCHOR_SCROLL_ROOT} />
			<div data-testid="without" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const withClass = canvas.getByTestId("with");
		const without = canvas.getByTestId("without");

		await expect(getComputedStyle(withClass).scrollBehavior, "평상시 scroll-behavior 가 smooth 가 아닙니다.").toBe(
			"smooth",
		);
		await expect(getComputedStyle(without).scrollBehavior, "참조 스와치가 이미 smooth 입니다 — 접지 실패.").toBe(
			"auto",
		);

		// 스토리북 dev 서버에는 vitest 브라우저 커맨드가 없다. 미디어쿼리를 실제로 뒤집는
		// 아래 단언은 러너에서만 유효하므로 여기서 끝낸다 — 그래야 스토리가 렌더된다.
		const commands = await browserCommands();
		if (!commands) return;

		try {
			await commands.emulateReducedMotion("reduce");

			await expect(
				getComputedStyle(withClass).scrollBehavior,
				"reduced-motion 에서 scroll-behavior 가 smooth 로 남았습니다 — motion-reduce 변형이 죽었습니다.",
			).toBe("auto");
			await expect(getComputedStyle(without).scrollBehavior).toBe("auto");
		} finally {
			// 다음 스토리를 오염시키지 않도록 항상 리셋한다(단언 실패로도 반드시 실행).
			await commands.emulateReducedMotion(null);
		}
	},
};

/**
 * 포커스 링 — **신뢰 Tab** 으로 실제 `:focus-visible` 을 만든다.
 *
 * `--tw-outline-style` 을 직접 잰다. 계산 `outlineStyle` 만 보면 포커스되지 않은 요소는
 * `outline-none` 이 있든 없든 `none` 이라 세 상태가 구분되지 않는다 —
 * `outline-none`→`none` · 유틸리티 없음→`solid`(초깃값) · `outline-0`→`solid`.
 *
 * 이 링크는 순수 `<a>` 라 RAC 의 `data-focus-visible` 이 없다. `data-focus-visible:outline-2`
 * 를 베껴 쓰면 클래스는 붙는데 선택자가 영영 매치되지 않아 링이 안 보인다 — 그래서 굵기를
 * **절대값**으로 잰다(비포커스 0px / 포커스 2px).
 *
 * Enter·Space 는 누르지 않는다 — `#id` 프래그먼트 이동이 이 하네스의 브라우저 세션을 끊는다.
 */
export const FocusVisibleRing: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<button type="button" data-testid="before">
				앞
			</button>
			<Demo />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const link = canvas.getByTestId("item-intro");

		await expect(
			getComputedStyle(link).getPropertyValue("--tw-outline-style").trim(),
			"outline-none 이 --tw-outline-style 을 none 으로 고정했습니다 — 링이 영영 안 켜집니다.",
		).toBe("solid");
		await expect(getComputedStyle(link).outlineWidth, "비포커스 상태에서 링이 이미 보입니다.").toBe("0px");

		// 스토리북 dev 서버에는 신뢰 이벤트 통로가 없다 — 아래 Tab 이동은 러너에서만 돈다.
		const trustedUser = await trustedUserEvent();
		if (!trustedUser) return;

		canvas.getByTestId("before").focus();
		// Safari 의 Tab 은 링크를 건너뛴다. Option 을 함께 눌러야 간다.
		await trustedUser.keyboard(engine() === "webkit" ? "{Alt>}{Tab}{/Alt}" : "{Tab}");

		await expect(document.activeElement, "Tab 이 첫 목차 링크로 가지 않았습니다.").toBe(link);
		await waitFor(() =>
			expect(getComputedStyle(link).outlineWidth, "키보드 포커스에서 링이 2px 로 켜지지 않았습니다.").toBe("2px"),
		);
	},
};

/**
 * 활성 표시가 **색 하나에만 기대지 않는다**(WCAG 1.4.1).
 *
 * 활성/비활성 두 항목을 같은 화면에서 **절대값으로** 대조한다. 색·굵기·레일 셋 중 어느 하나만
 * 남겨도 이 가드가 그 칸에서 FAIL 한다.
 *
 * 레일 색은 `transparent` 와 대조한다 — "서로 다르다"가 아니라 비활성이 실제로 투명한지까지
 * 못박아야 한다(둘 다 불투명한 다른 색이면 색 의존이 하나 더 늘어난 것이다).
 */
export const ActiveIndicator: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => <Demo activeId="install" />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const active = canvas.getByTestId("item-install");
		const inactive = canvas.getByTestId("item-intro");

		await expect(active, "activeId 가 aria-current 로 이어지지 않았습니다.").toHaveAttribute(
			"aria-current",
			"location",
		);
		await expect(inactive).not.toHaveAttribute("aria-current");

		const activeStyle = getComputedStyle(active);
		const inactiveStyle = getComputedStyle(inactive);

		// ① 굵기 — 색이 아닌 축.
		await expect(activeStyle.fontWeight, "활성 항목의 굵기가 600 이 아닙니다.").toBe("600");
		await expect(inactiveStyle.fontWeight, "비활성 항목의 굵기가 400 이 아닙니다.").toBe("400");

		// ② 선 — 활성은 강조색, 나머지는 옅은 테두리색이다.
		await expect(inactiveStyle.borderInlineStartColor).toBe(uiColor("border"));
		await expect(activeStyle.borderInlineStartColor).toBe(uiColor("accent-text"));
		await expect(activeStyle.borderInlineStartWidth, "활성 레일 두께가 2px 이 아닙니다.").toBe("2px");

		// ③ 색 — 선과 글자가 같은 강조색이다.
		await expect(activeStyle.color, "활성 글자색이 레일 색과 다릅니다.").toBe(activeStyle.borderInlineStartColor);
		await expect(inactiveStyle.color, "비활성 글자색이 활성과 같습니다.").not.toBe(activeStyle.color);
	},
};

/**
 * 링크가 **실재하는 대상**을 가리킨다.
 *
 * `href` 문자열만 보면 tautology 다(`#{id}` 를 우리가 조립했으므로 항상 맞다). `id` 로 실제
 * 요소를 찾을 수 있는지까지 확인해야 "클릭하면 어딘가로 간다"가 증명된다 — 이 하네스에서
 * 클릭 자체는 잴 수 없으므로(아래) 여기가 그 경로의 유일한 잠금이다.
 *
 * **클릭 경로가 가드 밖인 이유**: `<a href="#id">` 클릭은 테스트 페이지의 URL 을 바꾸고
 * Storybook 러너가 URL 로 라우팅하므로 브라우저 세션이 끊긴다. 신뢰 클릭(Playwright)과
 * 합성 클릭(`storybook/test`) 양쪽에서 재현했다 —
 * `[vitest] Browser connection was closed while running tests`. 다만 그 경로에 우리 코드는
 * `href` 문자열 하나뿐이다(`preventDefault` 없음) — 스크롤·URL·순차 포커스 시작점은 전부
 * 브라우저가 한다.
 */
export const HrefTargets: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => <Demo />,

	play: async ({ canvasElement }) => {
		const links = [...canvasElement.querySelectorAll("nav a")] as HTMLAnchorElement[];

		await expect(links, "목차 항목 수가 다릅니다.").toHaveLength(SECTIONS.length);

		for (const [index, link] of links.entries()) {
			const id = SECTIONS[index].id;
			await expect(link.getAttribute("href"), `${id} 의 href 가 프래그먼트가 아닙니다.`).toBe(`#${id}`);
			await expect(document.getElementById(id), `href="#${id}" 가 가리키는 요소가 없습니다.`).not.toBeNull();
		}

		// 활성은 정확히 하나다.
		await expect(canvasElement.querySelectorAll('[aria-current="location"]')).toHaveLength(1);
	},
};

/**
 * `activeId` 를 주면 **스크롤 추적을 이긴다**.
 *
 * 스크롤을 실제로 움직인 뒤에도 호출자 값이 유지되는지 잰다 — 렌더 직후만 보면 추적이
 * 애초에 돌지 않은 경우와 구별되지 않는다.
 */
export const ControlledActiveId: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => <Demo activeId="faq" />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		await expect(currentLabel(canvasElement), "제어 값이 초기 렌더에 반영되지 않았습니다.").toBe("자주 묻는 질문");

		root.scrollTop = 0;
		await new Promise((resolve) => {
			setTimeout(resolve, 120);
		});

		await expect(root.scrollTop, "스크롤이 0 이 아니어서 대조가 성립하지 않습니다.").toBe(0);
		await expect(currentLabel(canvasElement), "스크롤 추적이 제어 값을 덮었습니다.").toBe("자주 묻는 질문");
	},
};

/**
 * **아직 어떤 섹션에도 닿지 않았을 때 첫 항목이 현재다.**
 *
 * 위 데모들은 첫 섹션이 스크롤 루트의 맨 위에서 시작해서 `scrollTop` 0 에서 이미 활성화
 * 선에 닿는다 — 그래서 "하나도 매치되지 않은 경우" 분기를 **한 번도 밟지 않는다**(변이 시험
 * 가 폴백을 마지막 항목으로 뒤집어도 12개 스토리가 전부 통과해 드러났다).
 *
 * 실제로는 흔한 배치다 — 목차 위에 리드 문단이 있으면 첫 섹션 제목이 루트 상단보다 아래에서
 * 시작한다. 그 구간에서 목차가 **마지막 항목**을 가리키면 완전히 틀린 표시가 된다.
 */
export const BeforeFirstSection: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: function Render() {
		const rootRef = useRef<HTMLDivElement>(null);
		return (
			<div className="flex gap-4">
				<Anchor root={rootRef} data-testid="nav">
					{SECTIONS.map((section) => (
						<AnchorItem key={section.id} id={`lead-${section.id}`} data-testid={`item-${section.id}`}>
							{section.label}
						</AnchorItem>
					))}
				</Anchor>

				<div ref={rootRef} data-testid="root" style={{ height: ROOT_HEIGHT, overflow: "auto", width: 260 }}>
					{/* 리드 문단 — 첫 섹션을 루트 상단 아래로 밀어낸다. */}
					<p data-testid="lead" style={{ height: SECTION_HEIGHT, margin: 0 }}>
						리드 문단
					</p>
					{SECTIONS.map((section) => (
						<section
							key={section.id}
							id={`lead-${section.id}`}
							data-testid={`sec-${section.id}`}
							style={{ height: SECTION_HEIGHT }}
						>
							<h2>{section.label}</h2>
						</section>
					))}
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		// 접지 — 이 스토리가 실제로 "미매치" 구간에 있는지 먼저 확인한다. 첫 섹션의 상단이
		// 활성화 선(루트 상단)보다 아래여야 그 분기를 밟는다.
		await expect(root.scrollTop, "스크롤이 최상단이 아닙니다.").toBe(0);
		const firstTop = canvas.getByTestId("sec-intro").getBoundingClientRect().top;
		const line = root.getBoundingClientRect().top;
		await expect(firstTop - line, "첫 섹션이 이미 활성화 선에 닿아 미매치 분기를 못 밟습니다.").toBe(SECTION_HEIGHT);

		await waitFor(() =>
			expect(currentLabel(canvasElement), "어떤 섹션에도 닿지 않은 구간에서 첫 항목이 활성이 아닙니다.").toBe("소개"),
		);
	},
};

/**
 * **스크롤이 불가능한 루트에서는 바닥 규칙이 발동하지 않는다.**
 *
 * 내용이 루트에 다 들어가면 `scrollTop + clientHeight >= scrollHeight` 가 **최상단에서 이미
 * 참**이다. 바닥 규칙을 그대로 적용하면 아무 데도 스크롤하지 않았는데 마지막 항목이 현재로
 * 표시된다 — 실제로 그랬고(`BeforeFirstSection` 을 쓰다 발견), 스크롤 가능 여부를 조건에
 * 더해 고쳤다.
 *
 * 문서를 루트로 쓰는 목차(= `root` 생략)가 짧은 페이지에 놓이면 그대로 재현되는 자리다.
 */
export const NotScrollableRoot: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: function Render() {
		const rootRef = useRef<HTMLDivElement>(null);
		return (
			<div className="flex gap-4">
				<Anchor root={rootRef} data-testid="nav">
					{SECTIONS.map((section) => (
						<AnchorItem key={section.id} id={`short-${section.id}`} data-testid={`item-${section.id}`}>
							{section.label}
						</AnchorItem>
					))}
				</Anchor>

				{/* 높이 제한도 overflow 도 없다 — 스크롤 여지가 0 이다. */}
				<div ref={rootRef} data-testid="root" style={{ width: 260 }}>
					{SECTIONS.map((section) => (
						<section key={section.id} id={`short-${section.id}`} style={{ height: 10 }}>
							<h2>{section.label}</h2>
						</section>
					))}
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		// 접지 — 정말 스크롤 여지가 없는가. 있으면 이 가드는 다른 것을 재고 있다.
		await expect(root.scrollHeight - root.clientHeight, "루트에 스크롤 여지가 있어 조건이 성립하지 않습니다.").toBe(0);

		await waitFor(() =>
			expect(
				currentLabel(canvasElement),
				"스크롤 불가 루트에서 마지막 항목이 현재로 표시됩니다 — 바닥 규칙이 잘못 발동했습니다.",
			).toBe("소개"),
		);
	},
};

/**
 * **`root` 를 생략한 기본 모드 — 문서 자체를 추적한다.**
 *
 * 위 스크롤 가드는 **전부 컨테이너 루트를 준다.** `root` 를 생략하는 두 스토리
 * (`NoDomPropLeak`·`ListResetConsumption`)는 `activeId` 로 제어 모드를 걸어 추적 결과를 덮고
 * 스크롤도 하지 않는다. 그래서 **광고된 기본 모드가 한 번도 측정된 적이 없었다.**
 *
 * 그 사각지대에 실제 결함이 있었다 — `document.scrollingElement` 의
 * `getBoundingClientRect().top` 은 `-scrollY` 라 활성화 선이 섹션과 **함께** 움직인다.
 * 판정식이 스크롤에 대해 불변이 되어 활성이 첫 항목에 영영 고정됐다(실측: `scrollTop`
 * 0/800/1600/2375 전부 첫 항목).
 *
 * 그래서 여기서는 **네 섹션 전부**가 차례로 현재가 되는지 잰다. 바닥 규칙이 대신 답을 내지
 * 못하도록 꼬리 여백(`120vh`)을 둬 마지막 섹션 상단이 바닥보다 위에 오게 만든다 — 뷰포트
 * 높이와 무관하게 성립한다.
 */
export const DocumentRootTracking: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-4">
			<Anchor data-testid="nav">
				{SECTIONS.map((section) => (
					<AnchorItem key={section.id} id={`doc-${section.id}`} data-testid={`item-${section.id}`}>
						{section.label}
					</AnchorItem>
				))}
			</Anchor>

			<div>
				{SECTIONS.map((section) => (
					<section
						key={section.id}
						id={`doc-${section.id}`}
						data-testid={`sec-${section.id}`}
						className={ANCHOR_SCROLL_TARGET}
						style={{ height: DOC_SECTION_HEIGHT }}
					>
						<h2>{section.label}</h2>
					</section>
				))}

				{/* 꼬리 여백 — 마지막 섹션 상단에 서도 바닥에 닿지 않게 한다(바닥 규칙 배제). */}
				<div data-testid="tail" style={{ height: "120vh" }} />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const doc = (document.scrollingElement ?? document.documentElement) as HTMLElement;

		try {
			doc.scrollTop = 0;

			// 섹션의 **문서 좌표** 상단. 이 위치로 스크롤하면 그 섹션이 활성화 선에 막 닿는다.
			const docTop = (id: string) => canvas.getByTestId(`sec-${id}`).getBoundingClientRect().top + doc.scrollTop;
			const tops = SECTIONS.map((section) => docTop(section.id));
			const maxScrollTop = doc.scrollHeight - doc.clientHeight;

			// 접지 ① — 문서가 실제로 스크롤되는가.
			await expect(maxScrollTop, "문서에 스크롤 여지가 없습니다 — 이 가드는 아무것도 재지 못합니다.").toBeGreaterThan(
				0,
			);

			// 접지 ② — 마지막 섹션 상단이 바닥보다 위인가. 아니면 답을 내는 것은 상단선 규칙이
			// 아니라 바닥 규칙이고, 이 가드는 C1 축을 밟지 못한다.
			await expect(
				tops.at(-1),
				"마지막 섹션 상단이 문서 바닥보다 아래입니다 — 바닥 규칙이 대신 답을 냅니다.",
			).toBeLessThan(maxScrollTop);

			for (const [index, section] of SECTIONS.entries()) {
				doc.scrollTop = tops[index];
				await waitFor(() => expect(doc.scrollTop).toBe(tops[index]));
				await waitFor(() =>
					expect(
						currentLabel(canvasElement),
						`문서 루트에서 ${section.label} 위치의 활성이 다릅니다 — 활성화 선이 스크롤과 함께 움직이고 있습니다.`,
					).toBe(section.label),
				);
			}
		} finally {
			// 문서 스크롤은 페이지 전역 상태다 — 다음 스토리를 오염시키지 않도록 반드시 되돌린다.
			doc.scrollTop = 0;
		}
	},
};

/**
 * **루트가 나중에 마운트돼도 추적이 시작된다.**
 *
 * `ref.current` 변화는 렌더를 유발하지 않는다. 그래서 이펙트가 `null` 을 보고 조기 반환하면,
 * 루트가 나중에 붙어도 이펙트 deps 가 안정적이라 **다시 돌지 않는다** — 리스너가 영영 안 붙고
 * 활성은 첫 항목에 고정된다. 접힌 패널·탭 콘텐츠·다이얼로그 본문·`Suspense` 경계가 전부 이
 * 배치이고, `Anchor` 는 JSDoc 에서 *"패널·다이얼로그 안의 목차"* 를 용례로 명시한다.
 *
 * 마운트 시점을 **타이머가 아니라 클릭**으로 잡는다 — 타이머로 하면 접지 단언(첫 렌더에
 * 루트가 없다)이 `play` 시작 시각과 경주해 흔들린다.
 */
export const LateMountedRoot: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: function Render() {
		const rootRef = useRef<HTMLDivElement>(null);
		const [mounted, setMounted] = useState(false);

		return (
			<div className="flex gap-4">
				<Anchor root={rootRef} data-testid="nav">
					{SECTIONS.map((section) => (
						<AnchorItem key={section.id} id={`late-${section.id}`} data-testid={`item-${section.id}`}>
							{section.label}
						</AnchorItem>
					))}
				</Anchor>

				<div>
					<button type="button" data-testid="mount" onClick={() => setMounted(true)}>
						루트 마운트
					</button>

					{mounted ? (
						<div ref={rootRef} data-testid="root" style={{ height: ROOT_HEIGHT, overflow: "auto", width: 260 }}>
							{SECTIONS.map((section) => (
								<section
									key={section.id}
									id={`late-${section.id}`}
									data-testid={`sec-${section.id}`}
									style={{ height: SECTION_HEIGHT }}
								>
									<h2>{section.label}</h2>
								</section>
							))}
						</div>
					) : null}
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접지 — 첫 렌더에 루트가 없다. 있으면 이 가드는 지연 마운트 축을 밟지 못한다.
		await expect(canvas.queryByTestId("root"), "루트가 첫 렌더에 이미 있습니다 — 지연 마운트가 아닙니다.").toBeNull();

		canvas.getByTestId("mount").click();

		const root = await canvas.findByTestId("root");
		root.scrollTop = SECTION_HEIGHT * 2;
		await waitFor(() => expect(root.scrollTop, "스크롤이 반영되지 않았습니다.").toBe(SECTION_HEIGHT * 2));

		await waitFor(() =>
			expect(
				currentLabel(canvasElement),
				"나중에 마운트된 루트에서 추적이 시작되지 않았습니다 — 리스너가 붙지 않았습니다.",
			).toBe("사용법"),
		);
	},
};

/**
 * **스크롤 여지가 1px 인 루트도 최상단에서는 첫 항목이 현재다.**
 *
 * `NotScrollableRoot` 는 여지 **정확히 0** 만 잠근다. 그런데 "스크롤 가능"(`여지 > 0`)과
 * 바닥 판정의 1px 여유(`여지 - scrollTop <= 1`)는 **여지 1 에서 겹쳤다** — 최상단인데 이미
 * 바닥으로 판정돼 마지막 항목이 현재가 됐다(실측 `room=1 scrollTop=0 active=마지막`).
 * `border`·`transform`·확대/축소·폰트 메트릭이 얽히면 `scrollHeight - clientHeight` 가
 * `0 < room <= 1` 로 나오는 것은 흔하다.
 *
 * 그래서 두 조건의 여유값을 같은 출처(`SCROLL_SLACK`)에서 뽑아 겹침을 없앴고, 이 스토리가 그
 * 1px 창을 그대로 찌른다.
 */
export const HairlineScrollRoom: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: function Render() {
		const rootRef = useRef<HTMLDivElement>(null);
		return (
			<div className="flex gap-4">
				<Anchor root={rootRef} data-testid="nav">
					{SECTIONS.map((section) => (
						<AnchorItem key={section.id} id={`hair-${section.id}`} data-testid={`item-${section.id}`}>
							{section.label}
						</AnchorItem>
					))}
				</Anchor>

				<div ref={rootRef} data-testid="root" style={{ height: ROOT_HEIGHT, overflow: "auto", width: 260 }}>
					{SECTIONS.map((section) => (
						<section
							key={section.id}
							id={`hair-${section.id}`}
							data-testid={`sec-${section.id}`}
							style={{ height: ROOT_HEIGHT / SECTIONS.length }}
						>
							<h2>{section.label}</h2>
						</section>
					))}

					{/* 여지를 정확히 1px 만 만든다 — `scrollable` 과 바닥 여유가 겹치던 자리다. */}
					<div data-testid="hairline" style={{ height: 1 }} />
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		// 접지 — 여지가 정확히 1px 인가. 아니면 이 가드는 다른 것을 재고 있다.
		await expect(root.scrollHeight - root.clientHeight, "스크롤 여지가 1px 이 아닙니다.").toBe(1);
		await expect(root.scrollTop, "최상단이 아닙니다 — 이 가드는 최상단 조건을 재야 합니다.").toBe(0);

		await waitFor(() =>
			expect(
				currentLabel(canvasElement),
				"여지 1px 루트의 최상단에서 마지막 항목이 현재입니다 — 바닥 규칙이 잘못 발동했습니다.",
			).toBe("소개"),
		);
	},
};

/**
 * **리사이즈가 활성 판정을 다시 계산한다.**
 *
 * 스크롤이 한 픽셀도 움직이지 않아도 판정 입력이 바뀌면 답이 바뀐다. 그때 재계산을 안 하면
 * 목차가 **낡은 답**을 계속 표시한다. `resize` 리스너를 지워도 아무 스토리가 FAIL 하지 않던
 * 자리다(변이 X5 무증상).
 *
 * `resize` 이벤트는 **직접 디스패치**한다. 잴 대상이 브라우저의 기본 동작이 아니라 **우리
 * 리스너**이기 때문이다(스크롤 가드가 신뢰 이벤트를 쓰는 이유와 대비된다 — 그쪽은 UA 의
 * 스크롤 동작 자체가 관측 대상이었다).
 *
 * ## 왜 레이아웃을 바꾸지 않고 오프셋을 바꾸는가
 *
 * 레이아웃으로 답을 바꾸려던 두 설계가 **둘 다 스크롤 경로로 새서** X5 를 무증상 통과시켰다.
 *
 * - 리드 문단만 줄였더니 **스크롤 앵커링**이 보이는 것을 유지하려고 `scrollTop` 을 150→0 으로
 *   내렸다 — 화면이 그대로니 답도 바뀔 이유가 없다.
 * - 앵커링을 끄고 꼬리 여백으로 총 높이까지 보존했는데도, 크로미움은 스크롤 박스 레이아웃이
 *   무효화되면 **`scrollTop` 이 그대로여도 `scroll` 이벤트를 낸다**(값 150 그대로인 이벤트를
 *   실제로 잡았다). 그 이벤트가 대신 재계산을 돌려 버린다.
 *
 * 그래서 **레이아웃을 전혀 건드리지 않고** 판정 입력만 바꾼다 — `--ui-anchor-scroll-offset` 을
 * 뒤집으면 활성화 선이 내려가 답이 `설치`→`사용법` 이 되는데, `scroll-margin` 은 레이아웃에
 * 영향을 주지 않으므로 스크롤 이벤트가 나지 않는다. 접지 "스크롤 이벤트 0"이 그것을 못박고,
 * 그것이 참이라야 이 가드가 재는 것이 `resize` 리스너다.
 *
 * (실제 리사이즈는 리플로우로 섹션 위치를 바꾸므로 스크롤 이벤트를 동반할 때가 많다. 그러나
 * 문서 루트가 바닥 근처가 아니면 오프셋이 클램프되지 않아 스크롤은 안 나고 섹션 위치만 바뀐다
 * — 그 자리에서는 이 리스너가 유일한 재계산 경로다.)
 */
export const ResizeRecomputes: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: function Render() {
		const rootRef = useRef<HTMLDivElement>(null);
		const [offset, setOffset] = useState(0);

		return (
			<div className="flex gap-4" style={{ "--ui-anchor-scroll-offset": `${offset}px` } as never}>
				<Anchor root={rootRef} data-testid="nav">
					{SECTIONS.map((section) => (
						<AnchorItem key={section.id} id={`resize-${section.id}`} data-testid={`item-${section.id}`}>
							{section.label}
						</AnchorItem>
					))}
				</Anchor>

				<div>
					<button type="button" data-testid="shift" onClick={() => setOffset(SECTION_HEIGHT)}>
						활성화 선 내리기
					</button>

					<div ref={rootRef} data-testid="root" style={{ height: ROOT_HEIGHT, overflow: "auto", width: 260 }}>
						{SECTIONS.map((section) => (
							<section
								key={section.id}
								id={`resize-${section.id}`}
								data-testid={`sec-${section.id}`}
								className={ANCHOR_SCROLL_TARGET}
								style={{ height: SECTION_HEIGHT }}
							>
								<h2>{section.label}</h2>
							</section>
						))}
					</div>
				</div>
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const root = canvas.getByTestId("root");

		root.scrollTop = SECTION_HEIGHT;
		await waitFor(() => expect(currentLabel(canvasElement), "오프셋 0 에서 활성이 다릅니다.").toBe("설치"));

		const scrollEvents: number[] = [];
		root.addEventListener("scroll", () => scrollEvents.push(root.scrollTop));

		canvas.getByTestId("shift").click();

		// 접지 ① — 오프셋이 실제로 바뀌었는가(CSS 팔로 확인). 안 바뀌었으면 아래는 공허하다.
		await waitFor(() =>
			expect(getComputedStyle(canvas.getByTestId("sec-usage")).scrollMarginTop, "오프셋이 바뀌지 않았습니다.").toBe(
				`${SECTION_HEIGHT}px`,
			),
		);

		// 접지 ② — 스크롤은 그대로다.
		await expect(root.scrollTop, "오프셋 변경이 스크롤을 움직였습니다.").toBe(SECTION_HEIGHT);

		// 접지 ③ — 아직 낡은 답이다. 여기서 이미 바뀌었으면 무언가 다른 것이 재계산을 돌린
		// 것이고, 이 가드는 resize 리스너를 잠그지 못한다.
		await expect(currentLabel(canvasElement), "리사이즈 없이 이미 재계산됐습니다.").toBe("설치");

		globalThis.dispatchEvent(new Event("resize"));

		await waitFor(() =>
			expect(currentLabel(canvasElement), "리사이즈 뒤에도 활성이 낡은 값입니다 — resize 리스너가 죽었습니다.").toBe(
				"사용법",
			),
		);

		// 접지 ④ — 답을 바꾼 것이 정말 리사이즈인가. 스크롤 이벤트가 하나라도 났으면 그쪽이
		// 재계산을 돌렸을 수 있다.
		await expect(scrollEvents, "오프셋 변경이 스크롤 이벤트를 냈습니다 — 이 가드는 무엇을 쟀는지 모릅니다.").toEqual(
			[],
		);
	},
};

/**
 * **`className` 은 호출자가 이긴다** — `<nav>`(`Anchor`)와 `<a>`(`AnchorItem`) 둘 다.
 *
 * 이 저장소에서 실제 회귀원인 계약이다(`tw.ts` JSDoc). 두 컴포넌트 모두 `className` 을
 * 공개하는데 어느 쪽도 잠겨 있지 않았다 — `twMerge(…, className)` 에서 `className` 인자를
 * 지워도 아무 스토리가 FAIL 하지 않았다(변이 X6·X7 무증상).
 *
 * **충돌하는** 유틸리티로 잰다. 단순히 "클래스가 붙었나"만 보면 "뒤엣것이 이긴다"는 계약의
 * 절반만 재는 것이다 — base 와 같은 그룹이어야 승패가 생긴다.
 * (`Container.stories` 의 `MaxWidthOverride` 가 선례다.)
 */
export const ClassNameOverride: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{/* 참조 스와치 — 호출자 유틸리티가 실제로 만드는 값. */}
			<span data-testid="ref-text" className="text-title font-normal" />

			<Anchor data-testid="nav-plain" activeId="cn-plain">
				<AnchorItem id="cn-plain" data-testid="item-plain">
					소개
				</AnchorItem>
			</Anchor>

			<Anchor data-testid="nav-styled" className="text-title font-normal" activeId="cn-styled">
				<AnchorItem id="cn-styled" data-testid="item-styled" className="py-4">
					소개
				</AnchorItem>
			</Anchor>

			<div id="cn-plain" />
			<div id="cn-styled" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// ── <nav> — 호출자 font-size 가 base(`text-sub`)를 이긴다 ──
		const expected = getComputedStyle(canvas.getByTestId("ref-text")).fontSize;
		await expect(
			getComputedStyle(canvas.getByTestId("nav-plain")).fontSize,
			"base 와 호출자 유틸리티의 값이 같습니다 — 이 대조는 승패를 가리지 못합니다.",
		).not.toBe(expected);
		await expect(
			getComputedStyle(canvas.getByTestId("nav-styled")).fontSize,
			"Anchor 의 className 이 base 를 이기지 못했습니다.",
		).toBe(expected);

		// ── <a> — 호출자 padding 이 base(`py-1`)를 이긴다 ──
		await expect(
			getComputedStyle(canvas.getByTestId("item-plain")).paddingTop,
			"base 의 py-1 이 4px 이 아닙니다 — 대조 전제가 깨졌습니다.",
		).toBe("4px");
		await expect(
			getComputedStyle(canvas.getByTestId("item-styled")).paddingTop,
			"AnchorItem 의 className 이 base 를 이기지 못했습니다.",
		).toBe("16px");
	},
};

/**
 * `LIST_RESET` 소비 — 소비처의 전역 목록 스타일을 이긴다.
 *
 * **계산값만 재면 이 가드는 정의상 통과한다.** Tailwind preflight 가 이미
 * `ol, ul, menu { list-style: none }` 과 `* { padding: 0 }` 을 깔아서, `anchorListCva` 에서
 * `LIST_RESET` 을 지워도 이 저장소 안에서는 계산값이 변하지 않는다(변이 시험이 무증상 통과해
 * 실제로 확인했다). 그래서 `tests/ListReset` 과 **같은 조건을 재현**한다 — `@layer base` 안의
 * 전역 규칙을 주입하면 유틸리티 (0,1,0) 만이 그것을 이긴다.
 *
 * **소비자 수를 세는 곳은 `tests/ListReset` 이다.** 새 소비자를 더할 때는 그 파일과 `list-reset.styles.ts` 를 고친다.
 *
 * 접지 두 단계는 그 파일과 같다 — 리셋 없는 참조가 `disc`/`40px` 로 읽히는지 먼저 확인하고,
 * 결과(계산값)와 명시(우리 클래스)를 함께 단언한다.
 */
export const ListResetConsumption: Story = {
	tags: ["!autodocs"],

	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{/* 소비처의 전역 목록 스타일 재현. 레이어 없이 주입하면 유틸리티가 원리적으로 진다. */}
			<style>{"@layer base { ul, ol { list-style: disc; padding-inline-start: 40px; } }"}</style>

			{/* 접지 — 리셋 없는 참조. 이게 disc/40px 이 아니면 아래 단언은 전부 공허하다. */}
			<ul data-testid="ref-raw">
				<li>리셋 없음</li>
			</ul>

			<Anchor activeId="intro" data-testid="nav">
				<AnchorItem id="intro">소개</AnchorItem>
			</Anchor>
			<div id="intro" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접지 — 주입한 전역 규칙이 실제로 먹는가.
		const raw = getComputedStyle(canvas.getByTestId("ref-raw"));
		await expect(raw.listStyleType, "전역 규칙이 주입되지 않았습니다 — 이 가드는 아무것도 재지 못합니다.").toBe("disc");
		await expect(raw.paddingInlineStart).toBe("40px");

		const list = canvas.getByTestId("nav").querySelector("ol") as HTMLElement;
		const style = getComputedStyle(list);

		// ① 결과 — 전역 규칙을 이겼는가.
		await expect(style.listStyleType, "전역 마커가 되살아났습니다.").toBe("none");
		await expect(style.paddingInlineStart, "전역 기본 패딩이 되살아났습니다.").toBe("0px");

		// ② 명시 — 우리가 방출했는가. preflight 가 대신 통과시켜 주는 상황을 이 조각이 가른다.
		await expect(list.classList.contains("ui:list-none"), "list-none 을 방출하지 않았습니다.").toBe(true);
		await expect(list.classList.contains("ui:p-0"), "p-0 을 방출하지 않았습니다.").toBe(true);
	},
};

export const Showcase: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Demo />,
};
