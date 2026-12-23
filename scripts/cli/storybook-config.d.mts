// `storybook-config.mjs` 는 소비처에서 도는 CLI 가 쓰는 순수 JS 다(소비처엔 TS 로더가 없다).
// 저장소 안에서는 `.storybook/themes.ts` 가 `MANAGER_THEME` 를 import 하므로 선언이 필요하다.
// 나머지 export(템플릿 함수들)는 CLI 만 쓰므로 여기 선언하지 않는다 — 쓰는 쪽이 생기면 그때 더한다.
import type { ThemeVarsPartial } from "storybook/theming";

export declare const MANAGER_THEME: { light: ThemeVarsPartial; dark: ThemeVarsPartial };
