const STEP_MS = 50;

/**
 * `check` 가 통과할 때까지 되풀이한다. `ms` 만큼 **페이지가 실제로 돈 뒤에도** 실패하면 그 오류를 던진다.
 *
 * 부품의 타이머가 정한 시간에 도는지 잴 때 `waitFor(…, { timeout })` 대신 쓴다. 느린 기계에서 페이지가 1초 넘게 멈추면 밀린
 * 타이머가 한꺼번에 돌면서, 부품이 다시 그리기 전에 `waitFor` 의 제한이 먼저 끝난다. 여기서는 벽시계가 아니라 검사한 횟수로 세어 멈춘
 * 시간이 한 번으로만 잡힌다. 제한을 늘리는 것과 달리 너무 늦게 도는 것은 그대로 잡는다.
 */
const eventually = async (check: () => unknown, ms = 3000): Promise<void> => {
	for (let left = Math.ceil(ms / STEP_MS); ; left -= 1) {
		try {
			await check();
			return;
		} catch (error) {
			if (left <= 0) throw error;
		}
		await new Promise((resolve) => setTimeout(resolve, STEP_MS));
	}
};

export { eventually };
