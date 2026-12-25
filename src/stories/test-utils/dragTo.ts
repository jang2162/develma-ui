import { browserCommands } from "./vitestBrowser.ts";

type Point = { x: number; y: number };

const centerOf = (element: Element): Point => {
	const { left, top, width, height } = element.getBoundingClientRect();
	return { x: left + width / 2, y: top + height / 2 };
};

/**
 * 진짜 마우스로 누른 채 `path` 를 지난다. 떼지는 않는다. 자리는 시험 화면의 것이고, 음수면 창 밖이다.
 *
 * 돌려주는 것으로 더 옮기고 뗀다. 러너 밖이면 `null` 이다.
 */
const grab = async (source: Element, ...path: Point[]) => {
	const commands = await browserCommands();
	if (!commands) return null;
	let last = centerOf(source);
	const move = async (to: Point) => {
		// 한 번에 뛰지 않는다. 사람의 손처럼 사이를 지난다.
		const from = last;
		for (const part of [0.1, 0.5, 1])
			await commands.moveRealPointer(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part);
		last = to;
	};
	// 앞의 시험이 누른 채 실패했으면 그 뒤가 모두 실패한다.
	await commands.setRealPointerDown(false);
	await commands.moveRealPointer(last.x, last.y);
	await commands.setRealPointerDown(true);
	for (const point of path) await move(point);
	return {
		start: centerOf(source),
		move,
		by: (dx: number, dy: number) => move({ x: last.x + dx, y: last.y + dy }),
		drop: () => commands.setRealPointerDown(false),
	};
};

/** 끌어다 `target` 안의 `position` 에 놓는다. */
const dragTo = async (source: HTMLElement, target: HTMLElement, position: Point) => {
	const { left, top } = target.getBoundingClientRect();
	const held = await grab(source, { x: left + position.x, y: top + position.y });
	await held?.drop();
};

export { centerOf, dragTo, grab };
