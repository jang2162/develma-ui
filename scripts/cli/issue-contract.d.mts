// `issue-contract.mjs` 는 소비처에서 도는 CLI 가 쓰는 순수 JS 다(소비처엔 TS 로더가 없다).
// 저장소 안에서는 회귀 가드 `Tests/IssueLabelContract` 가 라벨 정의를 import 하므로 타입
// 선언이 필요하다. `story-groups.d.mts` 와 같은 이유·같은 배치다 — tsconfig 의 `include` 는
// `**/*.ts` 라 이 파일을 직접 잡지 않지만, TS 는 `./issue-contract.mjs` 를 해석할 때 같은
// 이름의 `.d.mts` 를 자동으로 찾는다.
//
// 가드가 실제로 쓰는 것만 선언한다. `gh` 호출 계열은 브라우저 모드에서 돌 수 없으므로
// (자식 프로세스가 없다) 가드가 건드리지 않고, 따라서 여기에도 없다.
export interface IssueLabel {
	name: string;
	axis: string | null;
	color: string;
	by: string;
	description: string;
}

export declare const ISSUE_LABELS: IssueLabel[];
export declare const labelByName: (name: string) => IssueLabel | undefined;
export declare const kindLabels: () => IssueLabel[];
export declare const assertOneLabelPerAxis: (names: string[]) => void;
export declare const PROJECT_URL: string;
