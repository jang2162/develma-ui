import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Link } from "../../../primitives/typography/Link.tsx";
import { uiColor } from "../../test-utils/uiColor.ts";

/**
 * 컴파일된 CSS 에서 선택자에 `needle` 이 들어간 규칙들의 `property` 선언값을 모은다.
 *
 * 이 환경의 `userEvent.hover` 는 합성 이벤트만 디스패치하므로 브라우저의 **진짜 `:hover`
 * 상태를 만들지 못한다** — `getComputedStyle` 로는 hover 밑줄을 잴 수 없다. `tests/ReducedMotion`
 * 이 미디어쿼리를 에뮬레이트하지 못할 때 쓴 것과 같은 처방으로, 렌더 결과 대신
 * `document.styleSheets` 를 훑어 **컴파일된 선언**을 검사한다. Tailwind v4 는 `hover:` 를
 * `@media (hover: hover)` 안에 넣으므로 중첩 규칙까지 재귀한다.
 */
const declarationsFor = (needle: string, property: string): string[] => {
	const found: string[] = [];

	const walk = (rules: CSSRuleList) => {
		for (const rule of Array.from(rules)) {
			if (rule instanceof CSSStyleRule && rule.selectorText.includes(needle)) {
				const value = rule.style.getPropertyValue(property);
				if (value) found.push(value);
			}
			// @media / @layer / @supports 등 중첩 컨테이너
			const nested = (rule as CSSRule & { cssRules?: CSSRuleList }).cssRules;
			if (nested) walk(nested);
		}
	};

	for (const sheet of Array.from(document.styleSheets)) {
		try {
			walk(sheet.cssRules);
		} catch {
			// cross-origin 시트는 읽을 수 없다 — 건너뛴다.
		}
	}

	return found;
};

const meta: Meta<typeof Link> = {
	component: Link,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["href", "size", "color", "underline", "weight", "external", "children"] },
	},

	argTypes: {
		href: { control: "text" },
		size: { control: "select", options: ["xs", "sm", "md", "lg"] },
		color: {
			control: "select",
			options: ["neutral", "muted", "strong", "inherit", "primary", "danger", "warn", "success", "info"],
		},
		underline: { control: "select", options: ["always", "hover", "none"] },
		weight: { control: "select", options: ["regular", "medium", "semibold", "bold"] },
		external: { control: "boolean" },
		children: { control: "text" },
	},
};

export default meta;

type Story = StoryObj<typeof Link>;

export const Playground: Story = {
	args: { href: "/docs", children: "문서 보기" },
};

/**
 * `<a href>` 가 아니면 링크가 아니다 — 요소·href·인라인 성질을 실측한다.
 *
 * 컨테이너가 **블록 `<div>`** 인 것은 가드의 일부다. flex/grid 컨테이너는 자식을
 * blockify 해서 `display` 단언을 장식으로 만든다.
 */
export const Semantics: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Link href="/docs" data-testid="link">
				문서 보기
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");

		await expect(link.tagName).toBe("A");
		await expect(link.getAttribute("href")).toBe("/docs");
		await expect(getComputedStyle(link).display).toBe("inline");
	},
};

/** 색 축 전수 — 기본은 `primary`. `inherit` 만 클래스를 방출하지 않는다. */
export const Colors: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Link href="#" color="neutral" data-testid="c-neutral">
				neutral
			</Link>
			<Link href="#" color="muted" data-testid="c-muted">
				muted
			</Link>
			<Link href="#" color="strong" data-testid="c-strong">
				strong
			</Link>
			<Link href="#" color="primary" data-testid="c-primary">
				primary
			</Link>
			<Link href="#" color="danger" data-testid="c-danger">
				danger
			</Link>
			<Link href="#" color="warn" data-testid="c-warn">
				warn
			</Link>
			<Link href="#" color="success" data-testid="c-success">
				success
			</Link>
			<Link href="#" color="info" data-testid="c-info">
				info
			</Link>
			<Link href="#" data-testid="c-default">
				생략 = primary
			</Link>

			{/* inherit 은 부모가 정한 색을 그대로 받는다 — 부모 실측색과 3중 대조한다. */}
			<p className="text-warn-text" data-testid="c-parent">
				부모(warn) 안의{" "}
				<Link href="#" color="inherit" data-testid="c-inherit">
					inherit
				</Link>
			</p>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "c-neutral", color: uiColor("fg") },
			{ id: "c-muted", color: uiColor("muted") },
			{ id: "c-strong", color: uiColor("fg") },
			{ id: "c-primary", color: uiColor("accent-text") },
			{ id: "c-danger", color: uiColor("danger-text") },
			{ id: "c-warn", color: uiColor("warn-text") },
			{ id: "c-success", color: uiColor("success-text") },
			{ id: "c-info", color: uiColor("info-text") },
			{ id: "c-default", color: uiColor("accent-text") },
		];

		for (const { id, color } of expected) {
			await expect(getComputedStyle(canvas.getByTestId(id)).color).toBe(color);
		}

		// 부모색 == 자식색 == 토큰 절대값 3중 대조.
		const parent = getComputedStyle(canvas.getByTestId("c-parent")).color;
		const inherited = getComputedStyle(canvas.getByTestId("c-inherit")).color;
		await expect(parent).toBe(uiColor("warn-text"));
		await expect(inherited).toBe(uiColor("warn-text"));
		await expect(inherited).toBe(parent);
	},
};

/**
 * 밑줄 정책 3값. 기본 `always` 는 WCAG 1.4.1(색만으로 구분 금지) 때문이다 —
 * `hover` 는 링크임이 자리로 자명한 곳(내비게이션·카드)에서만 쓴다.
 */
export const Underline: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Link href="#" underline="always" data-testid="u-always">
				always
			</Link>
			<Link href="#" underline="hover" data-testid="u-hover">
				hover
			</Link>
			<Link href="#" underline="none" data-testid="u-none">
				none
			</Link>
			<Link href="#" data-testid="u-default">
				생략 = always
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const always = canvas.getByTestId("u-always");
		const hover = canvas.getByTestId("u-hover");
		const none = canvas.getByTestId("u-none");
		const omitted = canvas.getByTestId("u-default");

		await expect(getComputedStyle(always).textDecorationLine).toBe("underline");
		await expect(getComputedStyle(always).textUnderlineOffset).toBe("2px");
		await expect(getComputedStyle(omitted).textDecorationLine).toBe("underline");
		await expect(getComputedStyle(none).textDecorationLine).toBe("none");

		// hover 갈래는 기본 상태에서 밑줄이 없다가 hover 에서만 생긴다.
		await expect(getComputedStyle(hover).textDecorationLine).toBe("none");
		await expect(getComputedStyle(hover).textUnderlineOffset).toBe("2px");

		// hover 상태 자체는 이 환경에서 만들 수 없다(합성 이벤트는 :hover 를 세우지 않는다).
		// ① 컴포넌트가 그 클래스를 방출하는지 ② 그 클래스의 컴파일된 규칙이 밑줄을 켜는지
		// 두 조각으로 나눠 잰다 — 어느 한쪽이 빠지면 실패한다.
		await expect(hover).toHaveClass("ui:hovered:underline");
		await expect(declarationsFor("hovered\\:underline", "text-decoration-line")).toContain("underline");
	},
};

/**
 * `size` 를 **생략하면 둘러싼 본문 크기를 물려받는다** — 인라인 링크의 핵심 계약이다.
 * (클래스를 방출하지 않는 방식이라 `Text` 의 `weight`·`align` 과 같은 관용구다.)
 */
export const SizeInherits: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Link href="#" size="xs" data-testid="s-xs">
				xs
			</Link>
			<Link href="#" size="sm" data-testid="s-sm">
				sm
			</Link>
			<Link href="#" size="md" data-testid="s-md">
				md
			</Link>
			<Link href="#" size="lg" data-testid="s-lg">
				lg
			</Link>

			<p className="text-title font-normal" data-testid="s-parent">
				본문(18px) 안의{" "}
				<Link href="#" data-testid="s-omitted">
					생략
				</Link>
			</p>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "s-xs", fontSize: "12px" },
			{ id: "s-sm", fontSize: "12px" },
			{ id: "s-md", fontSize: "14px" },
			{ id: "s-lg", fontSize: "16px" },
		];

		for (const { id, fontSize } of expected) {
			await expect(getComputedStyle(canvas.getByTestId(id)).fontSize).toBe(fontSize);
		}

		// 생략 = 상속. 부모 절대값과 자식 절대값을 함께 못박는다.
		await expect(getComputedStyle(canvas.getByTestId("s-parent")).fontSize).toBe("16px");
		await expect(getComputedStyle(canvas.getByTestId("s-omitted")).fontSize).toBe("16px");
	},
};

/** weight 램프 4단. 생략하면 클래스를 방출하지 않아 상속된다. */
export const Weights: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Link href="#" weight="regular" data-testid="w-regular">
				regular
			</Link>
			<Link href="#" weight="medium" data-testid="w-medium">
				medium
			</Link>
			<Link href="#" weight="semibold" data-testid="w-semibold">
				semibold
			</Link>
			<Link href="#" weight="bold" data-testid="w-bold">
				bold
			</Link>

			<p className="font-semibold" data-testid="w-parent">
				굵은 문단 안의{" "}
				<Link href="#" data-testid="w-omitted">
					생략
				</Link>
			</p>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const expected = [
			{ id: "w-regular", fontWeight: "400" },
			{ id: "w-medium", fontWeight: "500" },
			{ id: "w-semibold", fontWeight: "600" },
			{ id: "w-bold", fontWeight: "700" },
		];

		for (const { id, fontWeight } of expected) {
			await expect(getComputedStyle(canvas.getByTestId(id)).fontWeight).toBe(fontWeight);
		}

		await expect(getComputedStyle(canvas.getByTestId("w-parent")).fontWeight).toBe("600");
		await expect(getComputedStyle(canvas.getByTestId("w-omitted")).fontWeight).toBe("600");
	},
};

/**
 * 포커스 링 — `outline-0`(NOT `outline-none`) 회귀 가드.
 *
 * `outlineStyle` 만 재면 `outline-none` 회귀를 못 잡을 수 있어(포커스되지 않은 요소는
 * 어느 쪽이든 `none` 이다) **`--tw-outline-style` 커스텀 프로퍼티를 직접** 잰다.
 * `@property … inherits:false; initial-value: solid` 라 세 상태가 구분된다 —
 * `outline-none`→`none` · 유틸리티 없음→`solid` · `outline-0`→`solid`.
 */
export const FocusVisibleRing: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Link href="#" data-testid="link">
				포커스 대상
			</Link>
			{/* 참조 스와치 — `outline-focus` 이 내는 색 자체. 아래 대조의 기준이다. */}
			<span className="outline-focus" data-testid="ring-ref" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");

		// 커스텀 프로퍼티는 포커스 전에도 읽힌다 — outline-none 이면 여기서 이미 "none" 이다.
		await expect(getComputedStyle(link).getPropertyValue("--tw-outline-style").trim()).toBe("solid");

		// 진짜 Tab 키다운을 재현한다(클릭으로는 :focus-visible 이 서지 않는다).
		await userEvent.tab();
		await waitFor(async () => {
			await expect(link).toHaveFocus();
		});

		const style = getComputedStyle(link);
		await expect(style.outlineStyle).toBe("solid");
		await expect(style.outlineWidth).toBe("2px");

		// 색은 **참조 스와치와 대조**한다 — 리터럴을 박으면 링 토큰을 손볼 때마다 이 파일까지
		// 갈라진다(실측: 알파를 실으면서 `rgb(…)` → `color(srgb … / a)` 로 직렬화가 바뀌었다).
		// 여기서 잠그는 것은 "이 요소가 DS 링 토큰을 쓰는가"이고, 그 값이 옳은가는
		// `Tests/FocusRingContrast` 가 대비까지 재서 잠근다.
		const ringRef = within(canvasElement).getByTestId("ring-ref");
		await expect(style.outlineColor, "DS 포커스 링 색(--color-focus-outline-ring)이 아닙니다.").toBe(
			getComputedStyle(ringRef).outlineColor,
		);
	},
};

/**
 * `external` 은 표시·고지 스위치다 — 새 탭 + 장식 아이콘 + 접근명에 **덧붙는** 고지.
 * 보안 `rel` 은 이 prop 과 무관하게 `target="_blank"` 면 항상 붙는다(`RelHardening`).
 */
export const External: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Link href="https://example.com" external data-testid="link">
				문서
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");

		await expect(link.getAttribute("target")).toBe("_blank");

		const rel = (link.getAttribute("rel") ?? "").split(/\s+/).filter(Boolean);
		await expect(rel).toContain("noopener");
		await expect(rel).toContain("noreferrer");

		// 아이콘은 장식 — 접근성 트리에서 제거된다.
		const icon = link.querySelector('[data-icon="externalLink"]');
		await expect(icon).not.toBeNull();
		await expect(icon?.getAttribute("aria-hidden")).toBe("true");

		// 고지는 접근명을 덮지 않고 덧붙는다(음성 제어의 가시 라벨 일치 보존).
		await expect(link).toHaveAccessibleName("문서 (새 창에서 열림)");
	},
};

/**
 * 보안 `rel` 하드닝은 opt-out 할 수 없다 — `target="_blank"` 면 호출자가 `external` 을
 * 안 썼어도, `rel` 을 직접 줬어도 `noopener noreferrer` 가 들어간다.
 */
export const RelHardening: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-1">
			<Link href="https://example.com" target="_blank" data-testid="r-blank">
				target 만
			</Link>
			<Link href="https://example.com" target="_blank" rel="nofollow" data-testid="r-merged">
				rel 병존
			</Link>
			<Link href="/internal" data-testid="r-none">
				같은 탭
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const tokensOf = (id: string) => (canvas.getByTestId(id).getAttribute("rel") ?? "").split(/\s+/).filter(Boolean);

		await expect(tokensOf("r-blank")).toEqual(["noopener", "noreferrer"]);

		// 호출자 토큰은 순서대로 보존하고 부족한 것만 뒤에 붙인다.
		await expect(tokensOf("r-merged")).toEqual(["nofollow", "noopener", "noreferrer"]);

		// _blank 가 아니면 rel 속성 자체를 만들지 않는다.
		await expect(canvas.getByTestId("r-none").hasAttribute("rel")).toBe(false);
	},
};

/**
 * 본문 링크는 **드래그로 선택할 수 있어야 한다.**
 *
 * RAC `Link` 를 쓰지 않은 결정(D1)이 지키려는 성질이다 — RAC 은 `usePress` 가 포인터
 * 다운 시 대상의 `user-select` 를 `none` 으로 써 넣어 문단 한가운데 링크가 선택되지 않는다.
 */
export const TextSelectable: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<p>
			문단 안의{" "}
			<Link href="#" onClick={(event) => event.preventDefault()} data-testid="link">
				선택 가능한 링크
			</Link>{" "}
			입니다.
		</p>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");

		await expect(getComputedStyle(link).userSelect).toBe("auto");

		// 누르고 있는 동안에도 선택 가능해야 한다(RAC 은 이 시점에 user-select:none 을 쓴다).
		await userEvent.pointer({ keys: "[MouseLeft>]", target: link });
		await expect(getComputedStyle(link).userSelect).toBe("auto");
		await userEvent.pointer({ keys: "[/MouseLeft]", target: link });

		await expect(getComputedStyle(link).userSelect).toBe("auto");
	},
};

/** 호출자 `className` 이 기본 축을 이기되, base(포커스 링)는 유실되지 않는다. */
export const ClassNameMerge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<Link href="#" className="text-title text-danger-text font-normal no-underline" data-testid="link">
				덮어쓴 링크
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");
		const style = getComputedStyle(link);

		await expect(style.fontSize).toBe("16px");
		await expect(style.color).toBe(uiColor("danger-text"));
		await expect(style.textDecorationLine).toBe("none");

		// 반대 방향 — base 의 포커스 링 배선은 살아 있다.
		await expect(style.getPropertyValue("--tw-outline-style").trim()).toBe("solid");
	},
};

/** rest 는 그대로 DOM 에 닿는다 — `data-*` 가 조용히 버려지는 결함(3-A 이월)을 만들지 않는다. */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			<span id="hint">설명</span>
			<Link href="/report" id="report-link" aria-describedby="hint" download="report.pdf" data-testid="link">
				보고서
			</Link>
		</div>
	),

	play: async ({ canvasElement }) => {
		const link = within(canvasElement).getByTestId("link");

		await expect(link.getAttribute("id")).toBe("report-link");
		await expect(link.getAttribute("aria-describedby")).toBe("hint");
		await expect(link.getAttribute("download")).toBe("report.pdf");
		await expect(link.getAttribute("data-testid")).toBe("link");
	},
};
