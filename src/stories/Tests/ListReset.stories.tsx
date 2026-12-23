import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { List } from "../../components/list/List.tsx";
import { ListItem } from "../../components/list/ListItem.tsx";
import { Sidebar } from "../../components/sidebar/Sidebar.tsx";
import { SidebarItem } from "../../components/sidebar/SidebarItem.tsx";
import { SidebarNav } from "../../components/sidebar/SidebarNav.tsx";
import { Timeline } from "../../components/timeline/Timeline.tsx";
import { TimelineItem } from "../../components/timeline/TimelineItem.tsx";
import { Anchor, AnchorItem } from "../../primitives/anchor/Anchor.tsx";
import { Breadcrumb, BreadcrumbItem } from "../../primitives/breadcrumb/Breadcrumb.tsx";
import { FileUpload } from "../../primitives/file-upload/FileUpload.tsx";
import { Pagination } from "../../primitives/pagination/Pagination.tsx";
import { Step, Steps } from "../../primitives/steps/Steps.tsx";

/**
 * 회귀 가드 — `LIST_RESET`(`list-none m-0 p-0`) 공유 추출, **소비자 8**.
 *
 * > **"8" 은 이 상수의 소비자 수다 — 이 패키지가 내는 목록의 전수가 아니다.** `<dl>` 을 내는
 * > `DescriptionList` 는 성질이 달라 이 상수를 쓰지 않는다(근거는 `LIST_RESET` 주석).
 * > 아래 목록을 "라이브러리의 모든 목록이 보호된다"로 읽지 말 것 — 새 목록을 만들면 상수와
 * > 이 루프에 함께 더해야 한다.
 *
 * ## 왜 계산값만 재면 안 되는가
 *
 * Tailwind preflight 가 이미 `ol, ul, menu { list-style: none }` 과 `* { margin: 0; padding: 0 }` 을 깐다.
 * 그래서 소비자에서 `list-none m-0 p-0` 을 **지워도 이 저장소 안에서는 계산값이 변하지 않는다** —
 * `listStyleType === "none"` 만 보는 가드는 **정의상 통과**하는 장식이다(
 * "브라우저·프레임워크 기본값이 가드를 장식으로 만든다", 리스트 기본 마커가 그 예로 적혀 있다).
 *
 * 이 유틸리티들이 존재하는 이유는 **소비처의 전역 스타일** 때문이다. 그래서 여기서는 그 조건을
 * 스토리 안에서 **재현**한다 — `@layer base { ul, ol { list-style: disc; padding-inline-start:
 * 40px; margin-block: 1em } }`(요소 선택자, 특이도 (0,0,1))을 주입하면 유틸리티 (0,1,0) 만이
 * 그것을 이긴다.
 *
 * ## `@layer base` 인 이유 (실측)
 *
 * 처음에는 **레이어 없이** 같은 규칙을 주입했는데, 하드코딩 참조 스와치(`class="list-none p-0"`)
 * 조차 `disc` 로 읽혔다. Tailwind v4 는 유틸리티를 `@layer utilities` 에 넣고, CSS 캐스케이드에서
 * **레이어 없는 author 스타일은 모든 레이어를 이긴다**(특이도 무관). 즉 소비처가 레이어 없이
 * 전역 목록 스타일을 두면 `list-none` 은 **원리적으로 못 이긴다** — 이 라이브러리의 모든
 * 유틸리티가 같다. 이 리셋이 실제로 이길 수 있는 조건은 **레이어 안의 전역 규칙**이고,
 * 그것이 흔한 형태(prose 플러그인 · 레이어에 담은 normalize · 앱의 `@layer base` 리셋)다.
 * 가드는 그 조건을 재현한다.
 *
 * ## 접지 두 단계
 *
 * 1. **리셋 없는 참조 `<ul>`** 이 `disc` / `40px` / `16px` 로 읽히는가 — 아니면 규칙이 주입조차
 *    안 된 것이고 아래 단언은 전부 공허하다.
 * 2. **독립 하드코딩 참조**(`className="m-0 list-none p-0"`, `LIST_RESET` 을 import 하지 않는다)가
 *    `none` / `0px` / `0px` 로 뒤집히는가 — 유틸리티가 실제로 그 규칙을 이긴다는 증거.
 *
 * ## 두 조각으로 잰다
 *
 * 결과(계산값)만이 아니라 **"우리가 방출했는가"**(클래스 존재)도 함께 단언한다. 한쪽만 있으면
 * 값이 우연히 같아지거나(preflight) 클래스만 붙고 안 먹는 상태를 놓친다.
 */
const meta: Meta = {};

export default meta;

type Story = StoryObj;

/**
 * 소비처의 전역 목록 스타일을 재현한다 — UA 기본값과 같은 값이다.
 *
 * 요소 선택자라 특이도가 (0,0,1) 이고, Tailwind 유틸리티 클래스 (0,1,0) 이 이를 이긴다.
 * `<style>` 은 스토리와 함께 마운트/언마운트되므로 다른 스토리로 새지 않는다.
 */
const GLOBAL_LIST_CSS = "@layer base { ul, ol { list-style: disc; padding-inline-start: 40px; margin-block: 1em; } }";

/** `FileUpload` 의 파일 타일 목록을 렌더시키는 최소 fixture — 목록은 파일이 있을 때만 나온다. */
const FIXTURE_FILE = new File(["x"], "report.pdf", { type: "application/pdf" });

/** 리셋된 목록의 기대 계산값 — 절대값. */
const RESET_LIST_STYLE = "none";
const RESET_PADDING = "0px";
const RESET_MARGIN = "0px";

/** 전역 규칙만 적용된(리셋 없는) 목록의 기대 계산값 — 접지용 절대값. */
const RAW_LIST_STYLE = "disc";
const RAW_PADDING = "40px";

/** `margin-block: 1em` 은 폰트 상대값이라, 참조 `<ul>`(기본 16px) 기준의 절대값이다. */
const RAW_MARGIN = "16px";

/**
 * 한 소비자의 목록 컨테이너를 단언한다.
 *
 * 결과(계산값) + 명시(클래스) 두 조각. 클래스 쪽이 없으면 preflight 가 대신 통과시켜 주는
 * 상황을 구분하지 못하고, 계산값 쪽이 없으면 클래스가 붙기만 하고 규칙에 지는 상황을 놓친다.
 */
const assertReset = async (container: HTMLElement, label: string) => {
	const list = container.querySelector("ul, ol");
	await expect(list, `${label}: 목록 요소를 찾지 못했습니다.`).not.toBeNull();

	const el = list as HTMLElement;
	const style = getComputedStyle(el);

	await expect(style.listStyleType, `${label}: 전역 마커가 되살아났습니다.`).toBe(RESET_LIST_STYLE);
	await expect(style.paddingInlineStart, `${label}: 전역 기본 패딩이 되살아났습니다.`).toBe(RESET_PADDING);
	await expect(style.marginBlockStart, `${label}: 전역 기본 위쪽 여백이 되살아났습니다.`).toBe(RESET_MARGIN);
	await expect(style.marginBlockEnd, `${label}: 전역 기본 아래쪽 여백이 되살아났습니다.`).toBe(RESET_MARGIN);

	await expect(el.classList.contains("ui:list-none"), `${label}: list-none 을 방출하지 않았습니다.`).toBe(true);
	await expect(el.classList.contains("ui:m-0"), `${label}: m-0 을 방출하지 않았습니다.`).toBe(true);
	await expect(el.classList.contains("ui:p-0"), `${label}: p-0 을 방출하지 않았습니다.`).toBe(true);
};

export const SharedReset: Story = {
	parameters: { controls: { disable: true } },

	render: () => (
		<div>
			{/* 소비처의 전역 목록 스타일 재현 */}
			<style>{GLOBAL_LIST_CSS}</style>

			{/* 접지 ① 리셋 없는 참조 — 전역 규칙이 실제로 먹는지 */}
			<ul data-testid="ref-raw">
				<li>리셋 없음</li>
			</ul>

			{/* 접지 ② 독립 하드코딩 참조 — LIST_RESET 을 참조하지 않는다 */}
			<ul data-testid="ref-reset" className="m-0 list-none p-0">
				<li>리셋 있음</li>
			</ul>

			<div data-testid="c-list">
				<List>
					<ListItem title="항목" />
				</List>
			</div>

			<div data-testid="c-sidebar">
				<Sidebar>
					<SidebarNav>
						<SidebarItem href="#a">항목</SidebarItem>
					</SidebarNav>
				</Sidebar>
			</div>

			<div data-testid="c-timeline">
				<Timeline>
					<TimelineItem title="이벤트" />
				</Timeline>
			</div>

			<div data-testid="c-breadcrumb">
				<Breadcrumb>
					<BreadcrumbItem href="#a">홈</BreadcrumbItem>
					<BreadcrumbItem>현재</BreadcrumbItem>
				</Breadcrumb>
			</div>

			<div data-testid="c-pagination">
				<Pagination count={3} page={1} onChange={() => {}} />
			</div>

			<div data-testid="c-file-upload">
				<FileUpload defaultValue={[FIXTURE_FILE]} />
			</div>

			<div data-testid="c-steps">
				<Steps current={0} aria-label="단계">
					<Step>첫 단계</Step>
					<Step>둘째 단계</Step>
				</Steps>
			</div>

			{/* `Anchor` 는 제어 모드로 둔다 — 이 가드가 재는 것은 목록 리셋이지 스크롤 추적이 아니다. */}
			<div data-testid="c-anchor">
				<Anchor activeId="intro">
					<AnchorItem id="intro">소개</AnchorItem>
				</Anchor>
			</div>
		</div>
	),

	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);

		// 접지 ① — 전역 규칙이 주입되고 실제로 적용됐는가. 아니면 아래가 전부 공허하다.
		const raw = getComputedStyle(canvas.getByTestId("ref-raw"));
		await expect(raw.listStyleType, "전역 목록 규칙이 적용되지 않았습니다(마커).").toBe(RAW_LIST_STYLE);
		await expect(raw.paddingInlineStart, "전역 목록 규칙이 적용되지 않았습니다(패딩).").toBe(RAW_PADDING);
		await expect(raw.marginBlockStart, "전역 목록 규칙이 적용되지 않았습니다(여백).").toBe(RAW_MARGIN);

		// 접지 ② — 유틸리티가 그 규칙을 이긴다(독립 하드코딩 스와치).
		const ref = getComputedStyle(canvas.getByTestId("ref-reset"));
		await expect(ref.listStyleType, "list-none 이 전역 규칙을 이기지 못합니다.").toBe(RESET_LIST_STYLE);
		await expect(ref.paddingInlineStart, "p-0 이 전역 규칙을 이기지 못합니다.").toBe(RESET_PADDING);
		await expect(ref.marginBlockStart, "m-0 이 전역 규칙을 이기지 못합니다.").toBe(RESET_MARGIN);

		// 소비자 8 — 전부 같은 절대값이어야 한다.
		for (const [testId, label] of [
			["c-list", "List"],
			["c-sidebar", "Sidebar"],
			["c-timeline", "Timeline"],
			["c-breadcrumb", "Breadcrumb"],
			["c-pagination", "Pagination"],
			["c-steps", "Steps"],
			["c-file-upload", "FileUpload"],
			["c-anchor", "Anchor"],
		] as const) {
			await assertReset(canvas.getByTestId(testId), label);
		}
	},
};
