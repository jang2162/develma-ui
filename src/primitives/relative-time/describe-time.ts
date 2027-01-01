import type { UILabels } from "../../labels.ts";

type RELATIVE_TIME_VARIANT = "relative" | "clock";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 이 날수부터는 날짜로 적는다. 「23일 전」 은 며칠인지 세어 봐야 안다. */
const DAYS_AGO = 7;

/** 이 날수 안이면 해를 안 적는다. 해가 바뀐 것만 보면 1월에는 어제도 길게 적힌다. */
const YEARLESS_DAYS = 180;

const nextMidnight = (now: number): number => {
	const date = new Date(now);
	date.setHours(24, 0, 0, 0);
	return date.getTime();
};

const describeDate = (date: Date, now: number, labels: UILabels): string =>
	date.getFullYear() === new Date(now).getFullYear() || Math.abs(now - date.getTime()) < YEARLESS_DAYS * DAY
		? labels.monthDay(date)
		: labels.yearMonthDay(date);

/** 지금 보일 글과, 그 글이 바뀌는 때 */
const describeTime = (
	date: Date,
	now: number,
	variant: RELATIVE_TIME_VARIANT,
	labels: UILabels,
): { text: string; until: number } => {
	const time = date.getTime();
	const ago = now - time;
	// 조금 앞선 때는 이 기계의 시계가 서버보다 늦은 것이다.
	const isAhead = ago < -MINUTE;
	if (variant === "clock" || isAhead || ago >= DAYS_AGO * DAY) {
		const isToday = date.toDateString() === new Date(now).toDateString();
		return {
			text: isToday ? labels.timeOfDay(date) : describeDate(date, now, labels),
			until: Math.min(nextMidnight(now), variant === "relative" && isAhead ? time - MINUTE : Number.POSITIVE_INFINITY),
		};
	}
	if (ago < MINUTE) return { text: labels.justNow, until: time + MINUTE };
	const [unit, write] =
		ago < HOUR
			? ([MINUTE, labels.minutesAgo] as const)
			: ago < DAY
				? ([HOUR, labels.hoursAgo] as const)
				: ([DAY, labels.daysAgo] as const);
	const count = Math.floor(ago / unit);
	return { text: write(count), until: time + (count + 1) * unit };
};

/** 어느 기계에서 부르든 같은 글이 나오게, 한국 시각을 그 기계의 시각인 것처럼 옮긴다. */
const inKorea = (date: Date): Date => {
	const shifted = new Date(date.getTime() + 9 * HOUR);
	return new Date(
		shifted.getUTCFullYear(),
		shifted.getUTCMonth(),
		shifted.getUTCDate(),
		shifted.getUTCHours(),
		shifted.getUTCMinutes(),
	);
};

export { describeTime, inKorea };
export type { RELATIVE_TIME_VARIANT };
