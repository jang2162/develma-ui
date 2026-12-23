import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { DENSITIES } from "../../theme/density.ts";
import { plainValue } from "../test-utils/engine.ts";

/** 글자 역할 다섯이 크기 3단계를 따라가는가. */
const ROLES = ["text-sub", "text-base", "text-title", "text-heading", "text-display"] as const;

const EXPECTED = {
	compact: ["12px/18px/400", "13px/19.5px/400", "14px/18.2px/600", "16px/20.8px/600", "22px/28.6px/600"],
	regular: ["12px/18px/400", "14px/21px/400", "16px/20.8px/600", "20px/26px/600", "28px/36.4px/600"],
	comfortable: ["14px/21px/400", "16px/24px/400", "18px/23.4px/600", "24px/31.2px/600", "32px/41.6px/600"],
} as const;

const meta: Meta = {
	render: () => (
		<div>
			{DENSITIES.map((density) => (
				<div key={density} data-ui-density={density}>
					{ROLES.map((role) => (
						<p key={role} data-testid={`${density}-${role}`} className={role}>
							{density} {role} 가나다 ABC
						</p>
					))}
				</div>
			))}
		</div>
	),
};
export default meta;

export const RolesFollowDensity: StoryObj = {
	play: async ({ canvas }) => {
		for (const density of DENSITIES) {
			const measured = ROLES.map((role) => {
				const style = getComputedStyle(canvas.getByTestId(`${density}-${role}`));
				return `${style.fontSize}/${plainValue(style.lineHeight)}/${style.fontWeight}`;
			});
			await expect({ density, measured }).toEqual({ density, measured: [...EXPECTED[density]] });
		}
	},
};
