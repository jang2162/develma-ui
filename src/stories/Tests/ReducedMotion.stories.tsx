import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

/**
 * prefers-reduced-motion 회귀 가드.
 *
 * 이 저장소는 reduced-motion 을 **유틸리티가 아니라 토큰 값**에서 처리한다.
 * `motion-reduce:animate-none`(특이도 0,1,0)은 `data-[entering]:animate-*`
 * (속성 선택자라 0,2,0)를 이길 수 없기 때문이다. 그래서 ui.css 의
 * `@media (prefers-reduced-motion: reduce)` 블록이 `--animate-*` 토큰 값 자체를 바꾼다.
 *
 * **무엇으로 바꾸는지는 그 모션이 정보를 나르는지가 정한다.**
 * - 장식 모션(오버레이·모달·토스트 진입/퇴장, Skeleton) → `none`. 꺼도 잃을 정보가 없다.
 * - 정보를 나르는 모션(Spinner 회전, Progress indeterminate) → `none` 으로 만들면
 *   "진행 중"이라는 사실 자체가 사라진다. 끄지 않고 저강도(opacity)로 **교체**한다.
 *
 * 여기서는 렌더 결과가 아니라 `document.styleSheets` 를 직접 훑어 **컴파일된 CSS 의 선언**을
 * 검사한다. "토큰이 선언되었는가"는 어떤 컴포넌트도 렌더하지 않고 **전수로** 물을 수 있어,
 * 새 토큰을 등록하지 않은 회귀를 컴포넌트 커버리지와 무관하게 잡기 때문이다.
 *
 * **미디어쿼리 에뮬레이션이 불가능해서가 아니다.** 이 자리의 옛 주석은 "이 환경에서는
 * 에뮬레이트할 수 없다(playwright 인스턴스에 reducedMotion 옵션이 없다)"고 적고 있었다.
 * **쓰일 때는 참이었고 지금은 낡았다** — `git log -S` 로 확인했다: 그 주석은 `f30826b`
 *에서 쓰였고, Playwright `page.emulateMedia()` 를 부르는
 * `vitest.config.ts` 의 `emulateReducedMotion` 커맨드는 **그 뒤** `69d8f49`(같은 날)에서
 * 들어왔다. 지금은 `ReducedMotionConsumption` 이 그 커맨드를 쓰고 있다.
 *
 * 두 파일은 **토큰 값 가드(여기)** 와 **소비-경로 가드(저기)** 로 층이 나뉜 것이지, 한쪽이
 * 불가능해서 우회한 것이 아니다. 새 토큰을 만들면 **양쪽 모두**가 필요하다 — 값만 등록하고
 * 소비 경로를 안 잠그면 리터럴 회귀가 무증상으로 지나간다(3-D·5-D·5-E 가 겪은 계열).
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/** 토큰이 reduced-motion 에서 무엇이 되어야 하는가 */
type Expectation =
	| { kind: "none" }
	| {
			/** 값이 `none` 이 아니고, 이 keyframes 이름으로 시작해야 한다 */
			kind: "replaced";
			keyframes: string;
	  }
	/** transition-duration 토큰이 reduced-motion 에서 갖는 값(예: "0s"). none 키워드가 없어 값으로 붕괴시킨다. */
	| { kind: "duration"; value: string }
	/**
	 * 애니메이션도 전이도 아닌 **값** 토큰이 reduced-motion 에서 갖는 값.
	 *
	 * 모션을 끄거나 줄이는 것만으로는 부족하고 **정지 상태의 모양 자체를 바꿔야** 하는 자리가
	 * 있다. linear indeterminate 바가 그렇다 — 이동이 멎으면 트랙 시작에 40% 폭으로 남아
	 * "40% 에서 멈춤"이라는 **확정값**으로 읽힌다. 폭을 토큰으로 뒤집어 그 오독을 없앤다.
	 */
	| { kind: "value"; value: string };

/**
 * 이 저장소의 모든 `--animate-*`·`--motion-*` 토큰과 그 reduced-motion 기대값.
 *
 * **reduced-motion 에서 값이 달라져야 하는 토큰을 만들면 반드시 여기에 등록한다.** 등록하지
 * 않으면 reduced-motion 대응이 없는 채로 무증상 통과한다. `--animate-*`(keyframe animation)뿐
 * 아니라 전이 시간(`duration`)과 정지 상태의 모양을 정하는 값 토큰(`value`)도 대상이다.
 */
const REDUCED_MOTION_EXPECTATIONS: Record<string, Expectation> = {
	// ── 장식 모션 → 끈다 ──
	"--ui-animate-overlay-in": { kind: "none" },
	"--ui-animate-overlay-out": { kind: "none" },
	"--ui-animate-dialog-in": { kind: "none" },
	"--ui-animate-dialog-out": { kind: "none" },
	"--ui-animate-drawer-start-in": { kind: "none" },
	"--ui-animate-drawer-start-out": { kind: "none" },
	"--ui-animate-drawer-end-in": { kind: "none" },
	"--ui-animate-drawer-end-out": { kind: "none" },
	"--ui-animate-drawer-top-in": { kind: "none" },
	"--ui-animate-drawer-top-out": { kind: "none" },
	"--ui-animate-drawer-bottom-in": { kind: "none" },
	"--ui-animate-drawer-bottom-out": { kind: "none" },
	"--ui-animate-toast-in-top": { kind: "none" },
	"--ui-animate-toast-in-bottom": { kind: "none" },
	"--ui-animate-skeleton": { kind: "none" },

	// ── 정보를 나르는 모션 → 저강도로 교체한다 ──
	// 여기를 { kind: "none" } 으로 바꾸면 접근성이 후퇴한다. 이 가드가 그것을 막는다.
	"--ui-animate-spinner": { kind: "replaced", keyframes: "ui-breathe" },
	"--ui-animate-progress-indeterminate": { kind: "replaced", keyframes: "ui-breathe" },

	// ── transition-duration 토큰 → 0s 로 붕괴한다 ──
	// keyframe animation 이 아니라 transition 이라 none 키워드가 없다. reduced-motion 에서 0s 로 만든다.
	"--ui-motion-disclosure": { kind: "duration", value: "0s" },

	// 사이드바 레일↔확장 폭 전이. disclosure 와 값이 같지만 토큰을 나눈다 —
	// 이름이 disclosure 전용이라 의미가 어긋나고, 한쪽을 바꾸면 다른 쪽이 조용히 따라간다.
	"--ui-motion-sidebar": { kind: "duration", value: "0s" },

	// 포커스 링이 0 → 2px 로 자라는 시간(`outline-width`·`outline-offset`). 위 둘과 같은 부류다 —
	// transition 이라 none 키워드가 없어 0s 로 붕괴시킨다. 소비 경로는
	// `ReducedMotionConsumption > FocusRingTransitionFlips` 가 잠근다.
	"--ui-motion-focus": { kind: "duration", value: "0s" },

	// ── 값 토큰 → reduced-motion 에서 다른 값이 된다 ──
	// 폭을 토큰으로 뒤집으므로 @media 안에 선택자 규칙이 필요 없다. "선택자 규칙이 필요해
	// 토큰 레벨 원칙에서 벗어난다"던 옛 보류 근거는 전제가 틀렸다 — 특이도 문제는
	// data-[…]:animate-* 를 덮을 때의 것이고, 평범한 클래스인 w-* 에는 발생하지 않는다.
	"--ui-motion-progress-width": { kind: "value", value: "100%" },
};

/** CSS 규칙 트리를 재귀적으로 훑는다 — @layer·@media·@supports 중첩을 통과한다. */
const walkRules = (rules: CSSRuleList, visit: (rule: CSSRule) => void): void => {
	for (const rule of Array.from(rules)) {
		visit(rule);

		const nested = (rule as CSSGroupingRule).cssRules as CSSRuleList | undefined;
		if (nested) walkRules(nested, visit);
	}
};

const eachRule = (visit: (rule: CSSRule) => void): void => {
	for (const sheet of Array.from(document.styleSheets)) {
		let rules: CSSRuleList;

		try {
			rules = sheet.cssRules;
		} catch {
			// cross-origin 스타일시트는 접근 불가 — 이 프로젝트 CSS 는 동일 출처라 건너뛴다.
			continue;
		}

		walkRules(rules, visit);
	}
};

/** prefers-reduced-motion 블록 안에서 선언된 토큰 → 값 */
const collectReducedMotionDeclarations = (): Map<string, string> => {
	const found = new Map<string, string>();

	eachRule((rule) => {
		if (!(rule instanceof CSSMediaRule)) return;
		if (!rule.media.mediaText.includes("prefers-reduced-motion")) return;

		walkRules(rule.cssRules, (inner) => {
			if (!(inner instanceof CSSStyleRule)) return;

			for (const token of Object.keys(REDUCED_MOTION_EXPECTATIONS)) {
				const value = inner.style.getPropertyValue(token).trim();
				if (value) found.set(token, value);
			}
		});
	});

	return found;
};

const collectKeyframeNames = (): Set<string> => {
	const names = new Set<string>();

	eachRule((rule) => {
		if (rule instanceof CSSKeyframesRule) names.add(rule.name);
	});

	return names;
};

/**
 * 모든 토큰이 reduced-motion 블록에 선언되어 있고, 기대한 종류의 값을 갖는다.
 */
export const TokenExpectations: Story = {
	parameters: { controls: { disable: true } },

	render: () => <div />,

	play: async () => {
		const declared = collectReducedMotionDeclarations();

		for (const [token, expectation] of Object.entries(REDUCED_MOTION_EXPECTATIONS)) {
			const value = declared.get(token);

			await expect(value, `${token} 가 prefers-reduced-motion 블록에서 선언되지 않았습니다.`).toBeDefined();

			if (expectation.kind === "none") {
				await expect(value, `${token} 는 장식 모션이므로 none 이어야 합니다.`).toBe("none");
			} else if (expectation.kind === "value") {
				// 값 토큰 — 정지 상태의 모양 자체를 바꾼다(위 Expectation JSDoc).
				await expect(value, `${token} 는 reduced-motion 에서 ${expectation.value} 여야 합니다.`).toBe(
					expectation.value,
				);
			} else if (expectation.kind === "duration") {
				// transition-duration 토큰 — keyframes 가 아니라 값 자체로 붕괴한다.
				await expect(value, `${token} 는 reduced-motion 에서 ${expectation.value} 여야 합니다.`).toBe(
					expectation.value,
				);
			} else {
				// ① none 이면 안 된다 — 정보를 나르는 모션을 끄면 접근성이 후퇴한다.
				await expect(
					value,
					`${token} 는 정보를 나르는 모션이라 none 이면 안 됩니다(저강도로 교체해야 합니다).`,
				).not.toBe("none");

				// ② 지정한 교체 keyframes 를 써야 한다.
				// 접두사 비교(startsWith)는 spinner-fade-v2 같은 오타를 통과시키므로
				// 첫 토큰(= keyframes 이름)을 정확히 비교한다.
				await expect(
					value?.split(" ")[0],
					`${token} 는 ${expectation.keyframes} 로 교체되어야 하는데 "${value}" 입니다.`,
				).toBe(expectation.keyframes);
			}
		}
	},
};

/**
 * 교체용 keyframes 가 컴파일된 CSS 에 실제로 남아 있다.
 *
 * spinner-fade·progress-fade 는 reduced-motion 에서만 참조되므로, @theme 블록 **안에**
 * 선언하면 Tailwind 가 "쓰이지 않는 keyframes" 로 보고 emit 하지 않을 수 있다.
 * 그러면 `animation: spinner-fade …` 는 존재하지 않는 이름을 가리켜 **무증상으로**
 * `animation: none` 과 같아진다. 이 스토리가 그 실패 모드를 잡는다.
 */
export const ReplacementKeyframesExist: Story = {
	parameters: { controls: { disable: true } },

	render: () => <div />,

	play: async () => {
		const names = collectKeyframeNames();

		const required = Object.values(REDUCED_MOTION_EXPECTATIONS)
			.filter((e): e is Extract<Expectation, { kind: "replaced" }> => e.kind === "replaced")
			.map((e) => e.keyframes);

		for (const name of required) {
			await expect(names.has(name), `@keyframes ${name} 가 컴파일된 CSS 에 없습니다.`).toBe(true);
		}
	},
};
