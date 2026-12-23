import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { Step, Steps } from "../../../primitives/steps/Steps.tsx";

const meta = {
	component: Steps,
	tags: ["autodocs"],
	parameters: { controls: { include: ["current", "orientation"] } },
	argTypes: { current: { control: "number" }, orientation: { control: "select", options: ["horizontal", "vertical"] } },
} satisfies Meta<typeof Steps>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
	// StepsProps.children 이 필수(옵셔널 아님)라 StoryObj 가 args 를 요구한다 —
	// render 가 실제 children 은 고정 JSX 로 그리므로(아래) 이 children 값 자체는 쓰이지
	// 않는다(Breadcrumb.stories.tsx 참고).
	args: { current: 1, children: null },
	render: (args) => (
		<Steps {...args}>
			<Step>주문</Step>
			<Step>결제</Step>
			<Step>완료</Step>
		</Steps>
	),
};

export const DerivedStatus: Story = {
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Steps current={1} aria-label="진행">
			<Step>완료된 단계</Step>
			<Step>현재 단계</Step>
			<Step>대기 단계</Step>
		</Steps>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// index<current(0) = complete → check 아이콘(번호 아님)
		const completeLi = canvas.getByText("완료된 단계").closest("li") as HTMLElement;
		await expect(completeLi.querySelector('[data-icon="check"]')).not.toBeNull();
		// complete 는 aria-current 없음(current 전용 배타성 — complete 에도 부여되는 회귀 방지)
		await expect(completeLi).not.toHaveAttribute("aria-current");
		// index===current(1) = current → aria-current="step"
		const currentLi = canvas.getByText("현재 단계").closest("li") as HTMLElement;
		await expect(currentLi).toHaveAttribute("aria-current", "step");
		// index>current(2) = pending → 번호 "3", aria-current 없음
		const pendingLi = canvas.getByText("대기 단계").closest("li") as HTMLElement;
		await expect(pendingLi).not.toHaveAttribute("aria-current");
		await expect(pendingLi.textContent).toContain("3");
	},
};

export const ErrorState: Story = {
	// StepsProps.children 이 필수라 StoryObj 가 args 를 요구한다(위 DerivedStatus 참고) — render 가
	// 실제 children 을 고정 JSX 로 그리므로 이 값 자체는 쓰이지 않는다.
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Steps current={1}>
			<Step>완료</Step>
			<Step error>실패한 단계</Step>
			<Step>대기</Step>
		</Steps>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const errorLi = canvas.getByText("실패한 단계").closest("li") as HTMLElement;
		// error 는 error 아이콘(번호 아님) — 색 단독 아님
		await expect(errorLi.querySelector('[data-icon="error"]')).not.toBeNull();
	},
};

export const ErrorAtCurrent: Story = {
	// error 이면서 동시에 current 인 단계 — aria-current="step" 를 잃지 않아야 한다(실제 버그 회귀 가드).
	// StepsProps.children 이 필수라 args 가 필요하지만 render 가 고정 JSX 로 그리므로 값 자체는 안 쓰인다.
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Steps current={1}>
			<Step>완료</Step>
			<Step error>진행 중 오류</Step>
			<Step>대기</Step>
		</Steps>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		const errorLi = canvas.getByText("진행 중 오류").closest("li") as HTMLElement;
		// error 오버레이는 유지된다: error 아이콘(번호 아님) — 색 단독 아님
		await expect(errorLi.querySelector('[data-icon="error"]')).not.toBeNull();
		// 핵심 회귀: error 여도 현재 위치이므로 aria-current="step" 를 잃지 않는다.
		// deriveStatus 가 "error" 를 돌려줘 status!=="current" 여도, aria-current 는
		// index===current 로 독립 판정해야 한다(수정 전엔 이 단언이 FAIL — 스크린리더가 위치를 잃는다).
		await expect(errorLi).toHaveAttribute("aria-current", "step");
		// 대조: current 가 아닌 다른 단계엔 aria-current 가 없다(오탐 방지)
		const doneLi = canvas.getByText("완료").closest("li") as HTMLElement;
		await expect(doneLi).not.toHaveAttribute("aria-current");
	},
};

export const Vertical: Story = {
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<div className="flex gap-8">
			<Steps current={1} orientation="vertical" aria-label="세로">
				<Step>하나</Step>
				<Step>둘</Step>
				<Step>셋</Step>
			</Steps>
			<Steps current={1} orientation="horizontal" aria-label="가로">
				<Step>하나</Step>
				<Step>둘</Step>
				<Step>셋</Step>
			</Steps>
		</div>
	),
	play: async ({ canvasElement }) => {
		const vertical = canvasElement.querySelector<HTMLElement>('ol[aria-label="세로"]') as HTMLElement;
		const horizontal = canvasElement.querySelector<HTMLElement>('ol[aria-label="가로"]') as HTMLElement;
		// vertical → 컬럼, horizontal → 로우 (orientation 분기가 실제 flex-direction 을 바꾼다)
		await expect(getComputedStyle(vertical).flexDirection).toBe("column");
		await expect(getComputedStyle(horizontal).flexDirection).toBe("row");
	},
};

const onStepChange = fn();
export const Clickable: Story = {
	// StepsProps.children 이 필수라 StoryObj 가 args 를 요구한다(위 DerivedStatus 참고) — render 가
	// 실제 children 을 고정 JSX 로 그리므로 이 값 자체는 쓰이지 않는다.
	args: { current: 2, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Steps current={2} onStepChange={onStepChange}>
			<Step>완료1</Step>
			<Step>완료2</Step>
			<Step>현재</Step>
			<Step>대기</Step>
		</Steps>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		// complete 단계는 버튼 → 클릭 시 onStepChange(index)
		onStepChange.mockClear();
		await userEvent.click(canvas.getByRole("button", { name: /완료1/ }));
		await expect(onStepChange).toHaveBeenCalledWith(0);
		// pending 단계(대기)는 버튼 아님
		await expect(canvas.queryByRole("button", { name: /대기/ })).toBeNull();
		// clickable step 의 포커스 링은 outline-0 → outline-style 이 살아있어야(solid) 포커스 시
		// data-focus-visible:outline-2 가 실제 링을 그린다. outline-none 이면 style 이 none 으로
		// 고정돼 링이 안 보인다(`.ruler/30-package.md`). getComputedStyle 로 절대 대조.
		const btn = canvas.getByRole("button", { name: /완료1/ });
		await expect(getComputedStyle(btn).outlineStyle).toBe("solid");
	},
};

/**
 * 회귀 가드 — 컨테이너 `...rest` 전달(Pagination 과 일관). 임의 `data-*`/`role` 이
 * 루트 `<ol>` 에 도달하는지 단언한다(수정 전엔 rest 미배선으로 FAIL).
 */
export const RestToRoot: Story = {
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<Steps current={1} data-testid="steps-root" data-foo="bar" role="group">
			<Step>하나</Step>
			<Step>둘</Step>
		</Steps>
	),
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('[data-testid="steps-root"]') as HTMLElement;
		await expect(root).not.toBeNull();
		// 루트는 <ol> 이고, 전달된 rest 속성이 그대로 도달한다
		await expect(root.tagName).toBe("OL");
		await expect(root).toHaveAttribute("data-foo", "bar");
		await expect(root).toHaveAttribute("role", "group");
	},
};

const onAnyStep = fn();

/** `allowsAnyStep` 이면 아직 안 간 단계로도 간다. `isDisabled` 인 단계만 막힌다. 오류가 난 지난 단계로는 언제나 돌아간다. */
export const AnyStep: Story = {
	args: { current: 1, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<Steps current={1} onStepChange={onAnyStep} allowsAnyStep aria-label="아무 단계">
				<Step error>에이전트</Step>
				<Step>공통</Step>
				<Step isDisabled>스택</Step>
				<Step>확인</Step>
			</Steps>
			<Steps current={1} onStepChange={onAnyStep} aria-label="지나온 단계">
				<Step error>이름</Step>
				<Step>주소</Step>
				<Step>끝</Step>
			</Steps>
		</>
	),
	play: async ({ canvasElement }) => {
		onAnyStep.mockClear();
		const names = (label: string) =>
			within(within(canvasElement).getByRole("list", { name: label }))
				.getAllByRole("button")
				.map((button) => button.textContent);
		await expect(names("아무 단계")).toEqual(["에이전트", "2공통", "4확인"]);
		await expect(names("지나온 단계")).toEqual(["이름", "2주소"]);
		await userEvent.click(within(canvasElement).getByRole("button", { name: "확인" }));
		await expect(onAnyStep).toHaveBeenCalledWith(3);
	},
};

const GUIDE = [
	["에이전트", "지침을 받을 도구를 고릅니다"],
	["공통", "모든 프로젝트의 규칙"],
	["스택", "쓰는 도구에 맞는 규칙"],
	["스킬", "필요할 때 부르는 절차"],
	["확인", undefined],
] as const;

/**
 * 자리가 모자라면 지금 단계의 글만 보이고 나머지는 동그라미만 남는다. 넘치지도, 글이 한 글자씩 접히지도 않는다. 낭독기에는
 * 이름이 그대로 있다. 제목과 설명은 왼쪽이 맞는다.
 */
export const Narrow: Story = {
	args: { current: 0, children: null },
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			{[0, 2, 4].map((current) => (
				<div key={current} style={{ width: 358, marginBottom: 16 }}>
					<Steps current={current} onStepChange={() => {}} aria-label={`좁은 ${current}`}>
						{GUIDE.map(([name, description]) => (
							<Step key={name} description={description}>
								{name}
							</Step>
						))}
					</Steps>
				</div>
			))}
			<div style={{ width: 1000 }}>
				<Steps current={2} onStepChange={() => {}} aria-label="넓은">
					{GUIDE.map(([name, description]) => (
						<Step key={name} description={description}>
							{name}
						</Step>
					))}
				</Steps>
			</div>
		</>
	),
	play: async ({ canvasElement }) => {
		for (const current of [0, 2, 4]) {
			const list = within(canvasElement).getByRole("list", { name: `좁은 ${current}` });
			await expect(list.scrollWidth, `${current} 에서 넘쳤다`).toBeLessThanOrEqual(358);
			for (const [index, [name]] of GUIDE.entries()) {
				const label = within(list).getByText(name).getBoundingClientRect();
				const hidden = within(list).getByText(name).parentElement!.getBoundingClientRect().width <= 1;
				await expect(hidden, `${current} 의 ${name}`).toBe(index !== current);
				if (!hidden) await expect(label.height, "제목이 접혔다").toBeLessThan(30);
			}
			// 이름은 남는다.
			await expect(within(list).getByRole("button", { name: /에이전트/ })).toBeInTheDocument();
		}
		const wide = within(canvasElement).getByRole("list", { name: "넓은" });
		await expect(wide.scrollWidth).toBeLessThanOrEqual(1000);
		for (const [name, description] of GUIDE.slice(0, 3)) {
			const range = document.createRange();
			const leftOf = (text: string) => {
				range.selectNodeContents(within(wide).getByText(text));
				return range.getBoundingClientRect().left;
			};
			await expect(leftOf(name), `${name} 의 제목과 설명이 어긋났다`).toBeCloseTo(leftOf(description!), 0);
		}
	},
};

/** 내용에 맞춰 줄어드는 상자 안에서도 지금 단계의 글이 읽힌다. */
export const ShrinkToFit: StoryObj = {
	parameters: { controls: { disable: true } },
	render: () => (
		<>
			<div data-testid="inline" style={{ display: "inline-block" }}>
				<Steps current={1}>
					<Step>정보</Step>
					<Step>확인</Step>
					<Step>완료</Step>
				</Steps>
			</div>
			<div style={{ width: 200 }}>
				<div data-testid="tight" style={{ display: "flex" }}>
					<Steps current={1}>
						<Step>정보</Step>
						<Step>확인</Step>
						<Step>완료</Step>
					</Steps>
				</div>
			</div>
		</>
	),
	play: async ({ canvas }) => {
		const inline = canvas.getByTestId("inline");
		await expect(inline.getBoundingClientRect().width).toBeGreaterThan(200);
		await expect(within(inline).getByText("확인").getBoundingClientRect().width).toBeGreaterThan(20);
		// 최소 폭이 아니다. 더 좁은 자리에서는 넘치지 않고 줄어든다.
		await expect(canvas.getByTestId("tight").scrollWidth).toBeLessThanOrEqual(200);
	},
};
