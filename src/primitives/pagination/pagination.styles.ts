import { cva } from "cva";

import { LIST_RESET } from "../list-reset.styles.ts";

/**
 * 열의 최솟값이 0 이라 바깥 상자를 넓히지 않고, 최댓값이 목록의 폭이라 앱이 `justify-center` 로 옮길 수 있다. 글자는 번호 단추와 같게 둔다.
 * 아래 목록의 `ch` 가 그것으로 셈한다.
 */
const paginationNavCva = cva({
	base: "ui:grid ui:grid-cols-[minmax(0,max-content)] ui:text-sub ui:font-semibold ui:tabular-nums",
});

/**
 * 번호가 다 들어가는 폭은 쪽수와 크기마다 다른데 `@container` 의 조건에는 변수를 못 쓴다. 그래서 글자 크기를 그 폭의 10분의 1로 두고
 * `em` 으로 묻는다. 글은 안쪽 `li` 가 제 크기로 적는다.
 *
 * `@container` 는 내용의 폭을 0 으로 치므로 같은 `10em` 을 제 폭이라고 알려 준다. 조건이 `10em` 이면 딱 맞는 자리에서 소수점 때문에 접힌다.
 */
const paginationListCva = cva({
	base: [
		"ui:@container/pagination ui:flex ui:min-w-0 ui:flex-wrap ui:items-center ui:gap-1",
		"ui:text-[length:var(--_ui-pages,calc((9*var(--ui-h-sm)_+_33px)/10))] ui:[contain-intrinsic-inline-size:10em]",
		LIST_RESET,
	],
});

const PAGE_NUMBER = "ui:flex ui:text-sub ui:@max-[9.98em]/pagination:hidden";
const PAGE_ARROW = "ui:flex ui:text-sub";

/** 번호가 다 안 들어가면 그 자리에 보이는 「5/10」 */
const PAGE_COUNT = "ui:relative ui:hidden ui:px-2 ui:text-sub ui:font-normal ui:@max-[9.98em]/pagination:block";

const paginationEllipsisCva = cva({
	base: "ui:flex ui:size-(--ui-h-sm) ui:items-center ui:justify-center ui:text-muted",
});

const paginationSimpleCva = cva({
	base: "ui:flex ui:flex-wrap ui:items-center ui:justify-between ui:gap-x-4 ui:gap-y-2 ui:text-sub ui:text-muted",
});

export {
	PAGE_ARROW,
	PAGE_COUNT,
	PAGE_NUMBER,
	paginationEllipsisCva,
	paginationListCva,
	paginationNavCva,
	paginationSimpleCva,
};
