import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { FAB } from "../../../primitives/fab/FAB.tsx";
import { IconButton } from "../../../primitives/IconButton.tsx";
import { DensityRows, readDensities } from "../../test-utils/densityRows.tsx";
import { settleTransitions } from "../../test-utils/settleTransitions.ts";
import { StoryIcon } from "../../test-utils/StoryIcon.tsx";

const meta = {
	component: FAB,

	tags: ["autodocs"],

	parameters: {
		controls: {
			include: ["size", "color", "buttonStyle", "extended", "disabled", "disabledMode", "loading", "label"],
		},
	},

	argTypes: {
		size: { control: "select", options: ["sm", "md"] },
		color: { control: "select", options: ["primary", "neutral", "danger"] },
		buttonStyle: {
			control: "select",
			options: ["default", "container", "flat", "flat-container", "plain", "outline"],
		},
		extended: { control: "boolean" },
		disabled: { control: "boolean" },
		disabledMode: { control: "select", options: ["native", "aria"] },
		loading: { control: "boolean" },
		label: { control: "text" },
	},
} satisfies Meta<typeof FAB>;

export default meta;

type Story = StoryObj<typeof meta>;

const cs = (el: Element) => getComputedStyle(el);

const pressSpy = fn();

export const Playground: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
};

/**
 * 아이콘 전용이 기본이라 접근명이 사라지기 쉽다. `label` 은 **필수 prop** 이고
 * `IconButton` 의 접근명 계약(`label` → `aria-label`)을 그대로 상속한다.
 */
export const AccessibleNameIconOnly: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const fab = canvas.getByRole("button", { name: "새 글쓰기" });

		await expect(fab).toHaveAttribute("aria-label", "새 글쓰기");
		// 아이콘 리거처("add")가 접근명을 오염시키지 않는다 — Icon 이 스스로 aria-hidden 을 단다.
		await expect(canvas.queryByRole("button", { name: "add 새 글쓰기" })).toBeNull();
	},
};

/**
 * 확장형은 **가시 텍스트가 곧 접근명**이다 — `aria-label` 을 덧붙이지 않는다.
 * 같은 문자열을 두 곳에 두면 나중에 어긋날 여지만 생긴다.
 */
export const AccessibleNameExtended: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" />, extended: true },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const fab = canvas.getByRole("button", { name: "새 글쓰기" });

		await expect(fab, "확장형에 aria-label 이 중복으로 붙었습니다.").not.toHaveAttribute("aria-label");
		await expect(fab).toHaveTextContent("새 글쓰기");
	},
};

/**
 * 호출자가 `aria-label` 을 억지로 밀어 넣어도 **확장형에는 붙지 않는다** — 가시 텍스트가 접근명이다.
 *
 * 타입의 `Omit<…, "aria-label">` 는 **JSX 속성 위치를 막지 못한다.** TS 는 하이픈이 든 속성명을
 * 미지-속성 검사에서 제외하므로 아래 `aria-label="딴 이름"` 은 컴파일을 통과한다(같은 값을
 * `args` 객체 리터럴에 넣으면 TS2353 이 난다 — 위치에 따라 갈린다). 방어는 런타임에 있고
 * (`FAB.tsx` 확장형 분기의 `aria-label={undefined}`) 이 가드가 그 계약을 잠근다.
 *
 * 언젠가 아래 속성이 컴파일 에러가 나기 시작하면 타입이 막아 준다는 뜻이므로 그때 정리하면 된다.
 */
export const CallerAriaLabelIsRejected: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended aria-label="딴 이름" data-testid="extended" />
			<FAB label="아이콘" icon={<StoryIcon name="plus" />} aria-label="딴 이름" data-testid="icon-only" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const extended = canvas.getByTestId("extended");
		await expect(extended, "호출자의 aria-label 이 확장형 DOM 에 도달했습니다.").not.toHaveAttribute("aria-label");
		// 접근명은 여전히 가시 텍스트다 — 속성만 없애고 이름이 딴 값이면 의미가 없다.
		await expect(canvas.getByRole("button", { name: "확장" })).toBe(extended);

		// 아이콘 전용은 `IconButton` 이 `aria-label={label}` 을 rest 뒤에 두어 이미 이긴다.
		const iconOnly = canvas.getByTestId("icon-only");
		await expect(iconOnly).toHaveAttribute("aria-label", "아이콘");
		await expect(canvas.getByRole("button", { name: "아이콘" })).toBe(iconOnly);

		// 어느 형태에서도 호출자 문자열이 접근명이 되지 않는다.
		await expect(canvas.queryByRole("button", { name: "딴 이름" })).toBeNull();
	},
};

/** 두 꼴 모두 아이콘을 그린다. 확장형은 글 앞에 놓인다. */
export const IconRendersInBothForms: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="아이콘만" icon={<StoryIcon name="plus" />} />
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended />
		</div>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const only = canvas.getByRole("button", { name: "아이콘만" });
		await expect(only.querySelector('[data-icon="plus"]')).not.toBeNull();
		const extended = canvas.getByRole("button", { name: "확장" });
		const icon = extended.querySelector('[data-icon="plus"]')!;
		await expect(extended).toHaveTextContent("확장");
		const text = document.createTreeWalker(extended, NodeFilter.SHOW_TEXT).nextNode()!;
		await expect(icon.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	},
};

/** 실제 사용자 이벤트로 확인 — 클릭·Enter. */
export const Press: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" />, onPress: pressSpy },
	parameters: { controls: { disable: true } },

	play: async ({ canvasElement }) => {
		pressSpy.mockClear();
		const canvas = within(canvasElement);
		const fab = canvas.getByRole("button", { name: "새 글쓰기" });

		await userEvent.click(fab);
		await expect(pressSpy).toHaveBeenCalledTimes(1);

		fab.focus();
		await userEvent.keyboard("{Enter}");
		await expect(pressSpy).toHaveBeenCalledTimes(2);
	},
};

/** 크기 3단계. 확장형은 높이가 같고 폭만 내용을 따른다. 크기를 안 주면 `md` 다. */
export const Sizes: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },
	render: () => (
		<DensityRows>
			<FAB label="작게" icon={<StoryIcon name="plus" />} size="sm" />
			<FAB label="기본" icon={<StoryIcon name="plus" />} />
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended />
		</DensityRows>
	),
	play: async ({ canvasElement }) => {
		const rows = readDensities(canvasElement, (row) => {
			const box = (name: string) => cs(row.getByRole("button", { name }));
			return [box("작게").width, box("작게").height, box("기본").width, box("기본").height, box("확장").height];
		});
		await expect(rows).toEqual([
			["28px", "28px", "40px", "40px", "40px"],
			["36px", "36px", "48px", "48px", "48px"],
			["44px", "44px", "56px", "56px", "56px"],
		]);
	},
};

/**
 * 부양감(`shadow-lg`)이 `buttonCva` 의 `shadow` 를 twMerge 로 이겼는지 — **참조 스와치 절대
 * 대조**. 병합이 유실되면 값이 작은 그림자로 조용히 되돌아간다.
 */
export const Elevation: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="떠 있음" icon={<StoryIcon name="plus" />} />
			<span style={{ boxShadow: "var(--ui-shadow-overlay)" }} data-testid="ref-lg">
				lg
			</span>
			<span className="shadow" data-testid="ref-sm">
				sm
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const fab = canvas.getByRole("button", { name: "떠 있음" });

		// Tailwind 는 빈 그림자 층을 앞에 붙인다. 보이는 마지막 층만 견준다.
		await expect(cs(fab).boxShadow.endsWith(cs(canvas.getByTestId("ref-lg")).boxShadow)).toBe(true);

		// sanity — 두 참조가 실제로 다른 값이다(같으면 위 단언이 정의상 통과한다).
		await expect(cs(canvas.getByTestId("ref-lg")).boxShadow).not.toBe(cs(canvas.getByTestId("ref-sm")).boxShadow);
	},
};

/**
 * **배치를 컴포넌트가 정하지 않는다.**
 *
 * 주의: `position: relative` 는 FAB 가 더한 게 아니라 **버튼 코어(`buttonCva`)가 방출**한다
 * (`before`/`after` 오버레이가 `absolute inset-0` 이라 필수다). 처음엔 "기본은 static"으로
 * 단언했다가 이 가드가 실측으로 정정해 줬다 — 그래서 계약을 "static 이다"가 아니라
 * **"버튼 코어가 내는 것 이상을 더하지 않는다"** 로 정의하고 참조 `IconButton` 과 절대 대조한다.
 *
 * 두 조각이 모두 필요하다 — 코어 이상을 더하지 않는다(방출 안 함) + `className` 경로로는 실제로
 * `fixed` 가 걸린다(덮을 수 있음). 하나만 재면 나머지 한쪽이 깨져도 통과한다.
 */
export const PositioningIsCallerOwned: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="h-40">
			<FAB label="기본" icon={<StoryIcon name="plus" />} />
			<IconButton label="참조" icon={<StoryIcon name="plus" />} color="primary" shape="pill" data-testid="ref-plain" />
			<FAB label="고정" icon={<StoryIcon name="plus" />} className="fixed right-6 bottom-6 z-10" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		const plain = cs(canvas.getByRole("button", { name: "기본" }));
		const ref = cs(canvas.getByTestId("ref-plain"));

		for (const prop of ["position", "top", "right", "bottom", "left", "zIndex"] as const) {
			await expect(plain[prop], `FAB 가 배치(${prop})를 방출하고 있습니다.`).toBe(ref[prop]);
		}

		// 코어 값 자체도 못박는다 — 참조가 함께 바뀌면 위 대조만으로는 회귀를 못 본다.
		// `bottom` 은 relative + auto 의 **used value** 라 `"auto"` 가 아니라 `"0px"` 로 계산된다
		// (실측). 오프셋을 주면 `"24px"` 처럼 바뀌므로 그대로 가드가 된다.
		await expect(plain.position).toBe("relative");
		await expect(plain.zIndex).toBe("auto");
		await expect(plain.bottom).toBe("0px");

		const fixed = cs(canvas.getByRole("button", { name: "고정" }));
		await expect(fixed.position).toBe("fixed");
		await expect(fixed.bottom).toBe("24px");
		await expect(fixed.right).toBe("24px");
		await expect(fixed.zIndex).toBe("10");
	},
};

/** 모양은 `pill` 고정 — 참조 스와치(`rounded-full`)와 절대 대조. */
export const PillShape: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="원형" icon={<StoryIcon name="plus" />} />
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended />
			<span className="rounded-full" data-testid="ref-pill">
				ref
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = cs(canvas.getByTestId("ref-pill"));

		for (const name of ["원형", "확장"]) {
			const style = cs(canvas.getByRole("button", { name }));
			await expect(style.borderTopLeftRadius, `${name}: pill 이 아닙니다.`).toBe(ref.borderTopLeftRadius);
			await expect(style.borderBottomRightRadius, `${name}: pill 이 아닙니다.`).toBe(ref.borderBottomRightRadius);
		}
	},
};

/**
 * 포커스 링 — `outline-none` 회귀는 `outlineStyle` 만으로 못 잡는다(`--tw-outline-style` 은
 * `@property … inherits:false`). 커스텀 프로퍼티를 직접 잰다.
 */
export const FocusVisibleRing: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<button type="button" data-testid="before">
				앞
			</button>
			<FAB label="원형" icon={<StoryIcon name="plus" />} />
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		canvas.getByTestId("before").focus();

		for (const name of ["원형", "확장"]) {
			await userEvent.tab();
			const el = canvas.getByRole("button", { name });
			await expect(document.activeElement).toBe(el);

			// 링은 0 → 2px 로 **자란다**. `waitFor` 로 재시도하면 스쳐가는 보간 중간값에
			// 걸려 통과할 수 있으므로(그쪽 헬퍼 docblock의 실측) 전이를 끝낸 뒤 한 번만 잰다.
			await settleTransitions(el);

			const style = cs(el);

			await expect(style.getPropertyValue("--tw-outline-style").trim(), `${name}: outline-none 회귀`).toBe("solid");
			await expect(style.outlineStyle, `${name}: 링 스타일`).toBe("solid");
			await expect(style.outlineWidth, `${name}: 링 굵기`).toBe("2px");
		}
	},
};

/**
 * 색·스타일 축이 **두 형태 모두**에 도달하는지 — 같은 축을 직접 준 `IconButton` 참조와 절대 대조.
 */
export const StyleAxes: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="아이콘" icon={<StoryIcon name="plus" />} color="danger" size="sm" />
			<FAB label="확장" icon={<StoryIcon name="plus" />} color="danger" size="sm" extended />
			<IconButton
				label="참조"
				icon={<StoryIcon name="plus" />}
				color="danger"
				className="h-9 w-9"
				shape="pill"
				data-testid="ref"
			/>
			<IconButton
				label="다른 색 참조"
				icon={<StoryIcon name="plus" />}
				color="neutral"
				shape="pill"
				data-testid="ref-other"
			/>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = cs(canvas.getByTestId("ref"));

		for (const name of ["아이콘", "확장"]) {
			const style = cs(canvas.getByRole("button", { name }));
			for (const prop of ["backgroundColor", "color", "borderTopColor", "height"] as const) {
				await expect(style[prop], `${name}: ${prop} 가 참조와 다릅니다.`).toBe(ref[prop]);
			}
		}

		// sanity — 참조가 색을 실제로 구별한다(모든 색이 같은 값이면 위 단언이 정의상 통과한다).
		await expect(ref.color).not.toBe(cs(canvas.getByTestId("ref-other")).color);
	},
};

/**
 * 로딩 — 비활성 + `aria-busy`. 두 형태의 위임 경로가 모두 살아 있는지 본다.
 *
 * **두 갈래 모두 로딩 중에도 접근명이 남는다.** 아이콘 전용은 `aria-label` 이 가려지지 않아
 * 원래 무사했고, 확장형은 `Button` 의 라벨 래퍼가 `visibility:hidden` 이라 접근명이 빈
 * 문자열이던 것을 `opacity-0` 으로 바꿔 회수했다(접근성 이월 A4). 순서로 찾는 것은
 * 아이콘/확장 두 갈래를 구분하기 위해서다.
 */
export const Loading: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" />, loading: true },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="아이콘" icon={<StoryIcon name="plus" />} loading />
			<FAB label="확장" icon={<StoryIcon name="plus" />} extended loading />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const buttons = canvas.getAllByRole("button");
		await expect(buttons).toHaveLength(2);

		for (const el of buttons) {
			await expect(el).toBeDisabled();
			await expect(el).toHaveAttribute("aria-busy", "true");
		}

		// 아이콘 전용은 로딩 중에도 접근명이 남는다(aria-label 은 가려지지 않는다).
		await expect(buttons[0]).toHaveAttribute("aria-label", "아이콘");
		await expect(buttons[0]).toHaveAccessibleName("아이콘");

		// 확장형도 로딩 중에 접근명이 남는다 — `Button` 이 라벨을 opacity 로 가리기 때문이다.
		// `visibility:hidden` 으로 되돌리면 여기서 빈 문자열이 되어 즉시 FAIL 한다.
		await expect(buttons[1]).toHaveAccessibleName("확장");
	},
};

/**
 * 호출자의 `className` 이 `fabCva`/`buttonCva` 의 값을 **이긴다**(twMerge 경로).
 * 순서가 뒤집히면(우리 클래스가 뒤로 가면) 호출자가 덮을 수 없게 되는데, 그건
 * `PositioningIsCallerOwned` 로도 `Elevation` 으로도 안 잡힌다 — 이 가드가 그 자리다.
 */
export const ClassNameOverridesOurClasses: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			<FAB label="덮어쓰기" icon={<StoryIcon name="plus" />} className="rounded-none shadow-none" />
			<span className="rounded-none shadow-none" data-testid="ref-none">
				ref
			</span>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const fab = cs(canvas.getByRole("button", { name: "덮어쓰기" }));
		const ref = cs(canvas.getByTestId("ref-none"));

		await expect(fab.borderTopLeftRadius, "className 이 pill 을 못 이겼습니다.").toBe(ref.borderTopLeftRadius);
		await expect(fab.boxShadow, "className 이 shadow-lg 를 못 이겼습니다.").toBe(ref.boxShadow);
	},
};

/**
 * **기본 variant 값(`color="primary"` · `buttonStyle="default"`)이 그대로인지.**
 *
 * `StyleAxes` 는 **명시 값**(`success`/`container`)을 넘겨 대조하므로 기본값이 바뀌어도 통과한다
 * (실측: 둘을 `danger`/`plain` 으로 바꿔도 15개 가드가 전부 통과했다). `buttonStyle` 이 `plain`
 * 이 되면 **배경도 테두리도 없는 투명한 FAB** 가 되는데, `fabCva` 의 `shadow-lg` 는 그대로라
 * `Elevation` 조차 통과한다 — 화면에는 그림자만 떠 있는 유령이 남는다.
 *
 * `DefaultSizeIsXl` 과 같은 결로 **기본값 렌더 vs 명시 값 참조**를 절대 대조한다. `plain` 이
 * 지우는 것을 정확히 겨냥해 배경·테두리를 함께 본다(그림자는 `fabCva` 가 덮으므로 제외).
 */
export const DefaultVariantsArePrimaryDefault: Story = {
	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },
	parameters: { controls: { disable: true } },

	render: () => (
		<div className="flex items-center gap-2">
			{/* 기본값 렌더 — color/buttonStyle 을 주지 않는다 */}
			<FAB label="기본" icon={<StoryIcon name="plus" />} />
			<FAB label="기본 확장" icon={<StoryIcon name="plus" />} extended />
			<IconButton label="참조" icon={<StoryIcon name="plus" />} color="primary" shape="pill" data-testid="ref" />
			{/* 대비 참조 — 바뀔 법한 값. 이것과 값이 같아지면 위 대조가 의미를 잃는다 */}
			<IconButton
				label="대비"
				icon={<StoryIcon name="plus" />}
				color="danger"
				buttonStyle="plain"
				shape="pill"
				data-testid="ref-other"
			/>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const ref = cs(canvas.getByTestId("ref"));
		const other = cs(canvas.getByTestId("ref-other"));

		// sanity — 대비 참조가 실제로 다른 값이다(전부 같으면 아래 대조가 정의상 통과한다).
		await expect(ref.backgroundColor).not.toBe(other.backgroundColor);
		await expect(ref.borderTopColor).not.toBe(other.borderTopColor);

		for (const name of ["기본", "기본 확장"]) {
			const style = cs(canvas.getByRole("button", { name }));
			for (const prop of ["backgroundColor", "color", "borderTopColor", "borderTopWidth"] as const) {
				await expect(style[prop], `${name}: 기본 variant 가 바뀌었습니다(${prop}).`).toBe(ref[prop]);
			}
		}
	},
};

/**
 * `disabledMode` 통로 가드 — `FAB` 은 아이콘 전용이면 `IconButton`, `extended` 면 `Button`
 * 으로 **다른 컴포넌트에 위임**하므로 두 갈래를 각각 잰다. 한쪽만 `{...rest}` 를 잃어도
 * 여기서 드러난다. 계약의 본문은 `Button/AriaDisabled*` 가 잰다.
 */
export const AriaDisabledModePassesThrough: Story = {
	parameters: { controls: { disable: true } },

	args: { label: "새 글쓰기", icon: <StoryIcon name="plus" /> },

	render: () => (
		<div>
			<FAB label="아이콘" icon={<StoryIcon name="plus" />} disabled />
			<FAB label="아이콘에이리어" icon={<StoryIcon name="plus" />} disabled disabledMode="aria" />
			<FAB label="확장에이리어" icon={<StoryIcon name="plus" />} extended disabled disabledMode="aria" />
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 참조 — 같은 컴포넌트의 네이티브 갈래는 정반대다
		const native = canvas.getByRole("button", { name: "아이콘" });
		await expect(native).toBeDisabled();
		await expect(native).not.toHaveAttribute("aria-disabled");

		for (const name of ["아이콘에이리어", "확장에이리어"]) {
			const aria = canvas.getByRole("button", { name });
			await expect(aria, `${name}: disabledMode 가 도달하지 않았습니다.`).not.toBeDisabled();
			await expect(aria).toHaveAttribute("aria-disabled", "true");
			await expect(aria).toHaveAttribute("tabindex", "0");
			await expect(aria).toHaveAttribute("data-disabled", "true");
		}
	},
};
