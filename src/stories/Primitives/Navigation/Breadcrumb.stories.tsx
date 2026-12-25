import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import { Breadcrumb, BreadcrumbItem } from "../../../primitives/breadcrumb/Breadcrumb.tsx";

const meta = {
	component: Breadcrumb,
	tags: ["autodocs"],
	parameters: { controls: { include: ["maxItems", "itemsBeforeCollapse", "itemsAfterCollapse"] } },
} satisfies Meta<typeof Breadcrumb>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	// BreadcrumbProps.children 이 필수(옵셔널 아님)라 StoryObj 가 args 를 요구한다 —
	// render 가 실제 children 은 고정 JSX 로 그리므로(아래) 이 children 값 자체는 쓰이지
	// 않는다. maxItems 등 컨트롤 대상 prop 만 args 로 흘러간다(Pagination.stories.tsx 참고).
	args: { children: null },
	render: (args) => (
		<Breadcrumb {...args}>
			<BreadcrumbItem href="/">홈</BreadcrumbItem>
			<BreadcrumbItem href="/docs">문서</BreadcrumbItem>
			<BreadcrumbItem>현재 페이지</BreadcrumbItem>
		</Breadcrumb>
	),
};

export const Semantics: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Breadcrumb>
			<BreadcrumbItem href="/">홈</BreadcrumbItem>
			<BreadcrumbItem href="/docs">문서</BreadcrumbItem>
			<BreadcrumbItem>현재</BreadcrumbItem>
		</Breadcrumb>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// nav 랜드마크
		await expect(canvas.getByRole("navigation", { name: "현재 위치" })).toBeInTheDocument();
		// 링크 항목은 <a href>
		const homeLink = canvas.getByRole("link", { name: "홈" });
		await expect(homeLink).toHaveAttribute("href", "/");
		// 포커스 링은 outline-0(outline-none 함정 회피) — outline-0 이면 "solid", outline-none 이면 "none"
		await expect(getComputedStyle(homeLink).outlineStyle).not.toBe("none");
		// 현재 항목은 링크 아님 + aria-current="page"
		const current = canvas.getByText("현재");
		await expect(current.tagName).toBe("SPAN");
		await expect(current).toHaveAttribute("aria-current", "page");
		// 구분자는 항목 수-1, 전부 aria-hidden
		// li 의 직계 자식만 센다 — 안의 Icon(chevron_right) 은 접근명이 없어 스스로도
		// aria-hidden 을 부여하므로(Icon.tsx 데코레이티브 규칙) 전체 셀렉터로 세면 이중 계수된다.
		const hidden = canvasElement.querySelectorAll('li > span[aria-hidden="true"]');
		await expect(hidden.length).toBe(2);
	},
};

export const Collapse: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Breadcrumb maxItems={3}>
			<BreadcrumbItem href="/a">A</BreadcrumbItem>
			<BreadcrumbItem href="/b">B</BreadcrumbItem>
			<BreadcrumbItem href="/c">C</BreadcrumbItem>
			<BreadcrumbItem href="/d">D</BreadcrumbItem>
			<BreadcrumbItem>E</BreadcrumbItem>
		</Breadcrumb>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// 축약: A + 펼치기 버튼 + E 만 (B/C/D 숨김)
		await expect(canvas.queryByText("C")).toBeNull();
		const expand = canvas.getByRole("button", { name: "생략된 경로 펼치기" });
		// 펼치기 클릭 → 전체 노출
		await userEvent.click(expand);
		await expect(canvas.getByText("C")).toBeInTheDocument();
	},
};

/**
 * 회귀 가드 — 극단 collapse 파라미터에서 앞/뒤 슬라이스 겹침 clamp.
 * itemsBeforeCollapse(3) + itemsAfterCollapse(3) 가 전체 항목 수(4) 이상이면 clamp 가 없을 때
 * 앞 슬라이스 [0,3) 와 뒤 슬라이스 [1,4) 가 겹쳐 B·C 가 이중 렌더되고(총 7개 > 4), 파라미터가
 * 더 크면 slice(음수)로 앞쪽까지 되감긴다. clamp 후에는 항목이 중복 없이·전체(4)를 넘지 않아야 한다.
 */
export const CollapseClampExtreme: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Breadcrumb maxItems={3} itemsBeforeCollapse={3} itemsAfterCollapse={3}>
			<BreadcrumbItem href="/a">A</BreadcrumbItem>
			<BreadcrumbItem href="/b">B</BreadcrumbItem>
			<BreadcrumbItem href="/c">C</BreadcrumbItem>
			<BreadcrumbItem>D</BreadcrumbItem>
		</Breadcrumb>
	),
	play: async ({ canvasElement }) => {
		const nav = within(canvasElement).getByRole("navigation");
		// 브레드크럼 항목만 추린다(생략 버튼 제외): 링크 <a> + 현재 <span aria-current="page">
		const itemEls = [...nav.querySelectorAll<HTMLElement>("a, span[aria-current='page']")];
		const labels = itemEls.map((el) => el.textContent?.trim() ?? "");

		// 겹침으로 인한 중복 렌더가 없다 — 각 라벨은 최대 1회만 나타난다.
		const counts = new Map<string, number>();
		for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
		for (const [l, n] of counts) {
			await expect(n, `항목 "${l}" 가 ${n}회 렌더됨(슬라이스 겹침 중복)`).toBe(1);
		}
		// 렌더된 항목 수가 전체(4)를 넘지 않는다(clamp 전엔 6개로 초과).
		await expect(labels.length, "렌더 항목이 전체 항목 수를 초과").toBeLessThanOrEqual(4);
	},
};

/**
 * 회귀 가드 — 컨테이너 `...rest` 전달. 임의 `data-*`/`role` 이 루트 `<nav>` 에 도달하는지 단언한다.
 */
export const RestToRoot: Story = {
	args: { children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Breadcrumb data-testid="bc-root" data-foo="bar">
			<BreadcrumbItem href="/">홈</BreadcrumbItem>
			<BreadcrumbItem>현재</BreadcrumbItem>
		</Breadcrumb>
	),
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('[data-testid="bc-root"]') as HTMLElement;
		await expect(root).not.toBeNull();
		// 루트는 <nav> 이고 전달된 rest 속성이 그대로 도달한다
		await expect(root.tagName).toBe("NAV");
		await expect(root).toHaveAttribute("data-foo", "bar");
	},
};
