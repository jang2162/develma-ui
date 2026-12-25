import type {
	AnchorHTMLAttributes,
	ButtonHTMLAttributes,
	HTMLAttributes,
	MouseEventHandler,
	ReactNode,
	Ref,
} from "react";

import { IconSizeContext } from "../../contexts.ts";
import { HeadlessLink } from "../../headless/HeadlessLink.tsx";
import { HOVER_ITEM, SELECTED_ITEM } from "../../primitives/selected.styles.ts";
import { twMerge } from "../../tw.ts";
import { hasContent } from "../../utils.ts";
import {
	LIST_FOOTER,
	LIST_SIZE_TOKENS,
	listActionCva,
	listDescriptionCva,
	listIconCva,
	listItemCva,
	listRowCva,
	listTextCva,
	listTitleCva,
} from "./list.styles.ts";
import { useListSize } from "./List.tsx";
import { useListWrap } from "./wrap-context.ts";

type ListItemOwnProps = {
	/** 주 텍스트. **필수** — 제목 없는 행은 존재 의미가 없다. */
	title: ReactNode;

	/** 설명(보조 텍스트) — 선택. `EmptyState` 와 같은 배치다. */
	children?: ReactNode;

	/**
	 * 선행 슬롯 — 아이콘/아바타. 크기는 `size` 램프에서 자동 주입된다(`IconSizeContext`).
	 *
	 * **`aria-hidden` 으로 감싸지 않는다** — `EmptyState` 와 갈리는 지점이다. `Icon` 은
	 * 라벨이 없으면 스스로 `aria-hidden` 이 되고, 이 슬롯에는 의미를 나르는 `Avatar`
	 * (이름 라벨)가 들어온다. 통째로 감추면 그 라벨이 사라진다.
	 */
	icon?: ReactNode;

	/**
	 * 후행 슬롯 — 버튼·스위치 등 인터랙티브 요소를 넣어도 된다.
	 *
	 * 행 컨트롤(`<a>`/`<button>`)의 **형제**로 렌더한다. 자식으로 넣으면 인터랙티브
	 * 요소 중첩이라 HTML 무효이고 클릭이 서로 먹는다.
	 */
	action?: ReactNode;

	/** 줄 아래에 줄 폭 전체로 놓을 것 — 그 항목의 오류, 펼친 편집 폼 */
	footer?: ReactNode;

	/** 바깥 `<li>`. `footer` 까지 담은 항목 전체를 화면에 보이게 밀 때 쓴다. `id` 와 `tabIndex` 는 줄에 붙는다. */
	rootRef?: Ref<HTMLLIElement>;

	/**
	 * 지금 보고 있는 항목 — `aria-current` + 고른 항목의 모양. `true` 는 `"page"`(지금 화면)다. 화면이 아니면 무엇인지 적는다:
	 * 여러 단계 가운데 하나면 `"step"`, 그 밖은 `"true"`. 낭독기가 다르게 읽는다. `aria-current` 로 줘도 같고, 둘 다 주면 읽는 말은
	 * `aria-current` 다.
	 *
	 * ARIA **선택**(`aria-selected`)이 아니다. 그것은 listbox/grid/tree 안에서만 유효하고,
	 * `<ul>/<li>` 목록에 얹으면 무효 ARIA 다. 선택형 목록이 필요하면 `Table`/`Tree` 를 쓴다.
	 */
	isCurrent?: boolean | "page" | "step" | "location" | "date" | "time" | "true";

	/** 인터랙티브 갈래에서만 의미가 있다 — `<a>` 는 `href` 를 떨구고, `<button>` 은 `disabled`. */
	isDisabled?: boolean;

	/** 행 컨트롤 요소(`<a>`/`<button>`/`<div>`)에 붙는다 — 바깥 `<li>` 가 아니다. */
	className?: string;
};

/**
 * 행의 성격 — `href`(링크) · `onClick`(액션) · 아무것도 없음(정적) 중 하나. `href` 가 있으면 언제나 링크다.
 *
 * `SidebarItem`(href | onPress)과 같은 판별 유니온이되, 여기서는
 * **정적 행**이 1급 시민이라 갈래가 셋이다.
 */
type ListItemInteractionProps =
	| ({
			href: string;
			/** 이동은 링크가 한다. 이동과 함께 할 일(서랍 닫기)에만 쓴다. */
			onClick?: MouseEventHandler<HTMLAnchorElement>;
	  } & Omit<
			AnchorHTMLAttributes<HTMLAnchorElement>,
			"href" | "className" | "children" | "title" | "onClick" | "color"
	  >)
	| ({ href?: never; onClick: MouseEventHandler<HTMLButtonElement> } & Omit<
			ButtonHTMLAttributes<HTMLButtonElement>,
			"className" | "children" | "title" | "onClick" | "type" | "disabled" | "color"
	  >)
	| ({ href?: never; onClick?: never } & Omit<
			HTMLAttributes<HTMLDivElement>,
			"className" | "children" | "title" | "onClick" | "color"
	  >);

type ListItemProps = ListItemOwnProps & ListItemInteractionProps;

/**
 * 목록의 행. **언제나 `<li>` 를 렌더한다** — `<ul>` 의 콘텐츠 모델은 `<li>` 만 허용하므로
 * 이 계약이 깨지면 HTML 무효가 되고 스크린리더가 항목 수를 세지 못한다(`SidebarItem` 선례).
 *
 * `href` 갈래는 **진짜 `<a href>`**, `onClick` 갈래는 **진짜 `<button type="button">`**,
 * 둘 다 없으면 정적 `<div>` 다(탭 스톱도 아니고 hover 배경·포인터 커서도 없다 — 누를 수
 * 없는 것이 누를 수 있어 보이면 안 된다).
 */
const ListItem = (props: ListItemProps) => {
	const {
		title,
		children,
		icon,
		action,
		footer,
		rootRef,
		isCurrent = false,
		isDisabled = false,
		className,
		href,
		onClick,
		"aria-current": given,
		...rest
	} = props;

	const size = useListSize();
	const wrap = useListWrap();
	const tokens = LIST_SIZE_TOKENS[size];

	const interactive = href !== undefined || onClick !== undefined;

	// 앱이 `aria-current` 를 직접 줘도 같은 뜻이다. JSX 는 그것을 타입으로 막지 못해, 버리면 아무도 모른다.
	const isHere = isCurrent !== false || (given !== undefined && given !== false && given !== "false");
	const ariaCurrent = given ?? (isCurrent === true ? "page" : isCurrent || undefined);

	const rowClassName = twMerge(
		listRowCva({ interactive, disabled: isDisabled, wrap }),
		tokens.row,
		// 둘을 함께 두지 않는다. 고른 항목에는 올림을 겹치지 않는다.
		isHere ? SELECTED_ITEM : interactive && !isDisabled ? HOVER_ITEM : "",
		isDisabled && "ui:text-disabled-fg",
		className,
	);

	const rowContent = (
		<>
			{hasContent(icon) ? (
				// 컨텍스트를 행 전체가 아니라 이 슬롯에만 건다 — 후행 액션 안의 아이콘까지
				// 리사이즈되면 안 된다(`EmptyState` 와 같은 이유).
				<IconSizeContext value={tokens.icon}>
					<span data-list-icon className={listIconCva()}>
						{icon}
					</span>
				</IconSizeContext>
			) : null}

			{/* `<div>` 가 아니라 `<span>` 인 이유: 행 컨트롤이 `<button>` 일 수 있고 그 콘텐츠
			    모델은 phrasing content 뿐이다(`Button.tsx` 와 같은 판단). 레이아웃은 스타일의
			    `block` 이 만든다. */}
			<span className={listTextCva()}>
				<span className={listTitleCva({ wrap })}>{title}</span>
				{hasContent(children) ? (
					<span className={listDescriptionCva({ disabled: isDisabled, wrap })}>{children}</span>
				) : null}
			</span>
		</>
	);

	return (
		<li ref={rootRef} className={listItemCva({ wrap, footer: hasContent(footer) })}>
			{href !== undefined ? (
				// 비활성 링크는 `href` 자체를 떨군다 — 앵커는 그래야 포커스·내비게이션에서
				// 함께 빠진다(`aria-disabled` 만으로는 탭 순서에 남는다).
				<HeadlessLink
					{...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)}
					data-list-row
					href={href}
					onClick={onClick as MouseEventHandler<HTMLAnchorElement> | undefined}
					isDisabled={isDisabled}
					aria-current={ariaCurrent}
					className={rowClassName}
				>
					{rowContent}
				</HeadlessLink>
			) : onClick !== undefined ? (
				<button
					{...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
					data-list-row
					type="button"
					disabled={isDisabled}
					onClick={onClick as MouseEventHandler<HTMLButtonElement>}
					aria-current={ariaCurrent}
					className={rowClassName}
				>
					{rowContent}
				</button>
			) : (
				<div
					{...(rest as HTMLAttributes<HTMLDivElement>)}
					data-list-row
					aria-current={ariaCurrent}
					className={rowClassName}
				>
					{rowContent}
				</div>
			)}

			{hasContent(action) ? <div className={listActionCva({ wrap })}>{action}</div> : null}
			{hasContent(footer) ? <div className={LIST_FOOTER}>{footer}</div> : null}
		</li>
	);
};

export { ListItem };

export type { ListItemInteractionProps, ListItemOwnProps, ListItemProps };
