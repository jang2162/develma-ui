/** 복사하라고 시키고, 그때 나는 `copy` 이벤트에 글을 싣는다. */
const copyNow = (value: string): boolean => {
	let isCarried = false;
	const onCopy = (event: ClipboardEvent) => {
		// 앱이나 편집기가 `copy` 를 스스로 다루면 제 글로 바꾼다.
		event.stopImmediatePropagation();
		event.preventDefault();
		event.clipboardData?.setData("text/plain", value);
		isCarried = event.clipboardData !== null;
	};
	window.addEventListener("copy", onCopy, true);
	try {
		// 쓰지 말라고 표시된 함수지만, `https` 가 아닌 주소에서 복사하는 길은 이것뿐이다.
		return document.execCommand("copy") && isCarried;
	} catch {
		return false;
	} finally {
		window.removeEventListener("copy", onCopy, true);
	}
};

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/** 보이지 않는 글자 하나를 고른 채로 `run` 을 부르고, 고른 것을 되돌린다. 모두 한 번에 끝나 화면에는 그려지지 않는다. */
const withSomethingSelected = (run: () => boolean): boolean => {
	const selection = document.getSelection();
	if (selection === null) return false;
	const { activeElement } = document;
	const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
	const { selectionStart, selectionEnd, selectionDirection } = (activeElement ?? {}) as Partial<TextControl>;

	const letter = document.createElement("span");
	letter.textContent = ".";
	letter.setAttribute("aria-hidden", "true");
	// 단추 안팎은 글을 고를 수 없게 해 둔 곳이 많다.
	letter.style.cssText = "position:fixed;top:0;left:0;opacity:0;user-select:text;-webkit-user-select:text";
	// `body` 에 두지 않는다. 창이 떠 있으면 그 밖은 `inert` 라 고를 수 없다.
	(activeElement?.parentElement?.closest("body *") ?? document.body).append(letter);
	try {
		selection.selectAllChildren(letter);
		return run();
	} finally {
		letter.remove();
		if (anchorNode === null || focusNode === null) selection.removeAllRanges();
		else selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
		// 입력칸 안에서 고른 것은 문서의 선택으로 되돌아오지 않는다.
		if (typeof selectionStart === "number" && typeof selectionEnd === "number")
			(activeElement as TextControl).setSelectionRange(selectionStart, selectionEnd, selectionDirection ?? undefined);
	}
};

/**
 * `navigator.clipboard` 없이 복사한다. 성공했는지 돌려준다.
 *
 * 값을 담은 칸을 만들어 고르는 흔한 방법을 쓰지 않는다. 초점이 옮겨 가고, 초점을 가두는 창 안에서는 막히고, 칸이 줄바꿈을 바꾼다.
 * 이벤트에 실으면 글자 그대로 들어가고 아무것도 건드리지 않는다.
 *
 * WebKit 은 고른 글이 없으면 못 했다고 답하고, 비밀번호를 고른 동안에는 어느 브라우저도 이벤트를 내지 않는다. 그때만 글자 하나를 고른다.
 */
const copyByEvent = (value: string): boolean => copyNow(value) || withSomethingSelected(() => copyNow(value));

export { copyByEvent };
