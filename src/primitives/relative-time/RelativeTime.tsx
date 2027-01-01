import type { Ref, TimeHTMLAttributes } from "react";

import { useLabels } from "../../labels.ts";
import { useNow, useWakeAt } from "../../shared-clock.ts";
import { twMerge } from "../../tw.ts";
import { describeTime, inKorea, type RELATIVE_TIME_VARIANT } from "./describe-time.ts";

type RelativeTimeProps = {
	/** 안의 `<time>` */
	ref?: Ref<HTMLTimeElement>;

	/** 그때. ISO 글, 밀리초, `Date` */
	value: Date | number | string;

	/**
	 * `relative` 는 얼마나 지났는지다: 「방금」, 「3분 전」, 「2일 전」. 7일부터는 날짜다.
	 * `clock` 은 언제였는지다: 오늘이면 「오후 4:47」, 아니면 「12월 31일」.
	 */
	variant?: RELATIVE_TIME_VARIANT;

	className?: string;
} & Omit<TimeHTMLAttributes<HTMLTimeElement>, "className" | "children" | "dateTime" | "title">;

/**
 * 지난 때. 화면을 열어 두면 글이 스스로 바뀌고, 마우스를 올리면 정확한 때가 나온다.
 *
 * 글의 크기와 색은 둘레를 따른다. 목록에 수백 개를 둬도 타이머는 하나다. 서버에서 그리면 한국 시각의 날짜로 적었다가 이어받은 뒤에 바뀐다.
 *
 * @example
 * ```tsx
 * <RelativeTime value={message.createdAt} />
 * ```
 */
const RelativeTime = ({ value, variant = "relative", className, ...rest }: RelativeTimeProps) => {
	const labels = useLabels();
	const now = useNow();
	const date = new Date(value);
	const isReadable = !Number.isNaN(date.getTime());
	const shown = isReadable && now !== null ? describeTime(date, now, variant, labels) : null;
	useWakeAt(shown?.until ?? null);

	const classes = twMerge("ui:whitespace-nowrap ui:tabular-nums", className);
	if (!isReadable)
		return (
			<time {...rest} className={classes}>
				{typeof value === "string" ? value : null}
			</time>
		);
	return (
		<time
			{...rest}
			dateTime={date.toISOString()}
			title={labels.exactTime(now === null ? inKorea(date) : date)}
			className={classes}
		>
			{shown?.text ?? labels.yearMonthDay(inKorea(date))}
		</time>
	);
};

export { RelativeTime };
export type { RelativeTimeProps };
