import { create } from "storybook/theming";

import { MANAGER_THEME } from "../scripts/cli/storybook-config.mjs";

// 토큰 값은 `scripts/cli/storybook-config.mjs` 가 유일한 출처다 — 소비처 런처가 생성하는
// 설정도 같은 값을 박아 넣는다. 여기 값을 다시 적으면 저장소 카탈로그와 소비처 카탈로그의
// chrome 이 조용히 갈라진다.
export const lightTheme = create(MANAGER_THEME.light);

export const darkTheme = create(MANAGER_THEME.dark);
