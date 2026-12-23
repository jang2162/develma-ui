/** `data-case` 를 단 견본들. 하나도 없으면 던진다. 속성을 안 넘기는 부품에 달면 반복문이 한 번도 안 돌고 시험이 통과한다. */
export const casesOf = (root: HTMLElement): HTMLElement[] => {
	const cases = [...root.querySelectorAll<HTMLElement>("[data-case]")];
	if (cases.length === 0) throw new Error("data-case 를 단 견본이 없다.");
	return cases;
};
