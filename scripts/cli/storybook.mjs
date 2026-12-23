#!/usr/bin/env node
// 소비처가 **자기 테마가 입혀진** `@develma/ui` 카탈로그를 띄우는 CLI.
//
// 스캐폴딩이 없다 — 소비처 저장소에는 파일을 만들지 않는다. 설정은 소비처의
// `node_modules/.cache/develma-ui-storybook/` 에 생성하고 그것을 `storybook dev -c` 로 넘긴다.
// 왜 동봉이 아니라 생성인지는 `storybook-config.mjs` 상단 주석에 있다.
//
// 소비처가 주는 입력은 **테마 CSS 진입점 하나**다.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { extractGuardGroup, extractStoryGroups } from "./story-groups.mjs";
import {
	entryCssSource,
	MANAGER_THEME,
	mainSource,
	managerSource,
	previewSource,
	REQUIRED_TOOLCHAIN,
	stubSource,
} from "./storybook-config.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(HERE, "../..");

const die = (...lines) => {
	for (const line of lines) console.error(line);
	process.exit(1);
};

const USAGE = `사용법: develma-ui-storybook [테마CSS경로] [옵션]

  @develma/ui 카탈로그를 이 프로젝트의 테마로 띄운다.

인자
  테마CSS경로        소비처의 테마 CSS 진입점(앱이 실제로 쓰는 것).
                     생략하면 package.json 의 "develmaUi": { "theme": "..." } 를 읽는다.

옵션
  -p, --port <n>     포트 (기본 6006, 환경변수 DEVELMA_UI_STORYBOOK_PORT 로도 지정)
      --build        dev 서버 대신 정적 카탈로그를 빌드한다
      --output <경로>  --build 의 출력 위치 (기본 develma-ui-storybook-static)
      --config-dir <경로>  생성 설정 위치 (기본 node_modules/.cache/develma-ui-storybook)
  -h, --help         이 도움말

  나머지 인자는 storybook dev/build 에 그대로 넘어간다.`;

// ── 인자 ────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const passthrough = [];
let themeArg;
let port = process.env.DEVELMA_UI_STORYBOOK_PORT ?? "6006";
let configDirArg;
let buildMode = false;
let outputArg;

for (let i = 0; i < argv.length; i++) {
	const arg = argv[i];

	if (arg === "-h" || arg === "--help") {
		console.log(USAGE);
		process.exit(0);
	} else if (arg === "-p" || arg === "--port") {
		port = argv[++i];
	} else if (arg === "--theme") {
		themeArg = argv[++i];
	} else if (arg === "--config-dir") {
		configDirArg = argv[++i];
	} else if (arg === "--build") {
		buildMode = true;
	} else if (arg === "--output") {
		outputArg = argv[++i];
	} else if (!arg.startsWith("-") && themeArg === undefined && passthrough.length === 0) {
		themeArg = arg;
	} else {
		passthrough.push(arg);
	}
}

// ── 소비 프로젝트 루트 ──────────────────────────────────────────────
// cwd 가 하위 디렉터리일 수 있으므로 package.json 이 있는 가장 가까운 조상을 쓴다.
const findConsumerRoot = () => {
	let dir = process.cwd();

	for (;;) {
		if (existsSync(join(dir, "package.json"))) return dir;

		const parent = dirname(dir);
		if (parent === dir) return null;
		dir = parent;
	}
};

const consumerRoot = findConsumerRoot();

if (!consumerRoot) {
	die("package.json 을 찾지 못했다 — 소비 프로젝트 디렉터리에서 실행할 것.");
}

const consumerPkg = JSON.parse(readFileSync(join(consumerRoot, "package.json"), "utf8"));

// ── 1. 테마 CSS 진입점 ──────────────────────────────────────────────
//
// **없으면 뜨지 않는다. @develma/ui 기본 테마로 폴백하지 않는다.** 폴백하면 런처는 언제나
// 초록으로 뜨고 소비처는 "오버라이드가 먹었다"고 믿는다 — 이 저장소가 반복해 당한
// 장식 가드와 같은 형태다. 런처의 존재 이유가 검증이므로 검증 대상이 없으면 실패한다.
const themeSetting = themeArg ?? consumerPkg.develmaUi?.theme;

if (!themeSetting) {
	die(
		"테마 CSS 진입점이 지정되지 않았다.",
		...(consumerPkg.pkgUi ? ['(package.json 의 "pkgUi" 는 옛 이름이다. "develmaUi" 로 바꾼다.)'] : []),
		"",
		"이 런처는 **소비처 테마가 입혀진** 카탈로그를 띄우기 위한 것이라,",
		"@develma/ui 기본 테마로 대신 띄우지 않는다(그러면 오버라이드가 먹었는지 확인할 수 없다).",
		"",
		"둘 중 하나로 지정한다:",
		"",
		"  1) package.json 에 적는다 (권장 — 인자 없이 실행할 수 있다)",
		'     { "develmaUi": { "theme": "./src/index.css" } }',
		"",
		"  2) 인자로 준다",
		"     develma-ui-storybook ./src/index.css",
		"",
		"지정할 파일은 앱이 실제로 쓰는 CSS 진입점이다 —",
		'@import "@develma/ui/styles.css" 와 앱의 색(`develma-ui theme` 이 만든 것)을 들고 있는 그 파일.',
	);
}

const themePath = isAbsolute(themeSetting) ? themeSetting : resolve(consumerRoot, themeSetting);

if (!existsSync(themePath)) {
	die(
		`테마 CSS 진입점이 없다: ${themePath}`,
		`  (지정된 값: ${themeSetting}${themeArg ? " — 명령행 인자" : " — package.json 의 develmaUi.theme"})`,
		"",
		"경로는 package.json 이 있는 디렉터리 기준이다.",
	);
}

// ── 2. 툴체인 사전 점검 ─────────────────────────────────────────────
//
// 툴체인은 optional peerDependency 다 — 스토리북을 안 쓰는 소비처에 79 MB 를 물리지
// 않기 위해서다(실측: +79.4 MB · +146 패키지). 대신 없을 때 **무엇을 설치해야 하는지**를
// 붙여넣을 수 있는 형태로 알려 준다. 이 안내가 부실하면 사용자는 "명령을 쳤는데 안 뜬다"만 겪는다.
const requireFromConsumer = createRequire(join(consumerRoot, "package.json"));

const findPackageDir = (name) => {
	// node_modules 를 위로 훑는다. pnpm 은 직접 의존만 최상위에 심링크하므로 이 검사가
	// 곧 "Storybook 이 애드온을 해석할 수 있는가"와 같은 질문이 된다.
	let dir = consumerRoot;

	for (;;) {
		const candidate = join(dir, "node_modules", name);
		if (existsSync(join(candidate, "package.json"))) return candidate;

		const parent = dirname(dir);
		if (parent === dir) break;
		dir = parent;
	}

	// Yarn PnP 등 node_modules 가 없는 레이아웃을 위한 보조 경로.
	try {
		return dirname(requireFromConsumer.resolve(`${name}/package.json`));
	} catch {
		return null;
	}
};

const missing = REQUIRED_TOOLCHAIN.filter((name) => !findPackageDir(name));

if (missing.length > 0) {
	die(
		`Storybook 툴체인이 이 프로젝트에 없다 (${missing.length}개 빠짐):`,
		...missing.map((name) => `  - ${name}`),
		"",
		"@develma/ui 는 이것들을 optional peerDependency 로 둔다 — 카탈로그를 안 쓰는 프로젝트가",
		"약 80 MB(패키지 146개)를 무는 것을 피하기 위해서다. 아래를 그대로 붙여넣어 설치한다:",
		"",
		`  pnpm add -D ${missing.join(" ")}`,
		"",
		"설치가 끝나면 이 명령을 다시 실행한다.",
	);
}

// ── 3. 설정 생성 ────────────────────────────────────────────────────
const storiesDir = join(PACKAGE_ROOT, "src/stories");

if (!existsSync(storiesDir)) {
	die(
		`@develma/ui 의 스토리 소스를 찾지 못했다: ${storiesDir}`,
		"패키지가 손상됐거나 files 목록에서 src 가 빠졌다 — 재설치해 볼 것.",
	);
}

const storyGroupsFile = join(storiesDir, "story-groups.ts");

if (!existsSync(storyGroupsFile)) {
	die(`@develma/ui 의 story-groups.ts 를 찾지 못했다: ${storyGroupsFile}`);
}

const storyGroupsSource = readFileSync(storyGroupsFile, "utf8");
const storyGroups = extractStoryGroups(storyGroupsSource);
const guardGroup = extractGuardGroup(storyGroupsSource);

const configDir = configDirArg
	? resolve(consumerRoot, configDirArg)
	: join(consumerRoot, "node_modules/.cache/develma-ui-storybook");

mkdirSync(configDir, { recursive: true });

// CSS 안의 경로는 **생성 디렉터리 기준 상대 경로**여야 한다 — Vite 는 CSS 의 선행 `/` 를
// 파일시스템 절대 경로가 아니라 프로젝트 루트 기준으로 해석한다.
const toCssPath = (target) => {
	const rel = relative(configDir, target).split("\\").join("/");
	return rel.startsWith(".") ? rel : `./${rel}`;
};

const stubFile = join(configDir, "vitest-browser-stub.mjs");

// 이 패키지의 실체가 들어 있는 **스토어 루트**. pnpm 이면 `<어딘가>/node_modules/.pnpm`,
// npm/yarn 의 평면 레이아웃이면 그냥 `<어딘가>/node_modules` 다. 생성 설정의
// `server.fs.allow` 가 이것을 열어야 형제 패키지(글꼴 패키지의 woff2 등)가
// 소비처 루트 **밖**에 있는 배치(워크스페이스 소비처)에서도 404/403 없이 열린다.
// 못 찾으면 패키지 루트로 떨어진다 — 그래도 우리 파일은 열린다.
const findStoreRoot = () => {
	let dir = PACKAGE_ROOT;
	let nearestNodeModules;

	for (;;) {
		const parent = dirname(dir);
		if (parent === dir) break;

		if (dir.endsWith(`${sep}.pnpm`)) return dir;
		if (dir.endsWith(`${sep}node_modules`)) nearestNodeModules ??= dir;
		dir = parent;
	}

	return nearestNodeModules ?? PACKAGE_ROOT;
};

const generated = {
	"main.mjs": mainSource({
		storiesDir,
		stubFile,
		consumerRoot,
		packageRoot: PACKAGE_ROOT,
		storeRoot: findStoreRoot(),
		guardGroup,
		storyGroups,
	}),
	"preview.mjs": previewSource({
		storyGroups,
		theme: MANAGER_THEME,
		storiesCss: toCssPath(join(storiesDir, "stories.css")),
	}),
	"manager.mjs": managerSource({ theme: MANAGER_THEME }),
	"entry.css": entryCssSource({ themeImport: toCssPath(themePath) }),
	"vitest-browser-stub.mjs": stubSource(),
};

for (const [name, contents] of Object.entries(generated)) {
	writeFileSync(join(configDir, name), contents);
}

// ── 4. 실행 ─────────────────────────────────────────────────────────
const storybookDir = findPackageDir("storybook");
const storybookBin = JSON.parse(readFileSync(join(storybookDir, "package.json"), "utf8")).bin;
const binEntry = typeof storybookBin === "string" ? storybookBin : storybookBin.storybook;

const outputDir = resolve(consumerRoot, outputArg ?? "develma-ui-storybook-static");

const storybookArgs = buildMode
	? ["build", "-c", configDir, "-o", outputDir, ...passthrough]
	: ["dev", "-c", configDir, "-p", String(port), "--no-open", ...passthrough];

console.log(buildMode ? "@develma/ui 카탈로그를 정적 빌드한다" : `@develma/ui 카탈로그를 포트 ${port} 로 띄운다`);
console.log(`  테마:   ${themePath}`);
console.log(`  설정:   ${configDir}`);
if (buildMode) console.log(`  출력:   ${outputDir}`);
// 제외한 그룹을 목록에 넣어 찍으면 "제외한다면서 왜 나오나"로 읽힌다 — 빼고 찍는다.
console.log(
	`  그룹:   ${storyGroups.filter((group) => group !== guardGroup).join(" → ")} (${guardGroup} 는 소비처 사이드바에서 제외)`,
);

const child = spawn(process.execPath, [join(storybookDir, binEntry), ...storybookArgs], {
	cwd: consumerRoot,
	stdio: ["inherit", "inherit", "pipe"],
});

// stderr 를 그대로 흘리면서 꼬리를 모아 둔다 — 실패 원인이 소비처 vite.config 로드
// 실패인 경우가 있는데, 사전 점검으로는 잡을 수 없고 스택만 보면 우리 탓처럼 보인다.
let stderrTail = "";

child.stderr.on("data", (chunk) => {
	process.stderr.write(chunk);
	stderrTail = (stderrTail + chunk.toString()).slice(-4000);
});

child.on("exit", (code, signal) => {
	if (code !== 0 && /failed to load config from|vite\.config/i.test(stderrTail)) {
		console.error("");
		console.error("힌트: 이 프로젝트의 vite.config 를 로드하지 못한 것으로 보인다.");
		console.error("      Storybook 은 소비처의 vite.config 를 읽는다 — @develma/ui 런처가 우회할 수 없는 지점이다.");
		console.error("      그 파일이 단독으로 로드되는지(예: pnpm exec vite build) 먼저 확인할 것.");
	}

	process.exit(code ?? (signal ? 1 : 0));
});
