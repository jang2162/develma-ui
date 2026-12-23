import { expect, userEvent } from "storybook/test";

import { settleTransitions } from "./settleTransitions.ts";
import { TRANSPARENT, uiColor } from "./uiColor.ts";

/** 고른 항목 — 옅은 강조색 바탕, 강조 글자, 600. 올려도 그대로다. */
const expectSelectedLook = async (element: HTMLElement, label = "고른 항목") => {
	const read = async () => {
		await settleTransitions(element);
		const style = getComputedStyle(element);
		return {
			background: style.backgroundColor,
			overlay: style.backgroundImage,
			color: style.color,
			weight: style.fontWeight,
		};
	};
	const expected = {
		background: uiColor("accent-soft", element.parentElement!),
		overlay: "none",
		color: uiColor("accent-text", element.parentElement!),
		weight: "600",
	};
	expect(await read(), label).toEqual(expected);
	await userEvent.hover(element);
	expect(await read(), `${label} + 올림`).toEqual(expected);
	await userEvent.unhover(element);
};

/** 고르지 않은 항목 — 바탕이 없고, 올리면 바탕을 갈지 않고 위에 겹친다. */
const expectHoverOverlay = async (element: HTMLElement, label = "고르지 않은 항목", background = TRANSPARENT) => {
	await settleTransitions(element);
	expect(getComputedStyle(element).backgroundColor, `${label} 바탕`).toBe(background);
	expect(getComputedStyle(element).backgroundImage, `${label} 쉴 때`).toBe("none");
	await userEvent.hover(element);
	await settleTransitions(element);
	expect(getComputedStyle(element).backgroundColor, `${label} 올렸을 때 바탕`).toBe(background);
	expect(getComputedStyle(element).backgroundImage, `${label} 올렸을 때`).toContain("linear-gradient");
	await userEvent.unhover(element);
	await settleTransitions(element);
	expect(getComputedStyle(element).backgroundImage, `${label} 떼었을 때`).toBe("none");
};

export { expectHoverOverlay, expectSelectedLook };
