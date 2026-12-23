/**
 * 요소에서 도는 전이·애니메이션이 **끝날 때까지** 기다린다.
 *
 * ## 왜 `waitFor` 로는 안 되는가 — 실측한 함정
 *
 * `waitFor` 는 "콜백이 **성공할 때까지** 재시도"다. **최종값을 기다리는 것이 아니다** —
 * 값이 보간되는 동안 어느 순간 단언을 만족하면 그 자리에서 통과한다.
 *
 * 실측: 포커스 링 offset 이 `0 → 2px` 로 자라는 사이
 * `expect(style.outlineOffset).toBe("1px")` 가 **스쳐가는 중간값에 걸려 통과**했다.
 * 계약은 2px 인데 가드는 초록이었다. 같은 스토리의 폭 단언이 `toBe("2px")`(끝값)인
 * 컴포넌트만 제대로 실패하고, `not.toBe("0px")`(느슨한 값)인 컴포넌트는 통과했다 —
 * 즉 **느슨한 단언 하나가 같은 콜백 안의 엄격한 단언까지 무력화한다.**
 *
 * 그래서 전이가 끝난 것을 확인하고 **한 번만** 재는 것이 맞다. 그러면 단언이 절대값이
 * 되고, 통과 시점이 타이밍에 의존하지 않는다.
 *
 * ## 왜 프레임을 먼저 넘기는가
 *
 * 클래스가 바뀐 직후에는 아직 스타일 재계산이 안 돼 `getAnimations()` 가 **빈 배열**일 수
 * 있다. 그대로 기다리면 즉시 끝나고 **전이 전 값**을 읽는다 — `waitFor` 함정과 증상이 같다.
 * 두 프레임을 넘겨 전이가 실제로 등록된 뒤에 기다린다.
 *
 * `catch` 로 삼키는 이유는 전이가 도중에 취소될 수 있어서다(`finished` 가 reject 한다).
 * 취소됐다는 것은 더 기다릴 것이 없다는 뜻이므로 그대로 진행한다.
 */
const nextFrame = async (): Promise<void> => {
	await new Promise<void>((resolve) => {
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				resolve();
			});
		});
	});
};

/**
 * ## `::before`·`::after` 의 전이는 기본 인자로 **안 보인다**
 *
 * `Element.getAnimations()` 는 요소 자신에 걸린 전이만 돌려준다. 의사요소의 전이는
 * **`{ subtree: true }` 를 줘야** 목록에 들어온다 — 실측(headless chromium): `before:transition`
 * 이 도는 버튼에서 `getAnimations()` 는 **0개**, `getAnimations({ subtree: true })` 는
 * `background-color` **1개**였다.
 *
 * 그래서 의사요소를 재는 호출자는 `{ subtree: true }` 를 줘야 한다. 안 주면 이 함수가
 * **즉시 resolve 하고 호출자는 보간 중간값을 읽는다** — `waitFor` 함정과 증상이 같다
 * (실측: `before:bg-accent/10` 을 켠 직후 알파가 `0.0948` 로 잡혔다. 끝값은 `0.1` 이다).
 *
 * 기본값을 `false` 로 둔 이유는 **자식의 전이까지 기다리게 되면** 기존 호출자의 대기 시간이
 * 조용히 늘기 때문이다. 필요한 쪽만 켠다.
 */
const settleTransitions = async (element: Element, options?: { subtree?: boolean }): Promise<void> => {
	await nextFrame();
	await Promise.all(
		element
			.getAnimations({ subtree: options?.subtree ?? false })
			// 끝없이 도는 것(진행 표시)은 `finished` 가 오지 않는다.
			.filter((animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
			.map((animation) => animation.finished.catch(() => undefined)),
	);
};

export { nextFrame, settleTransitions };
