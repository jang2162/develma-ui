import { expect, waitFor } from "storybook/test";

import { browserCommands, trustedUserEvent } from "./vitestBrowser.ts";

/**
 * 진짜 마우스로 끌어다, 놓을 자리가 화면에 뜬 것을 보고 놓는다.
 *
 * `userEvent.dragAndDrop` 은 들어가자마자 놓는다. react-aria 는 들어온 뒤 한 번 다시 그려야 놓을 자리를 알아서, 느린 기계에서는
 * 놓은 것이 버려진다. 사람은 표시를 보고 놓는다.
 */
const dragTo = async (source: HTMLElement, target: HTMLElement, position: { x: number; y: number }) => {
	const user = await trustedUserEvent();
	const commands = await browserCommands();
	if (!user || !commands) return;
	await user.hover(source);
	await commands.setRealPointerDown(true);
	try {
		// 첫 움직임은 끌기를 시작하는 데 쓰인다.
		await user.hover(target, { position: { x: position.x - 1, y: position.y } });
		await user.hover(target, { position });
		await waitFor(() => expect(document.querySelector("[data-drop-target]")).not.toBeNull(), { timeout: 5000 });
	} finally {
		await commands.setRealPointerDown(false);
	}
};

export { dragTo };
