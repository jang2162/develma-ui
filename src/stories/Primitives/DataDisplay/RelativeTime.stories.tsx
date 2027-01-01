import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, userEvent, within } from "storybook/test";

import { Button } from "../../../primitives/Button.tsx";
import { RelativeTime } from "../../../primitives/relative-time/RelativeTime.tsx";
import { UIProvider } from "../../../UIProvider.tsx";
import { eventually } from "../../test-utils/eventually.ts";

const MINUTE = 60_000;

const meta: Meta<typeof RelativeTime> = {
	component: RelativeTime,
	tags: ["autodocs"],
	parameters: { controls: { include: ["variant"] } },
	argTypes: { variant: { control: "select", options: ["relative", "clock"] } },
};
export default meta;
type Story = StoryObj<typeof RelativeTime>;

export const Playground: Story = {
	args: { value: Date.now() - 3 * MINUTE },
	play: async ({ canvasElement, args }) => {
		const time = canvasElement.querySelector("time")!;
		await expect(time).toHaveTextContent("3분 전");
		await expect(time.dateTime).toBe(new Date(args.value).toISOString());
		await expect(time.title).toMatch(/^\d{4}년 \d{1,2}월 \d{1,2}일 (오전|오후) \d{1,2}:\d{2}$/);
	},
};

/** 그때와 지금을 붙들어 두고 글만 본다. */
const at = (now: string, run: () => void) => {
	const real = Date.now;
	Date.now = () => new Date(now).getTime();
	try {
		run();
	} finally {
		Date.now = real;
	}
};

const WORDS: [value: string, relative: string, clock: string][] = [
	["2027-01-01T16:47:00", "방금", "오후 4:47"],
	["2027-01-01T16:44:30", "3분 전", "오후 4:44"],
	["2027-01-01T15:47:31", "59분 전", "오후 3:47"],
	["2027-01-01T12:05:00", "4시간 전", "오후 12:05"],
	["2027-01-01T00:07:00", "16시간 전", "오전 12:07"],
	// 어제지만 하루가 안 지났다.
	["2026-12-31T23:00:00", "17시간 전", "12월 31일"],
	["2026-12-30T10:00:00", "2일 전", "12월 30일"],
	["2026-12-26T16:00:00", "6일 전", "12월 26일"],
	["2026-12-25T16:00:00", "12월 25일", "12월 25일"],
	// 해가 바뀌어도 반년 안이면 해를 안 적는다. 더 지나면 어느 해인지 모른다.
	["2026-07-10T09:00:00", "7월 10일", "7월 10일"],
	["2026-03-17T09:00:00", "2026. 3. 17.", "2026. 3. 17."],
	// 서버보다 조금 늦은 시계, 그리고 앞날
	["2027-01-01T16:48:10", "방금", "오후 4:48"],
	["2027-01-01T18:00:00", "오후 6:00", "오후 6:00"],
	["2027-01-04T09:00:00", "1월 4일", "1월 4일"],
];

export const Wording: Story = {
	parameters: { controls: { disable: true } },
	render: () => <div />,
	play: async ({ canvasElement }) => {
		const seen: string[][] = [];
		at("2027-01-01T16:47:30", () => {
			for (const [value] of WORDS) {
				const box = document.createElement("div");
				canvasElement.append(box);
				const root = createRoot(box);
				flushSync(() =>
					root.render(
						<>
							<RelativeTime value={value} />|<RelativeTime value={value} variant="clock" />
						</>,
					),
				);
				seen.push([value, ...box.textContent!.split("|")]);
				root.unmount();
				box.remove();
			}
		});
		await expect(seen).toEqual(WORDS);
	},
};

/** 화면을 열어 두면 글이 스스로 바뀐다. */
export const TurnsByItself: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Fresh />,
	play: async ({ canvasElement }) => {
		const time = canvasElement.querySelector("time")!;
		await expect(time).toHaveTextContent("방금");
		await eventually(() => expect(time).toHaveTextContent("1분 전"), 3000);
	},
};

const Fresh = () => {
	const [value] = useState(() => Date.now() - MINUTE + 1200);
	return <RelativeTime value={value} />;
};

/** 지금 기다리는 타이머와 그 길이. 짧은 것은 react-aria 나 시험 도구의 것이라 세지 않는다. */
const watchTimers = () => {
	const live = new Map<unknown, number>();
	const { setTimeout: set, clearTimeout: clear } = window;
	window.setTimeout = ((run: () => void, ms = 0, ...rest: unknown[]) => {
		const id = set(
			() => {
				live.delete(id);
				run();
			},
			ms,
			...rest,
		);
		if (ms > 1000) live.set(id, ms);
		return id;
	}) as unknown as typeof window.setTimeout;
	window.clearTimeout = ((id: number) => {
		live.delete(id);
		clear(id);
	}) as typeof window.clearTimeout;
	const stop = () => {
		window.setTimeout = set;
		window.clearTimeout = clear;
	};
	return { live, stop };
};

const HOW_MANY = 400;

const Crowd = ({ calls, only }: { calls: string[]; only?: number }) => {
	const [isOn, setOn] = useState(false);
	const [now] = useState(Date.now);
	const [labels] = useState(() => ({
		minutesAgo: (minutes: number) => {
			calls.push(`${minutes}분`);
			return `${minutes}분 전`;
		},
	}));
	return (
		<UIProvider labels={labels} toastRegion={false}>
			<Button label="바꾸기" onClick={() => setOn(!isOn)} />
			{isOn && only !== undefined ? <RelativeTime value={now - only * MINUTE} /> : null}
			{isOn && only === undefined
				? Array.from({ length: HOW_MANY }, (_, index) => (
						// 첫째만 곧 바뀌고 나머지는 20초 뒤부터다.
						<div key={index}>
							<RelativeTime
								value={index === 0 ? now - 2 * MINUTE + 2500 : now - (5 + (index % 40)) * MINUTE + 20_000 + index * 20}
							/>
						</div>
					))
				: null}
		</UIProvider>
	);
};

const calls: string[] = [];

/** 목록에 수백 개가 있어도 타이머는 하나이고, 때가 된 것만 다시 그린다. */
export const OneTimerForAll: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Crowd calls={calls} />,
	play: async ({ canvasElement }) => {
		const { live, stop } = watchTimers();
		try {
			const toggle = within(canvasElement).getByRole("button", { name: "바꾸기" });
			await userEvent.click(toggle);
			await expect(canvasElement.querySelectorAll("time")).toHaveLength(HOW_MANY);
			await expect(live.size).toBe(1);
			await expect([...live.values()][0]).toBeLessThanOrEqual(60_000);

			calls.length = 0;
			const first = canvasElement.querySelector("time")!;
			await expect(first).toHaveTextContent("1분 전");
			await eventually(() => expect(first).toHaveTextContent("2분 전"), 4000);
			await expect(new Set(calls)).toEqual(new Set(["2분"]));
			// 다음 것을 기다리는 타이머도 하나다.
			await expect(live.size).toBe(1);

			await userEvent.click(toggle);
			await expect(live.size).toBeLessThanOrEqual(1);
		} finally {
			stop();
		}
	},
};

/** 컴퓨터가 잠들면 타이머도 멈춘다. 한 시간 뒤에 바뀔 글도 1분마다 살펴, 깨어난 뒤에 오래 낡아 있지 않게 한다. */
export const NeverSleepsLong: Story = {
	parameters: { controls: { disable: true } },
	render: () => <Crowd calls={calls} only={180} />,
	play: async ({ canvasElement }) => {
		const { live, stop } = watchTimers();
		try {
			await userEvent.click(within(canvasElement).getByRole("button", { name: "바꾸기" }));
			await expect(canvasElement.querySelector("time")).toHaveTextContent("3시간 전");
			await expect([...live.values()]).toEqual([60_000]);
		} finally {
			stop();
		}
	},
};

/** 못 읽는 값이 화면을 통째로 무너뜨리지 않는다. */
export const UnreadableValue: Story = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<RelativeTime value="언젠가" />
			<RelativeTime value={Number.NaN} data-testid="empty" />
		</>
	),
	play: async ({ canvasElement }) => {
		const time = within(canvasElement).getByText("언젠가");
		await expect(time).not.toHaveAttribute("datetime");
		await expect(within(canvasElement).getByTestId("empty")).toBeEmptyDOMElement();
	},
};
