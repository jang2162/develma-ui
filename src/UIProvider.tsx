import { type ReactNode, use, useLayoutEffect } from "react";
import { RouterProvider } from "react-aria-components";

import { ConfirmContext, ConfirmHost } from "./components/confirm-dialog/useConfirm.tsx";
import { NavigateContext } from "./headless/navigate.ts";
import { type SYSTEM_ICON, SystemIconsContext } from "./icons/SystemIcon.tsx";
import { LabelsContext, type UILabels, useMergedLabels } from "./labels.ts";
import { ToastRegion, type ToastRegionProps } from "./primitives/toast/ToastRegion.tsx";
import { IgnorePressContext, useRecentPresses } from "./recent-presses.ts";
import type { Density } from "./theme/density.ts";
import type { ThemePreference } from "./UIScope.tsx";

type Navigate = (path: string) => void;

type UIProviderProps = {
	/** 앱 전체의 크기. 주지 않으면 HTML 에 적힌 값, 그것도 없으면 `regular`. */
	density?: Density;

	/** 앱 전체의 모드. 주지 않으면 HTML 에 적힌 값, 그것도 없으면 OS 설정. */
	theme?: ThemePreference;

	/**
	 * `href` 를 받은 부품이 쓸 라우터의 이동 함수. 없으면 브라우저가 이동한다.
	 *
	 * 처음부터 준다. 나중에 주면 안의 화면이 새로 그려져 적던 글이 사라진다.
	 */
	navigate?: Navigate;

	/** 내장 아이콘 바꾸기: `{ close: <MyClose /> }`. 준 이름만 바뀐다. 값은 `<svg>` 하나다. */
	icons?: Partial<Record<SYSTEM_ICON, ReactNode>>;

	/**
	 * 부품이 스스로 적는 글 바꾸기: `{ close: "Close", cancel: "Cancel" }`. 준 것만 바뀌고, 부품에 준 prop 이 늘 먼저다. 영어나 해요체를
	 * 쓰는 앱이 한곳에서 정한다. 함수가 든 묶음은 부품 밖에 한 번 만들어 둔다.
	 */
	labels?: Partial<UILabels>;

	/** 토스트 자리의 위치와 글. `false` 면 두지 않는다 — 앱이 `ToastRegion` 을 직접 그릴 때. */
	toastRegion?: false | Omit<ToastRegionProps, "queue">;

	/** 모든 확인 창의 `ignorePressFor`. 창에 준 값이 먼저다. 기본은 0(버리지 않음) */
	confirmIgnorePressFor?: number;

	children: ReactNode;
};

/** `<html>` 의 속성을 바꾸고, 떼면 원래 값으로 되돌린다. */
const useRootAttribute = (name: string, value: string | undefined) => {
	useLayoutEffect(() => {
		if (value === undefined) return;
		const root = document.documentElement;
		const before = root.getAttribute(name);
		root.setAttribute(name, value);
		return () => {
			if (before === null) root.removeAttribute(name);
			else root.setAttribute(name, before);
		};
	}, [name, value]);
};

/**
 * 앱의 뿌리에 한 번 둔다. 받은 값을 `<html>` 속성으로 달고, `useConfirm` 의 창과 `toast` 가 뜰 자리를 품는다.
 *
 * 첫 그림부터 맞아야 하는 값(크기, 고정 모드)은 HTML 에 직접 적고 여기에는 주지 않는다.
 */
const UIProvider = ({
	density,
	theme,
	navigate,
	icons,
	labels,
	toastRegion,
	confirmIgnorePressFor,
	children,
}: UIProviderProps) => {
	useRootAttribute("data-ui-density", density);
	useRootAttribute("data-ui-theme", theme);
	useRecentPresses();
	// 안쪽에 또 두면 바깥 것을 쓴다. 같은 토스트가 두 번 뜨지 않게.
	const inheritedIcons = use(SystemIconsContext);
	const isNested = use(ConfirmContext) !== null;
	const hosted = isNested ? (
		children
	) : (
		<ConfirmHost>
			{children}
			{toastRegion === false ? null : <ToastRegion {...toastRegion} />}
		</ConfirmHost>
	);
	const inheritedIgnore = use(IgnorePressContext);
	const mergedLabels = useMergedLabels(labels);
	const content = (
		<LabelsContext value={mergedLabels}>
			<SystemIconsContext value={icons ?? inheritedIcons}>
				<IgnorePressContext value={confirmIgnorePressFor ?? inheritedIgnore}>{hosted}</IgnorePressContext>
			</SystemIconsContext>
		</LabelsContext>
	);
	return navigate === undefined ? (
		<>{content}</>
	) : (
		<NavigateContext value={navigate}>
			<RouterProvider navigate={navigate}>{content}</RouterProvider>
		</NavigateContext>
	);
};

export { UIProvider };
export type { Navigate, UILabels, UIProviderProps };
