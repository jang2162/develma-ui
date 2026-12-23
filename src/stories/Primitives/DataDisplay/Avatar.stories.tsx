import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { Avatar } from "../../../primitives/avatar/Avatar.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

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

// 1x1 투명 GIF — 네트워크 없이 확실히 로드되는 이미지
const OK_IMAGE = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// 반드시 로드에 실패하는 URL — onError 경로를 태운다
const BROKEN_IMAGE = "data:image/gif;base64,invalid";

const meta: Meta<typeof Avatar> = {
	component: Avatar,

	tags: ["autodocs"],

	parameters: {
		controls: { include: ["name", "src", "size", "shape"] },
	},

	argTypes: {
		name: { control: "text" },
		src: { control: "text" },
		size: { control: "select", options: ["xs", "sm", "md", "lg", "xl"] },
		shape: { control: "select", options: ["circle", "rounded"] },
	},
};

export default meta;

type Story = StoryObj<typeof Avatar>;

export const Playground: Story = {
	args: { name: "한가람", src: OK_IMAGE },

	render: (args) => <Avatar {...args} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByRole("img", { name: "한가람" })).toBeInTheDocument();
	},
};

/** 폴백 사슬 — 이미지 없음 → 이니셜, 이름도 없음 → 아이콘(장식) */
export const Fallbacks: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<Avatar name="한가람" />
			<Avatar />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 이니셜 폴백 — 잘린 이니셜이 그대로 읽히지 않도록 접근명은 전체 이름이다.
		const withName = canvas.getByRole("img", { name: "한가람" });
		await expect(withName).toHaveTextContent("한가");

		// 이름 없음 → 아이콘. 접근성 트리에 img 는 하나뿐이다(아이콘은 장식).
		await expect(canvas.getAllByRole("img")).toHaveLength(1);
	},
};

/**
 * 회귀 가드 — 이미지 로드 실패 시 이니셜로 전환되고 접근명이 유지된다.
 *
 * 깨진 이미지 아이콘이 노출되는 것을 막는 실계약이다.
 */
export const ImageFallback: Story = {
	parameters: { controls: { disable: true } },

	render: () => <Avatar name="한가람" src={BROKEN_IMAGE} />,

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// onError 가 발동해 이니셜로 전환된다.
		await waitFor(async () => {
			await expect(canvas.getByRole("img", { name: "한가람" })).toHaveTextContent("한가");
		});

		// img 엘리먼트는 더 이상 없다.
		await expect(canvasElement.querySelector("img")).toBeNull();
	},
};

/**
 * 회귀 가드 — `src` 를 갈아끼우면 이전 실패 때문에 폴백에 갇히지 않는다.
 *
 * 실패 상태를 리셋하지 않으면 새 이미지가 와도 영영 이니셜만 보인다. 리뷰가
 * 리셋을 지워도 전 테스트가 통과함을 확인해 이월한 자리다.
 *
 * 한계 하나를 밝혀 둔다 — 리셋을 `useEffect` 로 하면 교체 직후 **한 프레임** 폴백이 더
 * 보이는데, 그 프레임은 이 하네스에서 관측할 수 없다(React 19 의 passive effect 는
 * `act()` 안에서 반환 전에 flush 되고, 중간 커밋은 이미 떠 있는 폴백을 그대로 다시 그리므로
 * DOM 변화조차 없다). 그래서 그 문제는 렌더 시점 파생이라는 **구조**로 막았고
 * (`failedSrc !== src`), 이 가드는 그보다 약한 계약 "폴백에 갇히지 않는다"를 잠근다.
 */
export const SrcSwap: Story = {
	parameters: { controls: { disable: true } },

	render: function SrcSwapRender() {
		const [src, setSrc] = useState(BROKEN_IMAGE);
		return (
			<div className="flex items-center gap-2">
				<button type="button" onClick={() => setSrc(OK_IMAGE)}>
					교체
				</button>
				<Avatar name="한가람" src={src} />
			</div>
		);
	},

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 먼저 실패해서 이니셜 폴백으로 내려간다 — 여기가 이 가드의 출발 조건이다.
		await waitFor(async () => {
			await expect(canvasElement.querySelector("img")).toBeNull();
		});
		await expect(canvas.getByRole("img", { name: "한가람" })).toHaveTextContent("한가");

		await userEvent.click(canvas.getByRole("button", { name: "교체" }));

		// 새 src 는 정상 이미지다 — 이전 실패를 끌고 가면 여기서 영영 img 가 안 생긴다.
		await waitFor(async () => {
			const img = canvasElement.querySelector("img");
			await expect(img).not.toBeNull();
			await expect(img?.getAttribute("src")).toBe(OK_IMAGE);
		});

		// 이미지 경로에서는 래퍼가 role/aria-label 을 얹지 않는다(img alt 가 접근명이다).
		await expect(canvas.getByRole("img", { name: "한가람" }).tagName).toBe("IMG");
	},
};

/**
 * 회귀 가드 — 공백 전용 이름은 이름이 없는 것과 같다.
 *
 * `name=" "` 일 때 `getInitials` 는 trim 값을 보고 undefined 를 돌려 아이콘 폴백으로 가는데,
 * 래퍼의 `role`/`aria-label` 이 **raw** `name` 의 truthiness 를 보면 `aria-label=" "` 인
 * `role="img"` 노드가 남는다 — 접근명이 공백뿐인 이미지(axe `role-img-alt`)다.
 * 두 소비처가 **같은 trim 값**을 보는지 확인한다.
 */
export const BlankName: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<span data-testid="blank">
				<Avatar name=" " />
			</span>
			<span data-testid="blank-with-src">
				<Avatar name="   " src={OK_IMAGE} />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 이니셜 폴백 경로 — role/aria-label 을 아예 달지 않아 순수 장식이다.
		const blank = canvasElement.querySelector('[data-testid="blank"] > span') as HTMLElement;
		await expect(blank).not.toBeNull();
		await expect(blank.hasAttribute("role")).toBe(false);
		await expect(blank.hasAttribute("aria-label")).toBe(false);

		// 이미지 경로 — alt 는 빈 문자열(장식 이미지)이다. 공백 한 칸이 아니다.
		const img = canvasElement.querySelector('[data-testid="blank-with-src"] img') as HTMLImageElement;
		await expect(img).not.toBeNull();
		await expect(img.getAttribute("alt")).toBe("");

		// 접근성 트리에 img role 노드가 하나도 없다 — 공백 이름은 이름이 아니다.
		await expect(canvas.queryAllByRole("img")).toHaveLength(0);
	},
};

/**
 * 회귀 가드 — **이름이 없으면 호출자의 `role`/`aria-label` 을 존중한다.**
 *
 * 접근명이 `name` 에서 파생되는 것이 이 컴포넌트의 계약이지만, 그건 **줄 이름이 있을 때**
 * 얘기다. 이름이 없으면 우리에겐 할 말이 없으므로 호출자 값을 지울 근거가 없다.
 * 지워지던 원인은 계약이 아니라 사고였다 — `wrapperA11y` 가 값이 `undefined` 인 키를
 * 항상 갖고 `{...rest}` **뒤에** 스프레드되어 호출자 값을 `undefined` 로 덮었다.
 * 이미지 갈래만 `{}` 라서 살아남아 세 갈래가 서로 어긋나 있었다.
 *
 * 세 갈래를 한 스토리에서 나란히 잰다 — 어긋남이 다시 생기면 여기서 드러난다.
 */
export const CallerA11yProps: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex gap-2">
			<span data-testid="noname">
				<Avatar role="img" aria-label="호출자 라벨" />
			</span>
			<span data-testid="named">
				<Avatar name="한가람" role="presentation" aria-label="호출자 라벨" />
			</span>
			<span data-testid="withimg">
				<Avatar src={OK_IMAGE} role="img" aria-label="호출자 라벨" />
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const root = (id: string) => canvasElement.querySelector(`[data-testid="${id}"] > span`) as HTMLElement;

		// 이름 없음 → 우리는 할 말이 없다. 호출자가 그대로 살아남는다.
		await expect(root("noname").getAttribute("role")).toBe("img");
		await expect(root("noname").getAttribute("aria-label")).toBe("호출자 라벨");

		// 이름 있음 → 우리가 이긴다(기존 계약). 호출자의 role="presentation" 은 무시된다.
		await expect(root("named").getAttribute("role")).toBe("img");
		await expect(root("named").getAttribute("aria-label")).toBe("한가람");

		// 이미지 → 래퍼에 우리 값을 얹지 않으므로(<img alt> 가 접근명을 준다) 호출자가 살아남는다.
		await expect(root("withimg").getAttribute("role")).toBe("img");
		await expect(root("withimg").getAttribute("aria-label")).toBe("호출자 라벨");
	},
};

/**
 * 회귀 가드 — 5단계 size 가 실제 지름을 바꾼다.
 *
 * `xs < xl` 같은 상대 비교는 램프 전체가 함께 밀려도(예: `size-6`→`size-8`) 통과한다 —
 * 실제로 리뷰가 그 변이로 무증상 통과를 확인했다. 각 단계의 **절대 픽셀**을
 * 직접 잰다(avatar.styles.ts: size-6/8/10/12/16 → 24/32/40/48/64px).
 */
export const Sizes: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<Avatar name="가" size="xs" />
			<Avatar name="나" size="sm" />
			<Avatar name="다" size="md" />
			<Avatar name="라" size="lg" />
			<Avatar name="마" size="xl" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const cases = [
			{ name: "가", px: 24 },
			{ name: "나", px: 32 },
			{ name: "다", px: 40 },
			{ name: "라", px: 48 },
			{ name: "마", px: 64 },
		];

		for (const { name, px } of cases) {
			const rect = canvas.getByRole("img", { name }).getBoundingClientRect();
			await expect(rect.width, `${name} 아바타의 가로 지름이 ${px}px 가 아닙니다.`).toBe(px);
			await expect(rect.height, `${name} 아바타의 세로 지름이 ${px}px 가 아닙니다.`).toBe(px);
		}
	},
};

/**
 * 회귀 가드 — 나머지 props 가 루트로 흘러가고, 그 과정에서 비-DOM prop 이 새지 않는다.
 *
 * 세 조각이 다 필요하다.
 * - (a) 넘긴 속성이 실제로 DOM 에 **도달했는지** — 없으면 나머지는 아무것도 렌더되지 않아도
 *   통과하는 장식이 된다.
 * - (b) 루트 속성 집합이 allowlist 안에 있는지 — `size`·`shape`·`src`·`name` 은 전부 소문자라
 *   새면 **속성이 생기고 경고는 안 난다**. 이 갈래는 (c) 로 잡을 수 없다.
 * - (c) `console.error` 에 React 의 "알 수 없는 prop" 경고가 없는지 — camelCase·불리언·핸들러
 *   갈래는 반대로 **속성이 안 생기고 경고만** 남는다. 이 갈래는 (b) 로 잡을 수 없다.
 */
export const RestPassthrough: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<Avatar name="한가람" id="avatar-rest" data-role="passthrough" aria-describedby="avatar-desc" size="lg" />
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const el = canvas.getByRole("img", { name: "한가람" });

		// (a) 도달했는가 — 측정 수단 자체의 검증.
		await expect(el.id).toBe("avatar-rest");
		await expect(el.getAttribute("data-role")).toBe("passthrough");
		await expect(el.getAttribute("aria-describedby")).toBe("avatar-desc");

		// 우리 계약이 rest 를 이긴다 — role/aria-label 은 name 에서 파생된다.
		await expect(el.getAttribute("role")).toBe("img");

		// size 가 rest 로 새지 않고 cva 로 소비된다 — 새면 램프가 기본값(md=40px)으로 떨어져
		// 이 줄에서 걸린다. 속성 검사로는 이걸 못 잡는다(아래 참조).
		await expect(el.getBoundingClientRect().width).toBe(48);

		// (b) 속성 allowlist — 루트에 붙어도 되는 속성을 통째로 나열한 allowlist. 이 컴포넌트에서는 이 팔이 실제
		// 이빨이다 — `src`·`name`·`shape`·`color` 처럼 전부 소문자라 새면 속성만 생기고
		// (b) 의 경고는 안 난다. denylist 로 이름을 나열하면 목록에 없는 prop 이 추가될 때
		// 조용히 통과하므로 allowlist 여야 한다.
		const allowed = ["class", "id", "role", "aria-label", "aria-describedby", "data-role"];
		const unexpected = el.getAttributeNames().filter((attr) => !allowed.includes(attr));
		await expect(unexpected, `Avatar 루트에 예상 밖 속성이 붙었습니다: ${unexpected.join(", ")}`).toEqual([]);

		// (c) 경고 0 — camelCase·불리언·핸들러 갈래에서는 이것이 유일한 증상이다.
		const leaks = domPropWarnings(consoleErrors);
		await expect(leaks, `Avatar 가 비-DOM prop 을 DOM 으로 흘렸습니다:\n${leaks.join("\n")}`).toEqual([]);
	},
};
