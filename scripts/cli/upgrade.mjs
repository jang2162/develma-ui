// `develma-ui upgrade` — 소비처가 `@develma/ui` 버전을 올린다.
//
// 이 패키지는 API 가 안 바뀌어도 **화면이 바뀌는** 판이 있다. 버전만 올리면 그것을 모른 채 지나간다.
//
// ───────── 순서가 설계의 핵심이다 ─────────
//
// **보여주고 나서 설치한다.** 설치부터 하고 사후에 안내하면 읽지 않고 넘어가는 순서를
// 재현한다 — 사람은 "일단 되나 보자"로 넘어간다. 그래서 `--yes` 없이는 보여주고 멈춘다.
//
// 그것이 가능한 이유는 **`npm pack <이름>@<버전>` 이 설치 없이 임의 버전 tarball 을 받아
// 오기 때문**이다(실측). 그리고 `CHANGELOG.md` 는 누적본이라 목표 버전 tarball **하나**로
// `0.1 → 0.3` 같은 다중 구간을 전부 오프라인으로 읽을 수 있다(`changelog.mjs` 상단).
//
//   · `pnpm pack` 은 이 용도로 못 쓴다 — 원격 스펙을 인자로 안 받는다
//     (`ERR_PNPM_NO_IMPORTER_MANIFEST_FOUND`, 실측). `npm` 은 Node 에 항상 번들되므로
//     이 저장소가 pnpm 전용이라는 사실과 충돌하지 않는다 — **설치가 아니라 미리보기**다
//   · 공개 npm 에 있어 인증이 필요 없다. 소비처가 사내 미러를 쓰면 `npm pack` 이 `.npmrc` 를
//     그대로 따르는데, 그 파일은 자리를 탄다. 아래 §레지스트리 참조
//
// 상세 절차 본문(`docs/manual/migration/*.md`)은 `files` 에 없어 **어떤 소비처에도 안 온다.**
// 공개 저장소에서 받아 그대로 찍고, 못 받으면 절대 URL 만 준다.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { compare, manualChecks, migrationLinks, repoPathOf, sectionsBetween } from "./changelog.mjs";
import { PROJECT_URL, REPO_PATH } from "./issue-contract.mjs";
import { collect, findRoots, invocationPlanFor } from "./version-probe.mjs";

const PKG = "@develma/ui";

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

const USAGE = `사용법: develma-ui upgrade [옵션]

  ${PKG} 를 올린다. **올리기 전에** 그 사이 릴리스의 변경 목록과 이동 절차를 보여준다.

옵션
      --to <버전>    목표 버전 (기본: 레지스트리의 dist-tag latest)
  -y, --yes          보여준 뒤 멈추지 않고 실제로 올린다
      --verify       올린 뒤 이 프로젝트의 build/typecheck 스크립트를 돌린다
  -h, --help         이 도움말

  기본은 **보여주기만 한다** — 무엇이 바뀌는지 읽고 나서 -y 로 다시 실행한다.`;

export const runUpgrade = async (argv) => {
	let to;
	let yes = false;
	let verify = false;

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "-h" || arg === "--help") {
			console.log(USAGE);
			process.exit(0);
		} else if (arg === "--to") {
			to = argv[++i];
		} else if (arg === "-y" || arg === "--yes") {
			yes = true;
		} else if (arg === "--verify") {
			verify = true;
		} else {
			die(`모르는 인자: ${arg}`, "", USAGE);
		}
	}

	const roots = findRoots();
	if (!roots) die("package.json 을 찾지 못했다 — 소비 프로젝트 디렉터리에서 실행할 것.");
	const { appRoot, wsRoot } = roots;

	// ── 1. 지금 버전 ──────────────────────────────────────────────────
	// **워크스페이스 최상위 기준이다** — `version-probe.mjs` 상단의 근거.
	const installed = collect(PKG, wsRoot);
	const current = installed.versions.length === 1 ? installed.versions[0] : null;

	if (installed.versions.length === 0) {
		if (collect("@pkg/ui", wsRoot).versions.length > 0) {
			die(
				`이 프로젝트는 옛 이름 \`@pkg/ui\` 를 쓰고 있다. \`0.7.0\` 부터 ${PKG} 다.`,
				"이름을 옮기는 절차는 아래 문서의 첫 절에 있다. 그 뒤로는 이 명령으로 올린다.",
				`  ${PROJECT_URL}/blob/main/docs/manual/migration/0.6-to-0.7.md`,
			);
		}
		die(
			`이 프로젝트에서 ${PKG} 를 찾지 못했다 (기준: ${wsRoot}).`,
			"소비 프로젝트가 아니거나 아직 설치되지 않았다 — 새로 붙이는 것이면 `develma-ui init` 을 쓴다.",
		);
	}

	console.log(
		`지금: ${PKG} ${installed.versions.join(" · ")}${installed.via.length ? ` — 경유: ${installed.via.join(", ")}` : ""}`,
	);
	console.log(`  (버전 기준: ${wsRoot} · 수집: ${installed.how})`);

	// 버전이 여럿 잡히면 **구간을 못 정한다.** 조용히 하나를 고르면 안 보여준 절이 생긴다.
	if (!current) {
		console.log("");
		console.log(`주의: ${PKG} 가 여러 버전으로 잡혔다 — 구간의 시작을 하나로 정할 수 없다.`);
		console.log("      아래에는 목표 버전 이하의 **모든** 절을 싣는다(덜 보여주는 것보다 안전하다).");
	}

	// ── 2. 목표 버전 ──────────────────────────────────────────────────
	//
	// **레지스트리를 만지는 npm 호출은 전부 `wsRoot` 에서 돈다** — 근거는 아래 §레지스트리.
	const target = to ?? latestVersion(wsRoot);
	if (!/^\d+\.\d+\.\d+$/.test(target)) die(`버전 형태가 아니다: ${target}`);

	const available = allVersions(wsRoot);
	if (available && !available.includes(target)) {
		die(`레지스트리에 ${PKG}@${target} 이 없다.`, `→ 있는 것: ${available.join(" · ")}`);
	}

	if (current && compare(current, target) === 0) {
		console.log("");
		console.log(`이미 ${target} 이다 — 할 일이 없다.`);
		process.exit(0);
	}
	if (current && compare(current, target) > 0) {
		console.log("");
		console.log(`목표(${target})가 지금(${current})보다 낮다 — 되돌리는 것이다. 계속하려면 그대로 진행한다.`);
	}

	console.log(`목표: ${PKG} ${target}`);
	console.log("");

	// ── 3. 목표 버전의 CHANGELOG 를 **설치 전에** 읽는다 ───────────────
	//
	// 같은 tarball 에서 **목표 버전의 `bin` 목록**도 함께 읽는다(§4 가 쓴다). 받아 놓은
	// 것을 한 번 더 읽는 것뿐이라 호출이 늘지 않는다.
	const staging = mkdtempSync(join(tmpdir(), "develma-ui-upgrade-"));
	let sections;
	let targetBins = null;
	try {
		const fetched = fetchTarball(target, staging, wsRoot);
		targetBins = fetched.bins;
		if (fetched.changelog === null) {
			console.log(`※ ${target} tarball 에서 CHANGELOG.md 를 찾지 못했다.`);
			console.log("  (그 구간은 저장소의 CHANGELOG.md 에서 본다.)");
			sections = [];
		} else {
			sections = sectionsBetween(fetched.changelog, current, target);
		}
	} finally {
		rmSync(staging, { recursive: true, force: true });
	}

	const manual = [];
	const unfetched = [];

	if (sections.length === 0) {
		console.log("이 구간에 실린 CHANGELOG 절이 없다.");
	} else {
		console.log(`==== 그 사이 릴리스 ${sections.length}건 ====`);
		console.log("");
		for (const section of sections) {
			console.log(`──── ${section.version} ────`);
			console.log(section.body);
			console.log("");
			const shown = await showMigration(section);
			manual.push(...shown.checks);
			unfetched.push(...shown.unfetched);
		}
	}

	// ── 4. 여기서 멈춘다 ──────────────────────────────────────────────
	//
	// ───────── 이 줄이 **실제로 돌아야** 한다 ─────────
	//
	// 여기가 이 명령의 마지막 줄이고, 사람도 에이전트도 그것을 그대로 복사해 친다. 전에는
	// `pnpm --filter <래퍼> exec pkg-ui upgrade --yes` 를 **무조건** 찍었다. 그런데
	// `pkg-ui` 는 `0.4.0` 에서 생긴 bin 이라 `0.3.x` 이하 소비처의 `node_modules/.bin/` 에
	// 없다 — 저 명령은 `[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command "pkg-ui" not found` 로
	// 죽는다(실측, exit 1. 옛 이름 때다). **넘으려는 바로 그 한 칸을 못 넘는 명령을 준 것이다.** 본문의
	// dlx 안내는 맞았고 이 줄만 틀렸다 — 그래서 아무도 안 알아챘다.
	//
	// 갈림의 근거는 `version-probe.mjs` §invocationPlanFor("어떻게 불렸나"가 아니라 "지금
	// 도는가"). **여기서는 그 위에 한 칸을 더 본다 — 올린 뒤에는 어느 형태가 맞는가.**
	// 목표 tarball 의 `bin` 이 그 답을 준다:
	//
	//   지금 있다          → 설치형 하나만 찍는다. 갈릴 것이 없다
	//   지금 없고 목표엔 있다 → 이번은 dlx, **그 다음부터** 설치형. 둘을 나눠 적는다
	//   둘 다 없다         → 이번도 다음도 dlx. "다음부터 설치형"이라 적으면 **거짓말**이다
	//                       (`0.1.0` → `0.2.0` 처럼 `0.4.0` 에 못 닿는 이동이 그것이다)
	//   목표를 못 읽었다    → 다음 칸을 **주장하지 않는다.** 모르면 말하지 않는다
	if (!yes) {
		const plan = invocationPlanFor("develma-ui", roots);
		console.log("==== 아직 올리지 않았다 ====");
		console.log("");
		console.log("위 내용을 읽고 나서 아래로 실제로 올린다:");
		console.log("");
		console.log(`  ${plan.command} upgrade --to ${target} --yes`);
		console.log("");
		if (!plan.installed) {
			console.log("  (이 소비처에는 `develma-ui` bin 이 아직 없다 — 지금 깔린 판의");
			console.log(`   node_modules/.bin/ 에 없어서 \`${plan.installedForm}\` 는 **지금 안 돈다**`);
			console.log('   (`Command "develma-ui" not found`). 그래서 설치 없이 도는 dlx 형태로 준다.');
			if (targetBins === null) {
				console.log(`   ${target} 이후 어느 형태가 맞는지는 확인하지 못했다 — tarball 의 bin 을 못 읽었다.)`);
			} else if (targetBins.includes("develma-ui")) {
				console.log(`   ${target} 에는 이 bin 이 있으므로 올리고 나면 걸린다 — **다음 업그레이드부터는**`);
				console.log(`   \`${plan.installedForm}\` 를 쓴다.)`);
			} else {
				console.log(`   ${target} 에도 이 bin 이 없다 — 그 다음 업그레이드도 이 dlx 형태로 부른다.)`);
			}
			console.log("");
		}
		console.log("올린 뒤 이 프로젝트의 빌드까지 확인하려면 --verify 를 함께 준다.");
		process.exit(0);
	}

	// ── 5. 올린다 ─────────────────────────────────────────────────────
	console.log("==== 올린다 ====");
	console.log("");

	// `@develma/ui` 를 **직접 의존하는 곳**에 설치한다. 워크스페이스에서 cwd 기준으로 설치하면
	// 래퍼가 아니라 엉뚱한 프로젝트에 의존이 생긴다.
	const installDir = dependentDir(installed, appRoot, wsRoot) ?? appRoot;
	console.log(`  대상: ${installDir}`);

	// **설치 전에 재 둔다.** 올리고 나면 bin 이 생기므로, "다음부터 어떻게 부르나"를 사후에만
	// 재면 "이번에 생겼다"와 "원래부터 있었다"가 구별되지 않는다 — §다음 행동이 그 갈림을 쓴다.
	const before = invocationPlanFor("develma-ui", roots);

	// **`pnpm add` 가 0 이 아니어도 안내 없이 끝내지 않는다**.
	// 실측: pnpm 11 의 `ERR_PNPM_IGNORED_BUILDS`(빌드 스크립트 미승인)는 의존이 **다 깔린
	// 뒤에** 나므로, 여기서 그냥 죽으면 버전은 올라간 채 "다음 행동"이 한 줄도 안 나온다 —
	// 이 명령이 막으려던 "올리고 나서 안내 없음" 그 자체다. 그래서 실패를 숨기지 않되
	// (EXIT 1) 확인 목록은 준다.
	const added = spawnSync("pnpm", ["add", `${PKG}@${target}`], { cwd: installDir, stdio: "inherit" });
	if (added.status !== 0) {
		console.error("");
		console.error(`pnpm add ${PKG}@${target} 이 0 이 아닌 코드로 끝났다 (cwd: ${installDir}).`);
		console.error("**설치가 끝난 뒤에 실패했을 수 있다** — package.json 과 lockfile 을 먼저 확인할 것.");
		console.error("");
		printNextActions({ manual, unfetched, verified: false, before, after: invocationPlanFor("develma-ui", roots) });
		process.exit(1);
	}

	const verified = verify ? runVerify(appRoot) : false;

	printNextActions({ manual, unfetched, verified, before, after: invocationPlanFor("develma-ui", roots) });
};

/**
 * ── 6. 다음 행동 ──
 *
 * **하드코딩된 일반론이 아니다** — 화면 확인 항목은 그 릴리스 문서에 실제로 "확인 절차"가
 * 있을 때만 들어간다. 사람이 읽는 출력과 에이전트가 읽는 것이 **같은 바이트열**이다: 두 벌로
 * 만들면 그 둘이 갈린다.
 */
const printNextActions = ({ manual, unfetched, verified, before, after }) => {
	console.log("");
	console.log("==== 다음 행동 ====");
	let n = 0;
	// **호출형이 이번 설치로 바뀌었으면 그것부터 말한다.** 이 명령이 온 경로가 dlx 였다는
	// 것은 그 소비처에 bin 이 없었다는 뜻이고, 방금 그것이 생겼다 — 안 말하면 다음 세션이
	// 또 dlx 로 돌거나(느리고 레지스트리 최신본을 문다) 심긴 포인터의 설치형을 보고
	// "안 되는 명령"이라고 판단한다. 반대로 아직도 없으면 **그 사실을 말한다** — 조용히
	// 설치형을 찍으면 이 커밋이 고친 결함을 다시 내는 것이다.
	if (before && after) {
		if (!before.installed && after.installed) {
			console.log(`${++n}. **다음 업그레이드부터는 이 형태로 부른다** — 이번 설치로 bin 이 이 소비처에 걸렸다:`);
			console.log(`     ${after.installedForm} upgrade`);
		} else if (!after.installed) {
			console.log(`${++n}. **다음에도 설치 없이 부른다** — 이 판에는 아직 \`develma-ui\` bin 이 없다:`);
			console.log(`     ${after.dlxForm} upgrade`);
			console.log(`     (\`${after.installedForm}\` 는 그 bin 이 생긴 뒤에 선다.)`);
		}
	}
	// **`verify` 가 아니라 `verified` 를 본다.** `--verify` 를 줬어도 돌릴 스크립트가 없었으면
	// 아무것도 안 돈 것이다 — 거기서 "돌렸다"고 적으면 이 명령이 통과하는 척하는 게이트가 된다.
	console.log(
		`${++n}. 이 프로젝트의 빌드·타입체크가 통과하는지 확인한다${verified ? " (위에서 --verify 로 돌렸다)" : ""}.`,
	);
	if (manual.length > 0) {
		console.log(`${++n}. **화면을 눈으로 확인한다** — 아래는 이 구간의 마이그레이션 문서가 요구한 것이다.`);
		for (const block of manual) {
			for (const line of block.split("\n")) console.log(`     ${line}`);
		}
		console.log("     (빌드는 성공하는데 화면만 달라지는 것이 이 패키지의 전형적인 실패 모드다 —");
		console.log("      --verify 는 그것을 못 잡는다.)");
	}
	// **못 가져온 것을 침묵으로 처리하지 않는다.** 이 항목이 없으면 위 §showMigration 의
	// 근거대로 "확인할 것이 없다"와 구별되지 않는다.
	if (unfetched.length > 0) {
		console.log(`${++n}. **이동 절차 본문을 못 가져왔다 — 아래를 열어 직접 읽는다.**`);
		for (const url of unfetched) console.log(`     ${url}`);
		console.log("     확인 절차는 그 문서 안에 있다. **못 가져온 것과 확인할 것이 없는 것은 다르다** —");
		console.log("     넘기면 화면이 바뀌는 변경을 리뷰 없이 지나치게 된다(--verify 로는 못 잡는다).");
	}
	console.log(`${++n}. 확인이 끝나면 package.json 과 lockfile 변경을 커밋한다.`);
};

// ───────── 레지스트리 ─────────
//
// **레지스트리를 만지는 npm 호출은 전부 소비처의 워크스페이스 최상위(`wsRoot`)에서 돈다.**
//
// 이 패키지는 공개 npm 에 있어 보통은 자리가 상관없다. 사내 미러로 막힌 소비처는 다르다. 그 설정
// (`registry=…`, `@develma:registry=…`)은 소비처의 **project `.npmrc`** 에 있는데, npm 은 그 파일을
// cwd 에서 **위로 훑지 않는다**: `localPrefix`(= cwd 에서 가장 가까운 `package.json`/`node_modules` 를
// 가진 디렉터리) **하나만** 본다. 자리를 잘못 잡으면 `pnpm add` 와 다른 레지스트리를 본다.
//
// 이 자리는 **두 군데가 실제로 틀려 있었다**.
//
//   · `npm pack` 을 **OS 임시 디렉터리**에서 돌렸다 — 소비처 `.npmrc` 가 원리적으로 안 보이는
//     자리다. 지금은 `wsRoot` 에서 돌리고 `--pack-destination` 으로 결과만 임시 디렉터리에
//     떨군다(소비처 저장소에는 아무것도 안 남긴다)
//   · `npm view` 는 cwd 를 안 줘서 **프로세스 cwd** 에 기댔다. 워크스페이스 소비처가
//     README 대로 `pnpm --filter <래퍼> exec develma-ui upgrade` 로 부르면 cwd 가 래퍼 패키지인데
//     거기에 `package.json` 이 있어 `localPrefix` 가 그 자리에서 멈춘다 — 루트 `.npmrc` 를
//     못 본다(실측). 워크스페이스 앱이 정확히 그 형태다
//
// **여기서 npm 과 pnpm 이 갈린다**(실측). 같은 하위 패키지에서 `@zz:registry` 를
// 물었을 때 pnpm 은 워크스페이스 루트 `.npmrc` 를 **찾아 올라가고**(값을 낸다) npm 은
// **못 찾는다**(`undefined`). 그래서 `pnpm add` 자리들(`init.mjs` · 아래 §올린다)은 원래부터
// 멀쩡했고, 고칠 것은 **npm 호출 둘뿐**이었다. 이 저장소가 두 도구의 `.npmrc` 해석 차이에
// 데인 것은 이번이 두 번째다(첫 번째는 `${VAR}` 확장이다).
//
// **로컬에서는 안 드러난다.** 개발자 `~/.npmrc` 에 매핑이 함께 들어 있으면 어느 자리에서
// 돌든 통하기 때문이다. CI 의 `.setup` 은 `~/.npmrc` 에 **토큰 줄만** 넣으므로 거기서만
// 터졌다 — 그 비대칭을 판정 쪽에서 닫은 것이 `scripts/smoke/workspace.ts` 의
// "소비처 형태의 user config" 절이다.

const npmJson = (args, cwd) => {
	try {
		return JSON.parse(execFileSync("npm", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
	} catch {
		return null;
	}
};

const latestVersion = (cwd) => {
	const tags = npmJson(["view", PKG, "dist-tags", "--json"], cwd);
	if (!tags?.latest) {
		die(
			`레지스트리에서 ${PKG} 의 최신 버전을 못 읽었다.`,
			"",
			"네트워크를 먼저 본다. 이 패키지는 공개 npm 에 있어 인증이 필요 없다.",
			`\`.npmrc\` 에 \`@develma:registry=…\` 가 있으면 다른 곳을 찾는다. 지운다(기준: ${cwd}).`,
			"",
			"또는 --to 로 목표 버전을 직접 준다.",
		);
	}
	return tags.latest;
};

const allVersions = (cwd) => {
	const versions = npmJson(["view", PKG, "versions", "--json"], cwd);
	if (!versions) return null;
	return Array.isArray(versions) ? versions : [versions];
};

/**
 * 목표 버전 tarball 을 받아 `CHANGELOG.md` 와 `bin` 목록을 읽는다. **설치가 아니다.**
 *
 * 못 받으면 그 자리에서 죽는다 — 이 명령의 존재 이유가 "보여주고 나서 설치"인데, 못 보여준
 * 채로 설치로 넘어가면 그냥 `pnpm add` 를 친 것과 같아진다.
 *
 * 반환 `bins` 는 **목표 버전이 거는 bin 이름들**이고, 못 읽었으면 `null` 이다. §4 가 "올린
 * 뒤에는 어느 형태가 맞는가"를 여기에 기댄다 — `[]`(그 버전엔 bin 이 없다)와 `null`(못
 * 읽었다)을 **가른다**. 뭉개면 "다음부터 설치형"이라고 근거 없이 적게 된다.
 */
const fetchTarball = (version, staging, cwd) => {
	// **`cwd` 는 소비처의 워크스페이스 최상위다 — staging 이 아니다.** 거기서 돌려야 소비처
	// `.npmrc` 의 스코프 레지스트리 매핑이 보인다(위 §레지스트리). 산출물만
	// `--pack-destination` 으로 staging 에 떨어뜨리므로 소비처 저장소에는 아무것도 안 남는다.
	const result = spawnSync("npm", ["pack", `${PKG}@${version}`, "--pack-destination", staging], {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});

	if (result.status !== 0) {
		die(
			`${PKG}@${version} tarball 을 받지 못했다 — 변경 목록을 보여줄 수 없다.`,
			(result.stderr ?? "").trim().split("\n").slice(-4).join("\n"),
			"",
			"이 명령은 **보여주고 나서 설치**하는 것이라, 못 보여주면 설치로 넘어가지 않는다.",
			"네트워크를 먼저 본다. 이 패키지는 공개 npm 에 있어 인증이 필요 없다.",
			"",
			`**404 나 401 이면 다른 레지스트리를 찾고 있는 것이다.** \`.npmrc\` 에 \`@develma:registry=…\` 가 있으면 지운다(기준: ${cwd}).`,
			"사내 미러를 꼭 거쳐야 하면 미러에 이 버전이 있는지와 그 미러의 토큰을 본다.",
		);
	}

	const tgz = readdirSync(staging).find((name) => name.endsWith(".tgz"));
	if (!tgz) die(`tarball 이 만들어지지 않았다: ${staging}`);

	run("tar", ["-xzf", tgz], staging);
	const changelog = join(staging, "package/CHANGELOG.md");
	return {
		changelog: existsSync(changelog) ? readFileSync(changelog, "utf8") : null,
		bins: binNames(join(staging, "package/package.json")),
	};
};

/**
 * 그 manifest 가 거는 bin 이름들. 못 읽으면 `null`(= 모른다).
 *
 * `bin` 은 객체일 수도 문자열일 수도 있다(문자열이면 패키지 이름이 곧 명령 이름이고,
 * 스코프는 뗀다) — 이 패키지는 객체지만 이 함수가 그 형태에 갇힐 이유는 없다.
 */
const binNames = (manifestPath) => {
	let manifest;
	try {
		manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
	} catch {
		return null;
	}
	const bin = manifest.bin;
	if (!bin) return [];
	if (typeof bin === "string")
		return [
			String(manifest.name ?? "")
				.split("/")
				.pop(),
		].filter(Boolean);
	return Object.keys(bin);
};

// ───────── 마이그레이션 문서 ─────────

/**
 * 그 절의 이동 절차를 낸다.
 *
 * 반환 `checks` 는 "사람이 눈으로 볼 것" 블록들, `unfetched` 는 **본문을 못 가져온** URL 들.
 *
 * **둘을 갈라 돌려주는 것이 핵심이다**. 전에는 못 가져오면 빈 배열이라
 * 마지막 "다음 행동"에서 "화면을 눈으로 확인한다" 항목이 **통째로 사라졌다** — 그러면
 * 네트워크가 막힌 소비처의 출력이 "이 구간엔 눈으로 볼 것이 없다"와 **글자 그대로 구별되지 않는다.**
 * **못 가져온 것과 확인할 것이 없는 것은 다르다.**
 */
const showMigration = async (section) => {
	const links = migrationLinks(section.body);

	const checks = [];
	const unfetched = [];
	for (const url of links) {
		console.log(`  이동 절차: ${url}`);
		const body = await fetchMigrationDoc(url);
		if (body) {
			console.log("");
			for (const line of body.split("\n")) console.log(`  │ ${line}`);
			console.log("");
			checks.push(...manualChecks(body));
		} else {
			unfetched.push(url);
			console.log("    (본문을 자동으로 못 가져왔다 — 위 링크를 열어 직접 읽을 것.)");
		}
		console.log("");
	}
	return { checks, unfetched };
};

/**
 * `docs/` 는 tarball 에 안 실리므로 저장소에서 받는다. 공개 저장소라 로그인이 필요 없다.
 *
 * 못 받으면 null 이고 호출자가 링크만 안내한다. 네트워크가 막힌 곳에서 매달리지 않게 시간을 끊는다.
 */
const fetchMigrationDoc = async (url) => {
	try {
		const response = await fetch(`https://raw.githubusercontent.com/${REPO_PATH}/main/${repoPathOf(url)}`, {
			signal: AbortSignal.timeout(8000),
		});
		return response.ok ? (await response.text()).trimEnd() || null : null;
	} catch {
		return null;
	}
};

// ───────── 설치 ─────────

/** `@develma/ui` 를 직접 의존하는 워크스페이스 프로젝트의 디렉터리. 단일 패키지면 null. */
const dependentDir = (installed, appRoot, wsRoot) => {
	const manifest = (dir) => {
		try {
			return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
		} catch {
			return null;
		}
	};
	const direct = (pkg) => pkg && (pkg.dependencies?.[PKG] || pkg.devDependencies?.[PKG]);

	if (direct(manifest(appRoot))) return appRoot;

	const names = new Set(installed.projects);
	try {
		const entries = JSON.parse(
			execFileSync("pnpm", ["list", "-r", "--depth", "-1", "--json"], {
				cwd: wsRoot,
				encoding: "utf8",
				stdio: ["ignore", "pipe", "ignore"],
			}),
		);
		for (const entry of entries) {
			if (entry.path && names.has(entry.name) && direct(manifest(entry.path))) return entry.path;
		}
		for (const entry of entries) {
			if (entry.path && direct(manifest(entry.path))) return entry.path;
		}
	} catch {
		/* 워크스페이스가 아니거나 pnpm 이 없다 — 아래로 떨어진다 */
	}
	return null;
};

/**
 * 소비처 자신의 `build`/`typecheck` 를 돌린다.
 *
 * **없으면 조용히 통과하지 않는다** — "검증했다"고 믿게 하는 것이 검증을 안 하는 것보다
 * 나쁘다. 이 저장소가 반복해 데인 형태다.
 */
const runVerify = (appRoot) => {
	const pkg = JSON.parse(readFileSync(join(appRoot, "package.json"), "utf8"));
	const names = ["typecheck", "build"].filter((name) => pkg.scripts?.[name]);

	console.log("");
	if (names.length === 0) {
		console.log("==== --verify: 돌릴 것이 없다 ====");
		console.log(`  ${appRoot} 의 package.json 에 typecheck·build 스크립트가 없다.`);
		console.log("  **검증되지 않았다** — 이 프로젝트의 검증 명령을 직접 돌릴 것.");
		return false;
	}

	for (const name of names) {
		console.log(`==== --verify: pnpm run ${name} ====`);
		const result = spawnSync("pnpm", ["run", name], { cwd: appRoot, stdio: "inherit" });
		if (result.status !== 0) {
			console.error("");
			console.error(`pnpm run ${name} 이 실패했다 — 업그레이드가 이 프로젝트를 깨뜨렸다.`);
			console.error("되돌리려면 package.json 과 lockfile 을 git 으로 복원한다.");
			process.exit(1);
		}
	}
	console.log("");
	console.log("--verify 통과 — 다만 이것이 재는 것은 **빌드가 깨졌는가**뿐이다.");
	console.log("  화면이 바뀌는 변경은 빌드를 안 깨뜨린다 — 그쪽은 눈으로 봐야 한다.");
	return true;
};

const run = (cmd, args, cwd) => {
	const result = spawnSync(cmd, args, { cwd, stdio: "inherit" });
	if (result.status !== 0) die(`${cmd} ${args.join(" ")} 이 실패했다 (cwd: ${cwd})`);
};
