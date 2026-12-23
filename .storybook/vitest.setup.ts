import { beforeEach } from "vitest";
import { commands } from "vitest/browser";

// `setProjectAnnotations` 를 여기서 부르지 않는다. Storybook 11 의 `@storybook/addon-vitest` 는
// `.storybook/preview` 와 `main` 에 등록된 애드온의 preview 를 **스스로** 적용하고, setup 파일에서
// 다시 부르면 그것을 덮어쓴다고 보고 `SB_ADDON_VITEST_0002` 로 던진다.

/**
 * 모든 스토리 앞에서 **브라우저의 진짜 포인터를 뷰포트 밖으로 치운다.**
 *
 * 왜 필요한가 — 근거는 `vitest.config.ts` 의 `parkRealPointer` JSDoc 에 있다. 요약하면:
 * 스토리의 hover 는 `userEvent.hover` 의 가상 포인터로 만드는데, 페이지에는 Chromium 이
 * 관리하는 진짜 커서가 따로 앉아 있다(실측: 어떤 파일에서 `243.6,100`). 툴팁이 열려
 * 레이아웃이 바뀌면 Chromium 이 그 좌표를 다시 hit-test 해 **trusted `pointerover`** 를
 * 쏘고, react-aria `useHover` 의 document 전역 리스너가 그걸 "마우스가 트리거 밖으로
 * 나갔다" 로 읽어 hover 를 끝낸다 — 방금 연 툴팁이 3~8ms 만에 닫힌다(실측 타임라인).
 *
 * 그 결과가 부하에 비례하는 간헐 실패였다. 툴팁이 닫힌 뒤 `findByRole("tooltip")` 이
 * 1초를 다 쓰고 만료된다. 부하가 바꾸는 것은 **hit-test 프레임이 언제 오느냐** 뿐이다 —
 * 어서션 창 안에 들어오면 깨지고 밖이면 통과한다.
 *
 * `beforeAll` 이 아니라 `beforeEach` 인 이유 — 한 번 치워도 다시 들어온다(실측).
 * `test-utils/vitestBrowser.ts` 의 `trustedUserEvent` 를 쓰는 스토리(`FocusSemantics` ·
 * `Anchor` · `ReducedMotionConsumption`)는 Playwright 로 진짜 커서를 요소 중심으로 옮긴다.
 * 그 좌표는 **같은 파일의 다음 스토리**에 그대로 남고(실측: `PointerOnlyRoundTrip` 이 남긴
 * `277,322.99` 가 다음 `SemanticRingColor` 에서 다시 관측), 러너가 페이지를 파일 사이에
 * 재사용하므로 **다른 파일**로도 샌다(실측: `Anchor` 의 `243.6,100` 이 `Tooltip` 스토리
 * 추적에서 관측). 스토리 하나당 커맨드 한 번이고 왕복 비용은 무시할 만하다.
 */
beforeEach(async () => {
	await commands.parkRealPointer();
});
