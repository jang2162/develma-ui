import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, isInaccessible, within } from "storybook/test";

import { SEMANTIC_COLOR_MAP } from "../../../constant.ts";
import { BadgeWrapper } from "../../../primitives/badge/BadgeWrapper.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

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

const COLOR = ["default", ...Object.values(SEMANTIC_COLOR_MAP)];

const meta: Meta<typeof BadgeWrapper> = {
	component: BadgeWrapper,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["count", "max", "dot", "color", "placement", "label", "showZero"] },
	},

	argTypes: {
		count: { control: "number" },
		max: { control: "number" },
		dot: { control: "boolean" },
		showZero: { control: "boolean" },
		label: { control: "text" },
		color: { control: "select", options: COLOR },
		placement: {
			control: "select",
			options: ["top-end", "top-start", "bottom-end", "bottom-start"],
		},
	},
};

export default meta;

type Story = StoryObj<typeof BadgeWrapper>;

const MailButton = () => <IconButton icon={<StoryIcon name="mail" />} label="메일" />;

export const Playground: Story = {
	args: { count: 3 },

	render: (args) => (
		<BadgeWrapper {...args}>
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByText("3")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — **이 컴포넌트의 핵심 계약**.
 *
 * 배지 숫자가 트리거의 접근명에 섞이면 안 된다. 아이콘 글리프가
 * 부모 접근명을 오염시킨 결함이 세 번 났고(MenuItem·Button·Select) 배지 숫자는
 * 구조적으로 같은 위험이다.
 *
 * `toHaveAccessibleName` 단독으로는 이 가드가 되지 않는다는 점을 변이 테스트로
 * 확인했다 — `BadgeWrapper` 는 배지를 `IconButton`(=`<button>`) **안이 아니라
 * 그 형제**로 렌더한다. `IconButton` 은 항상 명시적 `aria-label` 을 갖고,
 * accname 계산은 aria-label 이 있으면 그 값으로 확정되고 형제 요소는 애초에
 * 후보에 들지 않는다 — 그래서 배지의 `aria-hidden` 을 지워도 `toHaveAccessibleName`
 * 은 여전히 통과해버린다(실측 확인됨). `aria-hidden` 이 실제로 막는 것은
 * "배지 자신이 접근성 트리에서 도달 가능한가"이므로 `isInaccessible` 로
 * 배지 자체를 직접 검증한다.
 */
export const AccessibleName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<BadgeWrapper count={3}>
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const trigger = canvas.getByRole("button");

		// 접근명은 "메일" 이지 "메일 3" 이 아니다.
		await expect(trigger).toHaveAccessibleName("메일");

		// 숫자는 화면에는 있다(장식이라 숨긴 것이지 안 그린 것이 아니다).
		const badgeText = canvas.getByText("3");
		await expect(badgeText).toBeInTheDocument();

		// 실제 가드 — 배지(를 감싼 aria-hidden 컨테이너)가 접근성 트리에서
		// 완전히 이탈해 있어야 한다. aria-hidden 이 빠지면 이 단언이 깨진다.
		await expect(isInaccessible(badgeText)).toBe(true);
	},
};

/**
 * label 을 주면 별도 status 영역으로 노출된다 — 트리거 접근명은 그대로다.
 * 그리고 label 을 줬다고 해서 배지 자신의 aria-hidden 이 풀리는 건 아니다 —
 * 화면상 숫자와 접근성 트리의 문구는 별도 채널이다.
 */
export const WithLabel: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<BadgeWrapper count={3} label="읽지 않은 메일 3개">
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 트리거 접근명은 여전히 오염되지 않는다.
		await expect(canvas.getByRole("button")).toHaveAccessibleName("메일");

		// 배지 자신도 여전히 접근성 트리에서 이탈해 있다 — label 유무와 무관하게
		// aria-hidden 가드는 계속 적용된다.
		await expect(isInaccessible(canvas.getByText("3"))).toBe(true);

		// 알림 내용은 status 로 읽힌다.
		const status = canvas.getByRole("status");
		await expect(status).toHaveTextContent("읽지 않은 메일 3개");

		// sr-only 는 이 저장소에서 이 컴포넌트가 처음 쓴다(Tailwind v4 core
		// utility) — 실제로 시각적으로 숨기는지 computed style 로 직접 확인한다.
		// 값이 안 붙으면 role="status" 텍스트가 화면에 그대로 보인다.
		const style = getComputedStyle(status);
		await expect(style.position).toBe("absolute");
		await expect(style.width).toBe("1px");
		await expect(style.height).toBe("1px");
		await expect(style.overflow).toBe("hidden");
	},
};

/**
 * dot 색 검증용 probe — dotCva 의 semantic 색이 실제로 그 색으로 resolve 되는지
 * 확인하려면 RGB 리터럴이 아니라 같은 유틸리티 클래스를 붙인 별도 엘리먼트의
 * computed style 과 비교해야 한다(`Badge.stories.tsx` 의 `DangerTokenProbes` 와
 * 같은 패턴).
 */
function DotColorProbes() {
	return (
		<>
			<span data-testid="success-dot-probe" className="bg-success-text" />
			<span data-testid="danger-dot-probe" className="bg-danger-text" />
		</>
	);
}

/** 표시 규칙 — max 초과, 0 숨김, showZero, dot */
export const DisplayRules: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-6">
			<BadgeWrapper count={120} max={99}>
				<MailButton />
			</BadgeWrapper>
			<BadgeWrapper count={0}>
				<MailButton />
			</BadgeWrapper>
			<BadgeWrapper count={0} showZero>
				<MailButton />
			</BadgeWrapper>

			{/*
			 * color="success" — 상태 점의 색은 의미를 갖는다(초록=온라인, 빨강=바쁨 등).
			 * dotCva 의 기본값이 이미 danger 이므로, dot 을 색 지정 없이 두면 "모든 색을
			 * bg-danger-text 로 뭉갠다" 같은 변이가 이 인스턴스에서 우연히 통과해버린다.
			 * 기본값과 다른 색을 명시해야 색이 실제로 dotCva 를 거쳐 오는지 증명된다.
			 */}
			<div data-testid="online-dot">
				<BadgeWrapper dot color="success">
					<MailButton />
				</BadgeWrapper>
			</div>

			<DotColorProbes />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// max 초과 → "99+"
		await expect(canvas.getByText("99+")).toBeInTheDocument();

		// count=0 은 기본적으로 숨긴다. showZero 를 준 것 하나만 "0" 이 보인다.
		await expect(canvas.getAllByText("0")).toHaveLength(1);

		// 트리거 개수 자체는 dot 이 뭘 하든 4개로 고정이다 — 이전 주석은 이 단언을
		// "dot 은 숫자를 렌더하지 않는다"의 증거라고 적어 놓았지만, 트리거 개수는
		// dot 렌더 여부와 무관하므로 그 주장을 증명하지 못한다. dot 자체를 직접 본다.
		await expect(canvas.getAllByRole("button")).toHaveLength(4);

		const dotWrapper = canvas.getByTestId("online-dot");
		const dotEl = dotWrapper.querySelector('[aria-hidden="true"] > span');

		// dot 이 실제로 렌더된다 — showDot 을 강제로 false 로 만드는 변이는 이 배지
		// 컨테이너 자체를 안 그리므로 dotEl 이 null 이 된다.
		await expect(dotEl).not.toBeNull();

		// dot 은 숫자 텍스트를 갖지 않는다 — dot 래퍼 안에 숫자가 전혀 없어야 한다.
		await expect(dotWrapper.textContent).not.toMatch(/\d/);

		const dotStyle = getComputedStyle(dotEl as Element);
		const successProbe = getComputedStyle(canvas.getByTestId("success-dot-probe"));
		const dangerProbe = getComputedStyle(canvas.getByTestId("danger-dot-probe"));

		// color="success" 가 정확히 success 시맨틱 토큰으로 해석된다 — "danger 와
		// 다르다"만으로는 success 가 엉뚱한(예: warn) 색으로 매핑돼도 통과한다.
		await expect(dotStyle.backgroundColor).toBe(successProbe.backgroundColor);

		// 모든 색을 bg-danger-text 로 뭉개는 변이가 있으면 이 값이 dangerProbe 와
		// 같아져서 실패한다 — 상태 점의 색은 의미를 나른다(초록≠빨강).
		await expect(dotStyle.backgroundColor).not.toBe(dangerProbe.backgroundColor);
	},
};

/**
 * 회귀 가드 — `count` 와 `max` 가 정확히 같으면 접지 않는다.
 *
 * 비교가 엄격한 `>` 여야 한다(`>=` 가 아니다). 99 개인데 max 가 99 면 "넘지" 않았으므로
 * "99" 그대로 보여야 하고 "99+" 가 되면 안 된다. 3-A 에서 `AvatarGroup` 은 같은 형태의
 * 경계 스토리를 받았는데 구조가 같은 이쪽은 못 받아 `>=` 변이가 무증상 통과했다.
 *
 * 경계 바로 위(100)를 같은 스토리에 두어 "접는 기능 자체가 죽은" 반대 방향 회귀도 함께 잡는다.
 */
export const CountEqualsMax: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-6">
			<div data-testid="equal">
				<BadgeWrapper count={99} max={99}>
					<MailButton />
				</BadgeWrapper>
			</div>
			<div data-testid="over">
				<BadgeWrapper count={100} max={99}>
					<MailButton />
				</BadgeWrapper>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const badgeTextIn = (testId: string) =>
			canvasElement.querySelector(`[data-testid="${testId}"] [aria-hidden="true"] > span`)?.textContent;

		// 경계값 — 접지 않는다.
		await expect(badgeTextIn("equal"), "count === max 인데 접혔습니다 — 비교가 >= 입니다.").toBe("99");

		// 경계 바로 위 — 접는다. 접는 기능 자체가 죽어도 이 줄에서 걸린다.
		await expect(badgeTextIn("over"), "count > max 인데 접히지 않았습니다.").toBe("99+");
	},
};

/**
 * 회귀 가드 — Defect 1: 배지는 aria-hidden 장식이지만 pointer-events 를 끄지
 * 않으면 트리거 위에 겹친 영역에서 여전히 포인터 이벤트를 가로챈다.
 *
 * 트리거(36×36)와 배지가 겹치는 실측 영역(약 114px², 트리거의 약 9%)에서
 * `document.elementFromPoint` 가 배지를 반환하면 그 지점의 클릭은 죽는다.
 * 좌표를 하드코딩하지 않고 두 엘리먼트의 `getBoundingClientRect()` 교집합에서
 * 점을 골라야, 배지 크기·위치가 바뀌어도 가드가 계속 유효하다.
 */
export const PointerEventsOverlap: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<BadgeWrapper count={3}>
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const trigger = canvas.getByRole("button");
		const badge = canvas.getByText("3");

		const triggerRect = trigger.getBoundingClientRect();
		const badgeRect = badge.getBoundingClientRect();

		const overlapLeft = Math.max(triggerRect.left, badgeRect.left);
		const overlapRight = Math.min(triggerRect.right, badgeRect.right);
		const overlapTop = Math.max(triggerRect.top, badgeRect.top);
		const overlapBottom = Math.min(triggerRect.bottom, badgeRect.bottom);

		// 겹침이 실제로 존재해야 이 가드가 의미 있다 — 겹치지 않으면 아래 단언은 공허하다.
		await expect(overlapRight).toBeGreaterThan(overlapLeft);
		await expect(overlapBottom).toBeGreaterThan(overlapTop);

		const x = (overlapLeft + overlapRight) / 2;
		const y = (overlapTop + overlapBottom) / 2;

		const hit = document.elementFromPoint(x, y);

		// pointer-events-none 이 없으면 이 지점의 히트테스트가 트리거가 아니라
		// 배지(장식)를 반환해서 클릭이 죽는다.
		await expect(hit).not.toBeNull();
		await expect(trigger.contains(hit)).toBe(true);
	},
};

/**
 * 네 번째 표시 규칙 — count·dot 을 둘 다 주지 않으면 배지를 아예
 * 렌더하지 않는다. `DisplayRules` 의 count=0(showZero 없음) 케이스와는 다른
 * 경로다 — 그건 count 가 정의돼 있지만 0 이라 억제되는 경우고, 이건 애초에
 * count 자체가 undefined 인 경우다.
 */
export const NoBadge: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<BadgeWrapper>
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const trigger = canvas.getByRole("button");

		// 배지 컨테이너 자체가 렌더되지 않는다 — 래퍼 span 에는 트리거 하나만 남는다.
		await expect(trigger.parentElement?.children).toHaveLength(1);
	},
};

/**
 * 회귀 가드 — 4방향 전부가 트리거를 기준으로 기대한 모서리에 정확히 얹힌다.
 *
 * "서로 다른 세로 위치에 있다"(`top.top < bottom.top`) 같은 상대 비교는 절대값을
 * 증명하지 못한다 — `top-start`/`top-end` 를 맞바꿔도, 4방향 중 세로축만 갈리는
 * 두 방향만 봐도 통과해버린다(가로축은 아예 검증되지 않는다).
 *
 * 여기서는 각 배지의 **중심점**이 트리거 사각형의 **기대하는 모서리**(예:
 * top-start → 트리거의 top-left 코너)에 얹히는지를 직접 잰다. 절대 좌표를
 * 하드코딩하지 않고 항상 그 인스턴스의 트리거 `getBoundingClientRect()` 대비
 * 상대 위치로 판정하므로 레이아웃이 바뀌어도 가드가 산다.
 *
 * 허용오차(EPSILON)는 배지 자신의 절반 크기(약 10px, size=sm → h-5=20px)보다
 * 충분히 작게 잡는다 — translate 하나가 빠지면 배지 중심이 모서리에서 자기
 * 절반 크기만큼 밀려나므로, "중심보다 위/아래" 같은 느슨한 비교(트리거는
 * 36px 라 절반이 18px)로는 못 잡아도 이 허용오차로는 반드시 잡힌다.
 */
export const Placements: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-6">
			<BadgeWrapper count={1} placement="top-start">
				<MailButton />
			</BadgeWrapper>
			<BadgeWrapper count={2} placement="top-end">
				<MailButton />
			</BadgeWrapper>
			<BadgeWrapper count={3} placement="bottom-start">
				<MailButton />
			</BadgeWrapper>
			<BadgeWrapper count={4} placement="bottom-end">
				<MailButton />
			</BadgeWrapper>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const triggers = canvas.getAllByRole("button");

		const EPSILON = 4;

		const cases = [
			{ text: "1", trigger: triggers[0], corner: "top-left" as const },
			{ text: "2", trigger: triggers[1], corner: "top-right" as const },
			{ text: "3", trigger: triggers[2], corner: "bottom-left" as const },
			{ text: "4", trigger: triggers[3], corner: "bottom-right" as const },
		];

		for (const { text, trigger, corner } of cases) {
			const badgeRect = canvas.getByText(text).getBoundingClientRect();
			const triggerRect = trigger.getBoundingClientRect();

			const badgeCenterX = badgeRect.left + badgeRect.width / 2;
			const badgeCenterY = badgeRect.top + badgeRect.height / 2;

			// start = 논리 속성, 이 스토리는 LTR 이므로 start = 왼쪽 = trigger.left.
			const expectedX = corner.endsWith("left") ? triggerRect.left : triggerRect.right;
			const expectedY = corner.startsWith("top") ? triggerRect.top : triggerRect.bottom;

			await expect(Math.abs(badgeCenterX - expectedX)).toBeLessThan(EPSILON);
			await expect(Math.abs(badgeCenterY - expectedY)).toBeLessThan(EPSILON);
		}
	},
};

/**
 * 회귀 가드 — 나머지 props 가 래퍼로 흘러가고 비-DOM prop 이 새지 않는다.
 *
 * 이 컴포넌트가 `data-*` 를 못 받았기 때문에 `DisplayRules` 가 dot 을 집으려고
 * `<div data-testid="online-dot">` 래퍼를 덧대야 했다 — 그 우회가 더 이상 필요 없음을
 * 이 가드가 못박는다.
 *
 * 세 조각으로 잰다 — (a) 도달했는가(측정 수단 검증), (b) 루트 속성 집합이 allowlist 안인가
 * (`count`·`placement`·`color`·`label` 처럼 소문자 prop 은 새면 속성만 생기고 경고가 안 난다),
 * (c) React "알 수 없는 prop" 경고 0(camelCase·불리언 갈래는 반대로 경고만 난다). (a) 가 없으면
 * 나머지 둘은 아무것도 렌더되지 않아도 통과하는 장식이 된다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<BadgeWrapper id="wrapper-rest" data-role="passthrough" count={3} max={9} showZero dot={false}>
			<MailButton />
		</BadgeWrapper>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const wrapper = canvasElement.querySelector("#wrapper-rest") as HTMLElement;

		// (a) 도달했는가.
		await expect(wrapper).not.toBeNull();
		await expect(wrapper.getAttribute("data-role")).toBe("passthrough");

		// 래퍼가 위치 기준이라는 계약 — 배지가 아니라 이 span 이 relative 다.
		await expect(getComputedStyle(wrapper).position).toBe("relative");
		await expect(wrapper.contains(canvas.getByText("3"))).toBe(true);

		// (b) 속성 allowlist — 루트에 붙어도 되는 속성을 통째로 나열한 allowlist. 새면 안 되는 이름을 나열하는
		// denylist 여선 안 된다 — 목록에 없는 이름이 새면 그대로 통과한다(실제로 `placement`
		// 누출이 그 구멍으로 무증상 통과했다). 소문자 문자열·숫자 갈래는 React 가 경고를
		// 아예 안 내므로 이 팔이 유일한 이빨이다.
		const allowed = ["class", "id", "data-role"];
		const unexpected = wrapper.getAttributeNames().filter((attr) => !allowed.includes(attr));
		await expect(unexpected, `BadgeWrapper 루트에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);

		// (c) 경고 0.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `BadgeWrapper 가 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};
