import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { RECIPES } from "../src/css/recipes.ts";
import { renderClassDocs } from "../src/stories/test-utils/classDocs.ts";

// `docs/manual/css-classes.md` 를 만든다. 낡으면 `Tests/CssParity` 의 `ClassDocsAreFresh` 가 잡는다.
writeFileSync(resolve(import.meta.dirname, "../docs/manual/css-classes.md"), renderClassDocs(RECIPES));
