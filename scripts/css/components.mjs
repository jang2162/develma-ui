/**
 * `components.css` 를 만든다.
 *
 * 규칙을 새로 쓰지 않는다. Tailwind 가 `ui:…` 클래스로 만든 규칙을 그대로 두고 **선택자만** `.ui-button` 같은
 * 이름으로 바꾼다. 그래서 React 판과 선언, 순서, 특이도가 같다. 겹칠 때 이기는 쪽이 갈릴 수 없다.
 *
 * `src/css/recipes.ts` 는 Node 가 타입만 지우고 바로 읽는다.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const fromPlugin = createRequire(import.meta.resolve("@tailwindcss/postcss"));
const postcss = fromPlugin("postcss");
const { compile, optimize } = await import(pathToFileURL(fromPlugin.resolve("@tailwindcss/node")).href);

/** 축마다 「안 고름」 을 더한 모든 조합. */
const combinations = (axes) =>
	Object.entries(axes).reduce(
		(rows, [axis, { values }]) =>
			rows.flatMap((row) => [undefined, ...values].map((value) => ({ ...row, [axis]: value }))),
		[{}],
	);

/**
 * 이 클래스가 붙는 조합들을 선택자 조건으로 적는다.
 *
 * 축 하나씩 보면서 나머지 축의 조건이 같은 값끼리 묶는다. 「안 고름」 이 든 묶음은 **같은 축의 다른 값이 없을 때**가
 * 된다. 그래야 `.ui-button--plain` 에 기본값인 테두리가 남지 않는다.
 */
const conditionsFor = (names, axes, rows) => {
	if (names.length === 0) return [""];
	const [name, ...rest] = names;
	const { values, match = undefined } = axes[name];
	const all = [undefined, ...values];
	const groups = new Map();
	for (const value of all) {
		const inner = rows.filter((row) => row[name] === value);
		if (inner.length === 0) continue;
		const key = JSON.stringify(conditionsFor(rest, axes, inner));
		groups.set(key, [...(groups.get(key) ?? []), value]);
	}
	return [...groups].flatMap(([key, group]) => {
		const own =
			group.length === all.length
				? ""
				: group.includes(undefined)
					? `:where(:not(${values
							.filter((value) => !group.includes(value))
							.map(match)
							.join(", ")}))`
					: `:where(${group.map(match).join(", ")})`;
		return JSON.parse(key).map((inner) => own + inner);
	});
};

/** 클래스 → 그 클래스를 받는 `.ui-*` 선택자들. */
const collectSelectors = (recipes, twMerge) => {
	const users = new Map();
	for (const { name, elements } of recipes) {
		for (const { selector, axes = {}, classes } of elements) {
			const named = Object.fromEntries(
				Object.entries(axes).map(([axis, { values, match }]) => [
					axis,
					{ values, match: match ?? ((value) => `.ui-${name}--${value}`) },
				]),
			);
			const supports = new Map();
			for (const row of combinations(named)) {
				for (const token of twMerge(classes(row)).split(/\s+/).filter(Boolean)) {
					supports.set(token, [...(supports.get(token) ?? []), row]);
				}
			}
			for (const [token, rows] of supports) {
				const selectors = conditionsFor(Object.keys(named), named, rows).map((condition) => selector + condition);
				users.set(token, [...(users.get(token) ?? []), ...selectors]);
			}
		}
	}
	return users;
};

// react-aria 가 다는 속성만 보는 선택자. 네이티브 요소에는 없으므로 싣지 않는다.
const REACT_ONLY =
	/\[data-(?:hovered|pressed|focused|selected|indeterminate|open|expanded|invalid|focus-within|focus-visible|disabled|entering|exiting|dragging|drop-target|placeholder|allows-sorting)\]/;
const withoutNegations = (selector) => selector.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "");

const CLASS = /\.((?:\\[0-9a-f]{1,6}\s?|\\.|[\w-]|[^\0-\x7F])+)/gi;
const unescape = (name) =>
	name.replace(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_, hex, char) =>
		hex === undefined ? char : String.fromCodePoint(Number.parseInt(hex, 16)),
	);

/** 선택자 목록을 쉼표로 가른다. 괄호 안의 쉼표는 두고 본다. */
const splitSelectors = (text) => {
	const parts = [];
	let depth = 0;
	let start = 0;
	for (let index = 0; index < text.length; index++) {
		if (text[index] === "\\") index++;
		else if (text[index] === "(" || text[index] === "[") depth++;
		else if (text[index] === ")" || text[index] === "]") depth--;
		else if (text[index] === "," && depth === 0) {
			parts.push(text.slice(start, index).trim());
			start = index + 1;
		}
	}
	return [...parts, text.slice(start).trim()];
};

/** `.ui\:bg-card:hover` → `.ui-button:hover, .ui-card:hover` */
const retarget = (selector, users) => {
	if (REACT_ONLY.test(withoutNegations(selector))) return [];
	for (const match of selector.matchAll(CLASS)) {
		const targets = users.get(unescape(match[1]));
		if (targets === undefined) continue;
		const before = selector.slice(0, match.index);
		const after = selector.slice(match.index + match[0].length);
		return targets.map((target) => before + target + after);
	}
	throw new Error(`어느 클래스의 규칙인지 모르겠습니다: ${selector}`);
};

const RESET_SCOPE = '[class*=" ui-"]';

export const buildComponentsCss = async () => {
	const { RECIPES } = await import(pathToFileURL(join(root, "src/css/recipes.ts")).href);
	const { twMerge } = await import(pathToFileURL(join(root, "src/tw.ts")).href);
	const { LAYER_ORDER } = await import(pathToFileURL(join(root, "src/theme/css.ts")).href);

	const users = collectSelectors(RECIPES, twMerge);

	// 클래스 없이 꾸미는 요소(`.ui-checkbox` 안의 `input` 등)도 부분 reset 을 받아야 한다.
	const bare = RECIPES.flatMap(({ elements }) => elements)
		.filter(({ selector, layoutOnly }) => !selector.startsWith(".") && !layoutOnly)
		.map(({ selector }) => selector);
	const entry = readFileSync(join(root, "src/styles/ui.css"), "utf8")
		.replace('@import "./tokens.css";\n', "")
		.replaceAll(/@source [^;]+;\n/g, "")
		.replaceAll(RESET_SCOPE, `${RESET_SCOPE}, ${bare.join(", ")}`);

	const compiler = await compile(entry, { base: join(root, "src/styles"), onDependency: () => {} });
	const ast = postcss.parse(optimize(compiler.build([...users.keys()]), { minify: false }).code);

	const seen = new Set();
	ast.walkAtRules("layer", (layer) => {
		if (layer.params !== "ui.utilities" || layer.nodes === undefined) return;
		layer.params = "ui.components";
		layer.walkRules((rule) => {
			if (rule.parent.type === "atrule" && rule.parent.name.endsWith("keyframes")) return;
			for (const [, name] of rule.selector.matchAll(CLASS)) seen.add(unescape(name));
			const selectors = splitSelectors(rule.selector).flatMap((selector) => retarget(selector, users));
			if (selectors.length === 0) rule.remove();
			else rule.selector = [...new Set(selectors)].join(",\n");
		});
	});
	const lost = [...users.keys()].filter((token) => !seen.has(token));
	if (lost.length > 0) throw new Error(`Tailwind 가 규칙을 안 만든 클래스가 있습니다: ${lost.join(" ")}`);

	// 규칙이 다 빠진 `@media` 를 치운다.
	let changed = true;
	while (changed) {
		changed = false;
		ast.walkAtRules((rule) => {
			if (rule.nodes !== undefined && rule.nodes.length === 0) {
				rule.remove();
				changed = true;
			}
		});
	}
	return `${LAYER_ORDER}\n${ast.toString().replace(/^\s*@layer [^{;]+;\n/gm, "")}`;
};
