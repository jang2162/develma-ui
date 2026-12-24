/**
 * 한글을 조합하는 중의 키인가.
 *
 * Safari 와 Tauri 의 화면은 조합이 끝났다고 먼저 알린 뒤에 조합을 끝낸 키를 보낸다. 그래서 `isComposing` 은 거짓이고, 남는 표시는
 * `keyCode` 229 뿐이다.
 */
const isComposingKey = (event: Pick<KeyboardEvent, "isComposing" | "keyCode">): boolean =>
	event.isComposing || event.keyCode === 229;

export { isComposingKey };
