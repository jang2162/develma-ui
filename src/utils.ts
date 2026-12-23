import type { ReactNode } from "react";

/**
 * 슬롯이 실제로 그릴 내용을 갖는지.
 *
 * **`undefined` 만 보면 안 된다** — 호출자는 `icon={권한 && <Icon/>}` · `action={x ? <B/> : null}`
 * 처럼 쓰고, 그때 넘어오는 `false`/`null` 은 "주지 않은 것"과 같아야 한다. 그냥 렌더하면 빈 래퍼가
 * flex 자식으로 끼어 컨테이너 `gap`(또는 슬롯 자신의 `mt-*`)만큼 **유령 간격**이 생긴다.
 *
 * 계약: `undefined` · `null` · `false` 를 "주지 않은 것"으로 본다. 그 외는 전부 내용으로 본다 —
 * `0` 이나 `""` 도 호출자가 의도한 값일 수 있으므로 falsy 라고 뭉뚱그리지 않는다.
 *
 * 소비자: `EmptyState` · `Banner` · `Alert` · `List`(emptyState) · `ListItem`(icon·children·action).
 * 셋이 같은 판정을 손으로 반복하다 두 곳이 어긋나 실제 결함이 났으므로(Banner·Alert),
 * rule-of-three 로 루트 공용 파일에 올렸다. 슬롯을 prop 으로 받는 새 컴포넌트는 이것을 쓴다.
 */
export const hasContent = (node: ReactNode): boolean => node !== undefined && node !== null && node !== false;

export function compoundVariantsUtil<T extends string, U>(
	constantMap: Record<string, T>,

	mapper: (item: T) => { condition: U; className: string },
): Array<U & { className: string }> {
	return Object.values(constantMap).map((item) => {
		const { condition, className } = mapper(item);

		return {
			...condition,

			className,
		};
	});
}
