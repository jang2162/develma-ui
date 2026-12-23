/**
 * 릴리스 전 검사 — **태그, `package.json`, 만든 것의 버전이 같은가.** `release.yml` 이 두 번 돌린다.
 *
 * - 맨 앞(인자 없음): 이름, 태그, 태그가 `main` 위의 커밋인지, npm 에 이미 있는 버전인지. 긴 검사 전에 멈춘다.
 * - 올리기 직전(`--dist`): 받은 `dist/build.json` 이 그 버전의 정식판인지.
 *
 * `--rehearsal` 은 태그가 없는 연습이다. 태그 대신 `package.json` 의 버전을 쓰고, 개발판(`0.7.0-dev+…`) `dist` 를 받는다.
 * 이미 공개한 버전이어도 알리기만 한다. npm 에 한 번 공개한 버전은 고칠 수 없다.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "..");
const read = (path) => JSON.parse(readFileSync(resolve(REPO, path), "utf8"));
const run = (command, args) => spawnSync(command, args, { cwd: REPO, encoding: "utf8" });

const args = process.argv.slice(2);
const unknown = args.filter((arg) => arg !== "--dist" && arg !== "--rehearsal");
if (unknown.length > 0) {
	console.error(`모르는 인자: ${unknown.join(" ")}`);
	process.exit(1);
}
const isRehearsal = args.includes("--rehearsal");
const { name, version } = read("package.json");
const problems = [];

if (args.includes("--dist")) {
	const built = read("dist/build.json").version;
	const isRight = built === version || (isRehearsal && built.startsWith(`${version}-dev`));
	if (!isRight) problems.push(`dist 는 '${built}' 으로 빌드됐다. 필요한 것은 '${version}' 이다`);
} else {
	if (name !== "@develma/ui") problems.push(`패키지 이름이 '${name}' 이다`);
	if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
		problems.push(`package.json 의 버전 '${version}' 이 정식 버전이 아니다`);
	}

	if (!isRehearsal) {
		const tag = process.env.GITHUB_REF_NAME ?? "";
		if (tag !== `v${version}`) problems.push(`태그는 '${tag}' 인데 package.json 은 '${version}' 이다`);
		// 리뷰를 거치지 않은 브랜치의 커밋에 태그만 달아 배포하지 못하게 한다.
		const ancestor = run("git", ["merge-base", "--is-ancestor", "HEAD", "origin/main"]);
		if (ancestor.status === 1) problems.push("태그를 단 커밋이 main 에 없다");
		else if (ancestor.status !== 0) problems.push(`main 과 견주지 못했다: ${ancestor.stderr.trim()}`);
	}

	// 「없음」은 E404 뿐이다. 네트워크 오류를 없음으로 읽으면 안 된다.
	const found = run("npm", ["view", `${name}@${version}`, "version"]);
	const isPublished = found.status === 0 && found.stdout.trim() !== "";
	if (isPublished && isRehearsal) console.log(`::notice::${name}@${version} 은 이미 공개돼 있다`);
	else if (isPublished) problems.push(`${name}@${version} 은 npm 에 이미 있다`);
	else if (found.status !== 0 && !found.stderr.includes("E404")) {
		problems.push(`npm 에 이미 있는지 묻지 못했다: ${found.stderr.trim()}`);
	}
}

if (problems.length > 0) {
	console.error(["배포를 멈춘다.", ...problems.map((problem) => `- ${problem}`)].join("\n"));
	process.exit(1);
}

const summary = isRehearsal
	? `${name}@${version} 배포 연습. npm 에 아무것도 올리지 않는다.`
	: `${name}@${version} 배포. npm 에 올려 두고 관리자의 승인을 기다린다.`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY && !args.includes("--dist")) {
	appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
}
