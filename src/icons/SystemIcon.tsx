/*
 * 부품이 쓰는 아이콘. 그림은 lucide 1.33.0(https://lucide.dev)의 것이다.
 *
 * ISC License. Copyright (c) 2026 Lucide Icons and Contributors.
 * 일부는 Feather 에서 왔다. MIT License. Copyright (c) 2013-present Cole Bemis.
 * 전문은 저장소의 NOTICE.md 에 있다.
 */
import { createContext, type ReactNode, useContext } from "react";

import { Icon, type IconSvgProps } from "../primitives/Icon.tsx";

/** `UIProvider` 가 바꾼 내장 아이콘: 이름 → `<svg>`. */
const SystemIconsContext = createContext<Readonly<Record<string, ReactNode>>>({});

const SHAPES = {
	arrowDown: (
		<>
			<path d="M12 5v14" />
			<path d="m19 12-7 7-7-7" />
		</>
	),
	arrowUp: (
		<>
			<path d="m5 12 7-7 7 7" />
			<path d="M12 19V5" />
		</>
	),
	ban: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M4.929 4.929 19.07 19.071" />
		</>
	),
	calendar: (
		<>
			<path d="M8 2v3" />
			<path d="M16 2v3" />
			<rect x="3" y="3" width="18" height="18" rx="2" />
			<path d="M3 9h18" />
		</>
	),
	check: <path d="M20 6 9 17l-5-5" />,
	chevronDown: <path d="m6 9 6 6 6-6" />,
	chevronLeft: <path d="m15 18-6-6 6-6" />,
	chevronRight: <path d="m9 18 6-6-6-6" />,
	chevronsLeft: (
		<>
			<path d="m11 17-5-5 5-5" />
			<path d="m18 17-5-5 5-5" />
		</>
	),
	chevronsRight: (
		<>
			<path d="m6 17 5-5-5-5" />
			<path d="m13 17 5-5-5-5" />
		</>
	),
	chevronsUpDown: (
		<>
			<path d="m7 15 5 5 5-5" />
			<path d="m7 9 5-5 5 5" />
		</>
	),
	clock: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 6v6l4 2" />
		</>
	),
	close: (
		<>
			<path d="M18 6 6 18" />
			<path d="m6 6 12 12" />
		</>
	),
	cloudOff: (
		<>
			<path d="M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057" />
			<path d="M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78" />
			<path d="m2 2 20 20" />
		</>
	),
	copy: (
		<>
			<rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
			<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
		</>
	),
	error: (
		<>
			<circle cx="12" cy="12" r="10" />
			<line x1="12" x2="12" y1="8" y2="12" />
			<line x1="12" x2="12.01" y1="16" y2="16" />
		</>
	),
	externalLink: (
		<>
			<path d="M15 3h6v6" />
			<path d="M10 14 21 3" />
			<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
		</>
	),
	eye: (
		<>
			<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
			<circle cx="12" cy="12" r="3" />
		</>
	),
	eyeOff: (
		<>
			<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
			<path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
			<path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
			<path d="m2 2 20 20" />
		</>
	),
	file: (
		<>
			<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
			<path d="M14 2v5a1 1 0 0 0 1 1h5" />
		</>
	),
	grip: (
		<>
			<circle cx="9" cy="12" r="1" />
			<circle cx="9" cy="5" r="1" />
			<circle cx="9" cy="19" r="1" />
			<circle cx="15" cy="12" r="1" />
			<circle cx="15" cy="5" r="1" />
			<circle cx="15" cy="19" r="1" />
		</>
	),
	info: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-4" />
			<path d="M12 8h.01" />
		</>
	),
	loader: <path d="M21 12a9 9 0 1 1-6.219-8.56" />,
	lock: (
		<>
			<rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
			<path d="M7 11V7a5 5 0 0 1 10 0v4" />
		</>
	),
	maximize: (
		<>
			<path d="M15 3h6v6" />
			<path d="m21 3-7 7" />
			<path d="m3 21 7-7" />
			<path d="M9 21H3v-6" />
		</>
	),
	minimize: (
		<>
			<path d="m14 10 7-7" />
			<path d="M20 10h-6V4" />
			<path d="m3 21 7-7" />
			<path d="M4 14h6v6" />
		</>
	),
	minus: <path d="M5 12h14" />,
	more: (
		<>
			<circle cx="12" cy="12" r="1" />
			<circle cx="19" cy="12" r="1" />
			<circle cx="5" cy="12" r="1" />
		</>
	),
	pencil: (
		<>
			<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
			<path d="m15 5 4 4" />
		</>
	),
	plus: (
		<>
			<path d="M5 12h14" />
			<path d="M12 5v14" />
		</>
	),
	search: (
		<>
			<path d="m21 21-4.34-4.34" />
			<circle cx="11" cy="11" r="8" />
		</>
	),
	searchOff: (
		<>
			<path d="m13.5 8.5-5 5" />
			<path d="m8.5 8.5 5 5" />
			<circle cx="11" cy="11" r="8" />
			<path d="m21 21-4.3-4.3" />
		</>
	),
	success: (
		<>
			<circle cx="12" cy="12" r="10" />
			<path d="m9 12 2 2 4-4" />
		</>
	),
	trendingDown: (
		<>
			<path d="M16 17h6v-6" />
			<path d="m22 17-8.5-8.5-5 5L2 7" />
		</>
	),
	trendingFlat: (
		<>
			<path d="M18 8L22 12L18 16" />
			<path d="M2 12H22" />
		</>
	),
	trendingUp: (
		<>
			<path d="M16 7h6v6" />
			<path d="m22 7-8.5 8.5-5-5L2 17" />
		</>
	),
	redo: (
		<>
			<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
			<path d="M21 3v5h-5" />
		</>
	),
	undo: (
		<>
			<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
			<path d="M3 3v5h5" />
		</>
	),
	upload: (
		<>
			<path d="M12 3v12" />
			<path d="m17 8-5-5-5 5" />
			<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
		</>
	),
	user: (
		<>
			<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
			<circle cx="12" cy="7" r="4" />
		</>
	),
	warning: (
		<>
			<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
			<path d="M12 9v4" />
			<path d="M12 17h.01" />
		</>
	),
} satisfies Record<string, ReactNode>;

type SYSTEM_ICON = keyof typeof SHAPES;

const SYSTEM_ICONS = Object.keys(SHAPES) as SYSTEM_ICON[];

type SystemIconProps = {
	/** 내장 아이콘의 이름 */
	name: SYSTEM_ICON;
} & Omit<IconSvgProps, "children">;

/**
 * 부품이 쓰는 내장 아이콘. 아이콘 묶음이 따로 없는 앱도 화살표나 닫기 같은 것을 이것으로 그린다.
 *
 * 없는 그림은 `Icon` 에 자기 SVG 를 넣는다. 모양을 바꾸려면 `UIProvider` 의 `icons` 를 쓴다.
 *
 * @example
 * ```tsx
 * <IconButton icon={<SystemIcon name="arrowUp" />} label="위로" />
 * ```
 */
const SystemIcon = ({ name, ...rest }: SystemIconProps) => {
	const replaced = useContext(SystemIconsContext)[name];

	return (
		<Icon {...rest} data-icon={name}>
			{replaced ?? (
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth={1.75}
					strokeLinecap="round"
					strokeLinejoin="round"
					// 클래스가 있어야 앱의 `svg { … }` 규칙에서 떨어진다.
					className="ui:size-full"
				>
					{SHAPES[name]}
				</svg>
			)}
		</Icon>
	);
};

export { SYSTEM_ICONS, SystemIcon, SystemIconsContext };
export type { SYSTEM_ICON, SystemIconProps };
