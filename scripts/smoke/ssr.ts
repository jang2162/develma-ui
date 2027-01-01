/**
 * 서버에서 그린 HTML 에 엄격한 CSP 를 건 앱. 저장소 안의 시험은 브라우저에서만 그려서 이 형태를 못 잰다.
 *
 * CSP 가 `style` 속성을 막으면 react-aria 가 숨긴 네이티브 입력이 드러나고, 인라인으로 준 폭과 색과 자리가 사라진다.
 * 스크립트가 도착하기 전(여기서는 스크립트를 끈 것)과 이어받은 뒤를 모두 본다.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { type Browser, chromium, firefox, type Page, webkit } from "playwright";

const ENGINES = { chromium, firefox, webkit };

const APP = `
import {
	ApprovalRequest, Badge, Button, Checkbox, ColorPicker, DatePicker, DiffView, DocTabList, FileUpload, Meter, NavBar, NavBarItem, PageHeader, Progress, Radio,
	RadioGroup, RelativeTime, Select, SelectItem, ShortcutInput, Slider, StatusBar, StatusBarItem, StatusDot, Step, Steps, Switch, Tabs, TimeInput, Tree, TreeItem,
	UIProvider, UIScope, VirtualList,
} from "@develma/ui";
import { useState } from "react";

const ROWS = Array.from({ length: 500 }, (_, index) => ({ id: "r" + index }));

export const App = () => {
	const [count, setCount] = useState(0);
	const [isDragShown, setIsDragShown] = useState(true);
	return (
		<UIProvider>
			<Button id="press" onPress={() => setCount((n) => n + 1)}>누름 {count}</Button>
			{isDragShown ? <div id="drag" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", "x")}>끌기</div> : null}
			<div id="drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); setIsDragShown(false); }}>놓기</div>
			<Checkbox>체크</Checkbox>
			<Switch>스위치</Switch>
			<RadioGroup aria-label="라디오"><Radio value="a">가</Radio></RadioGroup>
			<Select aria-label="고르기" name="pick"><SelectItem id="a">가</SelectItem><SelectItem id="b">나</SelectItem></Select>
			<DatePicker aria-label="날짜" name="day" />
			<FileUpload />
			<Slider aria-label="음량" defaultValue={40} />
			<Progress aria-label="진행" value={40} />
			<Meter aria-label="용량" value={40} />
			<ColorPicker aria-label="색" />
			<Tree aria-label="트리" defaultExpandedKeys={["a"]}><TreeItem id="a" title="위"><TreeItem id="b" title="아래" /></TreeItem></Tree>
			<TimeInput aria-label="시각" name="time" />
			<PageHeader title="제목" />
			<NavBar aria-label="메뉴"><NavBarItem href="#a" isCurrent>가</NavBarItem></NavBar>
			<Steps current={1}><Step>정보</Step><Step>확인</Step></Steps>
			<Tabs defaultSelectedKey="r0"><DocTabList label="문서" items={ROWS.slice(0, 2)} getKey={(row) => row.id} getText={(row) => row.id} onClose={() => {}} /></Tabs>
			<ShortcutInput aria-label="단축키" value="CmdOrCtrl+K" onChange={() => {}} />
			<DiffView rows={[{ kind: "added", text: "가" }]} />
			<VirtualList label="목록" items={ROWS} getKey={(row) => row.id} getText={(row) => row.id} className="list">{(row) => row.id}</VirtualList>
			<ApprovalRequest title="명령" command={"ls\\n".repeat(20)} expiresAt="2099-01-01T00:00:00Z" />
			<ApprovalRequest title="지난 것" expiresAt={0} />
			<RelativeTime value="2026-12-31T15:30:00Z" />
			<RelativeTime value={Date.now()} variant="clock" />
			<StatusDot color="success">연결됨</StatusDot>
			<Badge count={120} label="120개" />
			<StatusBar><StatusBarItem>준비</StatusBarItem></StatusBar>
			<UIScope vars={{ "--ui-accent": "#00708c" }}><Button id="scoped">범위</Button></UIScope>
		</UIProvider>
	);
};
`;

/** 화면에서 재는 것. 문자열은 문제가 있을 때만 나온다. */
const inspect = (page: Page, isHydrated: boolean) =>
	page.evaluate((hydrated) => {
		const problems: string[] = [];
		// 체크박스와 라디오의 진짜 입력, 숨은 `<select>`, 파일 입력. 보이는 글 입력은 빼고 센다.
		const natives = document.querySelectorAll<HTMLElement>(
			'input[type="checkbox"], input[type="radio"], input[type="file"], input[type="range"], select, input[name="day"]',
		);
		if (natives.length < 7) problems.push(`네이티브 입력이 ${natives.length}개뿐`);
		for (const native of natives) {
			let box: HTMLElement | null = native;
			let isHidden = false;
			while (box !== null && !isHidden) {
				const { width, height } = box.getBoundingClientRect();
				const { overflow, position } = getComputedStyle(box);
				isHidden =
					(width === 0 && height === 0) ||
					(overflow === "hidden" && position !== "static" && width <= 1 && height <= 1);
				box = box.parentElement;
			}
			if (!isHidden)
				problems.push(
					`${native.tagName.toLowerCase()}[${native.getAttribute("type") ?? native.getAttribute("name")}] 이 보인다`,
				);
		}
		// `tsx` 는 이름 있는 함수에 도우미를 붙이는데 브라우저에는 그것이 없다. 안에서 함수를 만들어 이름을 주지 않는다.
		for (const role of ["progressbar", "meter"]) {
			const bar = document.querySelector(`[role~="${role}"] [class*="bg-accent"]`)!;
			const share = Math.round(
				(100 * bar.getBoundingClientRect().width) / bar.parentElement!.getBoundingClientRect().width,
			);
			if (share !== (hydrated ? 40 : 0)) problems.push(`${role} 가 ${share}%`);
		}
		if (hydrated) {
			const track = document.querySelector("[data-slider-track]")!.getBoundingClientRect();
			const thumb = document.querySelector("[data-slider-thumb]")!.getBoundingClientRect();
			const at = Math.round((100 * (thumb.left + thumb.width / 2 - track.left)) / track.width);
			if (at !== 40) problems.push(`슬라이더 손잡이가 ${at}%`);
			const scoped = getComputedStyle(document.getElementById("scoped")!.parentElement!).getPropertyValue(
				"--ui-accent",
			);
			if (scoped !== "#00708c") problems.push(`범위의 색이 ${scoped}`);
			const indents = [...document.querySelectorAll('[role="row"]')].map(
				(row) => getComputedStyle(row).paddingInlineStart,
			);
			if (indents.join() !== "4px,24px") problems.push(`트리의 들여쓰기가 ${indents.join()}`);
			const swatches = [...document.querySelectorAll('[role="option"] [role="img"]')].map(
				(el) => getComputedStyle(el).backgroundColor,
			);
			// 500줄 × 36px. 안쪽 상자의 높이가 막히면 보이는 만큼만 밀린다.
			const list = document.querySelector('[role="listbox"][aria-label="목록"]')!;
			if (list.scrollHeight < 17000) problems.push(`긴 목록이 ${list.scrollHeight}px 까지만 밀린다`);
			if (new Set(swatches).size < 5) problems.push(`색 견본이 ${new Set(swatches).size}가지`);
		}
		return problems;
	}, isHydrated);

const focusRing = async (page: Page) => {
	// WebKit 의 Tab 은 단추를 건너뛴다. 진짜 키를 한 번 누른 뒤의 `focus()` 는 어느 엔진에서나 `:focus-visible` 이다.
	await page.keyboard.press("Tab");
	await page.evaluate(() => document.getElementById("press")!.focus());
	// 테두리는 굵기가 자라며 나타난다.
	await page.waitForTimeout(300);
	return page.evaluate(() => {
		const button = document.getElementById("press")!;
		const { outlineStyle, outlineWidth } = getComputedStyle(button);
		return outlineStyle === "solid" && outlineWidth === "2px"
			? []
			: [`포커스 테두리가 ${outlineStyle} ${outlineWidth}`];
	});
};

/** HTML5 끌기 뒤의 첫 클릭. WebKit 은 이때 `pointerdown` 을 보내지 않는다. */
const clickAfterDrag = async (page: Page) => {
	const centerOf = async (selector: string) => {
		const box = (await page.locator(selector).boundingBox())!;
		return [box.x + box.width / 2, box.y + box.height / 2] as const;
	};
	const [from, to] = [await centerOf("#drag"), await centerOf("#drop")];
	await page.mouse.move(...from);
	await page.mouse.down();
	await page.mouse.move(from[0] + 8, from[1] + 2, { steps: 3 });
	await page.mouse.move(...to, { steps: 5 });
	await page.mouse.up();
	await page.mouse.move(...(await centerOf("#press")));
	const counts: string[] = [];
	for (let i = 0; i < 2; i += 1) {
		await page.mouse.down();
		await page.mouse.up();
		await page.waitForTimeout(100);
		counts.push((await page.locator("#press").textContent())!);
	}
	return counts.join() === "누름 1,누름 2" ? [] : [`끌기 뒤 두 번 눌러 ${counts.join()}`];
};

const checkSsr = async (dir: string): Promise<string[]> => {
	writeFileSync(join(dir, "ssr-app.tsx"), APP);
	writeFileSync(join(dir, "ssr-app.css"), ".list { height: 200px }\n");
	writeFileSync(
		join(dir, "ssr-server.tsx"),
		'import { renderToString } from "react-dom/server";\nimport { App } from "./ssr-app.tsx";\nexport const html = renderToString(<App />);\n',
	);
	writeFileSync(
		join(dir, "ssr-client.tsx"),
		'import "@develma/ui/styles.css";\nimport "./ssr-app.css";\nimport { hydrateRoot } from "react-dom/client";\nimport { App } from "./ssr-app.tsx";\nhydrateRoot(document.getElementById("app")!, <App />, { onRecoverableError: (error) => console.error("hydrate", error) });\ndocument.documentElement.dataset.ready = "";\n',
	);
	writeFileSync(
		join(dir, "ssr.config.mjs"),
		`import react from "@vitejs/plugin-react";
export default ({ isSsrBuild }) => ({
	plugins: [react()],
	publicDir: false,
	build: isSsrBuild
		? { outDir: "ssr-out/server" }
		: { outDir: "ssr-out/client", rolldownOptions: { input: "ssr-client.tsx", output: { entryFileNames: "app.js", assetFileNames: "app[extname]" } } },
});
`,
	);
	for (const args of [["--ssr", "ssr-server.tsx"], []]) {
		execFileSync("pnpm", ["exec", "vite", "build", "--config", "ssr.config.mjs", ...args], { cwd: dir, stdio: "pipe" });
	}
	const { html } = (await import(pathToFileURL(join(dir, "ssr-out/server/ssr-server.js")).href)) as { html: string };
	const files: Record<string, [type: string, body: string]> = {
		"/app.js": ["text/javascript", readFileSync(join(dir, "ssr-out/client/app.js"), "utf8")],
		"/app.css": ["text/css", readFileSync(join(dir, "ssr-out/client/app.css"), "utf8")],
		"/": [
			"text/html",
			`<!doctype html><html lang="ko"><meta charset="utf-8"><meta id="react-aria-pressable-style"><link rel="stylesheet" href="/app.css"><body class="ui-root"><div id="app">${html}</div><script type="module" src="/app.js"></script>`,
		],
	};
	const server = createServer((request, response) => {
		const [type, body] = files[request.url ?? ""] ?? ["text/plain", ""];
		response.setHeader("Content-Type", `${type}; charset=utf-8`);
		response.setHeader("Content-Security-Policy", "default-src 'self'");
		response.end(body);
	});
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	const { port } = server.address() as { port: number };
	const problems: string[] = [];
	try {
		// CI 의 스모크에는 Chromium 만 있다. 셋을 다 보려면 `SMOKE_ENGINES=chromium,webkit,firefox pnpm smoke` 로 돌린다.
		const engines = (process.env["SMOKE_ENGINES"] ?? "chromium").split(",") as (keyof typeof ENGINES)[];
		await Promise.all(
			engines.map(async (name) => {
				const browser: Browser = await ENGINES[name].launch();
				try {
					const report = (when: string, found: string[]) =>
						problems.push(...found.map((one) => `${name} ${when}: ${one}`));

					const still = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
					await still.goto(`http://127.0.0.1:${port}/`);
					report("스크립트 없이", await inspect(still, false));
					report("스크립트 없이", await focusRing(still));

					const live = await browser.newPage();
					live.on("pageerror", (error) => report("이어받은 뒤", [error.message]));
					live.on("console", (message) => {
						if (message.text().startsWith("hydrate")) report("이어받은 뒤", [message.text()]);
					});
					await live.goto(`http://127.0.0.1:${port}/`);
					await live.waitForSelector("html[data-ready]", { state: "attached" });
					await live.waitForTimeout(200);
					report("이어받은 뒤", await inspect(live, true));
					report("이어받은 뒤", await focusRing(live));
					report("이어받은 뒤", await clickAfterDrag(live));
				} finally {
					await browser.close();
				}
			}),
		);
	} finally {
		server.close();
	}
	return problems;
};

export { checkSsr };
