import { cva } from "cva";

/**
 * 우클릭 대상 영역을 감싸는 래퍼.
 *
 * 이 래퍼는 스타일이 아니라 **접근성 때문에 존재한다**. 컨텍스트 메뉴가 마우스 전용이 되지
 * 않으려면 키보드 경로(`Shift+F10`·컨텍스트 메뉴 키)가 필요하고, 그 키 이벤트를 받으려면
 * 영역이 포커스 가능해야 한다(`tabIndex=0`) → 포커스 링이 따라온다.
 *
 * 링을 숨길 때 `outline-none` 이 아니라 **`outline-0`** 을 쓴다. Tailwind v4 의 `outline-none`
 * 은 `--tw-outline-style` 을 `none` 으로 **고정**하므로, 뒤에 오는 `focus-visible:outline-2` 가
 * 굵기·색을 줘도 `outline-style` 은 계속 `none` 으로 resolve 된다 — 클래스는 전부 붙는데 링만
 * 안 보인다(`.ruler/30-package.md` "스타일 관례", `Select` 에서 실제로 났던 결함).
 */
const contextMenuTriggerCva = cva({
	base: "ui:outline-focus ui:rounded ui:outline-0 ui:focusvisible:outline-2",
});

export { contextMenuTriggerCva };
