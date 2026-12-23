import { createContext, createElement, type HTMLAttributes, type ReactNode, useContext } from "react";

import { twMerge } from "../../tw.ts";
import { type TIMELINE_SIZE, timelineCva } from "./timeline.styles.ts";

/**
 * 컨테이너가 소유한 밀도를 항목에 내린다. RAC 컬렉션이 아니라 children 이 그대로 렌더되므로
 * Context 가 항상 닿는다(`ListSizeContext` 와 같은 구조).
 */
const TimelineSizeContext = createContext<TIMELINE_SIZE>("md");

const useTimelineSize = () => useContext(TimelineSizeContext);

type TimelineProps = {
	/** `TimelineItem` 들 */
	children: ReactNode;

	/** 밀도 — 마커 지름·아이콘·타이포·간격이 함께 움직인다 */
	size?: TIMELINE_SIZE;

	/**
	 * 순서가 **의미**인지. `true`(기본) → `<ol>` · `false` → `<ul>`.
	 *
	 * HTML 명세의 기준은 "순서를 바꾸면 의미가 바뀌는가" 이고 타임라인의 시간순은 의미다.
	 * 순서가 의미가 아닌 활동 피드(최신순 스트림)에만 `false` 로 내린다.
	 */
	ordered?: boolean;

	className?: string;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">;

/**
 * 시간순 이벤트 목록 — 마커(점·아이콘) + 연결선 + 시각/제목/설명.
 *
 * **세로 배치만 있다.** 가로 타임라인은 사실상 `Steps` 이고 그것은 이미 있다 — 두 컴포넌트가
 * 같은 그림을 두 번 그리지 않는다. 상태 축(complete/current/pending)도 두지 않는다: 그것은
 * **진행 중인 절차**의 개념이고, 타임라인은 이미 일어난 일의 기록이다(강조는 `color` 로 한다).
 *
 * 비인터랙티브다. 항목에 액션이 필요하면 호출자가 콘텐츠 슬롯에 기존 primitive 를 넣는다.
 *
 * `role="list"` 를 명시하는 이유: `list-style:none` 이 붙으면 WebKit 이 목록 시맨틱을 떨어뜨려
 * 항목 수를 못 읽는다(`List` 가 같은 이유로 명시).
 *
 * @example
 * ```tsx
 * <Timeline aria-label="배포 이력" size="sm">
 *   <TimelineItem time="09:12" icon={<Icon><MySvg /></Icon>} color="primary" title="배포 시작">
 *     v1.24.0 을 production 에 배포합니다.
 *   </TimelineItem>
 * </Timeline>
 * ```
 */
const Timeline = ({ children, size = "md", ordered = true, className, ...rest }: TimelineProps) => {
	return (
		<TimelineSizeContext value={size}>
			{createElement(
				ordered ? "ol" : "ul",
				{
					role: "list",
					...rest,

					// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
					className: twMerge(timelineCva(), className),
				},
				children,
			)}
		</TimelineSizeContext>
	);
};

export { Timeline, TimelineSizeContext, useTimelineSize };

export type { TimelineProps };
