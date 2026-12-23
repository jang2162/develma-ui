/**
 * `--ui-*` 색 변수가 지금 화면에서 내는 값. 부품의 계산된 색과 바로 비교한다.
 *
 * 클래스가 아니라 값으로 견준다 — 클래스가 다 붙어 있어도 레이어나 순서에 져서 다른 색이 나올 수 있다.
 *
 * **`waitFor` 안에서 부르지 않는다.** 견본 요소를 넣고 빼는 것이 `waitFor` 를 다시 깨워 끝나지 않는다.
 */
const uiColor = (name: string, scope: Element = document.body): string => {
	const probe = document.createElement("span");
	probe.style.color = `var(--ui-${name})`;
	scope.append(probe);
	const { color } = getComputedStyle(probe);
	probe.remove();
	if (getComputedStyle(scope).getPropertyValue(`--ui-${name}`) === "") throw new Error(`--ui-${name} 이 없습니다.`);
	return color;
};

const TRANSPARENT = "rgba(0, 0, 0, 0)";

export { TRANSPARENT, uiColor };
