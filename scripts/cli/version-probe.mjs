// 소비처의 **기준점과 버전**을 재는 단일 출처.
//
// `issue.mjs`(`develma-ui-issue`)와 `upgrade.mjs`·`init.mjs`(`develma-ui`)가 **둘 다** 이것을
// 읽는다. 두 벌로 두면 "이슈에 적히는 버전"과 "업그레이드가 보는 버전"이 갈라진다 —
// 이 저장소가 `@font-face` 두 벌·라벨 체계에서 이미 데인 형태다.
//
// ───────── 기준점이 하나가 아니다 ─────────
//
// **버전은 워크스페이스 최상위 기준이다.** **그런데 번들러는 거기 없다** — 그 앱의 `vite.config.ts` 는
// `apps/admin/` 에 있다.
//
// 소박한 방법은 막힌다(실측):
//   require.resolve("@develma/ui/package.json") @ admin      → MODULE_NOT_FOUND
//     (admin 은 래퍼 `ui` 를 물지 `@develma/ui` 를 직접 안 문다)
//
// 그래서 README 가 이미 지시하는 길로 간다 — `pnpm why <이름> --json` 을 **루트에서**.
// `경유` 가 특히 값어치가 있다: 래퍼를 거쳐 들어왔는지가 한눈에 보인다.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const PKG = "@develma/ui";

/** `name` 파일을 가진 가장 가까운 조상 디렉터리. 없으면 null. */
export const findUp = (name, from) => {
	let dir = from;
	for (;;) {
		if (existsSync(join(dir, name))) return dir;
		const parent = dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
};

/**
 * 두 기준점을 함께 잰다.
 *
 * - `appRoot`: cwd 에서 가장 가까운 `package.json`(= 지금 만지고 있는 앱). 번들러 기준.
 * - `wsRoot`: 워크스페이스 최상위. 없으면 `appRoot` 가 곧 최상위다. **버전 기준.**
 *
 * `appRoot` 를 못 찾으면 `null` 을 반환한다 — 호출자가 안내 문구를 고른다.
 */
export const findRoots = (cwd = process.cwd()) => {
	const appRoot = findUp("package.json", cwd);
	if (!appRoot) return null;

	const wsRoot = findUp("pnpm-workspace.yaml", cwd) ?? appRoot;
	return { appRoot, wsRoot, isWorkspace: existsSync(join(wsRoot, "pnpm-workspace.yaml")) };
};

// 1순위 `pnpm why --json`(README 가 지시하는 방법, 경유 체인까지 준다).
// 2순위 node_modules 를 위로 훑는 것 — pnpm 이 없거나 why 가 실패할 때.
//   **`require.resolve(pkg + "/package.json")` 은 쓰지 않는다**(위 상단 주석의 실측 두 건).
const pnpmWhy = (name, wsRoot) => {
	try {
		// pnpm 10 은 `-r` 이 없으면 뿌리의 `package.json` 만 보고 빈 답을 준다. 앱이 하위 패키지에만 있으면 못 찾는다.
		const scope = existsSync(join(wsRoot, "pnpm-workspace.yaml")) ? ["-r"] : [];
		const raw = execFileSync("pnpm", [...scope, "why", name, "--json"], {
			cwd: wsRoot,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		});
		const entries = JSON.parse(raw);
		if (!Array.isArray(entries) || entries.length === 0) return null;
		// `depField` 가 있는 것은 이 저장소의 프로젝트다. 직접 의존하는 것이지 거친 것이 아니다.
		const dependents = entries.flatMap((entry) => entry.dependents ?? []);
		return {
			versions: [...new Set(entries.map((entry) => entry.version))],
			via: [...new Set(dependents.filter((d) => d.depField === undefined).map((d) => `${d.name}@${d.version}`))],
			projects: [...new Set(dependents.filter((d) => d.depField !== undefined).map((d) => d.name))],
			how: "pnpm why",
		};
	} catch {
		return null;
	}
};

const walkNodeModules = (name, wsRoot) => {
	let dir = wsRoot;
	for (;;) {
		const candidate = join(dir, "node_modules", ...name.split("/"));
		const manifest = join(candidate, "package.json");
		if (existsSync(manifest)) {
			return {
				versions: [JSON.parse(readFileSync(manifest, "utf8")).version],
				via: [],
				projects: [],
				how: "node_modules 탐색",
			};
		}
		const parent = dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
};

/** 설치된 버전, 거쳐 온 패키지(`via`), 직접 의존하는 이 저장소의 프로젝트(`projects`). 못 찾으면 `versions: []` 로 돌려준다(던지지 않는다). */
export const collect = (name, wsRoot) =>
	pnpmWhy(name, wsRoot) ?? walkNodeModules(name, wsRoot) ?? { versions: [], via: [], projects: [], how: "찾지 못함" };

/**
 * 워크스페이스에서 `@develma/ui` 를 **직접 의존하는** 프로젝트를 찾는다.
 *
 * ───────── 왜 이것이 필요한가 ─────────
 *
 * pnpm 은 `bin` 을 **그 패키지를 직접 의존하는 프로젝트의 `node_modules/.bin/`** 에만
 * 건다. 워크스페이스 앱은 래퍼 패키지만 `@develma/ui` 를 물므로 bin 이
 * 거기에만 걸리고 **루트에서 안 잡힌다.** 실측 —
 *
 *   루트 `pnpm exec develma-ui-issue`          → ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL (exit 1)
 *   `apps/admin` 에서 같은 명령             → 같은 실패
 *   `pnpm -C packages/ui exec …`           → 정상
 *   `pnpm --filter ui exec …`              → 정상
 *   `pnpm -r exec …`                       → @develma/ui 를 안 문 첫 프로젝트에서 즉시 실패
 *
 * **`pnpm exec` 는 워크스페이스 루트에서 재귀적으로 돈다** — 그래서 "루트에 없다"가
 * 아니라 "첫 프로젝트에서 죽는다"로 나타난다. 저장소 밖 단일 패키지 소비처에서는 이
 * 문제가 원리적으로 없다(`.bin/` 이 루트에 바로 걸린다).
 *
 * 반환: `{ name, dir }` 또는 null. `name` 이 곧 `pnpm --filter <name> exec` 의 인자다.
 */
const resolveUiDependent = (wsRoot) => {
	let entries;
	try {
		const raw = execFileSync("pnpm", ["list", "-r", "--depth", "-1", "--json"], {
			cwd: wsRoot,
			encoding: "utf8",
			stdio: ["ignore", "pipe", "ignore"],
		});
		entries = JSON.parse(raw);
	} catch {
		return null;
	}
	if (!Array.isArray(entries)) return null;

	for (const entry of entries) {
		if (!entry.path || !entry.name) continue;
		let manifest;
		try {
			manifest = JSON.parse(readFileSync(join(entry.path, "package.json"), "utf8"));
		} catch {
			continue;
		}
		if (manifest.dependencies?.["@develma/ui"] || manifest.devDependencies?.["@develma/ui"]) {
			return { name: entry.name, dir: entry.path };
		}
	}
	return null;
};

// `pnpm list -r` 는 이 프로세스가 사는 동안 한 번이면 충분하다 — 워크스페이스 구성은 그
// 사이에 안 바뀐다. `init` 은 안내 목록만으로도 이것을 네 번 넘게 물어 왔다.
//
// **bin 실재 여부는 여기 안 담는다**(`invocationPlanFor` 가 매번 다시 잰다) — `upgrade` 는
// `pnpm add` **전후로 그것이 바뀌는지**를 보기 때문이다. 캐시하면 그 갈림이 죽는다.
const dependentCache = new Map();

export const findUiDependent = (wsRoot) => {
	if (!dependentCache.has(wsRoot)) dependentCache.set(wsRoot, resolveUiDependent(wsRoot));
	return dependentCache.get(wsRoot);
};

/**
 * 이 소비처에서 `develma-ui` 계열 `bin` 을 부르는 **정확한 형태**.
 *
 * 단일 패키지면 `pnpm exec <명령>`, 워크스페이스면 `pnpm --filter <의존 프로젝트> exec
 * <명령>`. 의존 프로젝트를 못 찾으면 워크스페이스라도 단순 형태로 떨어진다 — 틀린
 * `--filter` 를 찍는 것보다 낫다.
 */
export const invocationFor = (command, roots) => invocationPlanFor(command, roots).installedForm;

/**
 * 설치 없이 도는 형태.
 *
 * **`pnpm dlx @develma/ui …` 는 안 된다** — `bin` 이 여럿이라 pnpm 이 어느 것인지 못 고른다
 * (`ERR_PNPM_DLX_MULTIPLE_BINS`, 실측). `--package` 로 패키지를 주고 부를 bin 을
 * 따로 적는 형태라야 한다. `README.md` 도 같은 형태다.
 */
export const dlxInvocationFor = (command) => `pnpm --package=${PKG} dlx ${command}`;

/**
 * 이 소비처에서 `<command>` 가 **지금 실제로 도는** 형태와, 왜 그 형태인가.
 *
 * ───────── 왜 "어떻게 불렸나"가 아니라 "지금 도는가"인가 ─────────
 *
 * `upgrade` 의 **마지막 줄**이 재실행 명령으로 `pnpm --filter <래퍼> exec pkg-ui upgrade
 * --yes` 를 안내했다. **그 소비처에는 그 bin 이 아직 없다** — `pkg-ui` 는 `0.4.0` 에서
 * 생겼으므로 `0.1.x`·`0.2.x`·`0.3.x` 소비처의 `node_modules/.bin/` 에 없고, 저 명령은
 * `[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command "pkg-ui" not found` 로 죽는다(실측:
 * `@pkg/ui@0.1.0` 을 무는 워크스페이스 픽스처, exit 1. 옛 이름 때다). **넘으려는 바로 그 한 칸을 못 넘는
 * 명령을 준 것이다.**
 *
 * 갈림의 기준을 **"내가 dlx 로 불렸나"로 잡지 않는다.** 그보다 **"내가 찍을 그 명령이 이
 * 소비처에서 실제로 도는가"** 가 정확하다 — 앞의 둘은 대개 같은 답을 내지만 한 곳에서 갈린다:
 *
 *   · 설치된 bin 으로 불렸다        → bin 이 있다는 뜻이다. 두 기준이 같다
 *   · dlx 로 불렸고 bin 도 없다      → 두 기준이 또 같다
 *   · **dlx 로 불렸는데 bin 은 있다** → 여기서 갈린다. 이미 `0.4.0` 인 소비처가 `README.md`
 *     대로 dlx 를 친 경우다. "어떻게 불렸나"는 dlx 를 다시 찍지만 그 소비처에서 맞는 것은
 *     **설치된 형태**다 — lockfile 에 고정된 판이 돌고 네트워크도 안 탄다. 이 저장소는
 *     `pnpx`(= `pnpm dlx`)가 레지스트리 최신본을 물어 와 버전이 갈리는 것에 이미 한 번
 *     데었다
 *
 * 그리고 자기 실행 경로(`process.argv[1]` 가 dlx 캐시 밑인가)를 보는 판정은 pnpm 의 캐시
 * 경로 모양에 기대는 것이라 그쪽 구현이 바뀌면 **조용히** 틀린다. `.bin/` 에 실재하는가는
 * `pnpm exec` 가 실제로 보는 바로 그것이라 대리 지표가 아니다.
 *
 * ───────── 지금과 그 다음은 다르다 ─────────
 *
 * **올리고 나면 bin 이 생긴다.** 그래서 `--yes` 를 붙인 **이번** 재실행은 dlx 여야 하고,
 * **그 다음 업그레이드부터는** 설치된 형태가 맞다. 둘을 나눠 안내하는 것은 호출자의 몫이라
 * (`upgrade.mjs` §4·§다음 행동) 반환값에 `installedForm` 을 함께 담는다.
 *
 * 반환:
 *   · `command`       — 지금 찍어야 할 형태
 *   · `installed`     — `<command>` bin 이 **지금** 이 소비처에 걸려 있는가
 *   · `installedForm` — 설치된 bin 으로 부르는 형태(= 올린 뒤 맞는 것)
 *   · `dlxForm`       — 설치 없이 부르는 형태
 *   · `runDir`        — `installedForm` 이 실제로 도는 자리. bin 을 **여기서만** 찾았다
 */
export const invocationPlanFor = (command, { appRoot, wsRoot, isWorkspace }) => {
	const dependent = isWorkspace ? findUiDependent(wsRoot) : null;
	// **`installedForm` 이 도는 자리 하나만 본다.** 여러 자리를 훑어 하나라도 있으면 통과로
	// 치면 `--filter <래퍼>` 를 찍어 놓고 bin 은 딴 데서 찾은 거짓 양성이 난다.
	const runDir = dependent ? dependent.dir : (appRoot ?? wsRoot);
	const installedForm = dependent ? `pnpm --filter ${dependent.name} exec ${command}` : `pnpm exec ${command}`;
	const dlxForm = dlxInvocationFor(command);
	const installed = existsSync(join(runDir, "node_modules", ".bin", command));
	return { command: installed ? installedForm : dlxForm, installed, installedForm, dlxForm, runDir };
};

/** `pnpm -v`. 못 재면 문자열로 그 사실을 돌려준다 — 던지지 않는다. */
export const pnpmVersion = () => {
	try {
		return execFileSync("pnpm", ["-v"], { encoding: "utf8" }).trim();
	} catch {
		return "확인 못 함";
	}
};
