import { spawnSync } from "node:child_process";

const port = process.env.STORYBOOK_PORT ?? "6006";

console.log(`Storybook 을 포트 ${port} 로 띄운다`);

const result = spawnSync("storybook", ["dev", "-p", port, "--no-open", ...process.argv.slice(2)], {
	stdio: "inherit",
	shell: true,
});

process.exit(result.status ?? 1);
