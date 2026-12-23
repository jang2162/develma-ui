import { createContext, type CSSProperties, type ReactNode, use, useMemo, useSyncExternalStore } from "react";

import { StyledDiv } from "./blocked-style.tsx";
import { DENSITIES, type Density, densityValue } from "./theme/density.ts";
import { twMerge } from "./tw.ts";

type ThemePreference = "light" | "dark" | "system";

type Scope = { density?: Density; lock?: boolean; theme?: ThemePreference; vars?: Record<string, string> };

/** 바깥에서 안쪽까지 `UIScope` 가 **직접 받은 값만** 모은 것. */
const ScopeContext = createContext<Scope>({});

type ScopeAttributes = {
	"data-ui-density"?: Density;
	"data-ui-density-lock"?: "";
	"data-ui-theme"?: ThemePreference;
	style?: CSSProperties;
};

const toAttributes = ({ density, lock, theme, vars }: Scope): ScopeAttributes => ({
	...(density === undefined ? {} : { "data-ui-density": density, ...(lock ? { "data-ui-density-lock": "" } : {}) }),
	...(theme === undefined ? {} : { "data-ui-theme": theme }),
	...(vars === undefined ? {} : { style: vars as CSSProperties }),
});

type UIScopeProps = {
	/** 이 영역의 크기 */
	density?: Density;

	/** 터치 기기에서도 `density` 를 지킨다. `density` 와 함께 준다. */
	lock?: boolean;

	/** 이 영역의 모드 */
	theme?: ThemePreference;

	/** 이 영역에만 쓸 색 변수(`createTheme` 의 `vars`) */
	vars?: Record<string, string>;

	className?: string;

	children: ReactNode;
};

/**
 * 화면 일부의 크기나 색을 바꾼다. 이 안에서 연 메뉴와 대화상자는 `body` 아래에 그려지지만 같은 값을 따른다.
 */
const UIScope = ({ density, lock, theme, vars, className, children }: UIScopeProps) => {
	const parent = use(ScopeContext);
	const scope = useMemo<Scope>(
		() => ({
			// `lock` 은 크기와 한 쌍이다. 모드를 새로 정하면 색이 전부 새로 선언되어 바깥의 `vars` 는 끊긴다.
			...(density === undefined ? { density: parent.density, lock: parent.lock } : { density, lock }),
			...(theme === undefined
				? { theme: parent.theme, vars: vars && parent.vars ? { ...parent.vars, ...vars } : (vars ?? parent.vars) }
				: { theme, vars }),
		}),
		[parent, density, lock, theme, vars],
	);

	return (
		<ScopeContext value={scope}>
			<StyledDiv {...toAttributes({ density, lock, theme, vars })} className={twMerge("ui-root", className)}>
				{children}
			</StyledDiv>
		</ScopeContext>
	);
};

/**
 * 떠 있는 부품이 자기 바깥 요소에 펼 속성.
 *
 * 받지 않은 값은 달지 않는다 — `data-ui-theme` 을 달면 그 자리에서 기본 색이 새로 선언돼 `<html>` 에 넣은
 * 사용자 테마가 끊긴다.
 */
const useScopeAttributes = (): ScopeAttributes => toAttributes(use(ScopeContext));

const COARSE = "(pointer: coarse)";

const subscribeDensity = (onChange: () => void) => {
	const media = window.matchMedia(COARSE);
	const observer = new MutationObserver(onChange);
	media.addEventListener("change", onChange);
	observer.observe(document.documentElement, { attributeFilter: ["data-ui-density", "data-ui-density-lock"] });
	return () => {
		media.removeEventListener("change", onChange);
		observer.disconnect();
	};
};

const isDensity = (value: string | null): value is Density => (DENSITIES as readonly (string | null)[]).includes(value);

/** 지금 크기와 그 높이. 줄 높이를 JS 로 알아야 하는 화면(가상 목록)이 쓴다. */
const useDensity = (): { density: Density; height: number; heightSm: number } => {
	const scope = use(ScopeContext);
	const density = useSyncExternalStore<Density>(
		subscribeDensity,
		() => {
			const root = document.documentElement;
			const attribute = root.getAttribute("data-ui-density");
			const [own, lock] =
				scope.density === undefined
					? [isDensity(attribute) ? attribute : "regular", root.hasAttribute("data-ui-density-lock")]
					: [scope.density, scope.lock];
			return window.matchMedia(COARSE).matches && !lock ? "comfortable" : own;
		},
		() => scope.density ?? "regular",
	);
	return { density, height: densityValue("h", density), heightSm: densityValue("h-sm", density) };
};

/** 부른 자리의 범위를 다른 곳에서 그릴 때 쓴다(`useConfirm`). */
const useScope = (): Scope => use(ScopeContext);

export { ScopeContext, UIScope, useDensity, useScope, useScopeAttributes };
export type { Density, Scope, ScopeAttributes, ThemePreference, UIScopeProps };
