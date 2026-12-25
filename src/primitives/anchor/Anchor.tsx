import {
	type AnchorHTMLAttributes,
	Children,
	createContext,
	type HTMLAttributes,
	isValidElement,
	type ReactElement,
	type ReactNode,
	type RefObject,
	useContext,
} from "react";

import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { anchorLinkCva, anchorListCva, anchorNavCva } from "./anchor.styles.ts";
import { useScrollSpy } from "./useScrollSpy.ts";

/** `Anchor` 가 각 `AnchorItem` 에 내려보내는 렌더 정보. */
type AnchorRenderInfo = { isActive: boolean };

const AnchorRenderContext = createContext<AnchorRenderInfo>({ isActive: false });

type AnchorItemProps = {
	/**
	 * 대상 요소의 `id`. 링크는 `href="#{id}"` 를 낸다.
	 *
	 * 대상에는 `ANCHOR_SCROLL_TARGET` 을 붙이는 것을 권한다 — sticky 헤더 아래로 착지하는 것을
	 * 막고, 활성 판정선과 같은 값을 쓰게 한다.
	 */
	id: string;

	/** className */
	className?: string;

	/** 링크 텍스트 */
	children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children" | "id" | "aria-current">;

/**
 * 목차 항목. `Anchor` 가 감싼 컨텍스트를 읽어 활성 여부를 반영한다.
 *
 * **활성 항목은 `aria-current="location"` 이다.** `Breadcrumb` 의 `"page"`(계층에서 현재
 * **페이지**)도, `Steps` 의 `"step"`(절차에서 현재 **단계**)도 아니다 — 목차가 가리키는 것은
 * 한 문서 **안에서의 현재 위치**이고, ARIA 는 그것을 위해 `location` 을 따로 둔다.
 */
const AnchorItem = ({ id, className, children, ...rest }: AnchorItemProps) => {
	const { isActive } = useContext(AnchorRenderContext);

	return (
		<li>
			<a
				{...rest}
				href={`#${id}`}
				aria-current={isActive ? "location" : undefined}
				// className 을 rest 뒤에 둬 호출자 rest 가 병합 결과를 덮지 못하게 한다.
				className={twMerge(anchorLinkCva({ active: isActive }), className)}
			>
				{children}
			</a>
		</li>
	);
};

type AnchorProps = {
	/** 접근명 — 한 페이지에 목차가 둘 이상이면 반드시 구분해 줄 것. */
	"aria-label"?: string;

	/**
	 * 스크롤 루트. 생략하면 문서를 추적한다. 패널·다이얼로그 안의 목차는 그 스크롤
	 * 컨테이너의 ref 를 준다 — **루트가 나중에 마운트돼도 된다**(`useScrollSpy` 가 붙을 때까지
	 * 다시 읽는다).
	 */
	root?: RefObject<HTMLElement | null>;

	/**
	 * 활성 항목 id — **주면 제어 모드**가 되어 스크롤 추적을 하지 않는다.
	 *
	 * 라우터가 활성 섹션을 소유하는 경우(딥링크 복원 등)를 위한 탈출구다. 주지 않으면
	 * 스크롤 위치로 스스로 판정한다.
	 */
	activeId?: string;

	/** className — `<nav>` 로 간다. */
	className?: string;

	/** `AnchorItem` 목록 */
	children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children" | "aria-label">;

/**
 * 문서 내 목차 — 섹션 링크 + 스크롤 위치 추적.
 *
 * ```tsx
 * <Anchor>
 * 	<AnchorItem id="intro">소개</AnchorItem>
 * 	<AnchorItem id="usage">사용법</AnchorItem>
 * </Anchor>
 * ```
 *
 * ## 클릭은 브라우저 몫이다 — 우리는 가로채지 않는다
 *
 * 항목은 순수 `<a href="#id">` 다. 프래그먼트 이동을 `preventDefault` 로 뺏지 않으므로
 * 브라우저가 하던 것을 그대로 한다 — 대상 스크롤(`scroll-margin` 반영) · URL 갱신(뒤로가기·
 * 링크 공유) · **순차 포커스 시작점 이동**(이동 뒤 Tab 이 대상 다음부터 이어진다). 이 셋을
 * 자체 구현으로 대체하면 셋 다 직접 지어야 하고, 특히 마지막은 빠뜨리기 쉬운 접근성 계약이다.
 * `Link`·`Breadcrumb` 이 RAC 대신 순수 `<a>` 를 고른 것과 같은 판단이다.
 *
 * **그래서 이 컴포넌트가 소유한 로직은 클릭이 아니라 스크롤 추적 하나다.** 판정 규칙과
 * `IntersectionObserver` 를 쓰지 않은 실측 근거는 `useScrollSpy` 의 JSDoc 에 있다.
 *
 * ## 가드가 잠그는 것과 안 잠그는 것
 *
 * 스크롤 추적은 **신뢰 휠 이벤트**로 잠근다(`ScrollTracking`). 반면 **링크 클릭 자체는 이
 * 하네스에서 가드할 수 없다** — `<a href="#id">` 클릭은 테스트 페이지의 URL 을 바꾸고,
 * Storybook 러너가 URL 로 라우팅하므로 브라우저 세션이 끊긴다(신뢰·합성 클릭 모두에서
 * 3회 재현: `[vitest] Browser connection was closed while running tests`). 그래서 클릭 경로는
 * **우리 코드가 아니라 브라우저 동작**이라는 사실이 그대로 위험 완화가 된다 — 우리가 그
 * 경로에 넣은 것은 `href` 문자열 하나뿐이고, 그것은 `HrefTargets` 가 **실제 대상 요소가
 * 존재하는지**까지 확인한다.
 */
const Anchor = ({ "aria-label": ariaLabel, root, activeId, className, children, ...rest }: AnchorProps) => {
	const labels = useLabels();
	const items = Children.toArray(children).filter(isValidElement) as ReactElement<AnchorItemProps>[];
	const ids = items.map((item) => item.props.id);

	const spiedId = useScrollSpy({ ids, root });
	// 제어 모드면 호출자 값이 이긴다. 훅은 항상 호출한다(조건부 훅 금지).
	const currentId = activeId ?? spiedId;

	return (
		<nav {...rest} aria-label={ariaLabel ?? labels.tableOfContents} className={twMerge(anchorNavCva(), className)}>
			<ol className={anchorListCva()}>
				{items.map((item) => (
					<AnchorRenderContext.Provider key={item.props.id} value={{ isActive: item.props.id === currentId }}>
						{item}
					</AnchorRenderContext.Provider>
				))}
			</ol>
		</nav>
	);
};

export { Anchor, AnchorItem };

export type { AnchorItemProps, AnchorProps };
