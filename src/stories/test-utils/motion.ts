import { nextFrame } from "./settleTransitions.ts";

const finiteMotions = () =>
	document.getAnimations().filter((animation) => {
		const effect = animation.effect as KeyframeEffect | null;
		// 끝없이 도는 것(진행 표시)은 기다릴 수 없고, 다 끝난 것은 `fill` 때문에 목록에 남아 있을 수 있다.
		if (effect?.getTiming().iterations === Number.POSITIVE_INFINITY) return false;
		if (!animation.pending && animation.playState !== "running") return false;
		// 접힌 칸(`hidden="until-found"`) 안의 것은 브라우저가 멈춰 둔다. 도는 중이라고 나오지만 영영 끝나지 않는다.
		return effect?.target?.checkVisibility() ?? true;
	});

/**
 * 화면에서 **움직이는 것이 모두 멈출 때까지** 기다린다. 창이 열린 뒤나 펼친 뒤에 크기와 자리를 재기 전에 부른다.
 *
 * 대화상자는 96% 에서 커지고 서랍과 토스트는 밀려 들어온다. `getBoundingClientRect` 는 그 도중의 값을 돌려준다. 빠른 기계에서는
 * 두 번 재는 사이에 화면이 안 바뀌어 통과하고, 느린 CI 에서만 가끔 실패한다. 시간을 정해 두고 기다려도 마찬가지다.
 *
 * 하나가 끝나면 다음이 시작될 수 있어(닫힌 뒤 떼어 내기, 높이를 `auto` 로 바꾸기) 도는 것이 하나도 없을 때까지 프레임마다 본다.
 */
const settleMotion = async (): Promise<void> => {
	// `finished` 를 기다리지 않는다. 기다리는 사이에 숨으면 그 약속은 지켜지지 않는다.
	do await nextFrame();
	while (finiteMotions().length > 0);
};

const HELD_TOKENS = ["--ui-motion-disclosure", "--ui-motion-sidebar"];

/**
 * 접히거나 펼쳐지는 **도중을** 재는 시험을 위해, `run` 이 끝날 때까지 움직임을 붙들어 둔다. 끝나면 마저 움직이게 한다.
 *
 * 원래 길이(200ms)로 두면 느린 기계에서는 재기도 전에 끝나 버린다.
 */
const duringMotion = async (run: () => Promise<void>): Promise<void> => {
	const { style } = document.documentElement;
	for (const token of HELD_TOKENS) style.setProperty(token, "600s");
	try {
		await run();
	} finally {
		for (const token of HELD_TOKENS) style.removeProperty(token);
		for (const animation of finiteMotions()) animation.finish();
		await settleMotion();
	}
};

export { duringMotion, settleMotion };
