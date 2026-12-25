import type { HTMLAttributes, ReactNode } from "react";

import { IconSizeContext } from "../../contexts.ts";
import { SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	type STAT_SIZE,
	type STAT_TREND,
	type STAT_TREND_COLOR,
	STAT_ICON_SIZE,
	STAT_TREND_GLYPH,
	STAT_TREND_ICON_SIZE,
	statChangeCva,
	statCva,
	statIconCva,
	statLabelCva,
	statStackCva,
	statSupportCva,
	statValueCva,
} from "./stat.styles.ts";

type StatProps = {
	/** 지표의 이름. **필수** — 라벨 없는 수치는 읽을 수 없다. */
	label: ReactNode;

	/**
	 * 지표의 값. **필수**.
	 *
	 * heading 태그를 강제하지 않는다 — 값은 문서의 제목이 아니고, 계층은 호출자만 안다
	 * (`EmptyState.title`·`CardHeader` 와 같은 판단). 제목이어야 한다면 호출자가
	 * `label={<Heading level={3}>…</Heading>}` 처럼 슬롯에 넣는다.
	 */
	value: ReactNode;

	/** 보조 설명("지난달 대비" 등) — 선택. `change` 와 **같은 줄**을 공유한다. */
	children?: ReactNode;

	/** 변화 텍스트("+12.5%") — 선택. */
	change?: ReactNode;

	/**
	 * 변화의 **방향** — 화살표 글리프만 정한다. **색은 정하지 않는다.**
	 *
	 * "위로 = 초록" 은 지표의 절반에서 틀린다(이탈률·오류율·응답시간은 오르면 나쁘다).
	 * 틀린 기본값은 없는 것보다 나쁘므로(`EmptyState` 가 기본 아이콘 매핑을 두지 않은 원칙)
	 * 색은 `trendColor` 로 분리해 호출자가 매번 의식하게 한다.
	 */
	trend?: STAT_TREND;

	/** `trend` 의 접근명. 생략하면 방향별 한국어 기본값(`증가`/`감소`/`변동 없음`). */
	trendLabel?: string;

	/** 변화 텍스트의 색. 기본 무채색 — 의미색은 opt-in 이다. */
	trendColor?: STAT_TREND_COLOR;

	/**
	 * 선행 슬롯 — 아이콘/아바타. 크기는 `size` 램프에서 자동 주입된다(`IconSizeContext`).
	 *
	 * `EmptyState` 와 달리 `aria-hidden` 으로 감싸지 않는다(`ListItem` 결) — 의미를 나르는
	 * 노드가 들어올 수 있고, `Icon` 은 라벨이 없으면 스스로 장식이 된다.
	 */
	icon?: ReactNode;

	/** 밀도 */
	size?: STAT_SIZE;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children" | "color">;

/**
 * 수치 지표 타일 — 라벨 + 값 + (변화·설명).
 *
 * 슬롯을 컴포지션이 아니라 **prop** 으로 받는다(`EmptyState`·`Alert` 선례). 순서가 라벨→값→보조로
 * 불변이고 1순위 소비가 `<Stat label="총 매출" value="₩12,400,000" />` 한 줄이다. `Card` 가
 * 컴포지션을 택한 이유(미디어 위치·본문 여러 덩어리 같은 순서 자유도)가 여기엔 없다.
 *
 * **표면을 갖지 않는다.** 1순위 소비가 `Card` 안이라 표면이 있으면 이중 테두리가 된다. 나열(그리드)도
 * 호출자의 레이아웃이다 — 이 컴포넌트는 타일 하나만 책임진다.
 *
 * **`<dl>` 을 쓰지 않는다.** 형식상 용어-설명 쌍이지만 콘텐츠가 쌍보다 넓고(라벨·값·변화·설명),
 * 타일 하나에 "설명 목록, 항목 1개" 는 소음이다. 진짜 용어-설명 **나열**은 `DescriptionList` 가 맡는다.
 *
 * @example
 * ```tsx
 * <Card><CardBody>
 *   <Stat icon={<Icon><MySvg /></Icon>} label="총 매출" value="₩12,400,000"
 *         change="+12.5%" trend="up" trendColor="success">지난달 대비</Stat>
 * </CardBody></Card>
 * ```
 */
const Stat = ({
	label,
	value,
	children,
	change,
	trend,
	trendLabel,
	trendColor = "default",
	icon,
	size = "md",
	className,
	...rest
}: StatProps) => {
	const labels = useLabels();
	// 화살표는 그림이고 색도 낭독기에 없다. 이 글이 방향을 알리는 유일한 길이다.
	const trendTexts = { up: labels.trendUp, down: labels.trendDown, flat: labels.trendFlat };
	const hasChange = hasContent(change) || trend !== undefined;
	const hasDescription = hasContent(children);

	return (
		<div {...rest} className={twMerge(statCva({ size }), className)}>
			{hasContent(icon) ? (
				// 컨텍스트를 타일 전체가 아니라 이 슬롯에만 건다 — 보조 줄의 트렌드 화살표까지
				// 리사이즈되면 안 된다(`EmptyState`·`ListItem` 과 같은 이유).
				<IconSizeContext value={STAT_ICON_SIZE[size]}>
					<span data-stat-icon className={statIconCva()}>
						{icon}
					</span>
				</IconSizeContext>
			) : null}

			<div className={statStackCva({ size })}>
				<div data-stat-label className={statLabelCva({ size })}>
					{label}
				</div>

				<div data-stat-value className={statValueCva({ size })}>
					{value}
				</div>

				{/* 보조 줄은 내용이 하나도 없으면 렌더하지 않는다 — 빈 래퍼가 flex 자식으로 남으면
				    스택 `gap` 만큼 아무것도 없는 자리에 유령 간격이 생긴다. */}
				{hasChange || hasDescription ? (
					<div data-stat-support className={statSupportCva({ size })}>
						{hasChange ? (
							<IconSizeContext value={STAT_TREND_ICON_SIZE[size]}>
								<span data-stat-change className={statChangeCva({ trendColor })}>
									{trend !== undefined ? (
										<>
											<SystemIcon name={STAT_TREND_GLYPH[trend]} />
											{/* 화살표도 색도 접근성 트리에 없다 — 방향의 유일한 접근 경로다. */}
											<span className="ui:sr-only">{trendLabel ?? trendTexts[trend]}</span>
										</>
									) : null}
									{change}
								</span>
							</IconSizeContext>
						) : null}

						{hasDescription ? <span data-stat-description>{children}</span> : null}
					</div>
				) : null}
			</div>
		</div>
	);
};

export { Stat };

export type { StatProps };
