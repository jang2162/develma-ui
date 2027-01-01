import { cva } from "cva";

/** `CodeBlock` 의 상자와 같은 모양이다. 줄의 바탕이 끝까지 차도록 좌우 여백은 줄이 갖는다. */
const diffViewCva = cva({
	base: "ui:block ui:rounded ui:border ui:border-border ui:bg-sunken ui:py-1 ui:text-base ui:text-fg ui:outline-0 ui:focusvisible:focus-ring",
	variants: {
		wrap: {
			true: "ui:overflow-hidden ui:break-keep ui:wrap-anywhere ui:whitespace-pre-wrap",
			// 줄마다 폭이 다르면 바탕이 글 끝에서 끊긴다. 안쪽을 가장 긴 줄에 맞춘다.
			false: "ui:overflow-x-auto ui:whitespace-pre ui:*:w-max ui:*:min-w-full",
		},
	},
	defaultVariants: { wrap: true },
});

/** 접은 나머지를 펼치는 줄. 가로로 밀려도 왼쪽에 남는다. 상자가 넘친 것을 자르므로 링을 안쪽에 그린다. */
const DIFF_MORE =
	"ui:sticky ui:left-0 ui:flex ui:w-fit ui:min-h-(--ui-h-sm) ui:cursor-pointer ui:list-none ui:items-center ui:gap-1.5 ui:rounded ui:px-(--ui-gap) ui:text-sub ui:text-muted ui:outline-focus ui:outline-0 ui:-outline-offset-2 ui:select-none ui:hovered:overlay-hover ui:focusvisible:outline-2 ui:[&::-webkit-details-marker]:hidden";

const DIFF_MORE_ICON = "ui:group-open/more:rotate-180";

/** 스크립트 없이 펼쳐지므로 글도 CSS 로 바꾼다. 감춘 쪽은 낭독기에도 없다. */
const DIFF_MORE_CLOSED = "ui:group-open/more:hidden";
const DIFF_MORE_OPEN = "ui:hidden ui:group-open/more:inline";

/** 이어진 같은 종류의 줄 묶음. `relative` 가 없으면 낭독기용 글이 화면 밖에 놓여 바깥에 스크롤이 생긴다. */
const diffRunCva = cva({
	base: "ui:relative ui:block",
	variants: {
		kind: {
			added: "ui:bg-success-soft",
			removed: "ui:bg-danger-soft",
			unchanged: "",
		},
	},
});

/**
 * 한 줄. 꺾인 줄은 표시 아래가 아니라 글 아래에서 이어진다. 부분 reset 이 요소마다 글꼴을 되돌려서 등폭은 여기서 준다.
 *
 * 표시를 `::before` 로 그린다. 글이 아니라서 어느 엔진에서도 복사되지 않는다. 낭독기는 읽으므로 묶음 가운데로 들어온
 * 사람도 어느 쪽 줄인지 안다.
 */
const diffLineCva = cva({
	base: "ui:block ui:font-mono ui:before:font-mono ui:pr-(--ui-gap) ui:pl-[calc(var(--ui-gap)_+_2ch)] ui:before:-ml-[2ch] ui:before:inline-block ui:before:w-[2ch]",
	variants: {
		kind: {
			added: "ui:before:text-success-text ui:before:content-['+']",
			removed: "ui:before:text-danger-text ui:before:content-['−']",
			unchanged: "ui:before:content-['']",
		},
	},
});

/** 건너뛴 곳. 파일의 글이 아니라서 복사되지 않는다. */
const diffGapCva = cva({
	base: "ui:block ui:font-mono ui:px-(--ui-gap) ui:py-1 ui:text-sub ui:text-muted ui:select-none",
});

const diffEmptyCva = cva({ base: "ui:block ui:px-(--ui-gap) ui:py-1 ui:text-muted" });

export {
	DIFF_MORE,
	DIFF_MORE_CLOSED,
	DIFF_MORE_ICON,
	DIFF_MORE_OPEN,
	diffEmptyCva,
	diffGapCva,
	diffLineCva,
	diffRunCva,
	diffViewCva,
};
