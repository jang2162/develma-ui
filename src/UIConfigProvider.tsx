import { createContext, type ReactNode, use, useMemo } from "react";

import type { CONTROL_SIZE, DEFAULT_SHAPE } from "./constant.ts";

/** provider 가 여는 prop 은 `size`·`shape` 둘뿐이다. 넓히려면 근거를 남길 것. */
export type UIComponentDefaults = {
	size?: CONTROL_SIZE;
	shape?: DEFAULT_SHAPE;
};

/**
 * 앱 전역 컴포넌트 기본값.
 *
 * 해결 순서는 **props > 지역 컨텍스트(`ControlGroup` 등) > 이것 > 컴포넌트 리터럴** 이다.
 * 지역이 전역을 이긴다 — 그룹 안의 컨트롤은 그 그룹을 따라야 한다.
 */
export type UIConfig = {
	Button?: UIComponentDefaults;
	IconButton?: UIComponentDefaults;
	TextInput?: UIComponentDefaults;
};

const UIConfigContext = createContext<UIConfig>({});

/**
 * `defaults` **identity** 를 안정화한다 — 값 자체가 아니라 여기서 흡수하는 문제다.
 *
 * 소비처는 흔히 `<UIConfigProvider defaults={{ Button: { size: "lg" } }}>` 처럼 인라인
 * 객체 리터럴을 쓴다. 그러면 부모가 리렌더될 때마다 `defaults` 가 매번 새 참조가 되고,
 * Context 는 참조(identity) 로 구독자를 깨우므로 이 Provider 아래에서 `useUIConfig` 를
 * 부르는 **모든** 컴포넌트가 내용이 하나도 안 바뀌었어도 리렌더된다.
 *
 * 단순히 `useMemo(() => defaults, [defaults])` 로는 못 고친다 — 인라인 리터럴은 dependency
 * 인 `defaults` 자체가 매 렌더 새 참조라 memo 가 항상 재계산된다(그대로 통과시키는
 * no-op memo). 그래서 **내용을 직렬화한 문자열**을 dependency 로 쓴다 — 문자열은 값
 * 비교라 내용이 같으면 같은 문자열이고, `useMemo` 가 그 경우 이전 파싱 결과(참조)를
 * 그대로 재사용한다. 소비처가 안정된 참조를 넘기든 인라인 리터럴을 넘기든 **내용이
 * 같으면** 이 Provider 가 최종적으로 내려주는 context value identity 는 유지된다.
 *
 * `UIConfig` 는 최대 3 컴포넌트 × `size`/`shape` 2 필드라 직렬화 비용은 렌더마다
 * 무시할 만하다 — 범위를 크게 넓히게 되면 이 방식을 재고할 것.
 */
const useStableDefaults = (defaults: UIConfig): UIConfig => {
	const key = JSON.stringify(defaults);
	// factory 가 참조하는 건 `key` 뿐이다(`defaults` 자체는 안 씀) — deps 배열이 그대로 exhaustive 하다.
	return useMemo<UIConfig>(() => JSON.parse(key), [key]);
};

export const UIConfigProvider = ({ defaults, children }: { defaults: UIConfig; children: ReactNode }) => {
	const stableDefaults = useStableDefaults(defaults);
	return <UIConfigContext value={stableDefaults}>{children}</UIConfigContext>;
};

/** 컴포넌트가 자기 이름으로 기본값을 꺼낸다. 없으면 빈 객체다. */
export const useUIConfig = <K extends keyof UIConfig>(component: K): UIComponentDefaults =>
	use(UIConfigContext)[component] ?? {};
