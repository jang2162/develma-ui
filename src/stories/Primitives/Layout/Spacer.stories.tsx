import type { Meta, StoryObj } from "@storybook/react-vite";
import type { HTMLAttributes } from "react";
import { expect, within } from "storybook/test";

import { Spacer } from "../../../primitives/layout/Spacer.tsx";
import { captureConsoleErrors, domPropWarnings } from "../../test-utils/consoleErrors.ts";

const meta: Meta<typeof Spacer> = {
	component: Spacer,

	tags: ["autodocs"],

	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj<typeof Spacer>;

/** 밀어내기 가드용 행 폭. 아이템 두 개(각 32px)와 여유가 충분해야 한다. */
const ROW_WIDTH = 200;

/** `NoDomPropLeak` 가 쓰는 console.error 싱크. */
const consoleErrors: string[] = [];

/** 참조 스와치용 미지 prop. 이 파일에서 유일해야 한다 — React 는 이름당 한 번만 경고한다. */
const LEAK_PROBE_NAME = "spacerleakprobe";

const LEAK_PROBE_PROPS = { [LEAK_PROBE_NAME]: true } as unknown as HTMLAttributes<HTMLSpanElement>;

/**
 * 호출자가 `aria-hidden` 을 덮으려는 시도. **타입으로는 막을 수 없다** — TypeScript 는
 * 하이픈이 든 JSX 속성명을 미지-속성 검사에서 제외하므로 `Omit<…, "aria-hidden">` 가 JSX 에서
 * 무효다(`IconButton` 의 `aria-label` 선례). 그래서 런타임으로 못박고 여기서 잰다.
 */
const ARIA_OVERRIDE_PROPS = { "aria-hidden": false } as unknown as HTMLAttributes<HTMLSpanElement>;

/** 고정 크기 아이템. */
const Item = ({ testId }: { testId: string }) => <span data-testid={testId} className="bg-track size-8" />;

/**
 * prop 이 DOM 으로 새지 않는다. **파일의 첫 export 여야 한다**(경고 예산).
 *
 * `Spacer` 는 variant prop 이 없으므로 이 가드가 지키는 것은 **allowlist 자체**다 —
 * `aria-hidden` 외에 아무 속성도 붙지 않아야 하고, 나중에 prop 이 생기면 즉시 걸린다.
 */
export const NoDomPropLeak: Story = {
	tags: ["!autodocs"],

	beforeEach: () => captureConsoleErrors(consoleErrors),

	render: () => (
		<div>
			<span data-testid="probe" {...LEAK_PROBE_PROPS} />

			<Spacer data-testid="spacer" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const probeWarnings = consoleErrors.filter((message) => message.includes(LEAK_PROBE_NAME));
		const otherWarnings = consoleErrors.filter((message) => !message.includes(LEAK_PROBE_NAME));

		// ① 측정 수단이 살아 있다.
		await expect(domPropWarnings(probeWarnings)).toHaveLength(1);
		await expect(canvas.getByTestId("probe").getAttributeNames()).toHaveLength(1);

		// ② 속성 allowlist — class · aria-hidden · data-testid 셋뿐이다.
		const attributeNames = canvas.getByTestId("spacer").getAttributeNames();
		await expect(attributeNames).toHaveLength(3);
		await expect(attributeNames).toContain("class");
		await expect(attributeNames).toContain("aria-hidden");
		await expect(attributeNames).toContain("data-testid");

		// ③ 경고 0.
		await expect(domPropWarnings(otherWarnings)).toEqual([]);
	},
};

export const Playground: Story = {
	render: () => (
		<div className="bg-sunken flex w-80 items-center gap-2 p-2">
			<span className="bg-track rounded px-3 py-2">왼쪽</span>
			<Spacer />
			<span className="bg-track rounded px-3 py-2">오른쪽</span>
		</div>
	),
};

/**
 * **밀어내기가 실제로 일어난다.** 절대 위치로 잰다.
 *
 * 참조 스와치(`Spacer` 없이 같은 형제 둘만 있는 행)가 곧 "우리 코드가 없을 때"의 값이다 —
 * 두 번째 아이템이 첫 번째 바로 옆(32px)에 있다. `Spacer` 가 들어간 행에서는 행 끝
 * (200 - 32 = 168px)으로 밀린다. `grow` 를 지우면 두 값이 같아져 이 가드가 FAIL 한다.
 */
export const PushesSiblings: Story = {
	render: () => (
		<div>
			{/* 참조 스와치 — Spacer 가 없는 같은 행 */}
			<div data-testid="plain-row" className="flex" style={{ width: ROW_WIDTH }}>
				<Item testId="plain-a" />
				<Item testId="plain-b" />
			</div>

			<div data-testid="spaced-row" className="flex" style={{ width: ROW_WIDTH }}>
				<Item testId="spaced-a" />
				<Spacer />
				<Item testId="spaced-b" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const left = (id: string) => canvas.getByTestId(id).getBoundingClientRect().left;

		// ① 측정 수단이 차이를 드러낸다 — Spacer 가 없으면 형제가 붙어 있다.
		await expect(left("plain-b") - left("plain-a"), "참조 행에서 형제가 붙어 있지 않습니다.").toBeCloseTo(32, 1);

		// ② Spacer 가 두 번째 아이템을 행 끝으로 민다.
		await expect(left("spaced-b") - left("spaced-a"), "Spacer 가 형제를 밀어내지 않았습니다.").toBeCloseTo(
			ROW_WIDTH - 32,
			1,
		);
	},
};

/**
 * **접근성 트리에 없다.**
 *
 * 이 가드가 재는 것은 `aria-hidden` 속성의 존재가 아니라(그건 동어반복이다) **role 질의가 그
 * 요소를 실제로 못 보는 것**이다. 세 조각이다.
 *
 * 1. **참조 스와치** — 맨 `<span className="grow">` 는 `generic` 으로 **잡힌다**. 측정 수단이
 *    살아 있다는 것을 먼저 단언하지 않으면, 아무것도 못 읽는 상태에서도 통과한다.
 * 2. 우리 `Spacer` 는 **안 잡힌다.**
 * 3. `{ hidden: true }` 로는 잡힌다 — "요소가 아예 렌더되지 않았다"와 구별된다.
 *
 * **가상요소 콘텐츠 누출은 근거로 쓰지 않았다.** `before:content-['XX']` 를 단 요소가 조상
 * 버튼의 접근명을 오염시키는지 재 봤는데, 이 환경의 접근명 계산(jest-dom → `dom-accessibility-api`,
 * 브라우저 네이티브 accname 이 아니다)은 가상요소 콘텐츠를 **읽지 않는다**(실측: `aria-hidden`
 * 유무와 무관하게 접근명이 같았다). 그 근거로 가드를 만들었다면 장식이 됐을 것이다.
 *
 * ④는 타입이 못 막는 자리를 런타임이 막는지 잰다 — `Omit<…, "aria-hidden">` 는 하이픈 때문에
 * JSX 에서 무효라, `{...rest}` **뒤에** 고정하지 않으면 호출자가 덮을 수 있다.
 */
export const NotInAccessibilityTree: Story = {
	render: () => (
		<div>
			{/* 참조 스와치 — aria-hidden 이 없는 같은 모양의 span */}
			<span data-testid="bare" className="grow" />

			<Spacer data-testid="spacer" />

			<Spacer data-testid="override" {...ARIA_OVERRIDE_PROPS} />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const visible = canvas.queryAllByRole("generic").map((element) => element.getAttribute("data-testid"));
		const withHidden = canvas
			.queryAllByRole("generic", { hidden: true })
			.map((element) => element.getAttribute("data-testid"));

		// ① 측정 수단이 살아 있다 — 맨 span 은 generic 으로 잡힌다.
		await expect(visible, "참조 스와치가 role 질의에 안 잡힙니다 — 이 가드는 무의미합니다.").toContain("bare");

		// ② 우리는 접근성 트리에 없다.
		await expect(visible, "Spacer 가 접근성 트리에 노출됩니다.").not.toContain("spacer");

		// ③ 요소 자체는 존재한다(렌더 실패와 구별).
		await expect(withHidden, "Spacer 가 아예 렌더되지 않았습니다.").toContain("spacer");

		// ④ 호출자가 aria-hidden 을 덮어도 고정된다 — 타입은 하이픈 속성을 막지 못한다.
		await expect(canvas.getByTestId("override").getAttribute("aria-hidden")).toBe("true");
		await expect(visible, "호출자가 aria-hidden 을 덮었습니다.").not.toContain("override");
	},
};

/**
 * `className` 계약 — 호출자가 우리를 이긴다.
 *
 * `grow` 를 끄는 것(`grow-0`)이 실제로 밀어내기를 없애는지 **기하로** 잰다. 클래스만 보면
 * `twMerge` 가 병합했는지만 알 뿐 결과를 모른다.
 */
export const ClassNameOverride: Story = {
	render: () => (
		<div>
			<div className="flex" style={{ width: ROW_WIDTH }}>
				<Item testId="off-a" />
				<Spacer className="grow-0" />
				<Item testId="off-b" />
			</div>

			<div className="flex" style={{ width: ROW_WIDTH }}>
				<Item testId="on-a" />
				<Spacer data-testid="additive" className="outline-2" />
				<Item testId="on-b" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const left = (id: string) => canvas.getByTestId(id).getBoundingClientRect().left;

		// ① 충돌 — 호출자의 grow-0 이 이겨서 밀어내기가 사라진다.
		await expect(left("off-b") - left("off-a"), "호출자의 grow-0 이 이기지 못했습니다.").toBeCloseTo(32, 1);

		// ② 비충돌 — 호출자 클래스가 얹혀도 우리 grow 는 살아남는다.
		await expect(getComputedStyle(canvas.getByTestId("additive")).outlineWidth).toBe("2px");
		await expect(left("on-b") - left("on-a"), "비충돌 클래스가 grow 를 죽였습니다.").toBeCloseTo(ROW_WIDTH - 32, 1);
	},
};
