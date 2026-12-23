import type { HTMLAttributes } from "react";

import { twMerge } from "../../tw.ts";

/**
 * `children` 을 뺀다 — 내용을 담는 순간 스페이서가 아니다. `aria-hidden` 도 뺐지만 **타입만으로는
 * 막히지 않는다**(아래 구현 주석 참조).
 */
type SpacerProps = Omit<HTMLAttributes<HTMLSpanElement>, "children" | "aria-hidden">;

/**
 * 형제를 밀어내는 빈 요소. **밀어내기 한 가지만 한다.**
 *
 * **`size`/`gap` prop 을 넣지 않는다.** 형제 사이의 고정 간격은 컨테이너의 `gap` 이 소유해야
 * 한다 — 간격을 "요소"로 표현하면 그 책임이 컨테이너 밖으로 빠져나가고, 순서 변경·줄바꿈에서
 * 간격이 따라오지 않는다(wrap 될 때 스페이서만 홀로 줄바꿈되는 식). `Stack`/`Grid` 의 `gap` 이
 * 할 일을 뺏지 않는다.
 *
 * **접근성 트리에 없다.** `aria-hidden="true"` 를 `{...rest}` **뒤에** 둬서 호출자가 덮지 못하게
 * 고정한다. 타입(`Omit<…, "aria-hidden">`)으로는 못 막는다 — TypeScript 는 **하이픈이 든 JSX
 * 속성명을 미지-속성 검사에서 제외**하기 때문이다(`IconButton` 의 `aria-label={undefined}` 와
 * 같은 이유·같은 처방). 이 워크트리에서 probe 로 두 위치를 나눠 실측했다:
 *
 * - `<Spacer aria-hidden={false} />` (JSX) → **오류 없음.** 타입이 못 막는다.
 * - `const p: ComponentProps<typeof Spacer> = { "aria-hidden": false }` (객체 리터럴) → `TS2353`.
 *
 * 그래서 런타임 고정이 필수다. 회귀 가드: `Spacer.stories` 의 `NotInAccessibilityTree` ④
 * (변이 시험 — `aria-hidden` 을 `{...rest}` 앞으로 옮기면 FAIL 한다).
 *
 * `<span>` 인 것과 `as` 를 받지 않는 것은 같은 이유다 — 이것은 콘텐츠 **영역**이 아니라
 * 빈 **채움**이라 태그를 고를 여지가 없다.
 */
const Spacer = ({ className, ...rest }: SpacerProps) => (
	<span className={twMerge("ui:grow", className)} {...rest} aria-hidden="true" />
);

export { Spacer };

export type { SpacerProps };
