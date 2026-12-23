/** 시험이 브라우저의 클립보드를 건드리지 않게 바꿔 끼운다. */
const withClipboard = async (writeText: () => Promise<void>, run: () => Promise<void>) => {
	Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
	try {
		await run();
	} finally {
		Reflect.deleteProperty(navigator, "clipboard");
	}
};

export { withClipboard };
