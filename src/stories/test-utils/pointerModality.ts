import { userEvent } from "storybook/test";

/**
 * react-aria 의 전역 "인터랙션 모달리티" 트래커를 `pointer` 로 강제 전환한다.
 *
 * 왜 필요한가
 * -----------
 * `@react-aria/tooltip` 의 `useTooltipTrigger`(`onHoverStart`, useTooltipTrigger.mjs:56)는
 * `getInteractionModality() === "pointer"` 일 때만 hover 로 열림 상태를 세운다:
 *
 *   if (getInteractionModality() === "pointer") isHovered.current = true;
 *   else isHovered.current = false;
 *
 * 이 모달리티는 `useHover`(요소 단위 `pointerenter`/`pointerover`)와는 별개로,
 * `@react-aria/interactions`(useFocusVisible.mjs:112-118)가 **document 레벨·capture 단계**의
 * `pointerdown`/`pointermove`/`pointerup`(또는 mouse 등가물)에서만 갱신한다.
 *
 * 실제 브라우저에서는 마우스가 트리거로 이동하는 동안 document 에 `pointermove` 가
 * 자연히 발생해 모달리티가 `pointer` 로 바뀐다. 그런데 `@testing-library/user-event`
 * 의 `userEvent.hover()` 는 요소에 `pointerenter`/`pointerover` 만 디스패치하고
 * document 레벨 `pointermove` 단계를 생략한다 — 그 결과 위 가드에 걸려 hover 로 여는
 * 오버레이(Tooltip 등)가 테스트에서 절대 열리지 않는다.
 *
 * 이 헬퍼는 그 생략된 document `pointermove` 를 인위적으로 발생시켜 실제 마우스
 * 이동이 만들어내는 상태를 그대로 복원한다 — 어서션을 느슨하게 만드는 우회가 아니라
 * 테스트 환경이 놓친 실제 브라우저 동작 한 단계를 채우는 것이다.
 *
 * ## 짝이 되는 교정 — 진짜 커서 치우기
 *
 * 이건 모달리티 하나만 복원한다. 가상 포인터와 **진짜 커서**가 어긋나서 생기는 문제는
 * 별도로 `.storybook/vitest.setup.ts` 의 `parkRealPointer` 가 막는다(근거는 그쪽 JSDoc).
 * 둘 다 "테스트 환경이 만들어낸 어긋남을 없앤다" 는 같은 부류다.
 *
 * hover 로 열리는 모든 오버레이(Tooltip 외 다른 컴포넌트 포함) 스토리에서
 * `userEvent.hover(trigger)` 직전에 호출할 것. 직접 조합하는 대신 아래 `hoverTrigger()`
 * 를 쓰면 이 호출을 잊을 수 없다.
 */
const primePointerModality = () => {
	document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }));
};

/**
 * `primePointerModality()` + `userEvent.hover(el)` 을 한 호출로 묶는다.
 *
 * hover 로 열리는 오버레이(Tooltip 등) 스토리는 `userEvent.hover` 를 직접 쓰지 말고
 * 항상 이 헬퍼를 쓸 것 — priming 호출이 API 안에 내장돼 있어 빠뜨릴 수 없다.
 * (순수 관례로 남겨두면 새 스토리에서 빠져도 에러 없이 조용히 약해진다: hover 가
 * 아무것도 안 열어도 `queryByRole("tooltip")` 부정 단언은 그대로 통과하기 때문이다.)
 */
const hoverTrigger = async (el: Element) => {
	primePointerModality();
	await userEvent.hover(el);
};

export { primePointerModality, hoverTrigger };
