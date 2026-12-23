import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, isInaccessible, within } from "storybook/test";

import { SystemIcon } from "../../../icons/SystemIcon.tsx";
import { Icon, type IconProps } from "../../../primitives/Icon.tsx";
import { UIProvider } from "../../../UIProvider.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const HomeSvg = () => (
	<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} data-testid="svg">
		<path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
	</svg>
);

const meta: Meta<typeof Icon> = {
	component: Icon,
	tags: ["autodocs"],
	parameters: { controls: { include: ["size"] } },
	argTypes: {
		size: { control: "select", options: ["xs", "sm", "md", "lg", "xl", "control", "control-sm"] },
	},
};

export default meta;

type Story = StoryObj<typeof Icon>;

/** 앱이 가진 SVG 를 그대로 넣는다. 크기와 낭독 규칙만 `Icon` 이 맡는다. */
export const Default: Story = {
	args: { children: <HomeSvg /> },
};

/** `control` 둘은 크기 3단계를 따르고 나머지는 고정 px 다. SVG 가 그 크기를 채운다. */
export const Sizes: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			{(["control-sm", "control", "xs", "sm", "md", "lg", "xl"] as const).map((size) => (
				<Icon key={size} size={size}>
					<HomeSvg />
				</Icon>
			))}
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const heights = readDensities(canvasElement, (row) =>
			row.getAllByTestId("svg").map((svg: HTMLElement) => svg.getBoundingClientRect().height),
		);
		await expect(heights).toEqual([
			[14, 16, 16, 20, 24, 32, 40],
			[14, 16, 16, 20, 24, 32, 40],
			[18, 20, 16, 20, 24, 32, 40],
		]);
	},
};

/** `UIProvider` 의 `icons` 로 내장 아이콘을 바꾼다. 준 이름만 바뀐다. */
export const ReplaceBuiltIn: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<UIProvider icons={{ close: <HomeSvg /> }}>
			<SystemIcon name="close" />
			<SystemIcon name="check" />
		</UIProvider>
	),
	play: async ({ canvasElement }) => {
		const close = canvasElement.querySelector('[data-icon="close"]')!;
		await expect(within(close as HTMLElement).getByTestId("svg")).toBeInTheDocument();
		await expect(canvasElement.querySelector('[data-icon="check"] svg')).not.toHaveAttribute("data-testid");
	},
};

// 1x1 투명 GIF — 네트워크 요청 없이 type="image" 분기를 렌더하기 위한 인라인 소스
const TRANSPARENT_GIF = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

// 시각적으로는 숨기되 접근성 트리에는 남겨 aria-labelledby 참조 대상으로 쓴다
const visuallyHiddenStyle = {
	position: "absolute",
	width: 1,
	height: 1,
	overflow: "hidden",
	clip: "rect(0, 0, 0, 0)",
	whiteSpace: "nowrap",
} as const;

export const AccessibleName: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<StoryIcon name="home" data-testid="decorative-symbol" />
			<StoryIcon name="search" aria-label="검색" data-testid="labelled-symbol" />
			<Icon type="image" src={TRANSPARENT_GIF} data-testid="decorative-image" />
			<Icon type="image" src={TRANSPARENT_GIF} aria-label="로고" data-testid="labelled-image" />

			{/* aria-hidden={false} 탈출구 — 라벨 없는(장식) 아이콘도 호출자가 강제로 노출시킬 수 있다 */}
			<StoryIcon name="info" aria-hidden={false} data-testid="forced-visible-symbol" />

			{/* 명시 role 탈출구 — 라벨이 있어 계산되는 role="img" 기본값을 호출자가 덮어쓸 수 있다.
			    role="graphics-symbol" 은 role="button" 과 달리 인터랙티브를 흉내 내지 않으면서
			    img 와 구별되는 값이라 오버라이드 검증용으로 안전하다(role="button" 은 onClick/tabIndex 를
			    DOM 으로 넘기지 않는 Icon 에 쓰면 포커스 불가·키보드 조작 불가한 가짜 버튼이 되어 안티패턴이다) */}
			<StoryIcon name="warning" aria-label="경고" role="graphics-symbol" data-testid="role-override-symbol" />

			{/* aria-label="" 빈 문자열 — 접근명을 만들지 못하므로 "주어지지 않은 것"으로 취급되어 장식 처리된다 */}
			<StoryIcon name="star" aria-label="" data-testid="empty-label-symbol" />

			{/* aria-labelledby 경로 — aria-label 없이도 aria-labelledby 만으로 "의미 있는 아이콘"으로 판정된다 */}
			<span id="icon-labelledby-ref" style={visuallyHiddenStyle}>
				알림
			</span>
			<StoryIcon name="bell" aria-labelledby="icon-labelledby-ref" data-testid="labelledby-symbol" />

			{/* title 경로 — aria-label/aria-labelledby 없이 title 만으로도 accname 폴백 소스이므로 "의미 있는 아이콘"으로 판정된다 */}
			<StoryIcon name="info" title="도움말" data-testid="title-labelled-symbol" />

			{/* title="" 빈 문자열 — aria-label="" 과 동일하게 "주어지지 않은 것"으로 취급되어 장식 처리된다 */}
			<StoryIcon name="star" title="" data-testid="empty-title-symbol" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 장식 아이콘(라벨 없음) — 접근성 트리에서 사라져 부모 접근명을 오염시키지 않는다
		const decorativeSymbol = canvas.getByTestId("decorative-symbol");
		await expect(decorativeSymbol).toHaveAttribute("aria-hidden", "true");
		await expect(canvas.getByTestId("decorative-image")).toHaveAttribute("aria-hidden", "true");
		// queryByRole("img", { name: "home" }) 은 수정 전에도 <span> 에 role 이 없어 무조건 null 이었으므로
		// 아무것도 잡지 못하는 비판별적 단언이었다 — isInaccessible 로 실제 접근성 트리 이탈을 검증한다.
		await expect(isInaccessible(decorativeSymbol)).toBe(true);

		// aria-label 을 준 아이콘 — role="img" 로 노출되고 그 이름으로 조회된다
		const labelledSymbol = canvas.getByTestId("labelled-symbol");
		await expect(labelledSymbol).not.toHaveAttribute("aria-hidden");
		await expect(canvas.getByRole("img", { name: "검색" })).toBe(labelledSymbol);
		await expect(canvas.getByRole("img", { name: "로고" })).toBe(canvas.getByTestId("labelled-image"));

		// 1) aria-hidden={false} 오버라이드 — 라벨이 없어 기본값은 장식(hidden)이지만,
		//    호출자가 명시한 false 가 이겨 접근성 트리에 실제로 남는다(isInaccessible === false)
		const forcedVisible = canvas.getByTestId("forced-visible-symbol");
		await expect(forcedVisible).toHaveAttribute("aria-hidden", "false");
		await expect(isInaccessible(forcedVisible)).toBe(false);

		// 2) 명시 role 오버라이드 — 라벨이 있어 role="img" 가 계산되지만 호출자가 준 role="graphics-symbol" 이 이긴다.
		//    role="img" 로는 더 이상 조회되지 않고, role="graphics-symbol" 으로만 그 이름으로 조회된다
		const roleOverride = canvas.getByTestId("role-override-symbol");
		await expect(roleOverride).toHaveAttribute("role", "graphics-symbol");
		await expect(canvas.getByRole("graphics-symbol", { name: "경고" })).toBe(roleOverride);
		await expect(canvas.queryByRole("img", { name: "경고" })).toBeNull();

		// 3) aria-label="" 빈 문자열 — 접근명을 만들지 못하므로 "주어지지 않은 것"으로 취급되어
		//    장식 아이콘과 동일하게 aria-hidden="true" 가 붙고 role 도 계산되지 않는다
		const emptyLabel = canvas.getByTestId("empty-label-symbol");
		await expect(emptyLabel).toHaveAttribute("aria-hidden", "true");
		await expect(emptyLabel).not.toHaveAttribute("role");
		await expect(isInaccessible(emptyLabel)).toBe(true);

		// 4) aria-labelledby 경로 — aria-label 없이 aria-labelledby 만으로도 "의미 있는 아이콘"으로
		//    판정되어 role="img" 가 계산되고 aria-hidden 이 붙지 않으며, 참조 대상 텍스트가 접근명이 된다
		const labelledbySymbol = canvas.getByTestId("labelledby-symbol");
		await expect(labelledbySymbol).toHaveAttribute("role", "img");
		await expect(labelledbySymbol).not.toHaveAttribute("aria-hidden");
		await expect(canvas.getByRole("img", { name: "알림" })).toBe(labelledbySymbol);

		// 5) title 경로 — aria-label/aria-labelledby 가 없어도 title 만으로 "의미 있는 아이콘"으로 판정되어
		//    role="img" 가 계산되고 aria-hidden 이 붙지 않으며, title 값이 접근명으로 조회된다
		const titleLabelledSymbol = canvas.getByTestId("title-labelled-symbol");
		await expect(titleLabelledSymbol).toHaveAttribute("role", "img");
		await expect(titleLabelledSymbol).not.toHaveAttribute("aria-hidden");
		await expect(canvas.getByRole("img", { name: "도움말" })).toBe(titleLabelledSymbol);

		// 6) title="" 빈 문자열 — aria-label="" 과 동일하게 접근명을 만들지 못하므로 장식으로 취급되어
		//    aria-hidden="true" 가 붙고 role 도 계산되지 않는다
		const emptyTitleSymbol = canvas.getByTestId("empty-title-symbol");
		await expect(emptyTitleSymbol).toHaveAttribute("aria-hidden", "true");
		await expect(emptyTitleSymbol).not.toHaveAttribute("role");
		await expect(isInaccessible(emptyTitleSymbol)).toBe(true);
	},
};

/**
 * **`type="image"` 의 접근명 계약** — `alt` 를 언제 내고 언제 내지 않는가.
 *
 * `<img>` 는 `alt` 가 곧 네이티브 접근명 소스라, `alt=""` 를 무조건 내면 **다른 이름 소스를
 * 밀어낸다.** chromium `Accessibility.getFullAXTree` 로 잰 값:
 *
 * | DOM                        | AX name    | AX description | 판정                          |
 * | -------------------------- | ---------- | -------------- | ----------------------------- |
 * | `alt="" title="X"`         | **`""`**   | `X`            | **무명 이미지가 트리에 남는다** |
 * | `title="X"` (alt 없음)     | `X`        | –              | 정상                          |
 * | `alt="X" title="X"`        | `X`        | **`X`**        | 이름·설명 중복 낭독           |
 * | `alt="" aria-labelledby=…` | labelledby | –              | 정상(`alt` 는 superseded)     |
 *
 * 그래서 규칙은 **`alt = aria-label ?? (title 이 있으면 미출력 : "")`** 이다.
 * `title` 을 `alt` 로 **승격하지 않는** 이유가 위 3행이다.
 *
 * 접근명 우선순위는 `aria-labelledby` > `aria-label` > `alt` > `title` 이고, `alt=""` 여도
 * `aria-labelledby` 가 있으면 presentational 로 떨어지지 않는다(4행) — 이 조합이 실제로
 * 동작한다는 것이 확인한 것이다.
 *
 * **참조 스와치**로 원시 `<img alt="" title>` 을 같은 스토리에 둔다. 그 이미지의 접근명이
 * `""` 로 읽히는 것을 먼저 단언해 **측정 수단이 이 차이를 실제로 구분한다**는 것을 못박는다
 * (없으면 접근명 계산이 통째로 고장난 상태에서도 아래 단언들이 정의상 통과한다).
 */
export const ImageNameSourceContract: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			{/* 참조 스와치 — 우리가 만들지 않기로 한 형태를 원시 img 로 재현한다 */}
			<img src={TRANSPARENT_GIF} alt="" title="참조타이틀" data-testid="ref-alt-empty-title" />
			<img src={TRANSPARENT_GIF} title="참조알트없음" data-testid="ref-no-alt-title" />

			<Icon type="image" src={TRANSPARENT_GIF} title="타이틀만" data-testid="image-title-only" />
			<Icon type="image" src={TRANSPARENT_GIF} aria-label="에이리어" data-testid="image-label" />

			<span id="image-labelledby-ref" style={visuallyHiddenStyle}>
				라벨바이
			</span>
			<Icon type="image" src={TRANSPARENT_GIF} aria-labelledby="image-labelledby-ref" data-testid="image-lb" />
			<Icon
				type="image"
				src={TRANSPARENT_GIF}
				aria-labelledby="image-labelledby-ref"
				aria-label="져야한다"
				data-testid="image-lb-wins"
			/>
			<Icon
				type="image"
				src={TRANSPARENT_GIF}
				aria-labelledby="image-labelledby-ref"
				title="설명이된다"
				data-testid="image-lb-title"
			/>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 참조 스와치 — 측정 수단이 "alt='' 가 title 을 밀어낸다"를 실제로 읽는가
		const refAltEmpty = canvas.getByTestId("ref-alt-empty-title");
		await expect(refAltEmpty).toHaveAttribute("alt", "");
		await expect(refAltEmpty).toHaveAccessibleName("");
		await expect(canvas.getByTestId("ref-no-alt-title")).toHaveAccessibleName("참조알트없음");

		// 1) title 만 — alt 를 **아예 내지 않아야** title 이 접근명이 된다
		const titleOnly = canvas.getByTestId("image-title-only");
		await expect(titleOnly.hasAttribute("alt"), "type=image + title 에서 alt 가 방출됐습니다.").toBe(false);
		await expect(titleOnly).toHaveAccessibleName("타이틀만");
		await expect(titleOnly).not.toHaveAttribute("aria-hidden");

		// 2) aria-label — alt 는 같은 값으로 남는다(이미지 로드 실패 시 대체 텍스트)
		const labelled = canvas.getByTestId("image-label");
		await expect(labelled).toHaveAttribute("alt", "에이리어");
		await expect(labelled).toHaveAccessibleName("에이리어");

		// 3) aria-labelledby 만 — alt="" 여도 presentational 로 떨어지지 않는다
		const lb = canvas.getByTestId("image-lb");
		await expect(lb).toHaveAttribute("alt", "");
		await expect(lb).toHaveAccessibleName("라벨바이");

		// 4) 우선순위 — aria-labelledby 가 aria-label 을 이긴다
		await expect(canvas.getByTestId("image-lb-wins")).toHaveAccessibleName("라벨바이");

		// 5) aria-labelledby + title — 이름은 labelledby, title 은 설명으로 남는다(alt 미출력)
		const lbTitle = canvas.getByTestId("image-lb-title");
		await expect(lbTitle.hasAttribute("alt")).toBe(false);
		await expect(lbTitle).toHaveAccessibleName("라벨바이");
		await expect(lbTitle).toHaveAccessibleDescription("설명이된다");
	},
};

/*
 * 객체 리터럴 위치 probe — JSX 위치와 **나눠** 확인한다. 스프레드(`{...obj}`)는 초과-속성 검사를
 * 잃으므로 억제는 이 리터럴 선언 자리에 걸려 있어야 의미가 있다.
 *
 * 아래 스토리의 JSDoc **위**에 둔다 — 사이에 끼우면 그 JSDoc 이 이 선언의 `leadingComments`
 * 로 붙어 autodocs 의 스토리 설명이 사라진다(`Chip.stories.tsx` 의 `hitOwner` 와 같은 함정).
 */
const droppedInObjectLiteral: IconProps = {
	type: "image",
	src: TRANSPARENT_GIF,
	"aria-label": "객체 리터럴에서 버려짐",
	"data-testid": "dropped-object",
	// @ts-expect-error — IconProps 는 style 을 받지 않는다(객체 리터럴 위치)
	style: { opacity: 0.5 },
};

/** DOM 으로 가는 속성은 `aria-*`, `data-*`, `title`, `role`, `id` 뿐이다. 나머지는 타입이 막고 런타임도 버린다. */
export const DomAttributeAllowlist: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div>
			<Icon
				id="allowlist-id"
				title="집"
				role="graphics-symbol"
				aria-describedby="allowlist-desc"
				data-testid="allowlist"
				data-custom="pass"
			>
				<HomeSvg />
			</Icon>
			{/* TS 는 요소 하나에서 초과 속성을 하나만 알리므로 나눠 적는다. */}
			<Icon
				type="image"
				src={TRANSPARENT_GIF}
				aria-label="버려짐"
				data-testid="dropped"
				// @ts-expect-error — IconProps 는 style 을 받지 않는다(JSX 속성 위치)
				style={{ opacity: 0.5 }}
			/>
			<Icon
				type="image"
				src={TRANSPARENT_GIF}
				aria-label="버려짐(tabIndex)"
				data-testid="dropped-tabindex"
				// @ts-expect-error — IconProps 는 tabIndex 를 받지 않는다(JSX 속성 위치)
				tabIndex={3}
			/>
			<Icon {...droppedInObjectLiteral} />
			<span id="allowlist-desc">설명</span>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const el = canvas.getByTestId("allowlist");
		await expect(el).toHaveAttribute("id", "allowlist-id");
		await expect(el).toHaveAttribute("title", "집");
		await expect(el).toHaveAttribute("role", "graphics-symbol");
		await expect(el).toHaveAttribute("aria-describedby", "allowlist-desc");
		await expect(el).toHaveAttribute("data-custom", "pass");
		await expect(getComputedStyle(canvas.getByTestId("dropped")).opacity).toBe("1");
		await expect(canvas.getByTestId("dropped-tabindex")).not.toHaveAttribute("tabindex");
		await expect(getComputedStyle(canvas.getByTestId("dropped-object")).opacity).toBe("1");
	},
};

/** SVG 꼴과 이미지 꼴은 서로의 prop 을 받지 않는다. 억제 주석이 곧 가드다. */
export const StylePropCrossBranch: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div>
			{/* @ts-expect-error — SVG 꼴은 src 를 받지 않는다 */}
			<Icon src={TRANSPARENT_GIF} data-testid="svg-with-src">
				<HomeSvg />
			</Icon>
			{/* @ts-expect-error — 이미지 꼴은 children 을 받지 않는다 */}
			<Icon type="image" src={TRANSPARENT_GIF} data-testid="image-with-children">
				<HomeSvg />
			</Icon>
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByTestId("svg-with-src").tagName).toBe("SPAN");
		await expect(canvas.getByTestId("svg-with-src")).not.toHaveAttribute("src");
		await expect(canvas.getByTestId("image-with-children").tagName).toBe("IMG");
	},
};
