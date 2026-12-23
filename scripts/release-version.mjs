/**
 * 배포 직전 검사 — **태그, `package.json`, `dist/build.json` 의 버전이 모두 같은가.** `release.yml` 이 돌린다.
 *
 * 버전을 안 올린 채 태그만 민 것, 개발판(`0.7.0-dev+…`)으로 만든 `dist`, 다른 패키지 이름을 여기서 막는다. npm 에 한 번
 * 공개한 버전은 고칠 수 없다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path) => JSON.parse(readFileSync(resolve(import.meta.dirname, "..", path), "utf8"));

const tag = process.argv[2] ?? process.env.GITHUB_REF_NAME ?? "";
const manifest = read("package.json");
const build = read("dist/build.json");

const problems = [
	manifest.name === "@develma/ui" ? null : `패키지 이름이 '${manifest.name}' 이다`,
	/^\d+\.\d+\.\d+$/.test(manifest.version) ? null : `package.json 의 버전 '${manifest.version}' 이 정식 버전이 아니다`,
	tag === `v${manifest.version}` ? null : `태그는 '${tag}' 인데 package.json 은 '${manifest.version}' 이다`,
	build.version === manifest.version ? null : `dist 는 '${build.version}' 으로 빌드됐다`,
].filter((problem) => problem !== null);

if (problems.length > 0) {
	console.error(["배포를 멈춘다.", ...problems.map((problem) => `- ${problem}`)].join("\n"));
	process.exit(1);
}
console.log(`${manifest.name}@${manifest.version} — 태그, package.json, dist 가 같다.`);
