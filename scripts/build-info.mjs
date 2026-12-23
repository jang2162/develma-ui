/**
 * 이 빌드의 판. 태그를 단 커밋에서 만든 것만 `0.7.0` 이고, 나머지는 `0.7.0-dev+c1515e3` 이다.
 *
 * `develma-ui css` 가 만든 파일 머리에 적힌다. 버전을 올리기 전에 만든 것과 정식판이 같은 이름이면 앱에 든 파일이
 * 어디서 왔는지 알 수 없다. 고친 채 커밋하지 않은 것이 있으면 `.dirty` 가 붙는다.
 */
import { execFileSync } from "node:child_process";

export const buildVersion = (version, { cwd, env = process.env }) => {
	const git = (...args) => {
		try {
			return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
		} catch {
			return null;
		}
	};
	const tag = `v${version}`;
	const commit = git("rev-parse", "--short=7", "HEAD");
	// CI 에서는 git 이 폴더 주인이 다르다며 답하지 않을 수 있다. 그때도 태그는 CI 가 알려 준다.
	const ciTag = env.GITHUB_REF_TYPE === "tag" ? env.GITHUB_REF_NAME : undefined;
	if (commit === null) return ciTag === tag ? version : `${version}-dev`;
	const dirty = git("status", "--porcelain", "--untracked-files=no") !== "";
	const tagged = ciTag === tag || git("tag", "--points-at", "HEAD")?.split("\n").includes(tag);
	return tagged && !dirty ? version : `${version}-dev+${commit}${dirty ? ".dirty" : ""}`;
};
