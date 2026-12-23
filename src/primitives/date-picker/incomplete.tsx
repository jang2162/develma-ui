import { type ComponentProps, use, useEffect, useState } from "react";
import {
	DateFieldStateContext,
	DateSegment as AriaDateSegment,
	FieldError as AriaFieldError,
	TimeFieldStateContext,
} from "react-aria-components";

import { segmentCva } from "./date-picker.styles.ts";

/** `partial` 은 몇 칸만 채운 것, `stale` 은 있던 값의 몇 칸을 지운 것이다. */
type Incomplete = "none" | "partial" | "stale";

type SegmentProps = Pick<ComponentProps<typeof AriaDateSegment>, "segment"> & {
	onIncomplete: (state: Incomplete) => void;
};

/** 고쳐 쓰는 칸 하나. 전체가 덜 찼는지는 react-aria 의 상태에만 있고, 그 상태는 칸에서만 읽힌다. */
const DateSegment = ({ segment, onIncomplete }: SegmentProps) => {
	const dateState = use(DateFieldStateContext);
	const timeState = use(TimeFieldStateContext);
	const state = dateState ?? timeState;

	const editable = state?.segments.filter((each) => each.isEditable) ?? [];
	const empty = editable.filter((each) => each.isPlaceholder).length;
	const incomplete = empty === 0 || empty === editable.length ? "none" : state?.value == null ? "partial" : "stale";
	useEffect(() => onIncomplete(incomplete), [incomplete, onIncomplete]);

	return <AriaDateSegment segment={segment} className={segmentCva()} />;
};

/**
 * 덜 채운 날짜와 시각을 막는다. react-aria 는 몇 칸을 지워도 값을 옛것으로 두고 알리지 않아, 화면과 다른 값이 폼에 실린다.
 *
 * 있던 값이 남아 있으면 곧바로 막고, 새로 적는 중이면 칸을 떠난 뒤에 막는다. 까닭은 떠난 뒤에만 보인다.
 */
const useIncomplete = () => {
	const [incomplete, setIncomplete] = useState<Incomplete>("none");
	const [isFocused, setIsFocused] = useState(false);
	return {
		onIncomplete: setIncomplete,
		onFocusChange: setIsFocused,
		isBlocked: incomplete === "stale" || (incomplete === "partial" && !isFocused),
		isShown: incomplete !== "none" && !isFocused,
	};
};

type DateErrorProps = {
	/** 덜 채워서 막혔을 때의 글. 그 까닭이 아니면 `null` */
	incompleteLabel: string | null;

	/** `Field` 나 앱이 이미 오류를 보이고 있다. 같은 말을 두 번 적지 않는다. */
	isExplained: boolean;
};

/** 막힌 까닭. 범위 밖이거나 비었을 때의 글은 react-aria 가 준다. */
const DateError = ({ incompleteLabel, isExplained }: DateErrorProps) => (
	<AriaFieldError className="ui:mt-1 ui:block ui:text-sub ui:text-danger-text">
		{({ validationErrors }) => (isExplained ? null : (incompleteLabel ?? (validationErrors.join(" ") || null)))}
	</AriaFieldError>
);

export { DateError, DateSegment, useIncomplete };
