import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { Avatar } from "../../../primitives/avatar/Avatar.tsx";
import { AvatarGroup } from "../../../primitives/avatar/AvatarGroup.tsx";
import { UIScope } from "../../../UIScope.tsx";
import { contrastRatio, toPaintedSrgb } from "../../test-utils/colorMetrics.ts";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { DensityRows } from "../../test-utils/densityRows.tsx";

// 비-DOM prop 누출은 두 팔로만 잡힌다 — 값 형태에 따라 (a) 속성만 생기거나 (b) 경고만 나거나
// 둘로 갈리기 때문이다(test-utils/consoleErrors.ts 의 실측 표 참조).
//
// 캡처를 스토리의 beforeEach 가 아니라 **모듈 로드 시점**에 건다. React 는 같은 prop 이름의
// 경고를 파일당 한 번만 내는데, 이 가드는 **어떤 이름이 샐지 미리 알 수 없어** "그 이름의 첫
// 등장에 배치한다"는 전략을 쓸 수 없다 — 같은 컴포넌트를 렌더하는 앞선 스토리(이 파일에서는
// Playground 가 첫 export 이자 첫 실행이다)가 어떤 이름이든 먼저 예산을 소진시킨다. 이 트랙에서
// 실제로 누출을 심어 확인했다(경고는 stderr 에 났는데 per-story sink 는 비어 가드가 통과).
// 모듈 스코프에서 걸면 이 파일의 **어느 스토리가** 흘렸든 sink 에 쌓인다.
const consoleErrors: string[] = [];
captureConsoleErrors(consoleErrors);

const meta: Meta<typeof AvatarGroup> = {
	component: AvatarGroup,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["max", "size"] },
	},

	argTypes: {
		max: { control: "number" },
		size: { control: "select", options: ["xs", "sm", "md", "lg", "xl"] },
	},
};

export default meta;

type Story = StoryObj<typeof AvatarGroup>;

export const Playground: Story = {
	args: { max: 3 },

	render: (args) => (
		<AvatarGroup {...args}>
			<Avatar name="한가람" />
			<Avatar name="김철수" />
			<Avatar name="이영희" />
			<Avatar name="박민수" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("img", { name: "한가람" })).toBeInTheDocument();
	},
};

/** 회귀 가드 — max 초과분이 "+N" 으로 접히고 접근명을 갖는다. */
export const Overflow: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<AvatarGroup max={2}>
			<Avatar name="한가람" />
			<Avatar name="김철수" />
			<Avatar name="이영희" />
			<Avatar name="박민수" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 앞 2명만 보인다.
		await expect(canvas.getByRole("img", { name: "한가람" })).toBeInTheDocument();
		await expect(canvas.getByRole("img", { name: "김철수" })).toBeInTheDocument();
		await expect(canvas.queryByRole("img", { name: "이영희" })).toBeNull();

		// 나머지는 "+2" 로 접히고 접근명을 갖는다.
		const overflow = canvas.getByRole("img", { name: "외 2명" });
		await expect(overflow).toHaveTextContent("+2");

		// 보이는 img 는 정확히 3개(아바타 2 + 오버플로 1)
		await expect(canvas.getAllByRole("img")).toHaveLength(3);
	},
};

/** max 가 없거나 자식 수 이상이면 접지 않는다. */
export const NoOverflow: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<AvatarGroup>
			<Avatar name="한가람" />
			<Avatar name="김철수" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		await expect(canvas.getAllByRole("img")).toHaveLength(2);
		await expect(canvas.queryByText(/^\+/)).toBeNull();
	},
};

/**
 * 회귀 가드 — max 와 자식 수가 정확히 같으면 접지 않는다.
 *
 * 비교가 엄격한 `>` 여야 한다(`>=` 가 아니다). 자식 3개에 max=3 이면
 * "넘지" 않았으므로 그대로 3개가 보여야 하고 "+N" 은 생기지 않는다.
 */
export const MaxEqualsChildrenLength: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<AvatarGroup max={3}>
			<Avatar name="한가람" />
			<Avatar name="김철수" />
			<Avatar name="이영희" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 3명 전부 보인다 — 접히지 않는다.
		await expect(canvas.getByRole("img", { name: "한가람" })).toBeInTheDocument();
		await expect(canvas.getByRole("img", { name: "김철수" })).toBeInTheDocument();
		await expect(canvas.getByRole("img", { name: "이영희" })).toBeInTheDocument();

		// "+N" 오버플로 배지가 없다.
		await expect(canvas.queryByText(/^\+/)).toBeNull();
		await expect(canvas.getAllByRole("img")).toHaveLength(3);
	},
};

/**
 * 회귀 가드 — max=0 이면 전부 접혀 하나의 "+N" 만 남는다.
 *
 * 맨 아바타는 하나도 노출되지 않아야 한다("+N" 자체도 role="img" 이므로
 * 전체 img 개수가 정확히 1이어야 한다).
 */
export const MaxZero: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<AvatarGroup max={0}>
			<Avatar name="한가람" />
			<Avatar name="김철수" />
			<Avatar name="이영희" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 맨 아바타는 하나도 없다.
		await expect(canvas.queryByRole("img", { name: "한가람" })).toBeNull();
		await expect(canvas.queryByRole("img", { name: "김철수" })).toBeNull();
		await expect(canvas.queryByRole("img", { name: "이영희" })).toBeNull();

		// "+3" 하나만 남는다.
		const overflow = canvas.getByRole("img", { name: "외 3명" });
		await expect(overflow).toHaveTextContent("+3");
		await expect(canvas.getAllByRole("img")).toHaveLength(1);
	},
};

/**
 * 회귀 가드 — 그룹의 size 가 자식 Avatar 를 실제로 지배한다.
 *
 * 자식이 자기 size="xl" 을 갖고 있어도 그룹의 size="xs" 가 이겨야 한다.
 * geometry 로 확인한다 — context 배선이 끊기면 자식이 xl 로 커진다.
 */
export const SizeContext: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			<AvatarGroup size="xs">
				<Avatar name="작다" size="xl" />
			</AvatarGroup>
			<AvatarGroup size="xl">
				<Avatar name="크다" size="xs" />
			</AvatarGroup>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const small = canvas.getByRole("img", { name: "작다" }).getBoundingClientRect().width;
		const large = canvas.getByRole("img", { name: "크다" }).getBoundingClientRect().width;

		// 자식의 size prop 과 정반대 결과가 나와야 한다 — 그룹이 이긴다.
		await expect(small).toBeLessThan(large);
	},
};

const SIZES = ["xs", "sm", "md", "lg", "xl"] as const;

/**
 * 회귀 가드 — 겹쳐도 두 글자 이름이 온전히 읽힌다.
 *
 * 다음 동그라미와 그 링(2px)이 글자를 덮지 않아야 한다. 한글 한 글자의 폭은 글꼴마다 다르고 가장 넓은 것이
 * 글자 크기와 같으므로, 그린 폭이 아니라 **글자 크기 × 2** 로 잰다. 그래야 다른 글꼴을 쓰는 앱에서도 선다.
 */
export const NamesReadable: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<>
			{(["light", "dark"] as const).map((theme) => (
				<UIScope key={theme} theme={theme}>
					<div data-testid={theme} className="bg-card p-2">
						<DensityRows>
							{SIZES.map((size) => (
								<AvatarGroup key={size} size={size} data-size={size} max={3}>
									<Avatar name="한가람" />
									<Avatar name="김철수" />
									<Avatar name="이영희" />
									<Avatar name="박민수" />
								</AvatarGroup>
							))}
						</DensityRows>
					</div>
				</UIScope>
			))}
		</>
	),

	play: async ({ canvasElement }) => {
		const groups = [...canvasElement.querySelectorAll<HTMLElement>("[data-size]")];
		await expect(groups).toHaveLength(2 * 3 * SIZES.length);

		const problems: string[] = [];
		for (const group of groups) {
			const where = [
				group.closest("[data-testid=light], [data-testid=dark]")?.getAttribute("data-testid"),
				group.closest("[data-testid^=density-]")?.getAttribute("data-testid"),
				group.dataset["size"],
			].join(" ");
			const avatars = [...group.children] as HTMLElement[];
			for (const [index, avatar] of avatars.slice(0, -1).entries()) {
				const box = avatar.getBoundingClientRect();
				const next = avatars[index + 1]!.getBoundingClientRect();
				const style = getComputedStyle(avatar);
				const font = Number.parseFloat(style.fontSize);
				const visibleRight = next.left - 2;
				const textRight = box.left + box.width / 2 + font;
				if (textRight > visibleRight) problems.push(`${where}: 글자가 ${textRight - visibleRight}px 덮인다`);

				// 자기 동그라미에도 잘리지 않는다 — 두 글자 상자의 모서리가 원 안에 든다.
				if (Math.hypot(font, font / 2) > box.width / 2) problems.push(`${where}: 글자가 원 밖으로 나간다`);

				const range = document.createRange();
				range.selectNodeContents(avatar);
				if (range.getClientRects().length !== 1) problems.push(`${where}: 글자가 두 줄로 접힌다`);

				const background = toPaintedSrgb(style.backgroundColor);
				const contrast = contrastRatio(toPaintedSrgb(style.color, { over: background }), background);
				if (contrast < 4.5) problems.push(`${where}: 대비 ${contrast.toFixed(2)}`);
			}
		}
		await expect(problems).toEqual([]);
	},
};

/**
 * 회귀 가드 — 이 컴포넌트의 정체성: 아바타가 **겹치고**, 겹친 자리에 **구분 링**이 있다.
 *
 * 리뷰가 음수 마진과 링을 전부 지워도 모든 테스트가 통과함을 확인했다 —
 * 아바타가 나란히 떨어져 있어도 아무도 몰랐다.
 *
 * 두 조각으로 잰다.
 * 1. **겹침** — 우리가 방출한 `margin-inline-start` 절대값과, 그것이 실제로 만든
 *    geometry(둘째의 left 가 첫째의 right 보다 그만큼 작다)를 함께 본다. 계산값만 재면
 *    다른 이유로 겹쳐도 통과하고, 클래스만 재면 값이 해석되는지 증명하지 못한다.
 * 2. **구분 링** — `ring` 은 `box-shadow` 로 나온다. 색은 `bg-card` 참조 스와치와
 *    **절대 대조**하고 굵기 `2px` 까지 문자열로 못박는다("페이지 배경을 흉내내 뒤 아바타와
 *    경계를 만든다"가 계약이므로 임의의 색이면 안 된다).
 *
 * 첫 자식은 밀지 않는다(`:not(:first-child)`) — 그 예외까지 절대값으로 잰다.
 */
export const Overlap: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex flex-col gap-4">
			{(["xs", "md", "xl"] as const).map((size) => (
				<AvatarGroup key={size} size={size}>
					<Avatar name={`${size}-첫째`} />
					<Avatar name={`${size}-둘째`} />
				</AvatarGroup>
			))}
			<span data-testid="ref-surface-0" className="bg-card" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 참조 스와치 접지 — 투명이면 아래 링 색 대조가 무의미해진다(측정 수단 검증).
		const refBg = getComputedStyle(canvas.getByTestId("ref-surface-0")).backgroundColor;
		await expect(refBg, "bg-card 참조 스와치가 투명입니다 — 대조가 무의미합니다.").not.toBe("rgba(0, 0, 0, 0)");

		// 겹침은 글자를 가리지 않는 만큼이다(`NamesReadable`). xs 는 남는 폭이 없어 링끼리만 닿는다.
		const cases = [
			{ size: "xs", margin: 0 },
			{ size: "md", margin: -4 },
			{ size: "xl", margin: -10 },
		];

		for (const { size, margin } of cases) {
			const first = canvas.getByRole("img", { name: `${size}-첫째` });
			const second = canvas.getByRole("img", { name: `${size}-둘째` });

			// 1a. 우리가 방출했는가 — 절대값.
			await expect(getComputedStyle(first).marginInlineStart, `${size}: 첫 자식이 밀렸습니다.`).toBe("0px");
			await expect(
				getComputedStyle(second).marginInlineStart,
				`${size}: 둘째 아바타의 겹침 마진이 ${margin}px 가 아닙니다.`,
			).toBe(`${margin}px`);

			// 1b. 실제로 겹쳤는가 — geometry 절대값.
			const firstRect = first.getBoundingClientRect();
			const secondRect = second.getBoundingClientRect();
			await expect(
				Math.round(secondRect.left - firstRect.right),
				`${size}: 두 아바타가 ${-margin}px 만큼 겹치지 않았습니다.`,
			).toBe(margin);

			// 2. 구분 링 — 색은 참조 스와치와 정확히 같고 굵기는 2px 다.
			for (const [label, el] of [
				["첫째", first],
				["둘째", second],
			] as const) {
				await expect(
					getComputedStyle(el).boxShadow,
					`${size}-${label}: ring-2 ring-card 가 box-shadow 로 나오지 않았습니다.`,
				).toContain(`${refBg} 0px 0px 0px 2px`);
			}
		}
	},
};

/**
 * 회귀 가드 — 나머지 props 가 컨테이너로 흘러가고 비-DOM prop 이 새지 않는다.
 *
 * `Avatar` / `RestPassthrough` 와 같은 세 조각 구조다 — (a) 도달했는가(측정 수단 검증),
 * (b) 루트 속성 집합이 allowlist 안인가(`max`·`size` 는 소문자라 새면 속성만 생기고 경고가
 * 안 난다), (c) React 의 "알 수 없는 prop" 경고가 0 인가. 그룹은 `role="group"` 을 스스로 주지
 * 않기로 한 컴포넌트라, 호출자가 rest 로 그 시맨틱을 얹을 수 있어야 한다는 계약도 함께 잰다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<AvatarGroup id="group-rest" data-role="passthrough" role="group" aria-label="참여자" max={9}>
			<Avatar name="한가람" />
		</AvatarGroup>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("group", { name: "참여자" });

		// (a) 도달했는가 — 측정 수단 자체의 검증.
		await expect(group.id).toBe("group-rest");
		await expect(group.getAttribute("data-role")).toBe("passthrough");

		// (b) 속성 allowlist — 루트에 붙어도 되는 속성을 통째로 나열한 allowlist. `max`·`size` 는 소문자라 새면
		// 속성만 생기고 (b) 의 경고는 안 난다 — 이 팔이 유일한 이빨이다. denylist 로 두 이름만
		// 나열하면 나중에 추가되는 prop 이 조용히 새므로 allowlist 여야 한다.
		const allowed = ["class", "id", "role", "aria-label", "data-role"];
		const unexpected = group.getAttributeNames().filter((attr) => !allowed.includes(attr));
		await expect(unexpected, `AvatarGroup 루트에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);

		// (c) 경고 0.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `AvatarGroup 이 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};
