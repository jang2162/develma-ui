/** 넘친 수는 「99+」. 자리가 늘면 옆의 글이 밀린다. */
const countText = (count: number, max: number | undefined): string =>
	max !== undefined && count > max ? `${max}+` : String(count);

export { countText };
