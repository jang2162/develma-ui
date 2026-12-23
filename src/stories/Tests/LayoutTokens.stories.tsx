import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { GAP_CLASS, PADDING_CLASS, PADDING_X_CLASS, SPACING_KEYS } from "../../primitives/layout/layout.styles.ts";

/**
 * 회귀 가드 — 레이아웃 토큰과 공용 간격 램프.
 *
 * 두 가지를 잰다.
 *
 * 1. **`--container-content-*` 가 실제 유틸리티를 만든다** — `theme-names.css` **파일 끝**의 두 번째
 *    `@theme` 블록에 있어서, 블록이 병합되지 않으면 `max-w-content-*` 는 규칙을 한 줄도 만들지
 *    않고 `Container` 의 `size` 가 통째로 죽는다(계산값은 `none`).
 * 2. **간격 램프 세 표가 어긋나지 않는다** — Tailwind v4 는 소스에서 **클래스 문자열 리터럴**을
 *    스캔하므로 `` `p-${n}` `` 같은 조립은 유틸리티가 생성되지 않는다. 그래서 같은 6단계 램프가
 *    `gap-*`·`p-*`·`px-*` **세 개의 리터럴 표**로 나뉘어 있고, 셋은 따로 드리프트할 수 있다.
 */
const meta: Meta = {
	parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

/**
 * `--container-content-*` 의 기대 px. `theme-names.css` 의 rem 값과 **독립적으로** 적는다 —
 * 토큰을 참조해 만들면 토큰이 바뀔 때 기대값도 따라 바뀌어 아무것도 못 잡는다.
 */
const CONTAINER_PX = { sm: 640, md: 1024, lg: 1280 } as const;

/**
 * 간격 램프의 기대 px. 세 클래스 표 어느 것도 참조하지 않는 **독립 기대값**이다.
 * 값을 바꾸려면 이 표와 세 클래스 표를 함께 고쳐야 한다 — 그게 이 표의 목적이다.
 */
const SPACING_PX = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/**
 * `--container-content-{sm,md,lg}` 가 `max-w-content-*` 유틸리티를 만든다.
 *
 * **참조 스와치가 둘이다.**
 * - `bare` — 클래스 없는 `<div>` 는 `max-width: none` 이다. 우리가 읽는 프로퍼티가 차이를
 *   드러낸다는 것을 먼저 단언한다(안 그러면 "아무것도 못 읽는 상태"에서도 통과한다).
 * - `tw-md` — Tailwind **기본** `max-w-md`(448px). 토큰 이름을 `--container-md` 로 잡으면 이 값을
 *   덮어 `modal.styles.ts`·`empty-state`·`Tooltip` 등 기존 `max-w-*` 소비자가 전부 조용히 바뀐다.
 *   `content-` 중간 세그먼트가 그 충돌을 막고 있다는 것을 이 한 줄이 잠근다.
 */
export const ContainerRamp: Story = {
	render: () => (
		<div>
			<div data-testid="c-sm" className="max-w-content-sm" />
			<div data-testid="c-md" className="max-w-content-md" />
			<div data-testid="c-lg" className="max-w-content-lg" />

			<div data-testid="tw-md" className="max-w-md" />
			<div data-testid="bare" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const maxWidth = (id: string) => getComputedStyle(canvas.getByTestId(id)).maxWidth;

		// ① 측정 수단이 차이를 드러낸다.
		await expect(maxWidth("bare"), "클래스 없는 div 의 max-width 가 none 이 아닙니다.").toBe("none");

		// ② 우리 토큰이 유틸리티를 만든다.
		for (const [key, px] of Object.entries(CONTAINER_PX)) {
			await expect(maxWidth(`c-${key}`), `max-w-content-${key} 가 ${px}px 이 아닙니다.`).toBe(`${px}px`);
		}

		// ③ Tailwind 기본 네임스페이스를 덮지 않았다.
		await expect(maxWidth("tw-md"), "Tailwind 기본 max-w-md 가 덮였습니다.").toBe("448px");
	},
};

/**
 * `GAP_CLASS`·`PADDING_CLASS`·`PADDING_X_CLASS` 세 표가 같은 6단계 px 를 낸다.
 *
 * `px-*` 는 **세로를 건드리지 않는다**는 것도 함께 잰다 — `PADDING_X_CLASS` 를 실수로
 * `PADDING_CLASS` 로 채우면 `Container` 의 `gutter` 가 위아래 여백까지 만들고, 가로만 재는
 * 가드는 그것을 통과시킨다.
 */
export const SpacingRampAgree: Story = {
	render: () => (
		<div>
			{SPACING_KEYS.map((key) => (
				<div key={key}>
					<div data-testid={`gap-${key}`} className={GAP_CLASS[key]} />
					<div data-testid={`pad-${key}`} className={PADDING_CLASS[key]} />
					<div data-testid={`padx-${key}`} className={PADDING_X_CLASS[key]} />
				</div>
			))}
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const style = (id: string) => getComputedStyle(canvas.getByTestId(id));

		for (const key of SPACING_KEYS) {
			const expected = `${SPACING_PX[key]}px`;

			await expect(style(`gap-${key}`).columnGap, `GAP_CLASS.${key} 가 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style(`gap-${key}`).rowGap, `GAP_CLASS.${key} 의 rowGap 이 ${expected} 가 아닙니다.`).toBe(expected);

			await expect(style(`pad-${key}`).paddingTop, `PADDING_CLASS.${key} 가 ${expected} 가 아닙니다.`).toBe(expected);
			await expect(style(`pad-${key}`).paddingLeft, `PADDING_CLASS.${key} 가 ${expected} 가 아닙니다.`).toBe(expected);

			await expect(style(`padx-${key}`).paddingLeft, `PADDING_X_CLASS.${key} 가 ${expected} 가 아닙니다.`).toBe(
				expected,
			);
			await expect(style(`padx-${key}`).paddingTop, `PADDING_X_CLASS.${key} 가 세로 여백을 만듭니다.`).toBe("0px");
		}
	},
};
