import { isVitestBrowser } from "./vitestBrowser.ts";

type Ink = {
	/** 글자가 있는 줄들의 가운데(상자 위에서부터, px). 테두리는 뺀다. */
	middle: number;
	/** 그 색이 화면에 있는가 */
	has: (red: number, green: number, blue: number) => boolean;
};

/**
 * 요소를 찍어 **화면에 그려진 것**을 읽는다. 날짜 입력의 글자는 닫힌 shadow DOM 이라 값으로 잴 수 없다.
 *
 * 러너 밖이면 `null` 이다.
 */
const inkOf = async (element: HTMLElement, side = 14): Promise<Ink | null> => {
	if (!isVitestBrowser()) return null;
	const { page } = await import("vitest/browser");
	const base64 = await page.screenshot({ element, save: false });
	const image = new Image();
	image.src = `data:image/png;base64,${base64}`;
	await image.decode();
	const canvas = document.createElement("canvas");
	canvas.width = image.width;
	canvas.height = image.height;
	const context = canvas.getContext("2d", { willReadFrequently: true })!;
	context.drawImage(image, 0, 0);
	const { data } = context.getImageData(0, 0, image.width, image.height);
	const scale = image.height / element.getBoundingClientRect().height;
	const at = (x: number, y: number) => data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3);

	const edge = Math.ceil(3 * scale);
	const paper = at(Math.round(6 * scale), Math.round(image.height / 2));
	const rows: number[] = [];
	// 오른쪽 끝의 달력 그림은 글자가 아니다. 왼쪽 몇 글자만 본다.
	for (let y = edge; y < image.height - edge; y++) {
		for (let x = Math.round(8 * scale); x < Math.round((8 + side) * scale); x++) {
			const pixel = at(x, y);
			if (Math.abs(pixel[0]! - paper[0]!) + Math.abs(pixel[1]! - paper[1]!) + Math.abs(pixel[2]! - paper[2]!) > 200) {
				rows.push(y);
				break;
			}
		}
	}
	return {
		middle: rows.length === 0 ? Number.NaN : (rows[0]! + rows.at(-1)! + 1) / 2 / scale,
		has: (red, green, blue) => {
			for (let index = 0; index < data.length; index += 4)
				if (Math.abs(data[index]! - red) + Math.abs(data[index + 1]! - green) + Math.abs(data[index + 2]! - blue) < 12)
					return true;
			return false;
		},
	};
};

export { inkOf };
