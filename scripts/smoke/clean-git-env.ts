/**
 * git 훅에서 물려받은 저장소 위치를 지운다. 스모크 셋이 import 하는 것만으로 듣는다.
 *
 * 워크트리에서 push 하면 git 이 `GIT_DIR` 을 훅에 넘긴다. 그대로 두면 스모크가 임시 폴더에서 부른 `git init`, `commit`, `tag` 가
 * 임시 저장소가 아니라 **이 저장소에** 실행된다. 실제로 가짜 커밋과 `v1.2.0` 태그가 생기고 `core.bare` 가 켜졌다.
 */
import { execFileSync } from "node:child_process";

for (const name of execFileSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" }).split("\n")) {
	if (name !== "") delete process.env[name];
}
