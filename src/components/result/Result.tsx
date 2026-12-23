import type { HTMLAttributes, ReactNode } from "react";

import { type SYSTEM_ICON, SystemIcon } from "../../icons/SystemIcon.tsx";
import { STATUS_GLYPH_MAP } from "../../primitives/status-icon.ts";
import type { EMPTY_STATE_SIZE, EMPTY_STATE_VARIANT } from "../empty-state/empty-state.styles.ts";
import { EmptyState } from "../empty-state/EmptyState.tsx";

/**
 * 결과 축.
 *
 * `error`/`warning` 이라는 새 어휘를 만들지 않는다 — 저장소 색 어휘가 `danger`/`warn` 이고
 * (`SEMANTIC_COLOR_MAP`) 결과 화면만 동의어를 쓰면 라이브러리에 어휘가 둘 생긴다.
 *
 * HTTP 코드 3종을 별도 값으로 둔 이유는 **글리프**다 — `danger` 로 뭉치면 셋 다 `error` 글리프가
 * 되어 화면이 구분되지 않는다(WCAG 1.4.1: 색이 아니라 아이콘이 의미를 나른다).
 */
type RESULT_STATUS = "success" | "danger" | "warn" | "info" | "404" | "403" | "500";

/**
 * 상태 아이콘 톤 — 기존 시맨틱 토큰만(새 색 토큰 0).
 *
 * `string` 으로 두지 않는다. 그러면 `text-warn` 오타(`text-warm` 등)가 컴파일을 통과하고,
 * Tailwind 가 모르는 클래스는 **조용히 아무 규칙도 만들지 않아** 아이콘이 부모 색을 상속한 채
 * 지나간다 — `Statuses` 가드가 없었다면 무증상이었을 종류의 결함이다.
 */
type STATUS_TONE = "ui:text-success-text" | "ui:text-danger-text" | "ui:text-warn-text" | "ui:text-info-text";

/** HTTP 코드 전용 그림 — `Result` 만 쓴다. */

/**
 * status → (글리프, 톤).
 *
 * 앞 4개의 글리프는 `STATUS_GLYPH_MAP` 을 **읽는다** — Alert·Toast·Banner 와 값이 갈릴 수 없다.
 * 뒤 3개(HTTP 코드)는 다른 소비자가 없어 여기서 소유한다.
 */
const STATUS_PRESET: Record<RESULT_STATUS, { tone: STATUS_TONE; glyph: SYSTEM_ICON }> = {
	success: { glyph: STATUS_GLYPH_MAP.success, tone: "ui:text-success-text" },
	danger: { glyph: STATUS_GLYPH_MAP.danger, tone: "ui:text-danger-text" },
	warn: { glyph: STATUS_GLYPH_MAP.warn, tone: "ui:text-warn-text" },
	info: { glyph: STATUS_GLYPH_MAP.info, tone: "ui:text-info-text" },
	// 찾지 못한 것은 실패가 아니라 부재다 — danger 가 아니라 warn 톤.
	"404": { glyph: "searchOff", tone: "ui:text-warn-text" },
	"403": { glyph: "lock", tone: "ui:text-danger-text" },
	// 서버 장애는 사용자 잘못이 아니지만 그 자리에서 더 진행할 수 없으므로 danger 톤.
	"500": { glyph: "cloudOff", tone: "ui:text-danger-text" },
};

type ResultProps = {
	/** 결과 종류 — 기본 아이콘과 톤을 정한다. **필수**(status 없는 Result 는 정의상 `EmptyState` 다). */
	status: RESULT_STATUS;

	/**
	 * 결과 제목. **필수** — heading 태그를 강제하지 않는다(문서 계층은 호출자만 안다).
	 *
	 * 다만 `Result` 의 1순위 소비는 **페이지 전체**(결과·404 화면)이고, 기본 렌더는 `EmptyState`
	 * 계약을 상속해 `<div>` 다 → 그대로 두면 스크린리더의 **헤딩 탐색으로 도달할 수 없다**.
	 * 페이지급으로 쓸 때는 `title={<h1>페이지를 찾을 수 없습니다</h1>}` 처럼 헤딩을 직접 넘길 것
	 * (Tailwind preflight 가 `h1` 의 폰트 크기·굵기를 `inherit` 으로 리셋하므로 시각 회귀는 없다 —
	 * 크기는 `emptyStateTitleCva` 의 `size` 램프가 계속 지배한다).
	 */
	title: ReactNode;

	/** 설명 본문 — 선택. */
	children?: ReactNode;

	/** 상태 아이콘. 미지정=status 기본, null=끔, 그 외=그대로(일러스트 교체 경로). */
	icon?: ReactNode | null;

	/** 액션 영역 — 선택. 버튼 1~2개. */
	action?: ReactNode;

	/** 밀도. 기본 `lg` — 1순위 소비가 페이지 전체다(`EmptyState` 기본 `md` 와 갈린다). */
	size?: EMPTY_STATE_SIZE;

	/** 표면 강도 */
	variant?: EMPTY_STATE_VARIANT;

	className?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, "title" | "className" | "children">;

/**
 * 작업/요청의 **결과**를 보여주는 화면(성공·실패·404 등).
 *
 * **레이아웃을 재구현하지 않는다 — `EmptyState` 를 감싼다.** 둘은 구조가 동일하고(중앙 정렬,
 * 아이콘→제목→설명→액션) 실제로 다른 것은 의미 축 하나다: `EmptyState` 는 데이터의 **부재**라
 * 기본 글리프를 의도적으로 두지 않고, `Result` 는 결과라 `status` 가 글리프와 톤을 정한다.
 * 공유분이 "스타일 몇 줄"이 아니라 컴포넌트 전체이므로 상수 추출이 아니라 **합성**이 맞는 도구다
 * (그래서 이 컴포넌트에는 `*.styles.ts` 도 cva 도 없다).
 *
 * 상태 아이콘 색은 슬롯 **안쪽** `Icon` 이 자기 `text-*` 를 가짐으로써 적용된다 — `color` 는 상속
 * 속성이라 자손 값이 슬롯의 `text-on-surface-caption` 을 이긴다. 그래서 `EmptyState` 는 무수정이다.
 * 크기도 `EmptyState` 의 `IconSizeContext` 가 슬롯 안에서 주입하므로 여기서 손댈 것이 없다.
 *
 * `live`/`role` prop 을 두지 않는다 — `EmptyState` 계약을 상속한다. 결과 화면은 보통 라우팅으로
 * 진입해 제목이 발화를 담당하고, 인라인 표시가 필요하면 호출자가 `role="status"` 를 rest 로 넘긴다.
 */
const Result = ({ status, icon, size = "lg", ...rest }: ResultProps) => {
	const preset = STATUS_PRESET[status];
	// icon 이 명시되면(null 포함) 그것을 따르고, undefined 일 때만 status 기본 아이콘을 쓴다.
	const statusIcon = <SystemIcon name={preset.glyph} className={preset.tone} />;
	const resolvedIcon = icon !== undefined ? icon : statusIcon;

	return <EmptyState {...rest} size={size} icon={resolvedIcon} />;
};

export { Result };

export type { RESULT_STATUS, ResultProps };
