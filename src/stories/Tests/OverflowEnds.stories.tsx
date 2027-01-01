import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, userEvent, waitFor } from "storybook/test";

import { DocTabList } from "../../components/doc-tabs/DocTabList.tsx";
import { Button } from "../../primitives/Button.tsx";
import { Tab, TabList, Tabs } from "../../primitives/tabs/Tabs.tsx";

/**
 * 가로로 미는 탭 띠는 더 있는 쪽의 끝을 흐린다(`src/overflow-ends.ts`). 막대를 숨겨 두어 흐린 끝이 더 있다는 유일한 표시다.
 *
 * 흐린 자리는 32px 이다. 고른 탭과 키보드로 온 탭은 그 안쪽에 선다.
 */
const meta: Meta = { tags: ["!autodocs"], parameters: { controls: { disable: true } } };
export default meta;
type Story = StoryObj;

const FADE = 32;
const NAMES = ["개요", "멤버와 권한", "연결된 저장소", "알림 설정", "결제와 사용량", "보안"];

const STRIPS = {
	Tabs: (names: string[]) => (
		<TabList aria-label="Tabs">
			{names.map((name) => (
				<Tab key={name} id={name}>
					{name}
				</Tab>
			))}
		</TabList>
	),
	DocTabList: (names: string[]) => (
		<DocTabList label="DocTabList" items={names} getKey={String} getText={String} onClose={() => {}} />
	),
};
type Kind = keyof typeof STRIPS;

const Demo = ({ kind }: { kind: Kind }) => {
	const [count, setCount] = useState(NAMES.length);
	const [selected, setSelected] = useState(NAMES[0]!);
	return (
		<div style={{ width: 300 }}>
			<Tabs selectedKey={selected} onSelectionChange={(key) => setSelected(String(key))} keyboardActivation="manual">
				{STRIPS[kind](NAMES.slice(0, count))}
			</Tabs>
			{[2, NAMES.length].map((next) => (
				<Button key={next} label={`${kind} ${next}개`} onClick={() => setCount(next)} />
			))}
			{NAMES.map((name) => (
				<Button key={name} label={`${kind} ${name} 고르기`} onClick={() => setSelected(name)} />
			))}
		</div>
	);
};

const KINDS = Object.keys(STRIPS) as Kind[];

/** 어느 쪽이 흐린가 */
const fadedSides = (strip: HTMLElement) => {
	const { maskImage } = getComputedStyle(strip);
	if (maskImage === "none" || !maskImage.includes("32px")) return "";
	return strip.dataset.more;
};

export const FadesWhereMore: Story = {
	render: () => (
		<>
			{KINDS.map((kind) => (
				<Demo key={kind} kind={kind} />
			))}
		</>
	),
	play: async () => {
		const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
		for (const kind of KINDS) {
			const strip = screen.getByRole("tablist", { name: kind });
			const becomes = (sides: string) =>
				waitFor(() => expect(fadedSides(strip), `${kind}: 흐린 쪽`).toBe(sides), { timeout: 3000 });
			/** 탭의 양 끝이 띠의 끝에서 얼마나 안쪽인가 */
			const inside = (tab: Element) => {
				const [outer, inner] = [strip, tab.closest("[data-doc-tab]") ?? tab].map((each) =>
					each.getBoundingClientRect(),
				);
				return Math.min(inner!.left - outer!.left, outer!.right - inner!.right);
			};

			await becomes("end");
			await press(`${kind} ${NAMES[3]} 고르기`);
			await becomes("both");
			const chosen = strip.querySelector('[role="tab"][aria-selected="true"]')!;
			await expect(inside(chosen), `${kind}: 고른 탭`).toBeGreaterThanOrEqual(FADE - 1);

			// 키보드로만 옮긴다. 고르지 않으므로 포커스만 간다.
			(chosen as HTMLElement).focus();
			await userEvent.keyboard("{ArrowRight}");
			await waitFor(() => expect(document.activeElement).not.toBe(chosen));
			await waitFor(() =>
				expect(inside(document.activeElement!), `${kind}: 포커스가 온 탭`).toBeGreaterThanOrEqual(FADE - 1),
			);

			await press(`${kind} ${NAMES.at(-1)} 고르기`);
			await becomes("start");
			// 다 들어가면 흐리지 않는다.
			await press(`${kind} ${NAMES[0]} 고르기`);
			await press(`${kind} 2개`);
			await becomes("");
			await press(`${kind} ${NAMES.length}개`);
			await becomes("end");
		}
	},
};

/** 띠보다 넓은 탭을 골라도 이름의 앞이 보인다. */
export const WiderThanStrip: Story = {
	render: () => (
		<div style={{ width: 120 }}>
			{KINDS.map((kind) => (
				<Tabs key={kind} defaultSelectedKey="이름이 아주 긴 둘째 탭입니다">
					{STRIPS[kind](["하나", "이름이 아주 긴 둘째 탭입니다", "셋"])}
				</Tabs>
			))}
		</div>
	),
	play: async () => {
		for (const kind of KINDS) {
			const strip = screen.getByRole("tablist", { name: kind });
			await waitFor(async () => {
				const tab = strip.querySelector('[role="tab"][aria-selected="true"]')!.getBoundingClientRect();
				await expect(tab.left - strip.getBoundingClientRect().left, kind).toBeCloseTo(FADE, 0);
			});
		}
	},
};
