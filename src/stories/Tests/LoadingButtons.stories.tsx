import type { Meta, StoryObj } from "@storybook/react-vite";
import type { CSSProperties, ReactNode } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { DANGER_CONFIRM } from "../../primitives/button.styles.ts";
import { Button } from "../../primitives/Button.tsx";
import { FAB } from "../../primitives/fab/FAB.tsx";
import { IconButton } from "../../primitives/IconButton.tsx";
import { createTheme, deriveDarkAccent, type ThemeInput } from "../../theme/createTheme.ts";
import { UIProvider } from "../../UIProvider.tsx";
import { compositeSrgb8, contrastRatio } from "../test-utils/colorMetrics.ts";
import { APP_COLORS } from "../test-utils/themeSamples.ts";
import { browserCommands } from "../test-utils/vitestBrowser.ts";

/**
 * 진행 중인 단추는 제 색을 지킨다. 막힌 단추와 같은 회색이면 방금 무엇을 눌렀는지 안 남는다.
 *
 * 대신 누를 수 있는 단추로 보이지 않게, 글이 도는 표시로 바뀌고 올림과 누름과 손가락 커서가 없다. 눌리지 않고 `aria-busy` 로 알리는 것은
 * 색과 상관없이 전과 같다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

type Look = { loading?: boolean; disabled?: boolean };
const plus = <SystemIcon name="plus" />;

const KINDS: Record<string, (look: Look) => ReactNode> = {
	"주요 채움": (look) => <Button label="저장" {...look} />,
	"주요 테두리": (look) => <Button label="저장" buttonStyle="outline" {...look} />,
	"주요 글자만": (look) => <Button label="저장" buttonStyle="plain" {...look} />,
	"보통 테두리": (look) => <Button label="저장" color="neutral" {...look} />,
	"보통 글자만": (look) => <Button label="저장" color="neutral" buttonStyle="plain" {...look} />,
	"위험 테두리": (look) => <Button label="저장" color="danger" {...look} />,
	"위험 글자만": (look) => <Button label="저장" color="danger" buttonStyle="plain" {...look} />,
	"위험 채움(확인 창)": (look) => <Button label="저장" color="danger" className={DANGER_CONFIRM} {...look} />,
	"아이콘 단추": (look) => <IconButton label="저장" icon={plus} {...look} />,
	"떠 있는 단추": (look) => <FAB label="저장" icon={plus} {...look} />,
	링크: (look) => <Button label="저장" href="#a" {...look} />,
};

const Kinds = (look: Look) => (
	<div data-look={JSON.stringify(look)} style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 8 }}>
		{Object.entries(KINDS).map(([name, draw]) => (
			<span key={name} data-kind={name}>
				{draw(look)}
			</span>
		))}
	</div>
);

const buttonOf = (scope: Element, look: Look, name: string) =>
	scope.querySelector(`[data-look='${JSON.stringify(look)}'] [data-kind="${name}"]`)!.firstElementChild as HTMLElement;
const colorsOf = (button: HTMLElement) => {
	const { backgroundColor, borderTopColor, color, backgroundImage } = getComputedStyle(button);
	return [backgroundColor, borderTopColor, color, backgroundImage];
};

export const KeepsItsColor: Story = {
	render: () => (
		<UIProvider navigate={() => {}}>
			{(["light", "dark"] as const).map((mode) => (
				<div key={mode} data-ui-theme={mode} data-testid={mode} className="ui-root">
					<Kinds />
					<Kinds loading />
					<Kinds disabled />
					<Kinds loading disabled />
				</div>
			))}
		</UIProvider>
	),
	play: async ({ canvas }) => {
		for (const mode of ["light", "dark"])
			for (const name of Object.keys(KINDS)) {
				const colors = (look: Look) => colorsOf(buttonOf(canvas.getByTestId(mode), look, name));
				await expect(colors({ loading: true }), `${mode} ${name}`).toEqual(colors({}));
				await expect(colors({ disabled: true })[2], `${mode} ${name}: 막힌 것과 다르다`).not.toBe(colors({})[2]);
				// 앱이 막은 단추는 진행 중이어도 막힌 모양이다.
				await expect(colors({ loading: true, disabled: true }), `${mode} ${name}: 둘 다`).toEqual(
					colors({ disabled: true }),
				);
			}
	},
};

const pressed = fn();
/** 색이 그대로여도 눌리지 않는다. 마우스를 올려도 그대로고, 낭독기에는 이름과 함께 진행 중이라고 알린다. */
export const CannotBePressed: Story = {
	render: () => (
		<UIProvider navigate={pressed}>
			{(["native", "aria"] as const).map((disabledMode) => (
				<div key={disabledMode} data-testid={disabledMode}>
					<Button label="단추" loading disabledMode={disabledMode} onPress={pressed} onClick={pressed} />
					<Button label="링크" href="#b" loading disabledMode={disabledMode} onPress={pressed} onClick={pressed} />
					<IconButton label="아이콘" icon={plus} loading disabledMode={disabledMode} onPress={pressed} />
				</div>
			))}
			<form
				onSubmit={(event) => {
					event.preventDefault();
					pressed();
				}}
			>
				<Button type="submit" label="보내기" loading />
			</form>
		</UIProvider>
	),
	play: async ({ canvas }) => {
		pressed.mockClear();
		for (const mode of ["native", "aria"]) {
			const scope = within(canvas.getByTestId(mode));
			for (const [role, name] of [
				["button", "단추"],
				["link", "링크"],
				["button", "아이콘"],
			] as const) {
				const button = scope.getByRole(role, { name });
				const what = `${mode} ${name}`;
				await expect(button, what).toHaveAttribute("aria-busy", "true");
				await expect(button.matches(":disabled, [aria-disabled='true']"), `${what}: 막혔다고 읽힌다`).toBe(true);
				const before = colorsOf(button);
				await userEvent.hover(button);
				await expect(colorsOf(button), `${what}: 올려도 그대로`).toEqual(before);
				await expect(getComputedStyle(button).cursor, `${what}: 커서`).toBe("default");
				await userEvent.click(button);
				button.focus();
				await userEvent.keyboard("{Enter} ");
				await userEvent.unhover(button);
			}
		}
		fireEvent.click(canvas.getByRole("button", { name: "보내기" }));
		await expect(pressed).not.toHaveBeenCalled();
	},
};

const themes = (): { name: string; input: ThemeInput }[] =>
	APP_COLORS.flatMap(({ app, light, dark, bgDark, danger }) => [
		...(light === undefined
			? []
			: [{ name: `${app} 밝음`, input: { mode: "light" as const, accent: light, danger, adjustAccent: true } }]),
		{
			name: `${app} 어두움`,
			input: {
				mode: "dark" as const,
				accent: dark ?? deriveDarkAccent(light!),
				bg: bgDark,
				danger,
				adjustAccent: true,
			},
		},
	]);

/** 뒤에 깔린 첫 불투명한 바탕 */
const backdropOf = (element: Element): string => {
	for (let each: Element | null = element; each; each = each.parentElement) {
		const { backgroundColor } = getComputedStyle(each);
		if (backgroundColor !== "rgba(0, 0, 0, 0)") return backgroundColor;
	}
	throw new Error("바탕이 없습니다.");
};

/** 움직이는 동안 가장 흐린 순간(한 바퀴의 가운데)의 불투명도 */
const faintest = (icon: Element): number => {
	const animations = icon.getAnimations();
	for (const animation of animations) {
		animation.pause();
		animation.currentTime = Number(animation.effect!.getComputedTiming().duration) / 2;
	}
	const opacity = Number(getComputedStyle(icon).opacity);
	for (const animation of animations) animation.play();
	return opacity;
};

/**
 * 도는 표시가 강조색마다, 두 테마에서 바탕과 3:1 을 지킨다. 움직임을 줄인 사람에게는 도는 대신 밝기가 바뀌므로 가장 흐린 순간을 잰다.
 */
export const SpinnerContrast: Story = {
	render: () => (
		<UIProvider navigate={() => {}}>
			{themes().map(({ name, input }) => (
				<div
					key={name}
					data-theme-case={name}
					data-ui-theme={input.mode}
					className="ui-root"
					style={createTheme(input).vars as CSSProperties}
				>
					<Kinds loading />
				</div>
			))}
		</UIProvider>
	),
	play: async ({ canvasElement }) => {
		const measure = () => {
			const found: string[] = [];
			let count = 0;
			for (const scope of canvasElement.querySelectorAll<HTMLElement>("[data-theme-case]"))
				for (const name of Object.keys(KINDS)) {
					const button = buttonOf(scope, { loading: true }, name);
					const icon = button.querySelector('[data-icon="loader"]')!;
					const back = backdropOf(button);
					const drawn = compositeSrgb8(getComputedStyle(icon).color.replace(")", `, ${faintest(icon)})`), back);
					const ratio = contrastRatio(drawn, back);
					count += 1;
					if (ratio < 3) found.push(`${scope.dataset["themeCase"]} ${name} ${ratio.toFixed(2)}`);
				}
			return { found, count };
		};
		const turning = measure();
		await expect(turning.count).toBeGreaterThan(200);
		await expect(turning.found).toEqual([]);

		const commands = await browserCommands();
		if (commands === null) return;
		await commands.emulateReducedMotion("reduce");
		try {
			const icon = canvasElement.querySelector('[data-icon="loader"]')!;
			await expect(getComputedStyle(icon).animationName).toBe("ui-breathe");
			await expect(faintest(icon), "밝기가 바뀌기는 한다").toBeLessThan(0.9);
			await expect(measure().found).toEqual([]);
		} finally {
			await commands.emulateReducedMotion(null);
		}
	},
};
