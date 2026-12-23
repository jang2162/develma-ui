import type { HTMLAttributes, ReactNode } from "react";

import { IconSizeContext } from "../../contexts.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	type TIMELINE_COLOR,
	TIMELINE_MARKER_COLOR,
	TIMELINE_SIZE_TOKENS,
	timelineConnectorCva,
	timelineContentCva,
	timelineDescriptionCva,
	timelineItemCva,
	timelineMarkerColumnCva,
	timelineMarkerCva,
	timelineMarkerSlotCva,
	timelineTimeCva,
	timelineTitleCva,
} from "./timeline.styles.ts";
import { useTimelineSize } from "./Timeline.tsx";

type TimelineItemProps = {
	/** 이벤트 제목. **필수** — 제목 없는 항목은 존재 의미가 없다(`ListItem` 과 같은 계약). */
	title: ReactNode;

	/** 설명 — 선택. */
	children?: ReactNode;

	/** 시각 표시 문구("09:12" · "2분 전") — 선택. 제목보다 앞에 놓인다. */
	time?: ReactNode;

	/**
	 * 기계 판독 가능한 시각(ISO 8601 등) — 주면 `<time datetime>` 으로 낸다.
	 *
	 * 주지 않으면 `<time>` 을 만들지 않는다. `datetime` 없는 `<time>` 은 **내용 자체가** 유효한
	 * 날짜 문자열이어야 하는데("2분 전" 은 아니다) 그것을 강제할 수 없기 때문이다.
	 */
	dateTime?: string;

	/** 마커 안 아이콘 — 선택. 없으면 점(dot) 마커가 된다. 크기는 `size` 램프에서 자동 주입된다. */
	icon?: ReactNode;

	/** 마커 색. 기본 무채색. */
	color?: TIMELINE_COLOR;

	className?: string;
} & Omit<HTMLAttributes<HTMLLIElement>, "className" | "children" | "title" | "color">;

/**
 * 타임라인의 한 이벤트. **언제나 `<li>` 를 렌더한다** — `<ol>`/`<ul>` 의 콘텐츠 모델이 `<li>` 만
 * 허용하므로 이 계약이 깨지면 HTML 무효가 되고 스크린리더가 항목 수를 세지 못한다.
 *
 * 마커 열(점·선·아이콘)은 통째로 `aria-hidden` 이다. 의미는 시각·제목·설명이 전부 지고 있어
 * 마커가 접근성 트리에 이름을 남기면 중복 소음이다(`EmptyState` 아이콘 슬롯과 같은 판단 —
 * 여기엔 `ListItem` 처럼 라벨을 나르는 노드가 들어올 자리가 없다, 들어오는 것은 마커 아이콘뿐이다).
 */
const TimelineItem = ({
	title,
	children,
	time,
	dateTime,
	icon,
	color = "default",
	className,
	...rest
}: TimelineItemProps) => {
	const size = useTimelineSize();
	const tokens = TIMELINE_SIZE_TOKENS[size];

	const hasIcon = hasContent(icon);

	const timeClassName = timelineTimeCva();

	return (
		<li {...rest} className={twMerge(timelineItemCva(), tokens.row, className)}>
			<div data-timeline-marker-column aria-hidden="true" className={timelineMarkerColumnCva()}>
				{/* 마커 자리는 언제나 지름만큼의 고정 상자다 — 점 마커도 이 안에 가운데로 놓여야
				    아이콘 있는 행과 없는 행의 콘텐츠 시작 x 가 어긋나지 않는다. */}
				<span className={twMerge(timelineMarkerSlotCva(), tokens.marker)}>
					<IconSizeContext value={tokens.icon}>
						<span
							data-timeline-marker
							className={twMerge(
								timelineMarkerCva(),
								hasIcon ? tokens.marker : tokens.dot,
								TIMELINE_MARKER_COLOR[color],
							)}
						>
							{hasIcon ? icon : null}
						</span>
					</IconSizeContext>
				</span>

				<span data-timeline-connector className={timelineConnectorCva()} />
			</div>

			<div data-timeline-content className={twMerge(timelineContentCva(), tokens.content)}>
				{hasContent(time) ? (
					dateTime !== undefined ? (
						<time data-timeline-time dateTime={dateTime} className={timeClassName}>
							{time}
						</time>
					) : (
						<span data-timeline-time className={timeClassName}>
							{time}
						</span>
					)
				) : null}

				<div data-timeline-title className={timelineTitleCva()}>
					{title}
				</div>

				{hasContent(children) ? (
					<div data-timeline-description className={timelineDescriptionCva()}>
						{children}
					</div>
				) : null}
			</div>
		</li>
	);
};

export { TimelineItem };

export type { TimelineItemProps };
