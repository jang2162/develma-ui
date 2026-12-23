import { createContext } from "react";

/**
 * Form 제출 시도(클라이언트 검증 통과분)마다 증가하는 generation 카운터.
 *
 * 서버 에러의 "재제출 시 재표시" 신호다. `useFormField` 가 이 값의 변화를 구독해
 * `serverCleared` 를 리셋하므로, 서버가 **동일 문자열**을 다시 반환해도(내용 gate 로는
 * 못 잡는 케이스) 재제출마다 에러가 다시 뜬다. 제출에서만 증가하고 일반 리렌더에는
 * 바뀌지 않으므로 hide-on-edit·무관한 리렌더 유지와 충돌하지 않는다.
 *
 * Form 밖 기본값 0 — 절대 바뀌지 않아 자동 배선을 건드리지 않는다.
 */
export const FormSubmitContext = createContext(0);
