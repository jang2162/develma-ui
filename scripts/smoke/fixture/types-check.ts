/**
 * 판정 F 전용 — 저장소 밖에서 `dist/index.d.ts` 를 실제로 타입체크한다.
 *
 * 판정 A(`vite build`)는 esbuild transform 만 돌려 타입을 한 글자도 보지 않는다.
 * `dist/index.d.ts` 가 깨져도(export 가 빠지거나, union 이 `string` 으로 넓어지거나) A~E
 * 전부 green 일 수 있었다 — 방금 공개한 타입 36종(`src/index.ts` 의 "구현은 닫고 타입만
 * 연 것" 절)이 무검증 상태였다.
 *
 * **이름이 존재하는지만 보지 않는다 — 값 제약이 실제로 전파되는지 본다.** `BUTTON_COLOR`
 * 가 닫힌 union 이 아니라 `string` 으로 넓어지면(예: d.ts 생성기가 깨지는 경우) 아래
 * `@ts-expect-error` 줄이 더 이상 에러를 내지 않게 되고, TypeScript 는 "쓰이지 않은
 * `@ts-expect-error` 지시어" 를 그 자체로 에러 처리한다 — 그래서 제약이 사라지는 순간
 * `tsc --noEmit` 이 실패한다(이름만 있고 `any`/`string` 으로 풀린 경우까지 잡는다).
 */
import type { BUTTON_COLOR, ButtonProps } from "@develma/ui";

const validColor: BUTTON_COLOR = "primary";

// @ts-expect-error — BUTTON_COLOR 는 닫힌 union 이어야 한다. d.ts 가 깨져 string 으로
// 넓어지면 이 줄이 에러를 내지 않게 되어 "Unused '@ts-expect-error' directive" 로
// tsc 자체가 실패한다 — 판정식이 vacuous 로 돌아가는 것을 막는 negative control.
const invalidColor: BUTTON_COLOR = "not-a-real-color";

const props: ButtonProps = { color: validColor, children: "타입 프로브" };

export { invalidColor, props };
