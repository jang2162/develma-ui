import { buildComponentsCss } from "./components.mjs";

const ID = "virtual:ui-components.css";

/** 빌드하지 않고 `components.css` 를 스토리에서 부르게 한다. 소비처 카탈로그에서는 배포 파일로 이어진다. */
export const componentsCss = () => ({
	name: "ui-components-css",
	resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
	load: (id) => (id === `\0${ID}` ? buildComponentsCss() : undefined),
});
