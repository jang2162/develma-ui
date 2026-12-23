import "virtual:ui-components.css";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { TextInput } from "../../primitives/input/TextInput.tsx";
import { inkOf } from "../test-utils/inkOf.ts";

/**
 * 브라우저가 그리는 입력(날짜, 시각, 색, 파일)이 다른 입력과 나란한가.
 *
 * **엔진마다 다르게 깨진다.** WebKit 은 `min-height` 로 키운 날짜 입력의 글자를 위에 붙인다. `pnpm test:webkit`,
 * `pnpm test:firefox` 로 함께 본다.
 */
const meta: Meta = { parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const DATES = [
	["date", "2026-12-22"],
	["time", "14:30"],
	["datetime-local", "2026-12-22T14:30"],
	["month", "2026-12"],
	["week", "2026-W52"],
	["number", "2026"],
] as const;

const SIZES = ["", "ui-input--sm"] as const;

export const TextIsCentered: Story = {
	render: () => (
		<div style={{ display: "grid", gap: 8, width: 320 }}>
			{SIZES.map((size) => (
				<div key={size} data-row={`css ${size}`} style={{ display: "grid", gap: 8, justifyItems: "start" }}>
					<input className={`ui-input ${size}`} aria-label="견줄 것" defaultValue="2026" />
					{DATES.map(([type, value]) => (
						<input key={type} type={type} className={`ui-input ${size}`} aria-label={type} defaultValue={value} />
					))}
				</div>
			))}
			<div data-row="react" style={{ display: "grid", gap: 8, justifyItems: "start" }}>
				<TextInput aria-label="견줄 것" defaultValue="2026" />
				{DATES.map(([type, value]) => (
					<TextInput key={type} type={type} aria-label={type} defaultValue={value} />
				))}
			</div>
		</div>
	),
	play: async ({ canvasElement }) => {
		for (const row of canvasElement.querySelectorAll<HTMLElement>("[data-row]")) {
			const [text, ...others] = [...row.children] as HTMLElement[];
			const base = await inkOf(text!);
			if (base === null) return;
			await expect(base.middle, `${row.dataset["row"]}: 견줄 글자를 못 찾았다`).toBeGreaterThan(0);
			for (const [index, other] of others.entries()) {
				const name = `${row.dataset["row"]} ${DATES[index]![0]}`;
				const ink = await inkOf(other);
				await expect(Math.abs(ink!.middle - base.middle), `${name}: 글자의 가운데가 어긋났다`).toBeLessThanOrEqual(1.5);
				await expect(other.getBoundingClientRect().height, `${name}: 높이`).toBe(text!.getBoundingClientRect().height);
			}
		}
	},
};

/** 색 입력은 고른 색이 보여야 한다. 좌우 여백이 폭보다 크면 빈 상자만 남는다. */
export const ColorIsVisible: Story = {
	render: () => (
		<div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
			<input type="color" className="ui-input" aria-label="색" defaultValue="#00708c" />
			<input type="color" className="ui-input ui-input--sm" aria-label="작은 색" defaultValue="#00708c" />
			<TextInput type="color" aria-label="React 색" defaultValue="#00708c" />
		</div>
	),
	play: async ({ canvasElement }) => {
		for (const [index, box] of ([...canvasElement.firstElementChild!.children] as HTMLElement[]).entries()) {
			const ink = await inkOf(box);
			if (ink === null) return;
			await expect(ink.has(0, 112, 140), `${index}번째: 고른 색이 안 보인다`).toBe(true);
			await expect(box.getBoundingClientRect().height).toBe([36, 32, 36][index]);
		}
	},
};

export const FileHeight: Story = {
	render: () => (
		<div style={{ display: "grid", gap: 8 }}>
			<input type="file" className="ui-input" aria-label="파일" />
			<input type="file" className="ui-input ui-input--sm" aria-label="작은 파일" />
		</div>
	),
	play: async ({ canvasElement }) => {
		const heights = [...canvasElement.querySelectorAll("input")].map((input) => input.getBoundingClientRect().height);
		await expect(heights).toEqual([36, 32]);
	},
};
