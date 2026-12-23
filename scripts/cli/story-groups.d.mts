// `story-groups.mjs` 는 소비처에서 도는 CLI 가 쓰는 순수 JS 다(소비처엔 TS 로더가 없다).
// 저장소 안에서는 회귀 가드 `Tests/StoryGroupsExtraction` 이 그것을 import 하므로
// 타입 선언이 필요하다. tsconfig 의 `include` 는 `**/*.ts` 라 이 파일을 직접 잡지 않지만,
// TS 는 `./story-groups.mjs` 를 해석할 때 같은 이름의 `.d.mts` 를 자동으로 찾는다.
export declare const extractStoryGroups: (source: string) => string[];
export declare const extractGuardGroup: (source: string) => string;
