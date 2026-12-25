import type { HTMLAttributes, ReactNode } from "react";

import { type SYSTEM_ICON, SystemIcon } from "../../icons/SystemIcon.tsx";
import { useLabels } from "../../labels.ts";
import { twMerge } from "../../tw.ts";
import { Button } from "../Button.tsx";
import { IconButton } from "../IconButton.tsx";
import { SELECTED_ITEM } from "../selected.styles.ts";
import {
	paginationEllipsisCva,
	paginationListCva,
	paginationNavCva,
	paginationSimpleCva,
} from "./pagination.styles.ts";

/** [start..end] 정수 배열 */
const range = (start: number, end: number): number[] =>
	Array.from({ length: Math.max(end - start + 1, 0) }, (_, i) => start + i);

/**
 * 페이지 절단 — MUI usePagination 계열. 양 끝 boundaryCount 고정, 현재 좌우 siblingCount,
 * 사이 간격이 2 이상이면 "ellipsis", 정확히 1이면 그 페이지 하나를 채운다.
 */
const paginationRange = ({
	count,
	page,
	siblingCount,
	boundaryCount,
}: {
	count: number;
	page: number;
	siblingCount: number;
	boundaryCount: number;
}): Array<number | "ellipsis"> => {
	const startPages = range(1, Math.min(boundaryCount, count));
	const endPages = range(Math.max(count - boundaryCount + 1, boundaryCount + 1), count);

	const siblingsStart = Math.max(
		Math.min(page - siblingCount, count - boundaryCount - siblingCount * 2 - 1),
		boundaryCount + 2,
	);
	const siblingsEnd = Math.min(
		Math.max(page + siblingCount, boundaryCount + siblingCount * 2 + 2),
		endPages.length > 0 ? endPages[0] - 2 : count - 1,
	);

	return [
		...startPages,
		...(siblingsStart > boundaryCount + 2
			? (["ellipsis"] as const)
			: boundaryCount + 1 < count - boundaryCount
				? [boundaryCount + 1]
				: []),
		...range(siblingsStart, siblingsEnd),
		...(siblingsEnd < count - boundaryCount - 1
			? (["ellipsis"] as const)
			: count - boundaryCount > boundaryCount
				? [count - boundaryCount]
				: []),
		...endPages,
	];
};

export { paginationRange };

type PaginationBase = {
	/** 현재 페이지(1부터) */
	page: number;

	/** nav 접근명 */
	"aria-label"?: string;

	disabled?: boolean;

	className?: string;
} & (
	| {
			/** 페이지 변경 */
			onChange: (page: number) => void;

			/** 주면 단추가 링크(`<a>`)가 된다: `(page) => "?page=" + page` */
			getHref?: (page: number) => string;
	  }
	| { onChange?: (page: number) => void; getHref: (page: number) => string }
) &
	Omit<HTMLAttributes<HTMLElement>, "onChange" | "className" | "aria-label">;

type NumberedPaginationProps = {
	variant?: "numbers";

	/** 총 페이지 수(>=1) */
	count: number;

	/** 현재 좌우 이웃 수 */
	siblingCount?: number;

	/** 양 끝 고정 수 */
	boundaryCount?: number;

	/** 처음/끝 점프 버튼 노출 */
	showFirstLast?: boolean;

	total?: never;
	hasNext?: never;
};

type SimplePaginationProps = {
	/** 「전체 42건 · 이전 1/3 다음」 한 줄 */
	variant: "simple";

	/** 총 페이지 수. 모르면 빼고 `hasNext` 를 준다 */
	count?: number;

	/** 전체 건수. 주면 앞에 「전체 42건」 이 나온다 */
	total?: number;

	/** 총 페이지 수를 모를 때 다음 페이지가 있는가 */
	hasNext?: boolean;

	/** 단추의 글 */
	previousLabel?: string;
	nextLabel?: string;

	/** 전체 건수의 글 */
	formatTotal?: (total: number) => ReactNode;

	siblingCount?: never;
	boundaryCount?: never;
	showFirstLast?: never;
};

type PaginationProps = PaginationBase & (NumberedPaginationProps | SimplePaginationProps);

const Pagination = (props: PaginationProps) => {
	const labels = useLabels();
	const { page, onChange, getHref, "aria-label": ariaLabel = labels.pagination, disabled = false, className } = props;

	/**
	 * 그 쪽으로 가는 단추에 붙일 것.
	 *
	 * 「다음」을 눌러 끝 쪽에 닿는 순간 그 단추가 막힌다. 포커스가 거기 있으므로 `aria-disabled` 로 막는다.
	 */
	const to = (target: number, blocked = false) => ({
		disabled: disabled || blocked,
		disabledMode: blocked ? ("aria" as const) : ("native" as const),
		// 막힌 링크의 주소는 화면에 나가지 않는다. 링크라는 것만 알린다.
		href: getHref?.(blocked ? page : target),
		onPress: () => onChange?.(target),
	});

	if (props.variant === "simple") {
		const {
			variant: _variant,
			page: _page,
			onChange: _onChange,
			getHref: _getHref,
			disabled: _disabled,
			className: _className,
			count,
			total,
			hasNext = false,
			previousLabel = labels.previous,
			nextLabel = labels.next,
			formatTotal = labels.totalItems,
			...rest
		} = props;

		return (
			<nav {...rest} aria-label={ariaLabel} className={twMerge(paginationSimpleCva(), className)}>
				{total === undefined ? null : <span>{formatTotal(total)}</span>}
				<span className="ui:flex ui:items-center ui:gap-2">
					<Button size="sm" color="neutral" label={previousLabel} {...to(page - 1, page <= 1)} />
					<span aria-current="page" className="ui:tabular-nums">
						{count === undefined ? page : `${page}/${count}`}
					</span>
					<Button
						size="sm"
						color="neutral"
						label={nextLabel}
						{...to(page + 1, count === undefined ? !hasNext : page >= count)}
					/>
				</span>
			</nav>
		);
	}

	const {
		variant: _variant,
		page: _page,
		onChange: _onChange,
		getHref: _getHref,
		disabled: _disabled,
		className: _className,
		count,
		siblingCount = 1,
		boundaryCount = 1,
		showFirstLast = false,
		...rest
	} = props;
	const items = paginationRange({ count, page, siblingCount, boundaryCount });
	const atStart = page <= 1;
	const atEnd = page >= count;

	const arrow = (label: string, icon: SYSTEM_ICON, target: number, blocked: boolean) => (
		<li>
			<IconButton size="sm" label={label} icon={<SystemIcon name={icon} />} {...to(target, blocked)} />
		</li>
	);

	return (
		<nav {...rest} aria-label={ariaLabel} className={twMerge(paginationNavCva(), className)}>
			<ul className={paginationListCva()}>
				{showFirstLast ? arrow(labels.firstPage, "chevronsLeft", 1, atStart) : null}
				{arrow(labels.previousPage, "chevronLeft", page - 1, atStart)}

				{items.map((item, i) =>
					item === "ellipsis" ? (
						<li key={`e${i}`} aria-hidden="true" className={paginationEllipsisCva()}>
							<SystemIcon name="more" size="control-sm" />
						</li>
					) : (
						<li key={item}>
							<Button
								size="sm"
								color="neutral"
								buttonStyle="plain"
								className={twMerge(
									"ui:min-w-(--ui-h-sm) ui:px-1 ui:tabular-nums",
									item === page && [SELECTED_ITEM, "ui:hovered:overlay-none ui:pressed:overlay-none"],
								)}
								aria-current={item === page ? "page" : undefined}
								{...to(item)}
							>
								{item}
							</Button>
						</li>
					),
				)}

				{arrow(labels.nextPage, "chevronRight", page + 1, atEnd)}
				{showFirstLast ? arrow(labels.lastPage, "chevronsRight", count, atEnd) : null}
			</ul>
		</nav>
	);
};

export { Pagination };

export type { NumberedPaginationProps, PaginationBase, PaginationProps, SimplePaginationProps };
