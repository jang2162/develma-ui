// 이 파일은 생성물이다 — 직접 고치지 마라.
// 출처: src/styles/{theme-names,ui}.css 의 @theme 블록. 재생성: pnpm gen:tw-tokens
//
// 손으로 동기화하던 시절 이 목록이 두 번 어긋났다(--text-{role} · --container-content-*).
// 어긋나면 커스텀 토큰이 twMerge 병합 그룹에 안 들어가 "호출자가 우리를 이긴다" 계약이 깨진다.

export const TEXT_ROLES = ["base", "display", "heading", "sub", "title"] as const;

export const CONTAINER_SCALE = [
	"2xl",
	"3xl",
	"content-lg",
	"content-md",
	"content-sm",
	"lg",
	"md",
	"sm",
	"xl",
	"xs",
] as const;

export const ANIMATE_NAMES = [
	"dialog-in",
	"dialog-out",
	"drawer-bottom-in",
	"drawer-bottom-out",
	"drawer-end-in",
	"drawer-end-out",
	"drawer-start-in",
	"drawer-start-out",
	"drawer-top-in",
	"drawer-top-out",
	"overlay-in",
	"overlay-out",
	"progress-indeterminate",
	"skeleton",
	"spinner",
	"toast-in-bottom",
	"toast-in-top",
] as const;
