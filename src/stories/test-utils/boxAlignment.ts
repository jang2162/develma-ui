/**
 * 정렬 프로퍼티(`align-items`·`justify-content` 등)의 **계산값 표기**를 브라우저 버전과 무관하게 맞춘다.
 *
 * Tailwind 의 `items-start`·`justify-end` 등은 `flex-start`·`flex-end` 를 선언한다. Chromium 은
 * 149(Playwright 1.61)까지 그 값을 그대로 돌려줬지만 161(Playwright 1.66)부터 **같은 값을
 * `flow-start`·`flow-end` 로 표기한다**(`display:flex; align-items:flex-start`
 * 의 `getComputedStyle(...).alignItems` 가 `"flow-start"`). 화면은 같고 표기만 바뀐 것이다.
 *
 * 기대값을 `flow-*` 로 바꾸면 옛 브라우저에서 깨지고, 그대로 두면 새 브라우저에서 깨진다.
 * 그래서 비교 직전에 옛 표기로 접는다 — 접는 것은 이 두 쌍뿐이라 `center`·`stretch`·
 * `space-between` 이나 값을 지우는 변이(`normal`)는 그대로 잡힌다.
 */
export const normalizeBoxAlignment = (value: string): string => {
	if (value === "flow-start") return "flex-start";
	if (value === "flow-end") return "flex-end";
	return value;
};
