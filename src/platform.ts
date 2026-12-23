import { useSyncExternalStore } from "react";

/** 단축키를 ⌘ 로 적는 기기인가. 화면을 그리는 중에는 `useIsMac` 을 쓴다. */
const isMacPlatform = (): boolean =>
	typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);

const neverChanges = () => () => {};

/** 서버에서 그릴 때는 아니라고 보고, 브라우저에서 이어받은 뒤 고친다. 그래야 두 그림이 어긋났다는 오류가 안 난다. */
const useIsMac = (): boolean => useSyncExternalStore(neverChanges, isMacPlatform, () => false);

export { isMacPlatform, useIsMac };
