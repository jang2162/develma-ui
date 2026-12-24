import type { PointerEvent } from "react";

const ITEM = '[role="tab"], [role="row"], [role="option"]';
const CONTROL = "a[href], button, input, select, textarea, label, [contenteditable]";

/**
 * 탭이나 줄을 마우스로 누르면, 고르기 전에 치던 칸을 먼저 떠난다. 목록 요소의 `onPointerDownCapture` 에 준다.
 *
 * react-aria 는 마우스를 누르는 순간 고른다. 브라우저가 포커스를 옮기는 것은 그 뒤라, 고르면 사라지는 칸은 `blur` 를 못 받는다.
 * React 는 사라지는 요소의 `blur` 를 알리지 않으므로 나갈 때 저장하는 칸의 글이 없어진다. 그래서 어차피 누른 것으로 갈 포커스를 한
 * 걸음 먼저 옮긴다. 터치와 펜은 뗄 때 고르고, 키보드는 포커스가 이미 와 있어서 필요 없다. 잠금: `Tests/LeaveField`.
 */
const leaveFieldFirst = ({ target, currentTarget, button, pointerType, defaultPrevented }: PointerEvent) => {
	if (button !== 0 || pointerType !== "mouse" || defaultPrevented || !(target instanceof Element)) return;
	const item = target.closest<HTMLElement>(ITEM);
	if (!item || !currentTarget.contains(item)) return;

	// 줄 안의 단추와 입력은 줄을 고르지 않는다. 포커스도 제 것이다.
	const control = target.closest(CONTROL);
	if (control !== null && control !== item && item.contains(control)) return;

	const active = document.activeElement;
	if (active === null || active === document.body || item.contains(active)) return;
	// 막힌 탭과 줄은 포커스를 받지 않으므로 아무 일도 없다.
	item.focus({ preventScroll: true });
};

export { leaveFieldFirst };
