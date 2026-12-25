const FOCUSABLE = "[tabindex], a[href], button, input, select, textarea, [contenteditable]";

/** 떠날 때 값을 굳히거나 저장하는 것 */
const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="spinbutton"]';

/**
 * 탭이나 줄을 마우스로 눌러 고를 때, 앱에 알리기 직전에 치던 칸을 떠난다.
 *
 * react-aria 는 마우스를 누르는 순간 고른다. 브라우저가 포커스를 옮기는 것은 그 뒤라, 고르면 사라지는 칸은 `blur` 를 못 받는다.
 * React 는 사라지는 요소의 `blur` 를 알리지 않으므로 나갈 때 저장하는 칸의 글이 없어진다. 그래서 누른 곳으로 갈 포커스를 먼저 옮긴다.
 *
 * 누르는 순간(`pointerdown` 의 캡처)에 옮기지 않는다. 칸을 떠나면 닫히는 목록(자동 완성)이면 react-aria 가 누름을 받기 전에 목록이
 * 사라져 고른 것이 없어진다. 여기서는 고른 값이 이미 정해졌다. 터치와 펜은 뗄 때 고르고 키보드는 포커스가 이미 와 있다.
 * 체크박스도 뗄 때 고르지만 포커스를 옮기지 않아 함께 받는다. 사람이 고르지 않은 것(고른 탭이 사라져 첫 탭을 고르는 때)에는 포커스를 건드리지 않는다. 잠금: `Tests/LeaveField`.
 */
const leaveField = () => {
	const { event } = window;
	// 앱이 누름을 막았으면 포커스를 지키겠다는 뜻이다.
	if (!(event?.target instanceof Element) || event.defaultPrevented) return;
	// 줄의 체크박스는 뗄 때 고르는데, 그때도 포커스가 아직 치던 칸에 있다. 낭독기와 음성 제어의 누름, `element.click()` 은 `pointerdown`
	// 없이 `click` 만 오고(`detail` 0) 포커스를 옮기지 않는다.
	const isLateClick =
		event.type === "click" &&
		(event.target.closest("label") !== null ||
			((event as MouseEvent).detail === 0 && document.activeElement?.matches(FIELD) === true));
	if (event.type !== "pointerdown" && !isLateClick) return;
	event.target.closest<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
};

/** `onSelectionChange` 를 감싼다. 앱이 안 줘도 감싼 것을 넘긴다. 부품이 상태를 쥐면 앱이 몰라도 칸은 사라진다. */
const afterLeavingField =
	<A extends unknown[]>(onSelectionChange: ((...args: A) => void) | undefined) =>
	(...args: A) => {
		leaveField();
		onSelectionChange?.(...args);
	};

export { afterLeavingField };
