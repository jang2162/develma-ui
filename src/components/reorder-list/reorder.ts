/**
 * `keys` 의 항목을 `target` 의 앞이나 뒤로 옮긴 새 목록. 순서가 그대로면 `null`.
 *
 * 여럿이면 원래 순서대로 붙인다. `target` 이 옮기는 것 가운데 하나여도 그 자리를 기준으로 삼는다.
 */
const reorder = <T, K>(
	items: readonly T[],
	getKey: (item: T) => K,
	keys: ReadonlySet<K>,
	target: K,
	isAfter: boolean,
): T[] | null => {
	const targetIndex = items.findIndex((item) => getKey(item) === target);
	if (targetIndex < 0) return null;
	const boundary = targetIndex + (isAfter ? 1 : 0);
	const stays = (item: T) => !keys.has(getKey(item));
	const next = [
		...items.slice(0, boundary).filter(stays),
		...items.filter((item) => !stays(item)),
		...items.slice(boundary).filter(stays),
	];
	return next.every((item, index) => item === items[index]) ? null : next;
};

export { reorder };
