import { createContext } from "react";

import type { CONTROL_SIZE, DEFAULT_SIZE, ICON_SIZE } from "./constant.ts";

export const IconSizeContext = createContext<ICON_SIZE | null>(null);

/** 크기 → 안쪽 아이콘 크기 */
export const CONTROL_ICON_SIZE: Record<CONTROL_SIZE, ICON_SIZE> = { sm: "control-sm", md: "control" };

/**
 * `ControlGroup` 이 자식 컨트롤에 size 를 내려보낸다.
 *
 * **우선순위가 `IconSizeContext` 와 반대다.** 소비자는 `size = ctxSize ?? "md"` 를
 * 구조분해 기본값으로 쓰므로 **prop 이 이긴다**(`IconSizeContext` 는
 * `useContext(...) ?? prop.size` 로 context 가 이긴다, `Icon.tsx`).
 *
 * 의도적이다 — 아이콘은 컨테이너가 크기를 **지시**하는 관계이고, 컨트롤 그룹은
 * **기본값을 제공**하는 관계다. 자식이 크기를 어기면 그룹 높이가 눈에 띄게 깨지므로
 * 조용한 실패가 아니고, 그래서 탈출구를 남겨도 안전하다.
 *
 * 소비자: `InputBox`(입력 7종을 덮는다) · `Button` · `IconButton` · `Select` ·
 * `Combobox` · `DatePicker` · `TimeInput` · `ChoiceGroup`.
 *
 * `null` = 그룹 밖. 그때는 소비자가 자기 기본값(`"md"`)으로 떨어진다.
 */
export const ControlSizeContext = createContext<CONTROL_SIZE | null>(null);

/**
 * AvatarGroup 이 자식 Avatar 에 size 를 내려보낸다.
 * IconSizeContext 와 같은 방식 — 그룹이 크기를 통제하고 개별 Avatar 는
 * 자기 size prop 보다 context 를 우선한다.
 */
export const AvatarSizeContext = createContext<"xs" | DEFAULT_SIZE | null>(null);
