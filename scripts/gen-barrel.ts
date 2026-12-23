import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { globSync } from "glob";

const SRC = resolve(import.meta.dirname, "../src");
const OUT = resolve(SRC, "index.ts");

// **손으로 정한 경계를 조용히 덮어쓰지 않는다.** `src/index.ts` 는 이
// 생성기의 기계적 초안을 사람이 검토해 확정한 결과다 — 내부 컨텍스트(`FieldContext` 등)
// 제외, `*.styles.ts`/`headless/` 의 union 타입 36종을 `export type` 으로만 재노출 등
// (`src/index.ts` 상단 주석 참고). 다시 돌리면 그 조정이 전부 사라지는데, 그래도
// `typecheck`·`test`·`smoke` 어느 것도 이걸 잡지 못한다(실측). 그래서 결과 파일이 이미
// 있으면 기본적으로 거부하고, 초안을 의도적으로 다시 만들고 싶을 때만 `--force` 를 요구한다.
if (existsSync(OUT) && !process.argv.includes("--force")) {
	console.error(
		`${OUT} 이 이미 있다 — 이 파일에는 손으로 정한 경계가 들어 있다(내부 컨텍스트 제외, ` +
			"*.styles.ts/headless 의 union 타입만 export type 으로 재노출 등, 파일 상단 주석 참고). " +
			"생성기를 다시 돌리면 그 조정이 전부 사라진다. 의도한 것이면 --force 를 붙여 다시 실행할 것.",
	);
	process.exit(1);
}

const files = globSync("**/*.{ts,tsx}", { cwd: SRC })
	.filter((f) => !f.startsWith("stories/"))
	.filter((f) => !f.startsWith("headless/"))
	.filter((f) => !f.endsWith(".styles.ts"))
	.filter((f) => f !== "index.ts")
	.sort();

// 확장자를 **그대로 남긴다.** tsconfig 가 `allowImportingTsExtensions: true` 이고
// 저장소 전체가 `./Button.tsx` 형태로 import 한다. `.js` 로 바꾸면 typecheck 가 깨진다.
const lines = files.map((f) => `export * from "./${f}";`);

writeFileSync(OUT, `${lines.join("\n")}\n`);
console.log(`${files.length}개 모듈을 배럴에 넣었다`);
