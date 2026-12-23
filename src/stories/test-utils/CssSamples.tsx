import "virtual:ui-components.css";
import { RECIPES } from "../../css/recipes.ts";
import { classNames } from "./classDocs.ts";

/** `.ui-*` 견본. 문서와 시험이 같은 HTML 을 쓴다. 견본은 `src/css/recipes.ts` 에 적힌 글자뿐이다. */
const CssSample = ({ name }: { name: string }) => {
	const recipe = RECIPES.find((item) => item.name === name);
	if (recipe === undefined) throw new Error(`.ui-${name} 이 없습니다.`);
	return (
		<div
			className="ui-root sb-unstyled"
			data-css-sample={name}
			style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", padding: 12 }}
			dangerouslySetInnerHTML={{ __html: recipe.sample }}
		/>
	);
};

const CssGallery = () =>
	RECIPES.map((recipe) => (
		<section key={recipe.name} style={{ marginBlock: 32 }}>
			<h2>{recipe.name}</h2>
			<p style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
				{classNames(recipe).map((name) => (
					<code key={name}>{name}</code>
				))}
			</p>
			<CssSample name={recipe.name} />
			<pre className="sb-unstyled" style={{ overflow: "auto", whiteSpace: "pre", fontSize: 12, padding: 12 }}>
				{recipe.sample}
			</pre>
		</section>
	));

const CSS_NAMES = RECIPES.map(({ name }) => name);

export { classNames, CSS_NAMES, CssGallery, CssSample, RECIPES };
