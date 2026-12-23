import type { Recipe } from "../../css/recipes.ts";

/** 부품이 알아듣는 클래스 전부. 선택자에서 뽑으므로 문서가 낡지 않는다. */
export const classNames = ({ name, elements }: Recipe) => {
	const selectors = elements.flatMap(({ selector, axes = {} }) => [
		selector,
		...Object.values(axes).flatMap(({ values, match }) => (match === undefined ? [] : values.map(match))),
	]);
	return [...new Set(selectors.flatMap((selector) => selector.match(/\.ui-[a-z0-9_-]+/g) ?? []))].filter((found) =>
		new RegExp(`^\\.ui-${name}(--|__|$)`).test(found),
	);
};

/** `docs/manual/css-classes.md` 의 내용. 카탈로그를 띄우지 않고도 GitHub 에서 읽게 한다. */
export const renderClassDocs = (recipes: readonly Recipe[]) =>
	[
		"<!-- 생성물이다. 손으로 고치지 말고 `pnpm gen:css-docs` 를 돌린다. 원본은 src/css/recipes.ts. -->",
		"",
		"# `.ui-*` 클래스와 견본",
		"",
		"`develma-ui css` 가 넣는 `components.css` 의 클래스다. 견본의 HTML 을 그대로 복사해 쓴다. 넣는 법은",
		"[README 의 「React 없이 쓰기」](../../README.md#react-없이-쓰기)에 있다.",
		"",
		"- 기본값에는 클래스가 없다. `.ui-button` 하나면 회색 테두리 단추다.",
		'- 상태는 HTML 로 적는다: `disabled`, `checked`, `aria-invalid="true"`, `aria-current="page"`, `aria-selected="true"`.',
		"",
		recipes.map(({ name }) => `[${name}](#${name})`).join(" · "),
		...recipes.flatMap((recipe) => [
			"",
			`## ${recipe.name}`,
			"",
			classNames(recipe)
				.map((name) => `\`${name}\``)
				.join(" "),
			"",
			"```html",
			recipe.sample.trim(),
			"```",
		]),
		"",
	].join("\n");
