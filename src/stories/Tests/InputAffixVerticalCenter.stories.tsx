import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { NumberInput } from "../../primitives/input/NumberInput.tsx";
import { PasswordInput } from "../../primitives/input/PasswordInput.tsx";
import { SearchInput } from "../../primitives/input/SearchInput.tsx";
import { Textarea } from "../../primitives/input/Textarea.tsx";
import { TextInput } from "../../primitives/input/TextInput.tsx";

/**
 * 회귀 가드 — **`InputBox` 의 affix 는 상자 안에서 세로 중앙이다.**
 *
 * ## 무엇이 깨져 있었나
 *
 * 두 affix 래퍼(prefix·suffix)가 `-mt-px` 를 들고 있었다. `items-center` 는 **마진 박스**를
 * 중앙에 두므로 그 1px 이 통째로 위쪽 여백에서 빠져 내용이 **0.5px 위로** 밀렸다. 최초 구현
 *부터 근거 없이 있던 것이고, 사용자가 `NumberInput` 의 `+`/`-` 스텝퍼로 신고했다.
 *
 * 고치기 전 실측(콘텐츠 박스 기준 위 여백 − 아래 여백):
 *
 * | 잰 것 | 어긋남 |
 * | ---- | ---- |
 * | `NumberInput` sm·md·lg·xl | 전부 **1px**(위가 좁다) |
 * | `NumberInput` `inputFieldStyle` 5종 | 전부 **1px** |
 * | `TextInput` 4 사이즈 · prefix·suffix 둘 다 | 전부 **1px** |
 * | `PasswordInput` 토글 · `SearchInput` 검색·지우기 | 전부 **1px** |
 * | `Textarea`(`items-start`) | 콘텐츠 박스 위 경계보다 **-1px** |
 *
 * 고친 뒤 전부 **0**.
 *
 * ## 왜 스텝퍼가 아니라 여기인가 (용의자 둘을 재서 배제했다)
 *
 * - **`NumberInput` 의 `-my-px`** — 위아래 대칭이라 중심을 옮기지 않는다. 실측에서 스택의
 *   어긋남이 affix 래퍼의 어긋남과 **같은 1px** 이었다(스택이 보태는 몫이 0). 그리고 그것은
 *   sm 높이를 32px 로 맞추는 load-bearing 이다 — `ControlGroup` 의 `MixedHeights` 가 잠근다.
 * - **Material Symbols 글리프** — `add`·`remove` 둘 다 잉크 중심이 **베이스라인 위 정확히
 *   0.5em**(캔버스 래스터화 실측: `add` 잉크 0.795em↔0.205em, `remove` 0.535em↔0.465em).
 *   `Icon` 은 모든 사이즈에서 상자 높이 == `font-size` 이고 `leading-none` 이라, 폰트 메트릭
 *   (ascent 1.1em · descent 0.1em)이 베이스라인을 상자 **바닥**에 놓는다 → 1em 디자인 상자가
 *   `<i>` 상자와 정확히 겹치고 잉크 중심 == 상자 중심이다. 글리프는 결백하다.
 *
 * ## 왜 잉크가 아니라 상자를 재는가
 *
 * `+` 글리프의 위쪽 잉크 여백과 `−` 글리프의 아래쪽 잉크 여백을 **직접 비교하면 안 된다** —
 * 두 글리프의 잉크 높이가 애초에 다르다(`add` 0.59em vs `remove` 0.07em). 실측에서 그 차이는
 * md 기준 5.16px 인데, 그것은 어긋남이 아니라 마이너스가 얇은 막대라는 사실일 뿐이고 고친
 * 뒤에도 그대로 남는다(4.28 vs 8.44). 중심의 정본은 **글리프 상자**다 — 잉크가 그 안에서
 * 중앙이라는 것을 위에서 따로 확인했으므로, 상자 중심이 맞으면 시각 중심도 맞는다.
 *
 * ## 기준면은 **둘**이다 — 콘텐츠 박스와 테두리 박스
 *
 * 콘텐츠 박스는 flex `items-center` 가 실제로 중앙에 두는 면이고, 테두리 박스는 **눈이 보는**
 * 면이다. 둘이 겹치는 한 어느 쪽으로 재도 같지만, **콘텐츠 박스 자체가 테두리 박스에 대해
 * 비대칭이 되면 갈린다** — 그러면 정렬 코드는 완벽하게 동작하는데 화면은 어긋난다.
 *
 * 그 자리가 실재한다. `underline` 계열은 위 테두리가 없는 대신 `pt-px`(포커스에서 `pt-[2px]`)를
 * 들어 아래 테두리와 균형을 맞춘다. **한 축만 재면 그 보정이 사라져도 못 본다** — 실측:
 * `underline` 의 `pt-px` 를 지우면 콘텐츠 박스 기준 어긋남은 **0 그대로**인데 테두리 박스
 * 기준으로는 **-1px**(affix 가 겉보기 중심보다 0.5px 위)이다. 처음 판은 콘텐츠 축 하나만 재서
 * 이 회귀를 통과시켰고(저장소 전체 864 테스트도 함께 통과했다), 리뷰가 그것을 잡았다.
 *
 * ## 쉼과 포커스를 **둘 다** 잰다
 *
 * `underline`·`fill-underline` 은 포커스에서 `pt-px`+`border-b-1` 이 `pt-[2px]`+`border-b-2` 로
 * 갈린다 — 대칭을 다시 맞추는 **두 번째 보정**이고, 쉼 상태만 재면 그쪽이 열려 있다.
 *
 * 잡지 **못하는** 것:
 *
 * - 가로 여백. 그건 `Tests/InputAffixGutter` 가 갖는다.
 * - `Textarea`(`align="start"`). 거기서는 중앙정렬 자체가 없어 "중심"이 정의되지 않는다 —
 *   아래 `StartAlignedAffix` 에서 콘텐츠 박스 **위 경계와의 일치**로 따로 잰다.
 * - affix 안쪽 요소의 자체 정렬. 이 가드는 affix 래퍼 상자와, 스텝퍼의 경우 글리프 상자만 본다.
 * - **필드 높이.** 이 가드는 중심만 본다. `NumberInput size="sm"` + `underline`/`fill-underline`
 *   의 **포커스** 높이가 33 → 34px 로 뛰는 것(원래도 32 → 33 으로 뛰던 자리인데 affix 수정이
 *   그 점프를 1px → 2px 로 키웠다)은 여기서 안 잡히고, `Primitives/Forms/ControlGroup` 의
 *   `MixedHeights` 도 **쉼 상태만** 본다. 알려진 사각지대다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

const SIZES = ["sm", "md"] as const;
const STYLES = ["default", "plain"] as const;

/** 서브픽셀 반올림 여유. 이보다 큰 어긋남은 의도된 것이 아니다. */
const TOLERANCE = 0.5;

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** flex 정렬의 기준면 — 테두리·패딩 안쪽. */
const contentEdges = (box: HTMLElement) => {
	const cs = getComputedStyle(box);
	const b = box.getBoundingClientRect();
	return {
		top: b.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop),
		bottom: b.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom),
	};
};

/** 눈이 보는 기준면 — 테두리 박스 바깥선. 콘텐츠 박스가 이것과 비대칭이 되는 회귀를 잡는다. */
const borderEdges = (box: HTMLElement) => {
	const b = box.getBoundingClientRect();
	return { top: b.top, bottom: b.bottom };
};

const boxOf = (canvasElement: HTMLElement, key: string) => {
	const host = canvasElement.querySelector(`[data-vc="${key}"]`);
	return host?.querySelector(".input-field-wrapper") as HTMLElement | undefined;
};

/**
 * 한 필드의 두 축을 잰다 — affix 래퍼 중심(기준면 2개) + 스텝퍼가 있으면 글리프 쌍.
 *
 * 두 축 모두 **"위 여백 − 아래 여백"** 형태다. 단측 편차(`중심 − 중심`)로 재면 같은 어긋남이
 * 절반 크기로 나와 허용오차에 걸쳐 통과한다 — 실제로 그랬다(스텝퍼 스택을 `-mt-px` 로 바꾼
 * 변이에서 단측 0.5px 이 `TOLERANCE = 0.5` 에 딱 걸쳐 새 나갔다). 두 축의 눈금을 맞춰 둔다.
 */
const measureField = async (box: HTMLElement, key: string, state: string, hasStepper: boolean) => {
	const planes = [
		["콘텐츠", contentEdges(box)],
		["테두리", borderEdges(box)],
	] as const;

	for (const affix of [...box.querySelectorAll("[data-input-field-affix]")] as HTMLElement[]) {
		const b = affix.getBoundingClientRect();

		for (const [plane, edge] of planes) {
			const above = b.top - edge.top;
			const below = edge.bottom - b.bottom;

			await expect(
				Math.abs(round3(above - below)),
				`${key}/${state}/${plane}박스: affix 가 세로 중앙이 아닙니다 — 위 ${round3(above)}px / 아래 ${round3(below)}px`,
			).toBeLessThanOrEqual(TOLERANCE);
		}
	}

	if (!hasStepper) return;

	// 스텝퍼 — affix 래퍼가 중앙이어도 그 안에서 스택이 한쪽으로 밀릴 수 있으므로 따로 잰다.
	const glyphs = ([...box.querySelectorAll("button :is(i, [data-icon])")] as HTMLElement[]).map((g) =>
		g.getBoundingClientRect(),
	);

	await expect(glyphs.length, `${key}: 스텝퍼 글리프가 2개가 아닙니다.`).toBe(2);

	// DOM 순서(증가 → 감소)에 기대지 않고 좌표로 위/아래를 고른다.
	const [first, second] = glyphs as [DOMRect, DOMRect];
	const upper = first.top <= second.top ? first : second;
	const lower = first.top <= second.top ? second : first;

	for (const [plane, edge] of planes) {
		const above = upper.top - edge.top;
		const below = edge.bottom - lower.bottom;

		await expect(
			Math.abs(round3(above - below)),
			`${key}/${state}/${plane}박스: 스텝퍼 글리프 쌍이 세로 중앙이 아닙니다 — 위 ${round3(above)}px / 아래 ${round3(below)}px`,
		).toBeLessThanOrEqual(TOLERANCE);
	}
};

export const AffixCentered: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-[300px] flex-col gap-3">
			{SIZES.map((size) => (
				<div key={`num-${size}`} data-vc={`num-${size}`}>
					<NumberInput aria-label={`수량 ${size}`} size={size} defaultValue={3} />
				</div>
			))}

			{STYLES.map((s) => (
				<div key={`style-${s}`} data-vc={`style-${s}`}>
					<NumberInput aria-label={`스타일 ${s}`} inputFieldStyle={s} defaultValue={3} />
				</div>
			))}

			{SIZES.map((size) => (
				<div key={`text-${size}`} data-vc={`text-${size}`}>
					<TextInput
						aria-label={`텍스트 ${size}`}
						size={size}
						defaultValue="3"
						prefix={<span className="text-muted">₩</span>}
						suffix={<span className="text-muted">kg</span>}
					/>
				</div>
			))}

			<div data-vc="password">
				<PasswordInput aria-label="비밀번호" defaultValue="pw" />
			</div>

			<div data-vc="search">
				<SearchInput aria-label="검색" defaultValue="q" />
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const stepperKeys = [...SIZES.map((s) => `num-${s}`), ...STYLES.map((s) => `style-${s}`)];
		const keys = [...stepperKeys, ...SIZES.map((s) => `text-${s}`), "password", "search"];

		// ── 접지 ① — 잴 상자를 전부 찾았고, affix 가 실제로 붙어 있다 ──
		let affixCount = 0;

		for (const key of keys) {
			const box = boxOf(canvasElement, key);
			await expect(box, `${key}: 입력 상자를 찾지 못했습니다.`).toBeDefined();

			const affixes = (box as HTMLElement).querySelectorAll("[data-input-field-affix]");
			await expect(affixes.length, `${key}: affix 가 하나도 없습니다.`).toBeGreaterThan(0);
			affixCount += affixes.length;
		}

		// prefix·suffix 양쪽이 표본에 들어 있다(한쪽만 재고 통과하는 일이 없게)
		await expect(affixCount, "affix 표본이 예상보다 적습니다.").toBeGreaterThanOrEqual(10);

		// ── 접지 ② — 상자 높이가 0 이 아니다(0 이면 아래 비교가 무의미하다) ──
		const mdBox = boxOf(canvasElement, "num-md") as HTMLElement;
		await expect(mdBox.getBoundingClientRect().height, "상자 높이가 0 입니다.").toBeGreaterThan(0);

		// ── 본 검사 ① — 쉼 상태 ──
		for (const key of keys) {
			await measureField(boxOf(canvasElement, key) as HTMLElement, key, "쉼", stepperKeys.includes(key));
		}

		// ── 본 검사 ② — 포커스 상태 ──
		for (const key of keys) {
			const box = boxOf(canvasElement, key) as HTMLElement;
			const input = box.querySelector("input") as HTMLInputElement;

			await expect(input, `${key}: 포커스할 입력을 찾지 못했습니다.`).not.toBeNull();
			input.focus();
			await expect(document.activeElement, `${key}: 포커스가 안 들어갔습니다.`).toBe(input);

			await measureField(box, key, "포커스", stepperKeys.includes(key));

			input.blur();
		}
	},
};

/** 여러 줄 입력(`Textarea`)에서는 앞뒤에 붙는 것이 **첫 줄**과 나란하다. */
export const StartAlignedAffix: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex w-[300px] flex-col gap-3">
			<div data-vc="textarea">
				<Textarea
					aria-label="여러 줄"
					rows={4}
					defaultValue={"첫 줄\n둘째 줄\n셋째 줄"}
					prefix={<span className="text-muted">₩</span>}
					suffix={<span className="text-muted">kg</span>}
				/>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const box = boxOf(canvasElement, "textarea") as HTMLElement;

		await expect(box, "Textarea 상자를 찾지 못했습니다.").toBeDefined();

		const edge = contentEdges(box);
		const affixes = [...box.querySelectorAll("[data-input-field-affix]")] as HTMLElement[];

		// ── 접지 — prefix·suffix 둘 다 붙어 있다 ──
		await expect(affixes.length, "Textarea affix 가 2개가 아닙니다.").toBe(2);

		// ── 접지 — 여러 줄이라 상자가 실제로 높다(중앙정렬과 구분되는 표본이다) ──
		await expect(edge.bottom - edge.top, "Textarea 가 한 줄 높이입니다.").toBeGreaterThan(60);

		// ── 본 검사 — 글의 첫 줄과 위 끝이 같다 ──
		const textarea = box.querySelector("textarea")!;
		const firstLine = textarea.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(textarea).paddingTop);
		for (const affix of affixes) {
			const { top } = affix.querySelector("span")!.getBoundingClientRect();
			await expect(Math.abs(round3(top - firstLine)), "앞뒤에 붙은 것이 첫 줄과 어긋납니다").toBeLessThanOrEqual(
				TOLERANCE,
			);
		}
	},
};
