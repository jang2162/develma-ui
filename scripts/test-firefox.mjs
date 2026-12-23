/**
 * `pnpm test:firefox`. Firefox 를 여러 개 띄워 시험 파일을 나눠 돌린다.
 *
 * Firefox 는 마지막으로 마우스를 받은 페이지를 브라우저에 하나만 기억한다. 한 브라우저에서 여러 페이지가 함께 돌면 서로의 마우스를
 * 빼앗아, 올려 둔 것이 풀리거나 앞 시험의 자리에 남는다. 그래서 `vitest.config.ts` 가 한 번에 한 페이지만 열게 하고, 느려지는 만큼은
 * 브라우저를 나눠 메운다.
 *
 * 파일이나 `-t` 를 주면 하나로 돌린다. 나눌 만큼 많지 않다.
 */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";

const args = process.argv.slice(2);
const count = args.length > 0 ? 1 : Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));

const run = (index) =>
	new Promise((resolve) => {
		const shard = count === 1 ? [] : [`--shard=${index}/${count}`];
		const child = spawn("pnpm", ["exec", "vitest", "run", ...shard, ...args], {
			env: { ...process.env, UI_TEST_ENGINE: "firefox" },
			stdio: count === 1 ? "inherit" : ["ignore", "pipe", "pipe"],
		});
		const output = [];
		for (const stream of [child.stdout, child.stderr]) stream?.on("data", (chunk) => output.push(chunk));
		child.on("error", (error) => {
			console.error(error);
			resolve(1);
		});
		child.on("close", (code) => {
			// 섞이지 않게 끝난 것부터 통째로 찍는다.
			if (count > 1) process.stdout.write(`\n── Firefox ${index}/${count} ──\n${Buffer.concat(output)}`);
			resolve(code ?? 1);
		});
	});

const codes = await Promise.all(Array.from({ length: count }, (_, index) => run(index + 1)));
process.exitCode = codes.some((code) => code !== 0) ? 1 : 0;
