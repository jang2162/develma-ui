import type { ReactNode } from "react";
import { within } from "storybook/test";

import { DENSITIES, type Density } from "../../theme/density.ts";
import { UIScope } from "../../UIScope.tsx";

/** 같은 것을 크기 3단계로 그린다. */
const DensityRows = ({ children }: { children: ReactNode }) => (
	<>
		{DENSITIES.map((density) => (
			<UIScope key={density} density={density}>
				<div
					data-testid={`density-${density}`}
					style={{ display: "flex", gap: 8, padding: 8, alignItems: "flex-start" }}
				>
					{children}
				</div>
			</UIScope>
		))}
	</>
);

/** 크기마다 한 번씩 재서 `[촘촘, 기본, 넉넉]` 으로 돌려준다. `docs/guides/design-system.md` 의 표와 같은 순서다. */
const readDensities = <T,>(root: HTMLElement, read: (row: ReturnType<typeof within>, density: Density) => T): T[] =>
	DENSITIES.map((density) => read(within(within(root).getByTestId(`density-${density}`)), density));

/** `36px/14px/16px/6px` 꼴 — 높이/글자/왼쪽 여백/모서리. */
const boxOf = (element: Element): string => {
	const style = getComputedStyle(element);
	return [
		`${Math.round(element.getBoundingClientRect().height * 100) / 100}px`,
		style.fontSize,
		`${Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.borderLeftWidth)}px`,
		style.borderTopLeftRadius,
	].join("/");
};

export { boxOf, DensityRows, readDensities };
