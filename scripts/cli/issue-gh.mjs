// `gh` 호출 규약 — 대상 고정과 **대상 대조**.
//
// `issue-contract.mjs` 에서 갈라져 나온 이유는 순전히 실행 환경 때문이다. 회귀 가드
// `Tests/IssueLabelContract` 는 브라우저 모드(Vitest + Playwright)에서 돌고, 거기서
// `node:child_process` 를 import 하면 Vite 가 externalize 해 **가드가 통째로 로드에
// 실패한다**(실측). 그래서 라벨 정의(순수)와 프로세스 실행(node 전용)을 나눴다.
import { execFileSync } from "node:child_process";

import { GITHUB_HOST, REPO_PATH } from "./issue-contract.mjs";

/**
 * `gh` 를 호스트를 못박아 실행한다.
 *
 * `GH_HOST` 와 `GH_REPO` 는 호출자의 환경에서 대상을 돌릴 수 있다(회사의 GitHub Enterprise 를 함께 쓰는 사람).
 * 하나는 덮고 하나는 지운다. 저장소는 부를 때마다 경로로 적는다 — 소비처의 git 리모트를 따라가면 이슈가 그쪽에 생긴다.
 */
export const gh = (args, { cwd, input } = {}) => {
	const { GH_REPO: _ignored, ...env } = process.env;
	try {
		const stdout = execFileSync("gh", args, {
			cwd,
			input,
			encoding: "utf8",
			env: { ...env, GH_HOST: GITHUB_HOST, GH_PROMPT_DISABLED: "1" },
			stdio: ["pipe", "pipe", "pipe"],
		});
		return { ok: true, stdout, stderr: "" };
	} catch (error) {
		return { ok: false, stdout: error.stdout ?? "", stderr: error.stderr || String(error.message) };
	}
};

/**
 * 저장소의 REST API 를 부른다. `path` 는 `/issues/12` 처럼 저장소 뒤의 부분이다.
 *
 * 본문은 JSON 으로 표준 입력에 넘긴다. `-f key=@파일` 같은 줄임 문법이 사용자의 글을 파일 이름으로 읽지 않는다.
 */
export const repoApi = (path, { method = "GET", body } = {}) => {
	const result = gh(
		["api", "-X", method, `repos/${REPO_PATH}${path}`, ...(body === undefined ? [] : ["--input", "-"])],
		{ input: body === undefined ? undefined : JSON.stringify(body) },
	);
	if (!result.ok) return { ...result, json: null };
	try {
		return { ...result, json: JSON.parse(result.stdout) };
	} catch {
		return { ok: false, stdout: result.stdout, stderr: "JSON 이 아닌 응답", json: null };
	}
};

/** `gh` 가 있는가. 없을 때 무엇을 찍을지가 이 설계의 성패다(런처와 같은 형태). */
export const hasGh = () => gh(["--version"]).ok;

export const isAuthed = () => gh(["auth", "status", "--hostname", GITHUB_HOST]).ok;

/**
 * **무엇을 쓰기 전에 대상이 기대한 그것인지 확인한다.** 저장소의 이름이 바뀌면 GitHub 는 새 이름으로
 * 넘겨 준다 — 그 자리에 다른 저장소가 들어와 있을 수 있어 이름을 실물과 견준다.
 *
 * 반환: `{ ok, reason }`. 실패해도 던지지 않는다 — 호출자가 안내 문구를 고른다.
 */
export const verifyTarget = () => {
	const { ok, json, stderr } = repoApi("");
	if (!ok || !json) return { ok: false, reason: `대상 저장소를 조회하지 못했다: ${stderr.trim() || "응답 없음"}` };
	if (json.full_name !== REPO_PATH) {
		return {
			ok: false,
			reason: `대상이 기대한 저장소가 아니다.\n  기대: ${REPO_PATH}\n  실제: ${json.full_name ?? "?"}`,
		};
	}
	return { ok: true, reason: "" };
};
