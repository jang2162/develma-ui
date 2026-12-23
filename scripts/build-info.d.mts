/** 이 빌드의 판(`scripts/build-info.mjs`). 스모크가 TS 에서 부른다. */
export declare const buildVersion: (
	version: string,
	options: { cwd: string; env?: Record<string, string | undefined> },
) => string;
